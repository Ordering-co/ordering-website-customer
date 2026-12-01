import React, { useEffect, useState } from 'react'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Confirm } from '~ui/src/components/Confirm'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { ReviewOrder } from '~ui/src/components/ReviewOrder'
import { ReviewProduct } from '~ui/src/components/ReviewProduct'
import { ReviewDriver } from '~ui/src/components/ReviewDriver'
import { isInsideOverlay } from '~/utils/overlay'
import { orderKey } from './ordersModel'
import { ReviewWrapper } from '../VerticalOrdersLayout/styles'

/* What the orders page does with an order, once for its two designs (the refined cards and "Now and history"): open
   it, order it again, review it. The logic is the SDK's (OrderList's `handleReorder`, `handleRemoveCart`, the review
   components); here only the steps the customer goes through. */

/** Opens the order: its page (a group order's own page when it has several stores). */
export const openOrderPage = (order, onRedirectPage) => {
  window.sessionStorage.setItem('order-redirect', true)
  if (order?.cart_group_id) onRedirectPage({ page: 'multi_orders', params: { orderId: order.cart_group_id } })
  else onRedirectPage({ page: 'order_detail', params: { orderId: order.uuid } })
}

/**
 * Order again: when the cart already has products of the store, asks first (Accept clears the cart and orders again;
 * Cancel or close orders again over what the cart has, as the order card always did). Render `dialog` once.
 */
export const useReorder = ({ handleReorder, handleRemoveCart }) => {
  const [, t] = useLanguage()
  const [{ carts }] = useOrder()
  const [pending, setPending] = useState(null)

  const hasCartOfStore = (order) => [].concat(order?.business_id).some((id) => carts?.[`businessId:${id}`]?.products?.length > 0)
  const reorder = (order) => (hasCartOfStore(order) ? setPending(order) : handleReorder(order.id))
  const keepCart = () => {
    const order = pending
    setPending(null)
    if (order) handleReorder(order.id)
  }
  const clearCart = () => {
    const order = pending
    setPending(null)
    if (order) handleRemoveCart(order)
  }

  const dialog = (
    <Confirm
      title={t('ORDER', 'Order')}
      content={t('QUESTION_DELETE_PRODUCTS_FROM_CART', 'Are you sure that you want to delete all products from cart?')}
      acceptText={t('ACCEPT', 'Accept')}
      open={!!pending}
      onClose={keepCart}
      onCancel={keepCart}
      onAccept={clearCart}
      closeOnBackdrop={false}
    />
  )
  return { reorder, dialog }
}

/**
 * Where the SDK's reorder ends: the checkout when the cart is whole, the store when something is missing (the cart
 * is adjusted there). An error sends to the store on the next click outside a window.
 */
export const useReorderRedirect = ({ reorderState, orders, onRedirectPage }) => {
  const [{ carts }] = useOrder()
  useEffect(() => {
    if (!reorderState) return undefined
    const result = reorderState.result
    if (reorderState.error) {
      const closeOrderModal = (event) => {
        if (isInsideOverlay(event.target)) return
        if (result?.business?.slug) {
          sessionStorage.setItem('adjust-cart-products', `businessId:${result.business_id}`)
          onRedirectPage && onRedirectPage({ page: 'business', params: { store: result.business.slug } })
        }
      }
      window.addEventListener('click', closeOrderModal)
      return () => window.removeEventListener('click', closeOrderModal)
    }
    if (reorderState.loading === false && result?.business_id) {
      const businessId = `businessId:${result.business_id}`
      const cartProducts = carts?.[businessId]?.products ?? []
      const available = cartProducts.every((product) => product.valid === true)
      // `[].concat(...)[0]`: a group order's `id` is a list, but only an order with a numeric id (one store) is offered Reorder, so the reordered one has just that id
      const orderProducts = orders.find((order) => [].concat(order?.id)[0] === result.orderId)?.products
      if (available && result.uuid && cartProducts.length === orderProducts?.length) {
        onRedirectPage && onRedirectPage({ page: 'checkout', params: { cartUuid: result.uuid } })
      } else {
        sessionStorage.setItem('adjust-cart-products', businessId)
        if (cartProducts.length !== orderProducts?.length) sessionStorage.setItem('already-removed', 'removed')
        onRedirectPage && onRedirectPage({ page: 'business', params: { store: result.business?.slug } })
      }
    }
  }, [reorderState])
}

/**
 * The review of an order: its steps one after the other in a window (the order, its products and, when it had one, its
 * driver). `open(order)` starts them; render `dialog` once; `pending(order)` says whether the order still has something
 * to review (what the customer already sent counts at once, before the list is read again).
 *
 * - `handleUpdateOrderList` marks the order as reviewed in the list when its first step is sent.
 * - `onRefresh` reads the list again when the window ends or is closed: the API is the one that says `user_review` of
 *   the driver, and it was what the card's "Review" waited for.
 *
 * The steps sent are remembered by order, so reopening it does not ask again for what was already reviewed.
 */
export const useOrderReview = ({ handleUpdateOrderList, onRefresh }) => {
  const [, t] = useLanguage()
  const [review, setReview] = useState(null)
  const [sent, setSent] = useState({})

  const sentOf = (order) => sent[orderKey(order)] ?? {}
  const mark = (order, step) => setSent((current) => ({ ...current, [orderKey(order)]: { ...current[orderKey(order)], [step]: true } }))
  const stepsOf = (order) => {
    const done = sentOf(order)
    return [
      !order?.review && !done.order && 'order',
      !done.product && 'product',
      order?.driver && !order?.user_review && !done.driver && 'driver'
    ].filter(Boolean)
  }
  const pending = (order) => !!order && ((!order.review && !sentOf(order).order) || (!!order.driver && !order.user_review && !sentOf(order).driver))

  const open = (order) => {
    const steps = stepsOf(order)
    if (steps.length) setReview({ order, steps, index: 0 })
  }
  const close = () => {
    setReview(null)
    onRefresh && onRefresh()
  }
  const next = () => (review && review.index + 1 < review.steps.length ? setReview({ ...review, index: review.index + 1 }) : close())
  const step = review?.steps[review.index]
  const title = { order: t('REVIEW_ORDER', 'Review order'), product: t('REVIEW_PRODUCT', 'Review Product'), driver: t('REVIEW_DRIVER', 'Review Driver') }[step]

  const dialog = review
    ? (
      <DialogOverlay open onClose={close} title={title}>
        <ReviewWrapper>
          {step === 'order' && (
            <ReviewOrder order={review.order} closeReviewOrder={next} setIsReviewed={() => mark(review.order, 'order')} handleUpdateOrderList={handleUpdateOrderList} />
          )}
          {step === 'product' && (
            <ReviewProduct order={review.order} closeReviewProduct={next} setIsProductReviewed={() => mark(review.order, 'product')} />
          )}
          {step === 'driver' && (
            <ReviewDriver order={review.order} closeReviewDriver={close} setIsDriverReviewed={() => mark(review.order, 'driver')} />
          )}
        </ReviewWrapper>
      </DialogOverlay>
      )
    : null
  return { open, dialog, pending }
}
