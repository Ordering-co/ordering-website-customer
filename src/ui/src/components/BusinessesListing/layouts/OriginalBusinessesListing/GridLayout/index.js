import React, { useMemo } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeVisible } from '~/utils/themeVisibility'
import { themeValue } from '~/utils/themeTokens'
import { BusinessList, BusinessesTitle } from '../styles'
import { LoadMore } from '../LoadMore'
import { mergeDishBusinesses } from '../useDishSearch'
import { LISTING_PAGE_SIZE, buildListView, headingUnder, isDeliveryOrder, storeCount } from '../listModel'
import { useCardVisibility } from '../cardVisibility'
import { useListState } from '../useListState'
import { ListingToolbar } from '../ListingToolbar'
import { Button } from '~ui/src/design-system/components/Button'
import { HiddenTitle, NoMatch, Notice, SrOnly, Tally } from '../ListLayout/styles'
import { Bone, GroupHead, GroupTitle } from '../cardStyles'
import { ToolbarSkeleton } from '../ListLayout/controls'
import { StoreCard } from './StoreCard'
import { Body, Card, Grid, GridItem, Media, Plain } from './styles'

// A list this short ends with a line that says there is nothing more around
const SHORT_LIST = 8

const SkeletonGrid = ({ rows }) => (
  <Grid $rows={rows} aria-hidden='true'>
    {[...Array(8).keys()].map((index) => (
      <GridItem key={index}>
        <Card data-skeleton-item=''>
          <Media><Plain /></Media>
          <Body><Bone $width='70%' $tall /><Bone $width='45%' /><Bone $width='60%' /></Body>
        </Card>
      </GridItem>
    ))}
  </Grid>
)

/**
 * The call center keeps the legacy grid: every store as the `BusinessController` card (drawn by `renderBusinessCard`)
 * in one list, with its infinite scroll instead of "Show more".
 */
const LegacyGrid = ({ businesses, openBusinesses, laterBusinesses, isLoading, problem, headingLevel, nameLevel, closedLast, renderBusinessCard, skeletonCards }) => {
  const [, t] = useLanguage()
  const stores = closedLast ? [...openBusinesses, ...laterBusinesses] : businesses
  return (
    <>
      <BusinessesTitle as={headingLevel} $level={headingLevel}>
        {t('ALL_BUSINESSES', 'All Businesses')}
      </BusinessesTitle>
      <BusinessList data-doc-section='business-list-results'>
        {stores.map((business) => renderBusinessCard(business, nameLevel))}
        {problem}
        {isLoading && skeletonCards()}
      </BusinessList>
    </>
  )
}

/**
 * The store list design `grid` ("Refined grid"): every store as a card with its cover and logo, 12 to a page and
 * "Show more". The featured stores go first (marked as `visibility.business_card.featured` says) and the page draws no
 * second row of them: no store shows twice. A card says its time and fee ("25 min", "Free delivery", "Delivery $5.00";
 * a pickup, its time and no fee), and a closed one when it opens and offers Schedule; with `closed_stores: last` the
 * closed ones are their own group at the end ("Opens later"). The order and the shortcuts work on the stores already
 * loaded, as in the list design (the API pages by distance); the types ask the API (`typeFilter`), so they cover every
 * page. The call center keeps its legacy grid.
 *
 * Props: the contract of every design of the list, see `OriginalBusinessesListing/index.js`.
 */
