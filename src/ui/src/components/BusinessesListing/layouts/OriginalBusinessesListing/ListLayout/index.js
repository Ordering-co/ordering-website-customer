import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Choice } from '~ui/src/design-system/components/Choice'
import { Icon } from '~ui/src/design-system/components/Icon'
import { themeVisible } from '~/utils/themeVisibility'
import { LoadMore } from '../LoadMore'
import { mergeDishBusinesses } from '../useDishSearch'
import { useCardVisibility } from '../cardVisibility'
import { useListState } from '../useListState'
import {
  LISTING_PAGE_SIZE,
  SORT_CHEAPEST,
  SORT_FASTEST,
  SORT_RATING,
  SORT_RECOMMENDED,
  buildListView,
  isDeliveryOrder,
  knownTypeCounts,
  storeCount
} from '../listModel'
import { DesktopFilters, ListCount, PhoneControls, SortableHeader, ToolbarSkeleton } from './controls'
import { StoreRow } from './StoreRow'
import {
  ColumnHead,
  HiddenTitle,
  Layout,
  ListWrapper,
  Main,
  NoMatch,
  Notice,
  RowItem,
  Rows,
  SkeletonRow,
  SrOnly,
  Strip,
  CountBar,
  CountLine,
  SkeletonHead,
  Tally,
  Toolbar,
  COLUMNS_MIN_WIDTH
} from './styles'

// A list this short ends with a line that says there is nothing more around
const SHORT_LIST = 8

const SkeletonRows = () => (
  <Rows aria-hidden='true'>
    {[...Array(8).keys()].map((index) => (
      <RowItem key={index}>
        <SkeletonRow data-skeleton-item=''>
          <Skeleton height='100%' style={{ aspectRatio: '1' }} />
          <div><Skeleton width='70%' /><Skeleton width='45%' /></div>
          <div><Skeleton /><Skeleton width='70%' /></div>
        </SkeletonRow>
      </RowItem>
    ))}
  </Rows>
)

// Called as a function (not drawn as a component) so that its Layout is the one of the list: the controls the visitor is
// using (`controls`: the real ones, with a type chosen, which asks the API) keep their place, and the focus in them.
const desktopSkeleton = ({ withControls, controls, columns }) => (
  <Layout $solo={!withControls} aria-hidden={controls ? undefined : 'true'}>
    {controls || (withControls && (
      <div data-skeleton-filters=''>
        <Skeleton count={4} height='2.5em' />
        <Skeleton count={4} height='2.5em' />
        <Skeleton count={6} height='2.5em' />
      </div>
    ))}
    <Main aria-hidden='true'>
      {withControls && <CountBar><CountLine><span><Skeleton width='6em' /></span></CountLine></CountBar>}
      <SkeletonHead $columns={columns} data-skeleton-head=''>
        <span className='plain'><Skeleton width='5em' /></span>
        {columns.rating && <span><Skeleton width='4em' /></span>}
        {columns.time && <span><Skeleton width='5em' /></span>}
        {columns.fee && <span><Skeleton width='5em' /></span>}
        <span />
        <span />
      </SkeletonHead>
      <SkeletonRows />
    </Main>
  </Layout>
)

/**
 * The store list design `list` ("Comparison list"): compact cards with the logo and the time, fee and rating always in
 * the same column; on a phone the order and the shortcuts over the cards, on a desktop the same cards with sortable columns
 * and the filters in a column beside it, with how many stores each type has. The closed stores fold into a strip with
 * their opening hour (with `closedLast`) and every one that is closed offers Schedule. Order and shortcuts work on the
 * stores already loaded (the API pages by distance); the types ask the API (`typeFilter`), so they cover every page.
 * "Show more" loads the next page.
 *
 * Props: the contract of every design of the list, see `OriginalBusinessesListing/index.js`.
 */
