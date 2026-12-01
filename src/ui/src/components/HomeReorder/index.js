import React from 'react'
import { OrderList as OrderListController } from '~components/components/OrderList'
import { useEvent } from '~components/contexts/EventContext'

// «Order again» of the home (implementation notes, designs `nearby` and `explore`): the customer's last finished order, repeated
// with one press. The data and the action are the library's (`OrderList`: its last order and `handleReorder`, which
// rebuilds the cart and goes to the checkout); each design draws its own card with what this hands it.
// Finished orders only (status 1 completed, 11 and 15 delivered/picked up), the last one.
export const REORDER_STATUSES = [1, 11, 15]

/**
 * `UIComponent` receives `{ orderList, handleReorder, reorderState }` (OrderList's): `reorderState.error` is set when
 * the cart could not be rebuilt, and the design says so. Mount it only for a customer with a session.
 * The controller calls `handleRedirectToCheckout(uuid)` once the cart exists; without it the cart would be created and
 * the customer left where they were.
 */
export const HomeReorder = ({ UIComponent }) => {
  const [events] = useEvent()
  return (
    <OrderListController
      orderStatus={REORDER_STATUSES}
      useDefualtSessionManager
      noGiftCardOrders
      paginationSettings={{ initialPage: 1, pageSize: 1, controlType: 'infinity' }}
      handleRedirectToCheckout={(uuid) => events.emit('go_to_page', { page: 'checkout', params: { cartUuid: uuid } })}
      UIComponent={UIComponent}
    />
  )
}

/** The order to offer again: the last one, once the list has loaded; null while loading or when there is none. */
export const lastOrder = (orderList) => (orderList?.loading ? null : orderList?.orders?.[0] || null)

/** Items and total of an order, for its card: `{ items, total }` (each null when the order does not say). */
export const orderFacts = (order) => ({
  items: order?.products?.length || null,
  total: order?.summary?.total ?? order?.total ?? null
})
