import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { themeValue } from '~/utils/themeTokens'
import { DESKTOP_MIN_WIDTH } from '~ui/src/components/RenderProductsLayout/storePageTemplate'
import { LoadMore } from '../LoadMore'
import { mergeDishBusinesses } from '../useDishSearch'
import { headingUnder, isDeliveryOrder, storeCount } from '../listModel'
import { useCardVisibility } from '../cardVisibility'
import { useListState } from '../useListState'
import { SHOWCASE_CAP, SHOWCASE_PAGE, buildShowcaseView } from '../showcaseModel'
import { DISH_COUNT, useStoreDishes, withMatchedDish } from '../useStoreDishes'
import { useDishLink } from '../dishLink'
import { ListingToolbar } from '../ListingToolbar'
import { HiddenTitle, Logo, NoMatch, Notice, SrOnly, Tally } from '../ListLayout/styles'
import Skeleton from 'react-loading-skeleton'
import { Bone, GroupHead, GroupTitle, SkeletonScope } from '../cardStyles'
import { ToolbarSkeleton } from '../ListLayout/controls'
import { FeaturedCard } from './FeaturedCard'
import { StoreLine } from './StoreLine'
import { Card, CardBody, CardItem, Cards, CoverBox, DishItem, DishSkeleton, Dishes, Head, Line, LineItem, LineText, Lines, LogoBox, Note, Text, Thumb } from './styles'

// A list this short ends with a line that says there is nothing more around
const SHORT_LIST = 8
const SKELETON_ROWS = 4

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

// The shape of the page while the first stores load, the loaded one's: the featured stores as cards (a cover, the logo over
// its edge, the name and what it takes to choose, three dishes), under their title, and then the rest as rows. Two cards on a
// phone and four on a desktop, two to a row.
const ShowcaseSkeleton = ({ columns, desktop }) => (
  <SkeletonScope aria-hidden='true'>
    <GroupHead><GroupTitle as='div'><Skeleton width='6em' /></GroupTitle></GroupHead>
    <Cards>
      {[...Array(desktop ? SHOWCASE_CAP.desktop : 2).keys()].map((index) => (
        <CardItem key={index}>
          <Card $cover {...(index === 0 && { 'data-skeleton-item': '' })}>
            <CoverBox />
            <CardBody>
              <Head>
                <LogoBox $over><Logo $size='lg' /></LogoBox>
                <Text><Bone $width='60%' $tall /><Bone $width='40%' /></Text>
              </Head>
              <Dishes>
                {[...Array(DISH_COUNT).keys()].map((dish) => <DishItem key={dish}><DishSkeleton /></DishItem>)}
              </Dishes>
            </CardBody>
          </Card>
        </CardItem>
      ))}
    </Cards>
    <GroupHead><GroupTitle as='div'><Skeleton width='8em' /></GroupTitle></GroupHead>
    <Lines $columns={columns}>
      {[...Array(SKELETON_ROWS).keys()].map((index) => (
        <LineItem key={index}><Line><Thumb /><LineText><Bone $width='65%' $tall /><Bone $width='40%' /><Bone $width='55%' /></LineText></Line></LineItem>
      ))}
    </Lines>
  </SkeletonScope>
)

/**
 * The store list design `showcase` ("Featured showcase"): the featured stores show their dishes, the rest is a list.
 *
 * The block at the top has the featured stores of the first page as cards: their cover, three dishes with photo and
 * price (each a link that opens the store at that dish) and what it takes to choose them. At most three cards on a
 * phone and four on a desktop; the other featured stores stay in the list, in the API's order (nearest first), with
 * their label. A closed featured store takes a card only when there are not enough open ones, and then offers
 * Schedule. The ordinary stores are rows with a thumbnail and ask for no dishes: only the cards on screen request
 * theirs, a store at a time, once. Without featured stores the page is a clean list. With a search of three letters or
 * more the row says which dish matched and the card puts it first. A page shows 8 stores on a phone and 12 on a desktop,
 * and "Show more" reveals the next ones; with `closed_stores: last` the closed stores come last, in "Opens later". The
 * order and the shortcuts work on the stores already loaded; the types ask the API (`typeFilter`), so they cover every page.
 *
 * Props: the contract of every design of the list, see `OriginalBusinessesListing/index.js`.
 */
