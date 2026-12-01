import { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { entityLogo, getSiteName, themeModeLogo } from '~/utils/siteBranding'
import { safeReturnPath } from './authAccess'

const SITE_ORIGIN = 'https://site.invalid'
const CHECKOUT_PATH = /^\/(multi-)?checkout(\/|$)/

// The slug of the store a path or its `?store=` points at (`/store/<slug>`, the only shapes that name a store by themselves)
const storeSlugOf = (url) => {
  const [, first, second] = url.pathname.split('/')
  if (first === 'store' && second) {
    try { return decodeURIComponent(second) } catch { return second }
  }
  return url.searchParams.get('store') || null
}

const cartLine = (product) => ({
  id: product.id ?? `${product.code}-${product.name}`,
  name: product.name,
  quantity: product.quantity ?? 1,
  image: typeof product.images === 'string' ? product.images : null
})

/**
 * What the customer comes from, read from `volver` and the order: the checkout is the cart of the order context; a
 * store or a product is that store (the one of a cart, or fetched by its slug); anything else, or nothing, is the
 * site. `{ kind: 'brand' | 'store', name, logo, logoPlate, cover, cart: { count, total, items } | null }`.
 */
export const useReturnContext = (volver) => {
  const theme = useTheme()
  const [{ site }] = useSite()
  const [ordering] = useApi()
  const [orderState] = useOrder()
  const [{ parsePrice: priceOf }] = useUtils()
  const parsePrice = (value) => (priceOf ? priceOf(value) : String(value))
  const [fetched, setFetched] = useState(null)

  const url = new URL(safeReturnPath(volver), SITE_ORIGIN)
  const carts = Object.values(orderState?.carts ?? {}).filter((cart) => cart?.products?.length)
  const slug = storeSlugOf(url)
  const segments = url.pathname.split('/').filter(Boolean)
  const checkoutUuid = CHECKOUT_PATH.test(url.pathname) ? segments[1] : null
  const cart = CHECKOUT_PATH.test(url.pathname)
    ? (carts.find((item) => checkoutUuid && item.uuid === checkoutUuid) || carts[0] || null)
    : carts.find((item) => item.business?.slug && (item.business.slug === slug || segments.includes(item.business.slug))) || null
  const business = cart?.business || null

  // A store without a cart is fetched once by its slug; any failure leaves the site as the context
  useEffect(() => {
    if (!slug || business) return undefined
    let alive = true
    ordering.businesses(slug).select(['name', 'slug', 'logo', 'logo_dark', 'header']).get()
      .then(({ content: { result, error } }) => { if (alive && !error && result?.name) setFetched(result) })
      .catch(() => {})
    return () => { alive = false }
  }, [slug, !!business])

  const store = business || fetched
  const brandLogo = themeModeLogo(theme, 'logotype')
  const storeLogo = store && entityLogo(theme, store)
  const checkoutCart = CHECKOUT_PATH.test(url.pathname) ? cart : null
  return {
    kind: store ? 'store' : 'brand',
    name: store?.name || getSiteName({ theme, site }),
    logo: store ? storeLogo.src || null : brandLogo.src || null,
    // a logo without a version for the surface (dark mode; or the store's dark-only one on light): on a plate (logoPlateCss)
    logoPlate: store ? storeLogo.plate : brandLogo.plate,
    cover: store?.header || null,
    cart: checkoutCart
      ? {
          count: checkoutCart.products.reduce((sum, product) => sum + (product.quantity ?? 1), 0),
          total: parsePrice(checkoutCart.total >= 0 ? checkoutCart.total : 0),
          items: checkoutCart.products.map((product) => ({ ...cartLine(product), price: parsePrice(product.total ?? product.price ?? 0) }))
        }
      : null
  }
}
