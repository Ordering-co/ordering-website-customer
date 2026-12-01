import React from 'react'
import moment from 'moment'
import { vi } from 'vitest'

/* Orders as the SDK gives them (the fields the two designs of My orders read), and a stand-in for the SDK's OrderList
   controller that gives its UI what the real one does: the orders, the pagination and the actions as spies. */

export const store = (id, name, extra = {}) => ({ id, name, slug: `store-${id}`, logo: `logo-${id}.png`, available: true, ...extra })
export const STORES = {
  pizza: store(1, 'Pizza Place'),
  ramen: store(2, 'Ramen House'),
  tacos: store(3, 'Tacos Texas')
}

const dish = (id, name, extra = {}) => ({ id, product_id: id + 100, category_id: 7, name, quantity: 1, price: 10, total: 10, images: `dish-${id}.png`, ...extra })

const daysAgo = (days) => moment().subtract(days, 'days').utc().format('YYYY-MM-DD HH:mm:ss')

let sequence = 100
export const order = (overrides = {}) => {
  const id = overrides.id ?? sequence++
  const business = overrides.business ?? STORES.pizza
  return {
    id,
    uuid: `uuid-${id}`,
    status: 1,
    delivery_type: 1,
    cart: true,
    favorite: false,
    review: null,
    business_id: business.id,
    business,
    products: [dish(id, 'Cheese Slice')],
    summary: { total: 15.5 },
    total: 15.5,
    created_at: daysAgo(3),
    delivery_datetime_utc: daysAgo(3),
    ...overrides
  }
}

// an order that is going: preparing, due in 20 minutes
export const activeOrder = (overrides = {}) => order({
  status: 7,
  created_at: moment().subtract(10, 'minutes').utc().format('YYYY-MM-DD HH:mm:ss'),
  delivery_datetime_utc: moment().add(20, 'minutes').utc().format('YYYY-MM-DD HH:mm:ss'),
  unread_count: 0,
  ...overrides
})
export const scheduledOrder = (overrides = {}) => order({
  status: 13,
  delivery_datetime_utc: moment().add(2, 'days').utc().format('YYYY-MM-DD HH:mm:ss'),
  ...overrides
})
export const pastOrder = (overrides = {}) => order(overrides)
export const canceledOrder = (overrides = {}) => order({ status: 16, ...overrides })

export const MANY = () => [
  activeOrder({ id: 1, business: STORES.pizza, business_id: 1, unread_count: 2, products: [dish(1, 'Margherita', { quantity: 2 }), dish(2, 'Pesto Bread')] }),
  scheduledOrder({ id: 2, business: STORES.ramen, business_id: 2, products: [dish(3, 'Miso Ramen')] }),
  pastOrder({ id: 3, business: STORES.pizza, business_id: 1, delivery_datetime_utc: daysAgo(3), products: [dish(1, 'Margherita'), dish(4, 'Four Cheese')] }),
  pastOrder({ id: 4, business: STORES.ramen, business_id: 2, delivery_datetime_utc: daysAgo(5), products: [dish(3, 'Miso Ramen')] }),
  pastOrder({ id: 5, business: STORES.tacos, business_id: 3, delivery_datetime_utc: daysAgo(40), review: { total: 5 }, products: [dish(5, 'Philly Cheesesteak')] }),
  canceledOrder({ id: 6, business: STORES.tacos, business_id: 3, delivery_datetime_utc: daysAgo(41), products: [dish(6, 'Burrito')] })
]

/** A stand-in of the SDK's OrderList: the UI of the page gets the props the controller gives it. */
export const makeOrderList = (state) => ({ UIComponent, ...rest }) => (
  <UIComponent
    {...rest}
    orderList={{ loading: state.loading ?? false, error: state.error ?? null, orders: state.orders }}
    pagination={state.pagination ?? { currentPage: 1, totalPages: 1, total: state.orders.length }}
    reorderState={{ loading: false, error: null, result: null }}
    businesses={{ loading: false, result: [] }}
    products={[]}
    professionals={[]}
    handleReorder={state.handleReorder}
    handleRemoveCart={state.handleRemoveCart}
    handleUpdateOrderList={state.handleUpdateOrderList}
    loadMoreOrders={state.loadMoreOrders}
    loadOrders={state.loadOrders}
    getPage={vi.fn()}
  />
)

export const newState = (orders) => ({
  orders,
  handleReorder: vi.fn(),
  handleRemoveCart: vi.fn(),
  handleUpdateOrderList: vi.fn(),
  loadMoreOrders: vi.fn(),
  loadOrders: vi.fn()
})
