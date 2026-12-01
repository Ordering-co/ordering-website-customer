import { useEffect, useMemo, useState } from 'react'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'
import { isValidOrderMoment } from '~/utils/businessTime'

dayjs.extend(utc)

// Stores by their dishes, for the three designs of the store list.
//
// What the user types in the listing's search box filters the stores by name (the list controller, on the server).
// From three letters this hook also asks the `/search` endpoint, the one the search page uses (the submodule's
// `BusinessSearchList` controller builds the same request): it answers the stores that have a dish with the term,
// each with its categories and products. The hook gives, by store id, the dish that matches (name, price, image) and
// the stores found by a dish, so the list says which dish matched and also shows the stores whose name does not.
//
// Why not the `BusinessSearchList` controller itself: it asks for the brands (`/franchises`) and the countries
// (`/countries`) as soon as it mounts, searches on its own filters and keeps its own pagination; the listing needs
// only the search, and only while someone types. The request is the controller's (same endpoint, parameters and
// headers), written with the API root of `useApi` and the session's token.
//
// When the list controller already searches `/search` (the project's `advanced_business_search_enabled`), its stores
// come with their categories and products: pass `enabled: false` and `loaded`, and the dishes are read from them
// without a second request.

export const DISH_SEARCH_MIN_LENGTH = 3
const DISH_SEARCH_DEBOUNCE_MS = 250
const DISH_SEARCH_PAGE_SIZE = 25
const MOMENT_FORMAT = 'YYYY-MM-DD HH:mm:ss'

// What is searched: the typed term, trimmed and lowercased, or '' while it is shorter than the minimum
export const dishSearchTerm = (term) => {
  const normalized = String(term ?? '').trim().toLowerCase()
  return normalized.length >= DISH_SEARCH_MIN_LENGTH ? normalized : ''
}

// The dish of a store that a term matches: its first product whose name has the term, else the first product the
// store answered (the search matches categories too: "pizza" finds the store with a "11-inch Pizzas" category).
// `null` for a store the search did not answer with products.
export const pickDish = (business, term) => {
  const wanted = dishSearchTerm(term)
  const products = (business?.categories || []).flatMap((category) => (category?.products || []).map((product) => ({ product, category })))
  if (!products.length) return null
  const { product, category } = (wanted && products.find(({ product }) => String(product?.name || '').toLowerCase().includes(wanted))) || products[0]
  const offer = product.in_offer && product.offer_price > 0 ? product.offer_price : null
  return {
    id: product.id,
    name: product.name,
    price: offer ?? product.price,
    // the price without the offer, when the dish is on offer
    regularPrice: offer ? product.price : null,
    image: product.images || product.image || null,
    slug: product.slug || null,
    categoryId: category?.id ?? product.category_id ?? null,
    categorySlug: category?.slug || null,
    businessId: business.id
  }
}

// `{ [store id]: dish }` of the stores that came with products
export const dishesByBusiness = (businesses, term) => {
  const dishes = {}
  ;(businesses || []).forEach((business) => {
    const dish = business?.id != null ? pickDish(business, term) : null
    if (dish) dishes[business.id] = dish
  })
  return dishes
}

// The stores found by a dish that the list has not loaded, after the loaded ones
export const mergeDishBusinesses = (loaded, found) => {
  const known = new Set((loaded || []).map((business) => business?.id))
  return [...(loaded || []), ...(found || []).filter((business) => business?.id != null && !known.has(business.id))]
}

// The request of the search page's controller: `/search?order_type_id=…&term=…&location=…`
export const dishSearchRequest = ({ root, term, orderType, location, moment, cityId, pageSize = DISH_SEARCH_PAGE_SIZE }) => {
  const query = new URLSearchParams()
  query.set('order_type_id', orderType)
  query.set('term', term)
  query.set('orderBy', 'distance')
  query.set('page', 1)
  query.set('page_size', pageSize)
  if (isValidOrderMoment(moment)) query.set('timestamp', dayjs.utc(moment, MOMENT_FORMAT).local().unix())
  query.set('location', JSON.stringify({ lat: location.lat, lng: location.lng }))
  if (cityId) query.set('where', JSON.stringify({ conditions: [{ attribute: 'city_id', value: cityId }], conector: 'AND' }))
  return `${root}/search?${query.toString()}`
}

const IDLE = { status: 'idle', term: '', found: [], total: 0 }

/**
 * @param {object} params
 * @param {string} params.term what the user typed
 * @param {number} params.orderType the order's type (1 delivery, 2 pickup…)
 * @param {{lat: number, lng: number}} params.location where the stores are searched from (the address, or the
 *   location of the query); without it nothing is asked
 * @param {string} [params.moment] the scheduled moment of the order ('YYYY-MM-DD HH:mm:ss' UTC)
 * @param {number} [params.cityId] the city filter of the order
 * @param {boolean} [params.enabled] false when the list already comes from `/search`
 * @param {object[]} [params.loaded] the list's stores: those with products give their dish without a request
 * @returns {{ status: 'idle'|'loading'|'ready'|'error', term: string, matches: Object<string, object>, found: object[], total: number }}
 *   `matches` the dish that matches by store id; `found` the stores `/search` answered (all of them, loaded or not:
 *   `mergeDishBusinesses` adds the missing to the list)
 */
export const useDishSearch = ({ term, orderType, location, moment, cityId, enabled = true, loaded } = {}) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const wanted = dishSearchTerm(term)
  const lat = location?.lat
  const lng = location?.lng
  const root = ordering?.root
  const appId = ordering?.appId
  const appInternalName = ordering?.appInternalName
  const [state, setState] = useState(IDLE)

  useEffect(() => {
    if (!enabled || !wanted || !root || lat == null || lng == null || !orderType) {
      setState((previous) => (previous.status === 'idle' ? previous : IDLE))
      return undefined
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      // The stores found are those of a term: a new term starts with none (the old term's stores under the new term would
      // be shown as its results); the same term asked again keeps its own while it loads
      setState((previous) => (previous.term === wanted ? { ...previous, status: 'loading' } : { status: 'loading', term: wanted, found: [], total: 0 }))
      try {
        const response = await fetch(dishSearchRequest({ root, term: wanted, orderType, location: { lat, lng }, moment, cityId }), {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            ...(token && { Authorization: `Bearer ${token}` }),
            ...(appId && { 'X-App-X': appId }),
            ...(appInternalName && { 'X-INTERNAL-PRODUCT-X': appInternalName })
          },
          signal: controller.signal
        })
        const { result, error, pagination } = await response.json()
        if (error || !Array.isArray(result)) {
          setState({ status: 'error', term: wanted, found: [], total: 0 })
          return
        }
        setState({ status: 'ready', term: wanted, found: result, total: pagination?.total ?? result.length })
      } catch (err) {
        if (err?.name === 'AbortError') return
        setState({ status: 'error', term: wanted, found: [], total: 0 })
      }
    }, DISH_SEARCH_DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [enabled, wanted, root, appId, appInternalName, token, lat, lng, orderType, moment, cityId])

  // A result of another term is not shown: the dishes are those of what is typed now
  const current = state.term === wanted && wanted ? state : IDLE
  const matches = useMemo(
    () => (wanted ? { ...dishesByBusiness(loaded, wanted), ...dishesByBusiness(current.found, wanted) } : {}),
    [wanted, loaded, current.found]
  )
  return { status: current.status, term: wanted, matches, found: current.found, total: current.total }
}
