// What the search page does with the stores the controller loaded (`BusinessSearchList` of the submodule): the dishes
// they came with, the suggestions of a few letters, the shortcuts and the order. Pure functions: no theme, no language,
// no network.
import {
  businessDistance,
  businessTypes,
  filterBusinesses,
  isBusinessOpen,
  SORT_FASTEST,
  SORT_RECOMMENDED,
  sortBusinesses
} from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/listModel'

// Suggestions from the first letter, the whole search (the API) from the third: the controller's own minimum
export const SUGGEST_MIN_LENGTH = 1
export const RESULTS_MIN_LENGTH = 3
export const RECENTS_MAX = 5
// A distance the API answers in kilometres (`parseDistance` converts it): a store farther than this is not "around here"
// (the project of the proposal has stores at 353 and 501 miles), so it says no distance. 100 miles.
export const CREDIBLE_DISTANCE_KM = 161

// The shortcuts and orders of the page
export const SORT_NEAR = 'near'
export const SORT_PRICE = 'price'
export const SORT_KEYS = { rec: SORT_RECOMMENDED, fast: SORT_FASTEST, near: SORT_NEAR, price: SORT_PRICE }
export const INITIAL_QUICK = { open: false, free: false }

// A text with its `_key_` placeholder filled. The value goes in as a function's result: a `$$` of a price level would be a
// single `$` as a replacement string.
export const withValue = (text, key, value) => text.replace(`_${key}_`, () => value)

// A CSS `url()` of an address the API gave: a quote, a backslash or a line break would end the string (and let the rest be
// read as CSS), so they go as their % codes
export const cssUrl = (address) => `url("${String(address).replace(/["\\\n\r]/g, (char) => encodeURIComponent(char))}")`

// "Café" and "cafe" are the same word, and "Pizza" the same as "pizza "
const strip = (value) => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const normalize = (value) => strip(value).trim()

/**
 * The text split in the parts that match `term` (without caring for case or accents) and those that do not:
 * `[{ text, match }]`. The first match only.
 */
export const markParts = (text, term) => {
  const value = String(text ?? '')
  const wanted = normalize(term)
  if (!wanted) return [{ text: value, match: false }]
  // each letter of the text is normalized alone so that positions stay those of the text ("é" is one letter)
  let flat = ''
  const origin = []
  for (let index = 0; index < value.length; index++) {
    const letter = strip(value[index])
    for (let part = 0; part < letter.length; part++) {
      flat += letter[part]
      origin.push(index)
    }
  }
  const at = flat.indexOf(wanted)
  if (at < 0) return [{ text: value, match: false }]
  const from = origin[at]
  const to = origin[at + wanted.length - 1] + 1
  return [
    { text: value.slice(0, from), match: false },
    { text: value.slice(from, to), match: true },
    { text: value.slice(to), match: false }
  ].filter((part) => part.text)
}

// A distance worth saying: the store's own, when it is a number and not absurd
export const credibleDistance = (business) => {
  const distance = businessDistance(business)
  return distance !== null && distance <= CREDIBLE_DISTANCE_KM ? distance : null
}

/**
 * One product of a store as the page uses it. `price` is the one the customer pays (the offer's), `regularPrice` the
 * one without the offer; no price at all (a product with none, or 0) is `null`: nothing is painted for it.
 */
export const dishOf = (product, category, business) => {
  const offer = product.in_offer && product.offer_price > 0 ? product.offer_price : null
  const price = offer ?? product.price
  return {
    id: product.id,
    name: product.name,
    price: price > 0 ? price : null,
    regularPrice: offer ? product.price : null,
    image: product.images || product.image || null,
    slug: product.slug || null,
    categoryId: category?.id ?? product.category_id ?? null,
    categorySlug: category?.slug || null,
    businessId: business.id,
    favorite: !!product.favorite,
    soldOut: !!(product.inventoried && !product.quantity)
  }
}

// Every product the API answered for a store (`categories[].products[]`: only with a search of three letters)
export const productsOf = (business) => (business?.categories || []).flatMap((category) => (category?.products || []).map((product) => dishOf(product, category, business)))

export const dishMatches = (dish, term) => !!term && normalize(dish.name).includes(term)

/**
 * The stores as the results read them: `{ business, direct, menu }`. `direct` are the products whose name has the
 * term (what counts as a dish of the search); a store that matched by its name or its type and has none shows three
 * of its menu instead (`menu`), never counted as dishes.
 */