export const ShowcaseLayout = ({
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
  moment,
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
  const { width } = useWindowSize()
  const desktop = width >= DESKTOP_MIN_WIDTH
  const delivery = isDeliveryOrder(orderType)
  const { state, patch, clear, filtering: shortcuts } = useListState({ delivery, onActiveChange: onListStateActive })
  const selectedType = typeFilter?.selected ?? null
  const filtering = shortcuts || selectedType != null
  const clearFilters = () => {
    clear()
    if (selectedType != null) typeFilter.onSelect(null)
  }
  const [pages, setPages] = useState(1)
  const dishLink = useDishLink()

  // Another list (a new search, another order type, a shortcut or a type) starts at its first page: the pages "Show more"
  // revealed belong to the list it was pressed on
  const listKey = [searchValue || '', orderType, state.sort, selectedType, state.openOnly, state.free, state.fast, state.top].join('|')
  const [shownKey, setShownKey] = useState(listKey)
  if (shownKey !== listKey) {
    setShownKey(listKey)
    setPages(1)
  }

  const loaded = useMemo(() => mergeDishBusinesses(businesses, dishSearch?.found), [businesses, dishSearch?.found])
  const limit = pages * (desktop ? SHOWCASE_PAGE.desktop : SHOWCASE_PAGE.phone)
  const view = useMemo(
    () => buildShowcaseView({ businesses: loaded, state, delivery, closedLast, hasMore, cap: desktop ? SHOWCASE_CAP.desktop : SHOWCASE_CAP.phone, limit }),
    [loaded, state, delivery, closedLast, hasMore, desktop, limit]
  )
  // Only the cards on screen ask for their dishes
  const dishes = useStoreDishes({ ids: view.items.filter((item) => item.card).map((item) => item.business.id), orderType, moment })

  const show = useCardVisibility()
  const showBadge = !!themeValue(theme, 'business_listing_page', 'base.showcase_featured_badge')
  const columns = themeValue(theme, 'business_listing_page', 'base.rows') === 4 ? 3 : 2
  const title = <HiddenTitle as={headingLevel}>{t('ALL_BUSINESSES', 'All Businesses')}</HiddenTitle>
  const wrap = { 'data-doc-section': 'business-list-results', 'data-layout': 'showcase' }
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
        <ShowcaseSkeleton columns={columns} desktop={desktop} />
      </div>
    )
  }
  if (loaded.length === 0 && !keepControls) return <div {...wrap}>{title}{problem}</div>

  const common = { delivery, show, businessUrlTemplate, handleCustomClick: onBusinessClick, onSchedule: onPreorder, handleUpdateBusinessList, favoriteIds, setFavoriteIds }
  const featuredCard = (business, wide, nameAs) => (
    <CardItem key={business.id} $wide={wide}>
      <FeaturedCard
        {...common}
        business={business}
        wide={wide}
        nameAs={nameAs}
        showBadge={showBadge}
        dishes={dishes[business.id] && { status: dishes[business.id].status, list: withMatchedDish(dishes[business.id].dishes, dishSearch?.matches?.[business.id]) }}
        matched={dishSearch?.matches?.[business.id]}
        searchTerm={dishSearch?.term}
        dishHref={dishLink.href}
        onDish={dishLink.open}
      />
    </CardItem>
  )
  const storeLine = (business, nameAs) => (
    <LineItem key={business.id}>
      <StoreLine
        {...common}
        business={business}
        nameAs={nameAs}
        showBadge={showBadge}
        dish={dishSearch?.matches?.[business.id]}
        searchTerm={dishSearch?.term}
      />
    </LineItem>
  )
  // Cards on a desktop: two to a row, and one that is alone (or the odd one out) takes the row
  const cardsRun = (stores, nameAs) => (
    <Cards>{stores.map((business, index) => featuredCard(business, desktop && (stores.length === 1 || (stores.length % 2 === 1 && index === stores.length - 1)), nameAs))}</Cards>
  )
  const linesRun = (stores, nameAs) => (stores.length > 0 && <Lines $columns={columns}>{stores.map((business) => storeLine(business, nameAs))}</Lines>)

  // Headed groups ("Featured", "All Businesses", "Opens later") sit one level under the list's title and the stores' names
  // one under their group's title: a title is never at the level of the names it holds. With the closed stores as a group
  // of their own the open ones are a group too, headed by a title only a screen reader reads.
  const groupLevel = headingUnder(headingLevel)
  const inGroups = headingUnder(groupLevel)
  const cardItems = view.items.filter((item) => item.card).map((item) => item.business)
  const lineItems = view.items.filter((item) => !item.card).map((item) => item.business)

  const headed = view.plain && cardItems.length > 0 && lineItems.length > 0
  const grouped = view.later.length > 0
  const hiddenGroup = grouped && !headed && view.items.length > 0
  const names = headed || grouped ? inGroups : nameLevel

  let body
  if (view.plain) {
    // The default view: the block of featured stores, then the rest of the list. They are headed only when both exist.
    body = (
      <>
        {hiddenGroup && <HiddenTitle as={groupLevel}>{t('OPEN_NOW', 'Open now')}</HiddenTitle>}
        {headed && <GroupHead><GroupTitle as={groupLevel}>{t('FEATURED', 'Featured')}</GroupTitle></GroupHead>}
        {cardItems.length > 0 && cardsRun(cardItems, names)}
        {headed && view.extraFeatured > 0 && (
          <Note>{view.extraFeatured === 1 ? t('LISTING_MORE_FEATURED_ONE', '1 more featured store in the list') : withValue(t('LISTING_MORE_FEATURED_MANY', '_count_ more featured stores in the list'), 'count', view.extraFeatured)}</Note>
        )}
        {headed && <GroupHead><GroupTitle as={groupLevel}>{t('ALL_BUSINESSES', 'All Businesses')}</GroupTitle></GroupHead>}
        {linesRun(lineItems, names)}
      </>
    )
  } else {
    // Another order or a filter: every store where it puts it, in runs of cards and rows
    const runs = []
    view.items.forEach((item) => {
      const last = runs[runs.length - 1]
      if (last && last.card === item.card) last.stores.push(item.business)
      else runs.push({ card: item.card, stores: [item.business] })
    })
    body = (
      <>
        {hiddenGroup && <HiddenTitle as={groupLevel}>{t('OPEN_NOW', 'Open now')}</HiddenTitle>}
        {runs.map((run) => React.cloneElement(run.card ? cardsRun(run.stores, names) : linesRun(run.stores, names), { key: `${run.card ? 'cards' : 'lines'}-${run.stores[0].id}` }))}
      </>
    )
  }

  const later = view.later.length > 0 && (
    <>
      <GroupHead>
        <GroupTitle as={groupLevel}>{t('LISTING_OPENS_LATER', 'Opens later')}</GroupTitle>
        {/* it only promises scheduling where the store list can offer it (a project with preorders off has no Schedule button) */}
        <p>{onPreorder ? withValue(t('LISTING_OPENS_LATER_DESC', '_count_ closed now · you can schedule your order'), 'count', view.laterCount) : `${t('LISTING_CLOSED_NOW', 'Closed now')} · ${view.laterCount}`}</p>
      </GroupHead>
      {linesRun(view.later, inGroups)}
    </>
  )

  const shownCount = view.items.length + view.later.length
  // the request failed and there is nothing to list: with a type chosen the controls stay and the problem is under them,
  // with no number of stores (the last total is of another list)
  const failed = hasError && loaded.length === 0
  const count = failed ? null : storeCount({ shortcuts, hasMore, total, matches: view.matches })
  const moreAvailable = view.hidden > 0 || hasMore
  // "Show more" reveals the stores already loaded before it asks for another page
  const loadMore = () => {
    setPages((previous) => previous + 1)
    if (view.hidden === 0) onLoadMore()
  }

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
        : <>{body}{later}</>}
      <LoadMore shown={shownCount} total={total} hasMore={moreAvailable} loading={isLoadingMore} onLoadMore={loadMore} />
      {!moreAvailable && !isLoadingMore && loaded.length > 0 && loaded.length <= SHORT_LIST && <Tally>{t('LISTING_TALLY', 'That is everything around here.')}</Tally>}
      {hasError && problem}
    </div>
  )
}
