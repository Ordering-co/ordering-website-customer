import React, { useCallback, useEffect, useRef, useState } from 'react'
import { CouponControl as CouponController } from '~components/components/CouponControl'
import { useEvent } from '~components/contexts/EventContext'
import { useOrder } from '~components/contexts/OrderContext'
import { businessesOf, offerCode } from './offerFacts'

/* Apply an offer to the customer's cart from the offers page (the coupon design). It is the checkout's own machinery, not a
   second one: the submodule's `CouponControl` controller decides whether the cart can take offers (the advanced offers
   module on, a session, a cart), loads the cart's offers (`GET /carts/<uuid>/offers`, each with its `applicable` flag) and
   applies and removes one through the order context (`POST /carts/add_offer`, `/carts/remove_offer`). The checkout draws
   it as a dialog (ui/CouponControl); this page draws it in the offers themselves. */

const sameId = (a, b) => a != null && b != null && String(a) === String(b)
const sameCode = (a, b) => !!a && !!b && String(a).trim().toLowerCase() === String(b).trim().toLowerCase()

/**
 * The cart this page can act on: a page of one store takes that store's cart, anywhere else the customer's only cart. With
 * several carts it takes none (which one an offer is for is not something to guess); the page then only copies the code.
 * A pending cart (status 2, waiting to be paid in a group) is not one.
 */
export const pickCart = (carts, businessSlug) => {
  const open = Object.values(carts || {}).filter((cart) => cart?.uuid && cart?.business_id && cart?.status !== 2 && cart?.products?.length)
  if (businessSlug) {
    return open.find((cart) => String(cart.business_id) === String(businessSlug) || cart.business?.slug === businessSlug) || null
  }
  return open.length === 1 ? open[0] : null
}

// The offer is in the cart: as an offer of the cart, or as the coupon the customer typed
export const isApplied = (offer, cart) => {
  if (!cart) return false
  if ((cart.offers || []).some((applied) => sameId(applied?.id, offer?.id))) return true
  const code = offerCode(offer)
  return !!code && sameCode(typeof cart.coupon === 'object' ? cart.coupon?.coupon || cart.coupon?.code : cart.coupon, code)
}

// A code offer replaces what is applied when it cannot stack with it (as the checkout's list says "Replace")
export const replacesApplied = (offer, cart) => !offer?.stackable && Boolean(cart?.offers?.length)

/**
 * What this offer is for this cart, from the offer's own data and the cart's answer (`applicable`):
 * `other_store` (the cart is of a store the offer does not serve), `applied`, `ok`, `short` (with the `missing` amount to
 * its minimum), `not_met` (the cart does not meet it, and the data does not say why), `checking` (the cart's offers are
 * loading) or `unknown` (they did not load). Only `ok` offers can be applied.
 */
export const offerCartStatus = (offer, cartApi) => {
  const cart = cartApi?.cart
  if (!cart) return null
  const stores = businessesOf(offer)
  if (stores.length && !stores.some((business) => sameId(business.id, cart.business_id))) return { kind: 'other_store' }
  if (isApplied(offer, cart)) return { kind: 'applied' }
  const own = cartApi.offers.get(String(offer.id))
  if (own?.applicable === true) return { kind: 'ok' }
  const missing = Number(offer.minimum) - Number(cart.subtotal)
  if (Number(offer.minimum) > 0 && missing > 0) return { kind: 'short', missing }
  if (own?.applicable === false) return { kind: 'not_met' }
  return { kind: cartApi.loading ? 'checking' : 'unknown' }
}

// What the controller hands the page, as the page reads it
const CartBridge = ({ render, ...api }) => {
  const [events] = useEvent()
  const { cart, canLoadOffers, handleLoadOffers, handleOfferApplyClick, handleOfferRemoveClick, handleRemoveCouponClick, offersState } = api
  // the server's reason when the order context refuses an offer (it emits it with the offer it was for)
  const denied = useRef(null)
  const [feedback, setFeedback] = useState(null)

  useEffect(() => {
    const onDenied = (data) => { denied.current = data }
    events.on('offer_denied', onDenied)
    return () => events.off('offer_denied', onDenied)
  }, [events])

  // the offers of this cart, once per cart (the controller loads them again by itself after each apply and remove)
  useEffect(() => {
    if (canLoadOffers) handleLoadOffers()
  }, [canLoadOffers, cart?.uuid])

  const apply = useCallback(async (offer) => {
    denied.current = null
    setFeedback(null)
    // the cart's own copy of the offer says whether it stacks (`stackable`), which decides if it replaces the applied one
    const own = (offersState?.offers || []).find((item) => sameId(item.id, offer.id))
    const ok = await handleOfferApplyClick({ ...offer, ...own })
    setFeedback({ offerId: offer.id, action: 'apply', ok: Boolean(ok), reason: ok ? null : denied.current?.reason ?? null })
    return ok
  }, [handleOfferApplyClick, offersState?.offers])

  const remove = useCallback(async (offer) => {
    setFeedback(null)
    const inCart = (cart?.offers || []).some((applied) => sameId(applied?.id, offer.id))
    const ok = inCart ? await handleOfferRemoveClick(offer.id) : await handleRemoveCouponClick()
    setFeedback({ offerId: offer.id, action: 'remove', ok: Boolean(ok), reason: null })
    return ok
  }, [cart?.offers, handleOfferRemoveClick, handleRemoveCouponClick])

  if (!canLoadOffers) return render(null)
  return render({
    cart,
    loading: Boolean(offersState?.loading),
    error: offersState?.error || null,
    offers: new Map((offersState?.offers || []).map((offer) => [String(offer.id), offer])),
    applyingId: api.applyingOfferId,
    removingId: api.removingOfferId,
    feedback,
    reload: handleLoadOffers,
    apply,
    remove
  })
}

/**
 * `children(cartApi)`: `cartApi` is null when the page cannot act on a cart (no session, no cart, several carts, or the
 * store does not have the advanced offers module) and then only the code can be copied; otherwise
 * `{ cart, loading, error, offers (by id, with `applicable`), applyingId, removingId, feedback, apply(offer), remove(offer) }`.
 */
export const CartOffers = ({ businessSlug, children }) => {
  const [orderState] = useOrder()
  const cart = pickCart(orderState?.carts, businessSlug)
  // The same tree with and without a cart, so the view does not mount again when one appears or goes (it would lose its
  // filter, its store and the offer it had open). Without a cart the controller has nothing to load and hands over `null`.
  return (
    <CouponController
      businessId={cart?.business_id}
      cart={cart}
      price={cart?.total}
      UIComponent={CartBridge}
      render={children}
    />
  )
}