export const searchEntries = (businesses, term) => (businesses || []).map((business) => {
  const all = productsOf(business)
  const direct = all.filter((dish) => dishMatches(dish, term))
  return { business, direct, menu: direct.length ? [] : all.slice(0, 3) }
})

const ascending = (a, b) => (a ?? Infinity) - (b ?? Infinity)

// The order of the stores: the API's (by distance), or the featured ones first, or the fastest first
const sortStores = (businesses, sort, delivery) => {
  if (sort === 'fast') return sortBusinesses(businesses, SORT_FASTEST, delivery)
  if (sort === 'rec') return sortBusinesses(businesses, SORT_RECOMMENDED, delivery)
  return [...businesses]
}

/**
 * What the results show of the stores loaded: the shortcuts (open now, free delivery) narrow them, the order sorts them
 * and the closed ones go after the open ones.
 * `{ entries, open, closed, dishes, dishCount }`: `dishes` are `{ business, dish }` of the open stores (the API gives no
 * products of a closed one), by price with `sort: 'price'`.
 */
export const buildSearchView = ({ businesses, term, quick, sort, delivery }) => {
  const narrowed = filterBusinesses(businesses || [], { openOnly: !!quick?.open, free: !!quick?.free, fast: false, top: false }, delivery)
  const ordered = sortStores(narrowed, sort, delivery)
  const entries = searchEntries(ordered, term)
  const open = entries.filter((entry) => isBusinessOpen(entry.business))
  const closed = entries.filter((entry) => !isBusinessOpen(entry.business))
  const dishes = open.flatMap((entry) => entry.direct.map((dish) => ({ business: entry.business, dish })))
  if (sort === SORT_PRICE) dishes.sort((a, b) => ascending(a.dish.price, b.dish.price))
  return { entries: [...open, ...closed], open, closed, dishes, dishCount: dishes.length }
}

// The one open store that the term names ("subway"): its card goes first, with its dishes
export const namedStore = (entries, term) => {
  if (!term) return null
  const named = entries.filter((entry) => normalize(entry.business.name).includes(term))
  return named.length === 1 && isBusinessOpen(named[0].business) ? named[0] : null
}

/**
 * What a few letters suggest, from what is loaded: stores by name (the ones that start with it first), dishes of the
 * stores that came with their products, and store types. `[{ kind, ... }]` in the order the panel reads them.
 */
export const suggestionsFor = ({ term, businesses, types }) => {
  const wanted = normalize(term)
  if (!wanted) return []
  const stores = (businesses || [])
    .filter((business) => normalize(business.name).includes(wanted))
    .sort((a, b) => Number(normalize(b.name).startsWith(wanted)) - Number(normalize(a.name).startsWith(wanted)))
    .slice(0, 3)
    .map((business) => ({ kind: 'store', business }))
  const dishes = (businesses || [])
    .flatMap((business) => productsOf(business).filter((dish) => dishMatches(dish, wanted)).map((dish) => ({ kind: 'dish', business, dish })))
    .slice(0, 4)
  const kinds = (types || [])
    .filter((type) => type?.name && normalize(type.name).includes(wanted))
    .slice(0, 3)
    .map((type) => ({ kind: 'type', type }))
  return [...stores, ...dishes, ...kinds]
}

// The types of the loaded stores that the API did not list (a store's own `types`), by how many stores have them
export const popularTypes = (types, businesses, limit = 6) => {
  const counts = new Map()
  ;(businesses || []).forEach((business) => businessTypes(business).forEach((type) => counts.set(type.id, (counts.get(type.id) || 0) + 1)))
  return [...(types || [])]
    .filter((type) => type?.id != null && type.enabled !== false)
    .sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0))
    .slice(0, limit)
}

// A filter the server holds that is set (the API's `default` and empty values mean none)
export const isSet = (value) => !(value === null || value === undefined || value === '' || value === 'default' || (Array.isArray(value) && value.length === 0))

// The server filters of "More filters": brands, and the fee, time and distance maximums
export const moreFilterCount = (filters) => (filters?.franchise_ids?.length || 0) + ['max_delivery_price', 'max_eta', 'max_distance'].filter((key) => isSet(filters?.[key])).length

export const hasAnyFilter = (filters, quick) => !!(quick?.open || quick?.free || isSet(filters?.price_level) || filters?.business_types?.length || moreFilterCount(filters))