export const ListLayout = ({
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
  extraFilters,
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
  const { width } = useWindowSize()
  const delivery = isDeliveryOrder(orderType)
  const { state, patch, clear, filtering: shortcuts } = useListState({ delivery, onActiveChange: onListStateActive })
  const selectedType = typeFilter?.selected ?? null
  const filtering = shortcuts || selectedType != null
  const clearFilters = () => {
    clear()
    if (selectedType != null) typeFilter.onSelect(null)
  }
  const [laterOpen, setLaterOpen] = useState(false)
  const wide = width >= COLUMNS_MIN_WIDTH

  const loaded = useMemo(() => mergeDishBusinesses(businesses, dishSearch?.found), [businesses, dishSearch?.found])
  const view = useMemo(
    () => buildListView({ businesses: loaded, state, delivery, closedLast, hasMore, firstPage: LISTING_PAGE_SIZE.list }),
    [loaded, state, delivery, closedLast, hasMore]
  )
  const counts = useMemo(() => knownTypeCounts(loaded, { hasMore, typeSelected: selectedType }), [loaded, hasMore, selectedType])

  const show = useCardVisibility()
  const columns = { rating: show.rating, time: show.time, fee: show.fee && delivery }
  const title = <HiddenTitle as={headingLevel}>{t('ALL_BUSINESSES', 'All Businesses')}</HiddenTitle>

  // The types ask the API: the stores are gone while another type loads (or none has it), but the way to change or undo
  // the type stays on screen, in the place it has when there are stores
  const keepControls = showControls && selectedType != null
  const typeProps = { types: typeFilter?.types, selectedType, onTypeChange: typeFilter?.onSelect }
  const phoneControls = (count, openCount) => (
    <Toolbar>
      <PhoneControls state={state} onChange={patch} delivery={delivery} chipFilters={chipFilters} {...typeProps} />
      <ListCount count={count} openCount={openCount} />
    </Toolbar>
  )
  const desktopFilters = <DesktopFilters state={state} onChange={patch} delivery={delivery} extraFilters={extraFilters} counts={counts} loadedCount={loaded.length} {...typeProps} />

  if (isLoading && loaded.length === 0) {
    const controls = keepControls ? (wide ? desktopFilters : phoneControls(null, null)) : undefined
    return (
      <ListWrapper data-doc-section='business-list-results' data-layout='list' aria-busy='true'>
        {title}
        {/* what takes the place of the controls and of the cards keeps the position they have in the list below */}
        {wide ? desktopSkeleton({ withControls: showControls, controls, columns }) : (controls || (showControls && <ToolbarSkeleton />))}
        {!wide && <SkeletonRows />}
        <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>
      </ListWrapper>
    )
  }
  if (loaded.length === 0 && !keepControls) {
    return <ListWrapper data-doc-section='business-list-results' data-layout='list'>{title}{problem}</ListWrapper>
  }

  const storeRow = (business, variant) => (
    <StoreRow
      key={business.id}
      business={business}
      variant={variant}
      nameAs={nameLevel}
      delivery={delivery}
      show={show}
      columns={columns}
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
  )

  const expanded = laterOpen || view.rows.length === 0
  const strip = view.later.length > 0 && (
    <Strip>
      <Choice
        variant='action'
        indicator={false}
        icon={<Icon name='clock' />}
        title={`${t('LISTING_CLOSED_NOW', 'Closed now')} · ${view.laterCount}`}
        secondary={t('ORDER_FOR_LATER_DESC', 'Closed right now. Schedule your order for when they open.')}
        trailing={<Icon name='chevronDown' aria-hidden='true' style={expanded ? { transform: 'rotate(180deg)' } : undefined} />}
        aria-expanded={expanded}
        aria-pressed={undefined}
        onClick={() => setLaterOpen(!expanded)}
      />
    </Strip>
  )

  const shownCount = view.rows.length + (expanded ? view.later.length : 0)
  // the request failed and there is nothing to list: with a type chosen the controls stay and the problem is under them,
  // with no number of stores (the last total is of another list)
  const failed = hasError && loaded.length === 0
  const count = failed ? null : storeCount({ shortcuts, hasMore, total, matches: view.matches })
  const footer = (
    <>
      <LoadMore shown={shownCount} total={total} hasMore={hasMore} loading={isLoadingMore} onLoadMore={onLoadMore} />
      {!hasMore && !isLoadingMore && loaded.length > 0 && loaded.length <= SHORT_LIST && <Tally>{t('LISTING_TALLY', 'That is everything around here.')}</Tally>}
      {hasError && problem}
    </>
  )
  const empty = (
    <NoMatch>
      <h3>{t('LISTING_NO_MATCH_TITLE', 'No store matches')}</h3>
      <p>{t('LISTING_NO_MATCH_DESC', 'Try fewer filters or search for another dish.')}</p>
      {filtering && <Button appearance='outline' color='neutral' onClick={clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
    </NoMatch>
  )
  const notice = loaded.length === 1 && !hasMore && !isLoading
    ? <Notice>{t('LISTING_ONE_STORE', 'This is the only store available at this address.')}</Notice>
    : null

  const rows = (
    <>
      <Rows data-doc-section='business-list-rows'>
        {view.rows.map((business) => <RowItem key={business.id}>{storeRow(business, wide ? 'columns' : 'row')}</RowItem>)}
      </Rows>
      {strip}
      {expanded && view.later.length > 0 && <Rows>{view.later.map((business) => <RowItem key={business.id}>{storeRow(business, wide ? 'columns' : 'row')}</RowItem>)}</Rows>}
    </>
  )

  if (!wide) {
    return (
      <ListWrapper data-doc-section='business-list-results' data-layout='list'>
        {title}
        {showControls && phoneControls(count, hasMore ? null : view.openCount)}
        {notice}
        {view.matches === 0 ? (failed ? null : empty) : rows}
        {footer}
      </ListWrapper>
    )
  }

  // The column that is the order of the list says it, and a second click on it goes back to the recommended
  const sortBy = (key) => patch({ sort: state.sort === key ? SORT_RECOMMENDED : key })
  const head = (
    <ColumnHead $columns={columns} data-doc-section='business-list-head'>
      <span className='plain'>{t('BUSINESS', 'Business')}</span>
      {columns.rating && <SortableHeader sortKey={SORT_RATING} active={state.sort === SORT_RATING} label={t('REVIEWS', 'Reviews')} onSort={sortBy} />}
      {columns.time && <SortableHeader sortKey={SORT_FASTEST} active={state.sort === SORT_FASTEST} label={delivery ? t('DELIVERY_TIME', 'Delivery time') : t('PICKUP_TIME', 'Pickup time')} onSort={sortBy} />}
      {columns.fee && <SortableHeader sortKey={SORT_CHEAPEST} active={state.sort === SORT_CHEAPEST} label={t('DELIVERY_FEE', 'Delivery fee')} onSort={sortBy} />}
      <span />
      <span />
    </ColumnHead>
  )
  return (
    <ListWrapper data-doc-section='business-list-results' data-layout='list'>
      {title}
      <Layout $solo={!showControls}>
        {showControls && desktopFilters}
        <Main>
          {showControls && <CountBar><ListCount count={count} openCount={hasMore ? null : view.openCount} /></CountBar>}
          {notice}
          {view.matches === 0 ? (failed ? null : empty) : <>{head}{rows}</>}
          {footer}
        </Main>
      </Layout>
    </ListWrapper>
  )
}
