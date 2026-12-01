// What every design of the store list reads from a store, and what the list design (`list`) does with the stores it
// has loaded: filters, order and the split of open and closed. Pure functions: no theme, no language, no network.

// The order types that deliver (delivery and catering delivery). Every other one is a pickup of some kind.
const DELIVERY_ORDER_TYPES = [1, 7]
export const isDeliveryOrder = (orderType) => DELIVERY_ORDER_TYPES.includes(orderType)

// What a store card calls open (SingleBusinessCard's `isBusinessOpen`): open and not disabled
export const isBusinessOpen = (business) => Boolean(business?.open && business?.enabled !== false)

// The API's `delivery_time` / `pickup_time` ('HH:mm', also 'H:mm' and 'HH:mm:ss') in minutes; `null` when the store
// has none (missing, unreadable or 00:00: a time of nothing is no data)
export const parseTimeMinutes = (value) => {
  if (typeof value !== 'string') return null
  const [hours, minutes] = value.split(':').map((part) => parseInt(part, 10))
  const total = (Number.isFinite(hours) ? hours : 0) * 60 + (Number.isFinite(minutes) ? minutes : 0)
  return total > 0 ? total : null
}

export const businessMinutes = (business, delivery) => parseTimeMinutes(delivery ? business?.delivery_time : business?.pickup_time)

// The average rating (`reviews.total`, 0 when nobody rated) and how many ratings it comes from
export const businessRating = (business) => {
  const rating = Number(business?.reviews?.total)
  return rating > 0 ? rating : null
}
export const businessReviewCount = (business) => Number(business?.reviews?.reviews_count) || 0

// How far the store is (`distance`, in the order's distance unit: the formatting is `parseDistance`'s): `null` when the
// store has none (0 is a store next door; the card's `>= 0` test)
export const businessDistance = (business) => {
  const distance = business?.distance
  return typeof distance === 'number' && distance >= 0 ? distance : null
}

// The delivery fee: 0 is free, `null` is no data (the card's `>= 0` test)
export const businessFee = (business) => {
  const fee = business?.delivery_price
  return typeof fee === 'number' && fee >= 0 ? fee : null
}

export const businessTypes = (business) => (Array.isArray(business?.types) ? business.types.filter((type) => type?.name) : [])

// The order the list is read in
export const SORT_RECOMMENDED = 'rec'
export const SORT_FASTEST = 'fast'
export const SORT_CHEAPEST = 'cheap'
export const SORT_RATING = 'rating'
export const SORTS = [SORT_RECOMMENDED, SORT_FASTEST, SORT_CHEAPEST, SORT_RATING]

// The shortcuts that narrow the loaded stores
export const QUICK_OPEN = 'openOnly'
export const QUICK_FREE = 'free'
export const QUICK_FAST = 'fast'
export const QUICK_TOP = 'top'
export const QUICK_FILTERS = [QUICK_OPEN, QUICK_FREE, QUICK_FAST, QUICK_TOP]

// "Up to 30 min" and "4.5 or more": the thresholds of those two shortcuts
export const FAST_MAX_MINUTES = 30
export const TOP_MIN_RATING = 4.5

// (the store type is not here: it filters against the API, through the controller; `typeCounts` only counts what is loaded)
export const INITIAL_LIST_STATE = { sort: SORT_RECOMMENDED, openOnly: false, free: false, fast: false, top: false }

// Delivery fee and free delivery only exist for a delivery: a pickup reads the state without them
export const effectiveListState = (state, delivery) => ({
  ...state,
  sort: state.sort === SORT_CHEAPEST && !delivery ? SORT_RECOMMENDED : state.sort,
  free: delivery && state.free
})

export const activeFilterCount = (state, delivery) => {
  const effective = effectiveListState(state, delivery)
  return QUICK_FILTERS.filter((key) => effective[key]).length
}

// Whether the design's own controls hold anything the visitor chose: a shortcut or another order. The page keeps
// those controls on screen while this is true (a list that shrinks to three stores must not hide the way to undo it).
export const hasActiveListState = (state, delivery) => activeFilterCount(state, delivery) > 0 || effectiveListState(state, delivery).sort !== SORT_RECOMMENDED

// The stores that pass the shortcuts
export const filterBusinesses = (businesses, state, delivery) => {
  const effective = effectiveListState(state, delivery)
  return businesses.filter((business) => {
    if (effective.openOnly && !isBusinessOpen(business)) return false
    if (effective.free && businessFee(business) !== 0) return false
    if (effective.fast && !((businessMinutes(business, delivery) ?? Infinity) <= FAST_MAX_MINUTES)) return false
    if (effective.top && !((businessRating(business) ?? 0) >= TOP_MIN_RATING)) return false
    return true
  })
}

// How many stores each type has among `businesses`, as `[{ id, name, count }]` in the order each type shows up. They are
// the count of the stores loaded: a number to say only when those are every store (no more pages, no type chosen).
export const typeCounts = (businesses) => {
  const counts = new Map()
  businesses.forEach((business) => businessTypes(business).forEach((type) => {
    const known = counts.get(type.id)
    if (known) known.count += 1
    else counts.set(type.id, { id: type.id, name: type.name, count: 1 })
  }))
  return [...counts.values()]
}

