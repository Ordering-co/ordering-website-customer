import moment from 'moment'
import { shortTimeFormat, terminalKind } from '../OrderDetails/orderView'

/* What the two designs of the orders page (`classic` and `timeline`) read from the orders the SDK gives: the group of an
   order, the orders of a cart group as one, the dishes and stores of what the customer ordered. Pure functions: the
   designs only draw them. */

// The statuses of each group, as OrdersOption asks the API for them
export const UPCOMING_STATUSES = [13]
export const ACTIVE_STATUSES = [0, 3, 4, 7, 8, 9, 14, 18, 19, 20, 21, 22, 23, 24, 25, 26]
export const PAST_STATUSES = [1, 2, 5, 6, 10, 11, 12, 15, 16, 17]
export const ALL_STATUSES = [...Array(27).keys()]

export const groupOfStatus = (status) => {
  const value = parseInt(status, 10)
  if (UPCOMING_STATUSES.includes(value)) return 'upcoming'
  return PAST_STATUSES.includes(value) ? 'past' : 'active'
}

/** The orders of one cart group (several stores, one checkout) are one order: its ids, stores and products are lists. */
export const mergeGroupOrders = (orders = []) => {
  const seen = []
  return orders
    .map((order) => {
      if (!order?.cart_group_id) return order
      const group = orders.filter((item) => item?.cart_group_id === order.cart_group_id)
      return {
        ...group[0],
        id: group.map((item) => item.id),
        review: group[0].review,
        user_review: group[0].user_review,
        total: group.reduce((total, item) => total + item.summary.total, 0),
        business: group.map((item) => item.business),
        business_id: group.map((item) => item.business_id),
        products: group.map((item) => item.products)
      }
    })
    .filter((order) => {
      if (!order?.cart_group_id) return true
      if (seen.includes(order.cart_group_id)) return false
      seen.push(order.cart_group_id)
      return true
    })
}

export const orderKey = (order) => (Array.isArray(order?.id) ? order.id.join('-') : String(order?.id))
export const isGroupOrder = (order) => Array.isArray(order?.business) && order.business.length > 1
export const orderStores = (order) => [].concat(order?.business ?? []).filter(Boolean)
export const orderProducts = (order) => [].concat(order?.products ?? []).flat().filter(Boolean)
export const orderTotal = (order) => (isGroupOrder(order) ? order?.total : order?.summary?.total ?? order?.total)
export const orderNumber = (order) => (isGroupOrder(order) ? order?.cart_group_id : [].concat(order?.id)[0])
export const dishCount = (order) => orderProducts(order).reduce((count, product) => count + (Number(product.quantity) || 1), 0)

/** The store's name, or the group's ("Group order No. 12") when the order has several. */
export const orderTitle = (order, t) => {
  if (isGroupOrder(order)) return `${t('GROUP_ORDER', 'Group Order')} ${t('INVOICE_NO', 'No.')} ${order?.cart_group_id}`
  return orderStores(order)[0]?.name || t('CUSTOM_ORDER', 'Custom Order')
}

/** `2× No 3 Original Miso, No 8 Red Hot Miso`: what was ordered, in one line. */
export const dishLine = (order) => orderProducts(order)
  .map((product) => `${(Number(product.quantity) || 1) > 1 ? `${product.quantity}× ` : ''}${String(product.name || '').replace(/\s+/g, ' ').trim()}`)
  .join(', ')

/** The text a search matches: the stores and the dishes, without accents or case. */
export const fold = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
export const searchText = (order) => fold(`${orderStores(order).map((store) => store?.name).join(' ')} ${dishLine(order)} ${orderNumber(order)}`)

// The moment of the order in the customer's time: the API's `delivery_datetime_utc` is UTC
export const deliveryMoment = (order) => moment.utc(order?.delivery_datetime_utc || order?.created_at).local()

/** `Sun, Aug 9, 2026, 12:00`: the day of the week and the date of the app's language, and the time as the site shows it, with no seconds. */
export const orderDateText = (order, timeFormat) => {
  if (!order?.delivery_datetime_utc && !order?.created_at) return ''
  const date = deliveryMoment(order)
  return date.isValid() ? `${date.format('ddd, ll')}, ${date.format(shortTimeFormat(timeFormat))}` : ''
}
const byDateDesc = (a, b) => deliveryMoment(b).valueOf() - deliveryMoment(a).valueOf()
export const sortRecentFirst = (orders) => [...orders].sort(byDateDesc)

/** `cancel` when the order did not end well (canceled, rejected, failed or not picked up). */
export const isNotDelivered = (order) => !!terminalKind(order?.status)

/** The past orders by month, the most recent first: `[{ key: '2026-11', date, orders }]`. */
export const byMonth = (orders) => {
  const months = []
  sortRecentFirst(orders).forEach((order) => {
    const date = deliveryMoment(order)
    const key = date.format('YYYY-MM')
    let month = months.find((item) => item.key === key)
    if (!month) {
      month = { key, date, orders: [] }
      months.push(month)
    }
    month.orders.push(order)
  })
  return months
}

/**
 * The dishes the customer ordered and finished, one per product and store, the most recent first: what "Order again"
 * offers. A product of an order that did not end well (canceled, rejected) is not offered.
 */
export const previousDishes = (orders) => {
  const seen = new Set()
  const dishes = []
  sortRecentFirst(orders.filter((order) => groupOfStatus(order.status) === 'past' && !isNotDelivered(order))).forEach((order) => {
    ;[].concat(order.products ?? []).forEach((list, index) => {
      ;[].concat(list).filter(Boolean).forEach((product) => {
        const business = Array.isArray(order.business) ? order.business[index] : order.business
        const businessId = Array.isArray(order.business_id) ? order.business_id[index] : order.business_id
        const key = `${businessId}:${product.product_id ?? product.id}`
        if (seen.has(key) || !business?.available) return
        seen.add(key)
        dishes.push({ ...product, business, businessId })
      })
    })
  })
  return dishes
}

/** The stores of the history with how many orders each has, the one with more orders first. */
export const storeFilters = (orders) => {
  const stores = []
  orders.forEach((order) => {
    orderStores(order).forEach((store) => {
      let item = stores.find((entry) => entry.id === store.id)
      if (!item) {
        item = { id: store.id, store, count: 0 }
        stores.push(item)
      }
      item.count++
    })
  })
  return stores.sort((a, b) => b.count - a.count)
}
