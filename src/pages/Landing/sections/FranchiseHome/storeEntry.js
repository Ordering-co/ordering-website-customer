import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import settings from '~/config'
import { useConfig } from '~components/contexts/ConfigContext'
import { useOrder } from '~components/contexts/OrderContext'
import { ORDER_TYPES, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { geocodeMapbox } from '~/utils/mapboxForwardGeocode'
import { hasValidSearchLocation } from '~/utils/searchQueryLocation'
import { franchiseSlug, isFullWebsite } from '~/utils/siteSettings'
import { singleStorePath } from '~/utils/singleStore'
import { storeSelectorHref } from '~ui/src/components/StoreSelector/storeSelection'
import { useChosenStore } from '~ui/src/components/Header/franchiseChip'
import { isPlainClick } from '../../chrome/navigate'
import { useFranchiseStores } from '../../useFranchiseStores'

/**
 * The home of a franchise (brand and my_store, implementation notes) reaches the store selector and the visitor's store ONLY
 * through this module, wired to `storeSelectorPath` builds the selector's address with
 * `storeSelectorHref` (order_type, the typed address and the point, which the selector reads), `useStoreSelector`
 * navigates there after applying the order type (and places a typed address with Mapbox when the project has a
 * token, so the selector also gets a point), `useRememberedStore` is the store saved by the selector
 * (`useChosenStore`) found among `useFranchiseStores().data`, and `storeOrderPath` is a store's own page.
 */

const TYPE_ID = { delivery: ORDER_TYPES.DELIVERY, pickup: ORDER_TYPES.PICKUP }

/**
 * The selector's address, with the order type and the point as the page reads them today (see the header).
 * @param {object} theme app theme
 * @param {object} settings src/config.js
 * @param {{ orderType?: 'delivery'|'pickup', address?: string, location?: { lat: number, lng: number }, changeStore?: boolean }} [options] `changeStore`: `change_store=1`, so a menu-first franchise shows the selector
 */
export const storeSelectorPath = (theme, settings, { orderType, address, location, changeStore } = {}) =>
  // The selector reads order_type, the address text and the point from the menu path
  storeSelectorHref(theme, settings, { type: TYPE_ID[orderType], address, location, changeStore })

/** The selector for the finder's buttons and links: its plain `href` and `open(options)`, which navigates there. */
export const useStoreSelector = () => {
  const theme = useTheme()
  const history = useHistory()
  const [{ configs }] = useConfig()
  const [, order] = useOrder()
  const href = storeSelectorPath(theme, settings)
  const open = async (options = {}) => {
    const type = TYPE_ID[options.orderType]
    // the type is set BEFORE navigating (like Home and BusinessProductsListing): the page there reads the order's type when it mounts
    if (type && orderTypesAllowedFromConfigs(configs).includes(type)) await Promise.resolve(order?.changeType?.(type)).catch(() => {})
    // a typed address is placed here (the page reads a point, not a text); with no answer it goes on with the text alone
    const placed = hasValidSearchLocation(options.location) || !options.address?.trim()
      ? options.location
      : await geocodeMapbox(options.address, { token: configs?.map_box_token?.value })
    history.push(storeSelectorPath(theme, settings, { ...options, location: placed || undefined }))
  }
  // a link to the selector: a plain click navigates inside the app, a modified one is the browser's
  const onLinkClick = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    history.push(href)
  }
  return { href, open, onLinkClick }
}

/**
 * The store the visitor remembered (implementation notes's useChosenStore), as one of the franchise's stores, or null.
 * shortcut: it is null on the server and in the hydrating render, so a returning visitor's hero swaps to their
 * store right after hydration; seed it from a cookie the Worker reads when that swap matters.
 */
export const useRememberedStore = () => {
  const chosen = useChosenStore(franchiseSlug(useTheme(), settings))
  const { data } = useFranchiseStores()
  if (!chosen || !Array.isArray(data)) return null
  return data.find((store) => String(store.id) === String(chosen.id)) || null
}

/** Where a store's "Order here" goes (the store's own page; the menu's `/order` is not a store's). */
export const storeOrderPath = (theme, site, store) => singleStorePath(site, store.slug, { fullWebsite: isFullWebsite(theme) })
