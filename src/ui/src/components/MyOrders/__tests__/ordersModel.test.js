import { describe, expect, it } from 'vitest'
import {
  byMonth,
  dishCount,
  dishLine,
  fold,
  groupOfStatus,
  isNotDelivered,
  mergeGroupOrders,
  orderDateText,
  orderTitle,
  previousDishes,
  searchText,
  storeFilters
} from '../ordersModel'

const store = (id, name, available = true) => ({ id, name, available })
const product = (id, name, quantity = 1) => ({ id, product_id: id, name, quantity })
const order = (id, status, business, products, date = '2026-11-20 12:00:00', extra = {}) => ({
  id, status, business, business_id: business.id, products, summary: { total: 10 }, delivery_datetime_utc: date, ...extra
})
const t = (key, fallback) => fallback

describe('the group an order is in', () => {
  it('upcoming is the preorder, past is what ended, everything else is going', () => {
    expect(groupOfStatus(13)).toBe('upcoming')
    ;[1, 2, 5, 6, 10, 11, 12, 15, 16, 17].forEach((status) => expect(groupOfStatus(status)).toBe('past'))
    ;[0, 3, 4, 7, 8, 9, 14, 18, 19, 20, 21, 22, 23, 24, 25, 26].forEach((status) => expect(groupOfStatus(status)).toBe('active'))
  })

  it('canceled, rejected and failed orders are not delivered; the others are', () => {
    expect([16, 2, 5, 12, 17].map((status) => isNotDelivered({ status }))).toEqual([true, true, true, true, true])
    expect([1, 11, 15, 7].map((status) => isNotDelivered({ status }))).toEqual([false, false, false, false])
  })
})

describe('the orders of one cart group', () => {
  it('are one order with its ids, stores and products as lists, once', () => {
    const a = { ...order(1, 7, store(1, 'A'), [product(1, 'x')]), cart_group_id: 9 }
    const b = { ...order(2, 7, store(2, 'B'), [product(2, 'y')]), cart_group_id: 9 }
    const c = order(3, 7, store(3, 'C'), [product(3, 'z')])
    const merged = mergeGroupOrders([a, b, c])
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ id: [1, 2], business_id: [1, 2], total: 20 })
    expect(merged[0].business.map((item) => item.name)).toEqual(['A', 'B'])
    expect(orderTitle(merged[0], t)).toBe('Group Order No. 9')
    expect(orderTitle(merged[1], t)).toBe('C')
  })
})

describe('what an order says it had', () => {
  it('a line of dishes with the quantity of each, and their count', () => {
    const o = order(1, 1, store(1, 'A'), [product(1, '  No 3   Original Miso ', 2), product(2, 'Edamame')])
    expect(dishLine(o)).toBe('2× No 3 Original Miso, Edamame')
    expect(dishCount(o)).toBe(3)
  })

  it('a search finds it by store or dish, without accents or case', () => {
    const o = order(7, 1, store(1, 'Café Ñandú'), [product(1, 'Crème brûlée')])
    expect(fold('CRÈME')).toBe('creme')
    expect(searchText(o)).toContain('cafe nandu')
    expect(searchText(o)).toContain('creme brulee')
  })
})

describe('what Order again offers and what filters the history', () => {
  const pizza = store(1, 'Pizza')
  const ramen = store(2, 'Ramen')
  const closed = store(3, 'Closed', false)
  const orders = [
    order(1, 1, pizza, [product(1, 'Margherita'), product(2, 'Bread')], '2026-11-01 12:00:00'),
    order(2, 1, pizza, [product(1, 'Margherita')], '2026-11-10 12:00:00'),
    order(3, 16, ramen, [product(3, 'Miso')], '2026-11-12 12:00:00'),
    order(4, 11, ramen, [product(4, 'Shoyu')], '2026-10-12 12:00:00'),
    order(5, 1, closed, [product(5, 'Ghost')], '2026-11-15 12:00:00'),
    order(6, 7, pizza, [product(6, 'Going')], '2026-11-25 12:00:00')
  ]

  it('the dishes of orders that ended well, once each, the most recent first, from stores that are available', () => {
    expect(previousDishes(orders).map((dish) => dish.name)).toEqual(['Margherita', 'Bread', 'Shoyu'])
    expect(previousDishes(orders)[0]).toMatchObject({ business: pizza, businessId: 1 })
  })

  it('the stores, the one with more orders first', () => {
    expect(storeFilters(orders).map((item) => [item.store.name, item.count])).toEqual([['Pizza', 3], ['Ramen', 2], ['Closed', 1]])
  })

  it('the history by month, the most recent first', () => {
    const months = byMonth(orders)
    expect(months.map((month) => month.key)).toEqual(['2026-11', '2026-10'])
    expect(months[0].orders.map((item) => item.id)).toEqual([6, 5, 3, 2, 1])
  })
})

describe('the date of an order in words', () => {
  const HUMAN = /^[A-Z][a-z]{2}, [A-Z][a-z]{2} \d{1,2}, 2026, \d{2}:\d{2}$/

  it('is the day of the week, the date and the time with no seconds', () => {
    const text = orderDateText(order(1, 1, store(1, 'A'), []), 'HH:mm:ss')
    expect(text).toMatch(HUMAN)
  })

  it('is said from the same moment the history row uses (the UTC time of the order, in the customer\'s time)', () => {
    const data = order(1, 1, store(1, 'A'), [], '2026-08-09 17:00:00')
    const [month] = byMonth([data])
    expect(orderDateText(data, 'hh:mm A')).toContain(month.date.format('ll'))
  })

  it('has nothing to say without a date', () => {
    expect(orderDateText({ id: 1 }, 'HH:mm')).toBe('')
  })
})
