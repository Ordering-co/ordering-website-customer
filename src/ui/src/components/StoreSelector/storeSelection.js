// What the franchise's store selector decides, apart from the screen : which stores are shown and in what
// order, who is assigned, when the visitor goes straight to a menu, and which notices apply. Pure: no React, no clock
// of its own (`now` is passed), so every rule has a test.
import { storeStatus } from '~/pages/Landing/sections/Locations/status'
import { cartItemsCount } from '~/utils/cartItemsCount'
import { cityOf } from '~ui/src/components/HomeNearby/nearbyStores'
import { formatSearchQueryLocation } from '~/utils/searchQueryLocation'
import { CHANGE_STORE_PARAM } from '~/utils/franchiseStore'
import { menuPath } from '~/utils/siteSettings'

const EARTH_KM = 6371
const rad = (degrees) => (degrees * Math.PI) / 180

/** `{ lat, lng }` as numbers, or null when it is not a usable point. */
export const pointOf = (location) => {
  const lat = Number(location?.lat)
  const lng = Number(location?.lng)
  return location && location.lat != null && location.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) ? { lat, lng } : null
}

/** The great-circle distance in km between two points (haversine), or null when one is not a point. The API's distance is in km too, so `parseDistance` formats it. */
export const distanceKm = (from, to) => {
  const a = pointOf(from)
  const b = pointOf(to)
  if (!a || !b) return null
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

/** A store takes orders online unless the API says `online_ordering: false` (a store that predates the field has it on). */
export const isOnline = (store) => ![false, 0, '0'].includes(store?.online_ordering)

/** The store's phone as text, '' when it has none. */
export const phoneOf = (store) => String(store?.phone ?? '').trim()

/** The `tel:` link of the store's phone, or null without one. */
export const telHref = (store) => {
  const digits = phoneOf(store).replace(/[^\d+]/g, '')
  return digits.replace(/\D/g, '') ? `tel:${digits}` : null
}

/** Open now by the store's schedule in its own zone; a store with no schedule is open unless the API says it is paused. */
export const isOpenNow = (store, now) => {
  const status = storeStatus(store, now)
  return status ? status.open : store?.open !== false
}

/** The stores with what the selector sorts and filters by: `distance` (km from `point`, null without one), `isOpen`, `online`. */
export const annotate = (stores, point, now) => (Array.isArray(stores) ? stores : []).map((store) => ({
  ...store,
  distance: distanceKm(point, store?.location),
  isOpen: isOpenNow(store, now),
  online: isOnline(store)
}))

const byName = (a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''))