const RefinedGrid = ({
  businesses,
  total,
  isLoading,
  isLoadingMore,
  hasMore,
  onLoadMore,
  problem,
  hasError,
  headingLevel,
  nameLevel,
  orderType,
  closedLast,
  showControls,
  chipFilters,
  typeFilter,
  searchValue,
  dishSearch,
  onBusinessClick,
  onPreorder,
  businessUrlTemplate,
  handleUpdateBusinessList,
  favoriteIds,
  setFavoriteIds,
  onListStateActive
}) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const delivery = isDeliveryOrder(orderType)
  const { state, patch, clear, filtering: shortcuts } = useListState({ delivery, onActiveChange: onListStateActive })
  const selectedType = typeFilter?.selected ?? null
  const filtering = shortcuts || selectedType != null
  const clearFilters = () => {
    clear()
    if (selectedType != null) typeFilter.onSelect(null)
  }

  const loaded = useMemo(() => mergeDishBusinesses(businesses, dishSearch?.found), [businesses, dishSearch?.found])
  const view = useMemo(
    () => buildListView({ businesses: loaded, state, delivery, closedLast, hasMore, firstPage: LISTING_PAGE_SIZE.grid }),
    [loaded, state, delivery, closedLast, hasMore]
  )

  const show = useCardVisibility()
  const rows = themeValue(theme, 'business_listing_page', 'base.rows')
  const title = <HiddenTitle as={headingLevel}>{t('ALL_BUSINESSES', 'All Businesses')}</HiddenTitle>
  const wrap = { 'data-doc-section': 'business-list-results', 'data-layout': 'grid' }
  // The types ask the API: the stores are gone while another type loads (or none has it), but the way to change or undo
  // the type stays on screen, in the place it has when there are stores
  const keepControls = showControls && selectedType != null
  const toolbar = (count, openCount) => (
    <ListingToolbar
      state={state}
      onChange={patch}
      delivery={delivery}
      types={typeFilter?.types}
      selectedType={selectedType}
      onTypeChange={typeFilter?.onSelect}
      count={count}
      openCount={openCount}
      chipFilters={chipFilters}
    />
  )

  if (isLoading && loaded.length === 0) {
    return (
      <div {...wrap} aria-busy='true'>
        {title}
        {showControls && (keepControls ? toolbar(null, null) : <ToolbarSkeleton />)}
        <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>
        <SkeletonGrid rows={rows} />
      </div>
    )
  }
  if (loaded.length === 0 && !keepControls) return <div {...wrap}>{title}{problem}</div>

  const card = (business, nameAs = nameLevel) => (
    <GridItem key={business.id}>
      <StoreCard
        business={business}
        nameAs={nameAs}
        delivery={delivery}
        show={show}
        showFeatured={themeVisible(theme, 'business_card.featured')}
        dish={dishSearch?.matches?.[business.id]}
        searchTerm={dishSearch?.term}
        businessUrlTemplate={businessUrlTemplate}
        handleCustomClick={onBusinessClick}
        onSchedule={onPreorder}
        handleUpdateBusinessList={handleUpdateBusinessList}
        favoriteIds={favoriteIds}
        setFavoriteIds={setFavoriteIds}
      />
    </GridItem>
  )

  const shownCount = view.rows.length + view.later.length
  // the request failed and there is nothing to list: with a type chosen the controls stay and the problem is under them,
  // with no number of stores (the last total is of another list)
  const failed = hasError && loaded.length === 0
  const count = failed ? null : storeCount({ shortcuts, hasMore, total, matches: view.matches })
  // With the closed stores as a group of their own ("Opens later"), the page has two groups, each headed one level under
  // the list's title (the open one by a title only a screen reader reads) and with the stores' names one under its title
  const grouped = view.later.length > 0
  const groupLevel = nameLevel
  const namesInGroup = headingUnder(groupLevel)
  const later = grouped && (
    <>
      <GroupHead>
        <GroupTitle as={groupLevel}>{t('LISTING_OPENS_LATER', 'Opens later')}</GroupTitle>
        {/* it only promises scheduling where the store list can offer it (a project with preorders off has no Schedule button) */}
        <p>{onPreorder ? t('LISTING_OPENS_LATER_DESC', '_count_ closed now · you can schedule your order').replace('_count_', view.laterCount) : `${t('LISTING_CLOSED_NOW', 'Closed now')} · ${view.laterCount}`}</p>
      </GroupHead>
      <Grid $rows={rows}>{view.later.map((business) => card(business, namesInGroup))}</Grid>
    </>
  )

  return (
    <div {...wrap}>
      {title}
      {showControls && toolbar(count, hasMore ? null : view.openCount)}
      {loaded.length === 1 && !hasMore && !isLoading && <Notice>{t('LISTING_ONE_STORE', 'This is the only store available at this address.')}</Notice>}
      {view.matches === 0
        ? failed
          ? null
          : (
          <NoMatch>
            <h3>{t('LISTING_NO_MATCH_TITLE', 'No store matches')}</h3>
            <p>{t('LISTING_NO_MATCH_DESC', 'Try fewer filters or search for another dish.')}</p>
            {filtering && <Button appearance='outline' color='neutral' onClick={clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
          </NoMatch>
            )
        : (
          <>
            {view.rows.length > 0 && (
              <>
                {grouped && <HiddenTitle as={groupLevel}>{t('OPEN_NOW', 'Open now')}</HiddenTitle>}
                <Grid $rows={rows} data-doc-section='business-list-cards'>{view.rows.map((business) => card(business, grouped ? namesInGroup : nameLevel))}</Grid>
              </>
            )}
            {later}
          </>
          )}
      <LoadMore shown={shownCount} total={total} hasMore={hasMore} loading={isLoadingMore} onLoadMore={onLoadMore} />
      {!hasMore && !isLoadingMore && loaded.length > 0 && loaded.length <= SHORT_LIST && <Tally>{t('LISTING_TALLY', 'That is everything around here.')}</Tally>}
      {hasError && problem}
    </div>
  )
}

export const GridLayout = (props) => (props.isCustomerMode ? <LegacyGrid {...props} /> : <RefinedGrid {...props} />)
