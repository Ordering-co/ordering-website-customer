import { themeValue } from '~/utils/themeTokens'

export const LISTING_LAYOUT_LIST = 'list'
export const LISTING_LAYOUT_GRID = 'grid'
export const LISTING_LAYOUT_SHOWCASE = 'showcase'

const LAYOUTS = [LISTING_LAYOUT_LIST, LISTING_LAYOUT_GRID, LISTING_LAYOUT_SHOWCASE]

// The store list's design, by `components.business_listing_page.base.layout`: `list` (compact rows to compare
// time, fee and rating), `grid` (every store as a card with its cover) or `showcase` (the featured stores show their
// dishes, the rest in a list; the default). A theme without it, or with a value this code does not know, is
// `showcase`, the schema's default: the schema's `$value` and this fallback change together. A saved `list` or
// `grid` is kept.
export const businessListingLayout = (theme) => {
  // Development only: `?listing_layout=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it (same as `?store_template=`).
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('listing_layout')
    : null
  const layout = LAYOUTS.includes(forced) ? forced : themeValue(theme, 'business_listing_page', 'base.layout')
  return LAYOUTS.includes(layout) ? layout : LISTING_LAYOUT_SHOWCASE
}

// What a store card calls open (SingleBusinessCard's `isBusinessOpen`)
const isOpen = (business) => Boolean(business?.open && business?.enabled !== false)

// The showcase's groups, each one in the API's order: `hero` the first
// featured store that is open (only with `withHero`, and only when it is not the
// only store: alone it stays in its group), taken out of the rest, then `open`
// and `later` (closed or disabled).
export const groupShowcase = (businesses, { withHero = false } = {}) => {
  const list = (businesses || []).filter(Boolean)
  const hero = (withHero && list.length > 1 && list.find((business) => business.featured && isOpen(business))) || null
  const rest = list.filter((business) => business !== hero)
  return { hero, open: rest.filter(isOpen), later: rest.filter((business) => !isOpen(business)) }
}
