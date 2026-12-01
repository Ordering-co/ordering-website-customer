// What the showcase design (`showcase`, "Featured showcase") shows of the stores it has loaded: which featured stores
// are the cards with dishes at the top, and how the rest is paged. Pure functions: no theme, no language, no network.
import {
  SORT_RECOMMENDED,
  effectiveListState,
  filterBusinesses,
  isBusinessOpen,
  sortBusinesses
} from './listModel'

// How many featured stores get a card with dishes: three on a phone, four on a desktop. The other featured stores stay
// in the list with their label, so the first page also has ordinary stores.
export const SHOWCASE_CAP = { phone: 3, desktop: 4 }

// How many stores a page shows: eight on a phone, twelve on a desktop (the API pages by 12: the phone shows 8 of them
// and the rest after "Show more")
export const SHOWCASE_PAGE = { phone: 8, desktop: 12 }

// The cards are chosen among the first stores of the list (the API's first page), so loading more pages never adds a
// card to the top
export const SHOWCASE_POOL = 12

// Featured is the store's own boolean (`featured`, set in the dashboard)
export const isFeaturedStore = (business) => business?.featured === true

/**
 * The stores of the block of dishes: the featured ones among the first `pool` of `stores`, the open ones first and a
 * closed one only when the open ones do not fill `cap`. A disabled store cannot be entered: it is never a card.
 * `stores` is the list as the API sent it, not as the visitor ordered or filtered it: the block is the one of the default
 * view, so that ordering, filtering or searching never makes another store ask for its dishes.
 */
export const pickCards = (stores, cap, pool = SHOWCASE_POOL) => {
  const featured = stores.slice(0, pool).filter((business) => isFeaturedStore(business) && business.enabled !== false)
  return [...featured.filter(isBusinessOpen), ...featured.filter((business) => !isBusinessOpen(business))].slice(0, cap)
}

/**
 * What the showcase shows of the loaded stores.
 * - `items`: `{ business, card }` in the order they paint, `limit` of them. In the default view (recommended order,
 *   nothing filtered) the cards come first and the rest keep the API's order, nearest first; with another order or a
 *   filter every store is where that order puts it, a card or a row. The cards are always the block of the default view
 *   (`pickCards` of the stores as loaded): a filter or an order can take a card away or move it, never make another
 *   store a card.
 * - `later`: the closed stores of "Opens later" (`closed_stores: last`): they only come once everything open is shown
 *   and there is nothing more to load, or at once when no store loaded is open (the list is never only "Show more"). A
 *   closed featured store that is a card stays in `items` (it takes the block's place only because there were not enough
 *   open ones).
 * - `hidden`: the stores loaded and not shown yet (a "Show more" reveals them before asking for another page).
 * - `extraFeatured`: the featured stores that are rows, not cards.
 * - `plain`: the default view.
 */
export const buildShowcaseView = ({ businesses, state, delivery, closedLast, hasMore, cap, limit }) => {
  const effective = effectiveListState(state, delivery)
  const filtered = filterBusinesses(businesses, state, delivery)
  const sorted = effective.sort === SORT_RECOMMENDED ? filtered : sortBusinesses(filtered, effective.sort, delivery)
  const cards = pickCards(businesses, cap).filter((business) => filtered.includes(business))
  const isCard = new Set(cards)
  const plain = effective.sort === SORT_RECOMMENDED && filtered.length === businesses.length
  const ordered = plain ? [...cards, ...sorted.filter((business) => !isCard.has(business))] : sorted
  const items = ordered.map((business) => ({ business, card: isCard.has(business) }))
  const closedRow = ({ business, card }) => !card && !isBusinessOpen(business)
  const openItems = closedLast ? items.filter((item) => !closedRow(item)) : items
  const closed = closedLast ? items.filter(closedRow).map((item) => item.business) : []
  const shown = openItems.slice(0, limit)
  const hidden = openItems.length - shown.length
  // nothing open to read first: the closed stores are the list
  const anyOpen = items.some((item) => isBusinessOpen(item.business))
  return {
    items: shown,
    later: anyOpen && (hidden > 0 || hasMore) ? [] : closed,
    laterCount: closed.length,
    hidden,
    matches: filtered.length,
    openCount: filtered.filter(isBusinessOpen).length,
    cards,
    extraFeatured: shown.filter((item) => !item.card && isFeaturedStore(item.business)).length,
    plain
  }
}
