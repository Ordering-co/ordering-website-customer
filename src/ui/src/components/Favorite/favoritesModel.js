import { themeHidden } from '~/utils/themeVisibility'

// The four kinds of favorite and what the submodule's `FavoriteList` controller asks the API for each. `single` is the
// name `singleStoreFavorites` knows the kind by.
export const STORES = 'stores'
export const DISHES = 'dishes'
export const ORDERS = 'orders'
export const PROFESSIONALS = 'professionals'

export const STORE_FIELDS = ['id', 'name', 'header', 'logo', 'logo_dark', 'location', 'address', 'ribbon', 'timezone', 'schedule', 'open', 'delivery_price', 'distance', 'delivery_time', 'pickup_time', 'reviews', 'featured', 'offers', 'food', 'laundry', 'alcohol', 'groceries', 'slug', 'description', 'today', 'enabled', 'disabled_reason', 'available_drivers_count', 'activated_orders', 'types']

export const SOURCES = {
  [STORES]: { favoriteURL: 'favorite_businesses', originalURL: 'business', isBusiness: true, single: 'business', propsToFetch: STORE_FIELDS },
  [DISHES]: { favoriteURL: 'favorite_products', originalURL: 'products', isProduct: true, single: 'product' },
  [ORDERS]: { favoriteURL: 'favorite_orders', originalURL: 'orders', isOrder: true, single: 'order' },
  [PROFESSIONALS]: { favoriteURL: 'favorite_users', originalURL: 'users', isProfessional: true, single: 'professional' }
}

// What each design reads a page of the API in: a page of the controller's list
export const FAVORITES_PAGE_SIZE = 20

// The kinds the theme lets the customer save (a kind whose hearts it hides has nothing to add to it) and the site has:
// the professionals are those of the appointments design. In the order of the tabs.
export const kindsOf = (theme, layout) => [
  !themeHidden(theme, 'business_card.favorite') && STORES,
  !themeHidden(theme, 'product.favorite') && DISHES,
  !themeHidden(theme, 'orders.favorite') && ORDERS,
  layout === 'appointments' && PROFESSIONALS
].filter(Boolean)

// How many favorites a kind has: the ones the API said it has while more are to come, else the ones loaded, less the ones
// the customer took off during this visit (they stay on the page, dimmed, with Undo)
export const kindCount = (data, removed) => {
  if (!data) return 0
  const gone = data.items.filter((item) => removed.has(data.kind, item.id)).length
  const total = data.hasMore && Number.isFinite(data.total) ? data.total : data.items.length
  return Math.max(total - gone, 0)
}

// The open stores first, in the API's order; the closed ones after them
export const openFirst = (stores) => [
  ...stores.filter((store) => store.open && store.enabled !== false),
  ...stores.filter((store) => !(store.open && store.enabled !== false))
]

// The stores that sell a dish (the API lists them under `businesses`), each with the dish's address data
export const dishStores = (product) => (Array.isArray(product?.businesses) ? product.businesses.filter((business) => business?.slug) : [])
export const dishOf = (product) => ({ ...product, categoryId: product?.category_id ?? product?.category?.id })

// The tabs of the classic design: the kinds with something to show, in the order of the tabs
export const TAB_ORDER = [STORES, DISHES, ORDERS, PROFESSIONALS]
// The sections of the other design: what is repeated most first
export const SECTION_ORDER = [ORDERS, STORES, PROFESSIONALS, DISHES]