// The number of stores the controls say ("27 stores"), or `null` when no true number is known. The API's total is for the
// stores the API was asked for: the page's, the search's and the type's (they all go to the API). A shortcut (open now,
// free delivery...) narrows the stores loaded only, so with more pages to come the number of what it leaves is not known,
// and the controls say none; with every store loaded it is what the shortcuts leave.
export const storeCount = ({ shortcuts, hasMore, total, matches }) => {
  if (shortcuts) return hasMore ? null : matches
  return Number.isFinite(total) && total > 0 ? Math.max(total, matches) : matches
}

// How many stores each type has, as a Map of the type's id to its count, or `null` when the number would not be true: the
// stores loaded are every store only with no more pages and no type chosen (a chosen type is a request to the API)
export const knownTypeCounts = (businesses, { hasMore, typeSelected }) => (
  hasMore || typeSelected != null ? null : new Map(typeCounts(businesses).map(({ id, count }) => [id, count]))
)

const ascending = (a, b) => (a ?? Infinity) - (b ?? Infinity)

// The order of the loaded stores. Recommended is the API's order with the featured ones first, but only the featured
// stores of `first` (a Set: the stores of the API's first page) go up: a featured store that comes with a later page
// stays below, where "Show more" put it, and does not jump over what is already read. Without `first` every featured
// store goes up. The others sort by their figure, the stores without it last, and tie on the API's order (Array.sort is
// stable).
export const sortBusinesses = (businesses, sort, delivery, first) => {
  if (sort === SORT_FASTEST) return [...businesses].sort((a, b) => ascending(businessMinutes(a, delivery), businessMinutes(b, delivery)))
  if (sort === SORT_CHEAPEST) return [...businesses].sort((a, b) => ascending(businessFee(a), businessFee(b)))
  if (sort === SORT_RATING) {
    return [...businesses].sort((a, b) => (businessRating(b) ?? 0) - (businessRating(a) ?? 0) || businessReviewCount(b) - businessReviewCount(a))
  }
  const goesUp = (business) => business.featured && (!first || first.has(business))
  return [...businesses.filter(goesUp), ...businesses.filter((business) => !goesUp(business))]
}

/**
 * What the list shows of the loaded stores.
 * - `rows`: the stores in the rows (with `closedLast`, the open ones; otherwise every one, closed ones mixed in).
 * - `later`: the closed ones of the strip. They only come once there is nothing more to load: the API orders by
 *   distance, so the closed stores of the first pages would otherwise sit above the open ones of the next. When none of
 *   the loaded stores is open there is nothing for them to sit under, and they show at once: the list is never only
 *   "Show more".
 * - `laterCount`: how many closed ones the filters leave, shown or not yet.
 * - `matches`: how many stores the filters leave.
 * `firstPage` is how many of `businesses` (in the API's order) are the first page: only their featured stores go up in
 * the recommended order.
 */
export const buildListView = ({ businesses, state, delivery, closedLast, hasMore, firstPage = Infinity }) => {
  const filtered = filterBusinesses(businesses, state, delivery)
  const first = Number.isFinite(firstPage) ? new Set(businesses.slice(0, firstPage)) : undefined
  const sorted = sortBusinesses(filtered, effectiveListState(state, delivery).sort, delivery, first)
  const open = sorted.filter(isBusinessOpen)
  const closed = sorted.filter((business) => !isBusinessOpen(business))
  if (!closedLast) return { rows: sorted, later: [], laterCount: 0, matches: sorted.length, openCount: open.length }
  return { rows: open, later: hasMore && open.length > 0 ? [] : closed, laterCount: closed.length, matches: sorted.length, openCount: open.length }
}

// Whole minutes as the list writes them: '25 min', '2 h', '1 h 15 min'
export const formatMinutes = (minutes, { min, hour }) => {
  if (minutes < 60) return `${minutes} ${min}`
  const rest = minutes % 60
  return rest ? `${Math.floor(minutes / 60)} ${hour} ${rest} ${min}` : `${Math.floor(minutes / 60)} ${hour}`
}

// A rating as one decimal, cut and not rounded (4.96 is 4.9, not 5.0)
export const formatRating = (rating) => (Math.floor(rating * 10) / 10).toFixed(1)

// The search box and the filters hide for a list this short: three stores or fewer in all, when nobody is searching
// or filtering (whoever is filtering keeps the box). `total` is the API's count (the loaded stores while it is unknown).
export const FEW_STORES = 3
export const hasFewStores = ({ total, loaded, searching, filtering }) => {
  if (searching || filtering) return false
  const count = Number.isFinite(total) ? total : loaded
  return count > 0 && count <= FEW_STORES
}

// The page size of each design (`paginationSettings.pageSize`): the list reads many short rows, the grid and the
// showcase heavier cards. The call center keeps its own.
export const LISTING_PAGE_SIZE = { list: 20, grid: 12, showcase: 12 }
export const CUSTOMER_MODE_PAGE_SIZE = 25
// The heading level under another one (a title's groups, a group's store names); a heading never goes past h4
export const headingUnder = (level) => ({ h1: 'h2', h2: 'h3' })[level] || 'h4'

export const listingPageSize = (layout, { isCustomerMode } = {}) => (isCustomerMode ? CUSTOMER_MODE_PAGE_SIZE : (LISTING_PAGE_SIZE[layout] ?? LISTING_PAGE_SIZE.list))
