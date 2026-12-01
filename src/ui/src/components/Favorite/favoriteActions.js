import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useEvent } from '~components/contexts/EventContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import { checkSiteUrl } from '~ui/utils'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { BusinessPreorder } from '~ui/src/components/BusinessPreorder'
import { useDishLink } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/dishLink'
import { singleStoreSlug } from '~/utils/singleStore'
import settings from '~/config'

const DEFAULT_BUSINESS_URL_TEMPLATE = '/store/:business_slug'

// Where a click on a store of the page goes: the store, as the site's `business_url_template` writes its address
export const storeRedirect = (business, template) => (
  template === DEFAULT_BUSINESS_URL_TEMPLATE || template === '/:business_slug'
    ? { page: 'business', params: { business_slug: business.slug } }
    : { page: 'business', search: `?${template.split('?')[1].replace(':business_slug', '')}${business.slug}` }
)

/**
 * What the two designs do with a favorite: open a store, open a store at a dish (`useDishLink`, the site's product address
 * template), open an order, schedule a closed store (`preorderDialog` is the window to draw once).
 */
export const useFavoriteActions = () => {
  const theme = useTheme()
  const [events] = useEvent()
  const [{ site }] = useSite()
  const dishLink = useDishLink()
  const [preorder, setPreorder] = useState(null)
  const businessUrlTemplate = checkSiteUrl(site?.business_url_template, DEFAULT_BUSINESS_URL_TEMPLATE)
  const goTo = (data) => events.emit('go_to_page', data)
  const openStore = (business) => goTo(storeRedirect(business, businessUrlTemplate))
  // the stores (a single store site has only its own)
  const explore = () => {
    const slug = singleStoreSlug(theme, settings)
    goTo(slug ? { page: 'business', params: { business_slug: slug } } : { page: 'search' })
  }
  const preorderDialog = preorder && (
    <DialogOverlay open size='xl' onClose={() => setPreorder(null)}>
      <BusinessPreorder business={preorder} handleClick={openStore} showButton />
    </DialogOverlay>
  )
  return { businessUrlTemplate, goTo, openStore, explore, openDish: dishLink.open, schedule: setPreorder, preorderDialog }
}

/**
 * After an order is asked to be repeated (the controller's `reorder`) and only when it was: its checkout when every product
 * could be put in the cart, else its store with the cart to adjust (as the page has always done). A failure stays on the
 * page, with the alert the order's context shows; nothing else leaves it.
 */
export const useReorderRedirect = ({ reorderState, favorites, goTo }) => {
  const [orderState] = useOrder()
  useEffect(() => {
    if (reorderState?.error || reorderState?.loading !== false || !reorderState?.result?.business_id) return
    const key = `businessId:${reorderState.result.business_id}`
    const cartProducts = orderState?.carts?.[key]?.products || []
    const orderProducts = favorites.find((order) => order?.id === reorderState.result.orderId)?.products
    if (cartProducts.every((product) => product.valid === true) && reorderState.result.uuid && cartProducts.length === orderProducts?.length) {
      goTo({ page: 'checkout', params: { cartUuid: reorderState.result.uuid } })
    } else {
      sessionStorage.setItem('adjust-cart-products', key)
      if (cartProducts.length !== orderProducts?.length) sessionStorage.setItem('already-removed', 'removed')
      goTo({ page: 'business', params: { store: reorderState.result.business?.slug } })
    }
  }, [reorderState])
}
