import { useEffect, useRef, useState } from 'react'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'
import { isValidOrderMoment } from '~/utils/businessTime'

dayjs.extend(utc)

// The dishes of the featured stores the showcase design shows as cards: three with a photo and a price each.
//
// They come from the store's products (`/business/{id}/products`, what `ordering.businesses(id).products()` of the SDK
// asks for the store page's menu), only for the stores that are cards (three on a phone, four on a desktop): no request
// for an ordinary store, no change in api-core. The request asks for a dozen products and, with `params`, only the
// fields a dish needs: about 3 KB each, where the store's categories with their whole menu weigh megabytes. The answer
// is kept by store while the page is open: paging or painting again asks for nothing. A store whose request failed is not
// kept as failed: the next time it is shown again (or the page is opened again) it is asked for once more.
//
// The request is the SDK's (same endpoint, parameters and headers) written with the API root of `useApi` and the
// session's token, as `useDishSearch` does for `/search`; the SDK's own request is not cancellable by `fetch`.

export const DISH_COUNT = 3
const PRODUCTS_FETCHED = 12
// The fields a dish needs. `category` brings the slug the store's address may use for the dish.
const PRODUCT_FIELDS = 'id,name,price,images,slug,category_id,category,featured,in_offer,offer_price,enabled,inventoried,quantity'
const MOMENT_FORMAT = 'YYYY-MM-DD HH:mm:ss'

// The price a customer pays: the offer's when the product is on offer
const offerPrice = (product) => (product?.in_offer && product.offer_price > 0 ? product.offer_price : null)
const priceOf = (product) => offerPrice(product) ?? product?.price

const toDish = (product) => ({
  id: product.id,
  name: product.name,
  price: priceOf(product),
  // the price without the offer, when the dish is on offer
  regularPrice: offerPrice(product) ? product.price : null,
  image: product.images || product.image || null,
  slug: product.slug || null,
  categoryId: product.category?.id ?? product.category_id ?? null,
  categorySlug: product.category?.slug || null
})

/**
 * The dishes of a card from a store's products: only products a customer can order, with a photo and a price (a
 * product that is priced by its options says 0, and 0 is no price), the featured ones first, then the menu's order.
 */
export const pickDishes = (products, { count = DISH_COUNT } = {}) => {
  const usable = (Array.isArray(products) ? products : []).filter((product) => (
    product?.name &&
    product.enabled !== false &&
    (product.images || product.image) &&
    priceOf(product) > 0 &&
    !(product.inventoried && !(product.quantity > 0))
  ))
  return [...usable.filter((product) => product.featured), ...usable.filter((product) => !product.featured)].slice(0, count).map(toDish)
}

/** The card's dishes with the one a search matched first (`dishSearch.matches[id]`), the same dish only once. */
export const withMatchedDish = (dishes, matched, count = DISH_COUNT) => {
  if (!matched) return dishes.slice(0, count)
  const same = (dish) => (matched.id != null && dish.id === matched.id) || dish.name === matched.name
  return [matched, ...dishes.filter((dish) => !same(dish))].slice(0, count)
}

// The request of a store's dishes: `/business/{id}/products?…`
export const storeDishesRequest = ({ root, businessId, orderType, moment }) => {
  const query = new URLSearchParams()
  query.set('type', orderType ?? 1)
  query.set('version', 'v2')
  query.set('page', 1)
  query.set('page_size', PRODUCTS_FETCHED)
  query.set('orderBy', 'rank')
  query.set('params', PRODUCT_FIELDS)
  if (isValidOrderMoment(moment)) query.set('timestamp', dayjs.utc(moment, MOMENT_FORMAT).local().unix())
  return `${root}/business/${businessId}/products?${query.toString()}`
}

const dishKey = (root, businessId, orderType, moment) => [root, businessId, orderType ?? 1, moment || ''].join('|')

/**
 * @param {object} params
 * @param {number[]} params.ids the stores that are cards now (only these are asked for)
 * @param {number} params.orderType the order's type (1 delivery, 2 pickup…)
 * @param {string} [params.moment] the scheduled moment of the order ('YYYY-MM-DD HH:mm:ss' UTC)
 * @returns {Object<string, { status: 'loading'|'ready'|'error', dishes: object[] }>} by store id; a store that was never
 *   asked for has no entry
 */
export const useStoreDishes = ({ ids, orderType, moment } = {}) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const root = ordering?.root
  const appId = ordering?.appId
  const appInternalName = ordering?.appInternalName
  const [results, setResults] = useState({})
  // the stores asked for (in flight or answered), and the requests in flight, to cancel them on unmount
  const asked = useRef(new Set())
  const flying = useRef(new Map())
  const idsKey = (ids || []).join(',')

  useEffect(() => {
    if (!root || !idsKey) return
    idsKey.split(',').forEach((raw) => {
      const businessId = Number(raw)
      const key = dishKey(root, businessId, orderType, moment)
      if (asked.current.has(key)) return
      asked.current.add(key)
      const controller = new AbortController()
      flying.current.set(key, controller)
      setResults((previous) => ({ ...previous, [key]: { status: 'loading', dishes: [] } }))
      const settle = (value) => {
        // an answer that failed is not remembered as asked: the card that shows it again asks again
        if (value.status === 'error') asked.current.delete(key)
        setResults((previous) => ({ ...previous, [key]: value }))
      }
      fetch(storeDishesRequest({ root, businessId, orderType, moment }), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
          ...(appId && { 'X-App-X': appId }),
          ...(appInternalName && { 'X-INTERNAL-PRODUCT-X': appInternalName })
        },
        signal: controller.signal
      })
        .then((response) => response.json())
        .then(({ result, error }) => {
          flying.current.delete(key)
          settle(error || !Array.isArray(result) ? { status: 'error', dishes: [] } : { status: 'ready', dishes: pickDishes(result) })
        })
        .catch((err) => {
          flying.current.delete(key)
          if (err?.name !== 'AbortError') settle({ status: 'error', dishes: [] })
        })
    })
  }, [root, idsKey, orderType, moment, token, appId, appInternalName])

  // Leaving the page cancels what is still in flight (and forgets it: a store whose answer never came is asked again
  // if the page comes back, as a development remount does)
  useEffect(() => () => {
    flying.current.forEach((controller, key) => {
      controller.abort()
      asked.current.delete(key)
    })
    flying.current.clear()
  }, [])

  const byId = {}
  ;(ids || []).forEach((id) => {
    const entry = results[dishKey(root, Number(id), orderType, moment)]
    if (entry) byId[id] = entry
  })
  return byId
}