/** Nearest first; a store with no distance goes last. */
export const byDistance = (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || byName(a, b)

/** The pickup order: the open ones first, each group by distance. */
export const sortStores = (stores) => [...stores].sort((a, b) => Number(b.isOpen) - Number(a.isOpen) || byDistance(a, b))

/** The order of a list with no point to measure from: by city (a store without one last), then by name. */
export const sortByCity = (stores) => [...stores].sort((a, b) => {
  const [cityA, cityB] = [cityOf(a), cityOf(b)]
  if (!cityA !== !cityB) return cityA ? -1 : 1
  return String(cityA ?? '').localeCompare(String(cityB ?? '')) || byName(a, b)
})

/**
 * What the selector does with the stores of a franchise.
 *
 * - `stores`: annotated (`annotate`);
 * - `delivery`: the order type is a delivery one;
 * - `deliverIds`: a Set of the ids (text) the project says deliver to the order's address; null when it is not known
 *   (no exact address, or not asked) and then nothing is assumed about who delivers;
 * - `changeStore`: the page was opened as "Change store" (`?change_store=1`): it never skips itself;
 * - `pickup`: the site allows a pickup type; without one, a delivery that does not reach a store has nothing to offer
 *   there (no `secondary`, no `nearestPickup`).
 *
 * Returns `{ ordered, primary, secondary, direct, assigned, nearest, nearestOpenOnly, alternative, highlightId,
 * noDelivery, phoneCoverage, nearestPickup, needsAddress, allClosed }`:
 * - `direct`: the store to enter without showing a selector (the franchise's only store, or the only one that delivers);
 * - `primary` / `secondary`: the stores listed first and, after them, the ones that are only for pickup (Delivery with
 *   several stores delivering); `assigned`: the store a design that assigns one (`nearest`, `steps`) puts forward;
 * - `nearest`: the first store of `primary`, which may be phone-only; then `alternative` is the nearest one that takes
 *   orders online (`assigned` is always one that does); `nearestOpenOnly`: `nearest` is open but the closest by distance is closed now.
 *   The rule with closed stores: among the ones that deliver, the nearest OPEN one is put forward (`primary` lists the open
 *   ones first, each group by distance); when none is open, the nearest one, which then offers "Schedule for later";
 * - `phoneCoverage`: Delivery with an address that only phone-only stores reach: they are listed (with "Call"), none takes the order online;
 * - `noDelivery`: Delivery with an address and nobody delivers; `nearestPickup` the nearest store to pick up from;
 * - `highlightId`: with `changeStore`, the only store that delivers (kept on screen instead of skipped);
 * - `needsAddress`: Delivery without an address yet (every store is listed, none is known to deliver);
 * - `allClosed`: every store of `primary` is closed now.
 */
export const assign = ({ stores, delivery = false, deliverIds = null, changeStore = false, pickup = true }) => {
  const ordered = sortStores(stores)
  const online = ordered.filter((store) => store.online)
  const result = {
    ordered,
    primary: ordered,
    secondary: [],
    direct: null,
    assigned: null,
    nearest: null,
    nearestOpenOnly: false,
    alternative: null,
    highlightId: null,
    noDelivery: false,
    phoneCoverage: false,
    nearestPickup: null,
    needsAddress: delivery && !deliverIds,
    allClosed: false
  }

  if (delivery && deliverIds) {
    // the stores the project says reach the address, the ones that take phone orders only too (they are listed, with "Call")
    const delivering = ordered.filter((store) => deliverIds.has(String(store.id)))
    if (!delivering.length) {
      result.noDelivery = true
      result.primary = []
      result.nearestPickup = pickup ? [...online].sort(byDistance)[0] || null : null
    } else {
      result.primary = delivering
      result.secondary = pickup ? ordered.filter((store) => !delivering.includes(store)) : []
      result.phoneCoverage = !delivering.some((store) => store.online)
      // a store that takes no online orders is never entered by itself
      if (delivering.length === 1 && delivering[0].online && !changeStore) result.direct = delivering[0]
      if (delivering.length === 1 && delivering[0].online && changeStore) result.highlightId = delivering[0].id
    }
  }

  result.nearest = result.primary[0] || null
  result.assigned = result.nearest?.online ? result.nearest : result.primary.find((store) => store.online) || null
  result.alternative = result.nearest && !result.nearest.online ? result.assigned : null
  // `nearest` is the first open one (open stores sort first): when the closest by distance is closed, the text says "open"
  const closest = [...result.primary].sort(byDistance)[0]
  result.nearestOpenOnly = !!(result.nearest?.isOpen && closest && closest.id !== result.nearest.id && closest.distance != null && !closest.isOpen)
  result.allClosed = result.primary.length > 0 && result.primary.every((store) => !store.isOpen)
  // a franchise of one store has nothing to choose: its menu (whatever the order type or `change_store`)
  if (ordered.length === 1 && online.length === 1) result.direct = online[0]
  return result
}

const fold = (text) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether the store's name, address or city contains `query` (without caring for case or accents); an empty query matches all. */
export const matchesQuery = (store, query) => {
  const wanted = fold(query).trim()
  return !wanted || [store?.name, store?.address, cityOf(store)].some((field) => fold(field).includes(wanted))
}

/** The stores that match the search text, the city (exact name) and "open now". */
export const filterStores = (stores, { query = '', city = '', openNow = false } = {}) => stores
  .filter((store) => matchesQuery(store, query) && (!city || cityOf(store) === city) && (!openNow || store.isOpen))

/** The cities of the stores, once each and sorted. */
export const citiesOf = (stores) => [...new Set(stores.map(cityOf).filter(Boolean))].sort((a, b) => a.localeCompare(b))

/** The soonest opening among the stores (a closed store with a schedule): `{ store, instant, dayOffset }`, or null when none says when it opens. */
export const nextOpening = (stores, now) => stores.reduce((soonest, store) => {
  const status = storeStatus(store, now)
  const opens = status && !status.open ? status.opens : null
  return opens && (!soonest || opens.instant.valueOf() < soonest.instant.valueOf()) ? { store, instant: opens.instant, dayOffset: opens.dayOffset } : soonest
}, null)

const timeOf = (cart) => Date.parse(cart?.updated_at || cart?.created_at || '') || 0

/**
 * The cart that makes choosing `target` a change of store: one with products from ANOTHER store of the franchise.
 * `carts` is the order's (`orderState.carts`, one per store keyed `businessId:<id>`, each with `business_id`, `products`
 * and `updated_at`). With several, the cart of the CURRENT store: the one remembered (`currentId`, `readChosenStore`) when
 * it has products, else the most recently updated. Returns `{ cart, store, items }` (`store` is the franchise store of that cart) or null.
 */
export const cartConflict = ({ carts, stores, target, currentId = null }) => {
  const ids = new Set(stores.map((store) => String(store.id)))
  const others = Object.values(carts || {}).filter((entry) => entry?.products?.length > 0 && entry.business_id != null && String(entry.business_id) !== String(target?.id) && ids.has(String(entry.business_id)))
  const cart = others.find((entry) => currentId != null && String(entry.business_id) === String(currentId)) || others.reduce((latest, entry) => (!latest || timeOf(entry) > timeOf(latest) ? entry : latest), null)
  if (!cart) return null
  return { cart, store: stores.find((store) => String(store.id) === String(cart.business_id)), items: cartItemsCount([cart]) }
}

/**
 * The link that opens the selector with what the visitor already said (the franchise home's form): the menu's path
 * (`/order` on a Full Website, `/` else) with `order_type` (a number), `address` (text) and `lat`/`lng` (only a real
 * point). What is empty is left out; with nothing, the bare path. The selector reads it (`useStoreSelector`) and never
 * saves it as the order's address. `theme`, `settings` as `menuPath` takes them.
 */
export const storeSelectorHref = (theme, settings, { type, address, location, changeStore } = {}) => {
  const params = new URLSearchParams()
  // "Change store": the selector is shown (a menu-first franchise's /order is its menu unless it is asked this way)
  if (changeStore) params.set(CHANGE_STORE_PARAM, '1')
  if (Number.isInteger(Number(type)) && Number(type) > 0) params.set('order_type', String(Number(type)))
  const text = String(address ?? '').trim()
  if (text) params.set('address', text)
  const point = formatSearchQueryLocation(location)
  if (point) {
    params.set('lat', String(point.lat))
    params.set('lng', String(point.lng))
  }
  const query = params.toString()
  return `${menuPath(theme, settings)}${query ? `?${query}` : ''}`
}
