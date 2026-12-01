import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { HomeReorder, lastOrder, orderFacts } from '../index'

const emit = vi.fn()
let controllerProps

vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit }] }))
vi.mock('~components/components/OrderList', () => ({
  OrderList: (props) => {
    controllerProps = props
    return null
  }
}))

describe('HomeReorder', () => {
  it('asks the last finished order of a customer with a session, one page of one', () => {
    render(<HomeReorder UIComponent={() => null} />)
    expect(controllerProps.orderStatus).toEqual([1, 11, 15])
    expect(controllerProps.useDefualtSessionManager).toBe(true)
    expect(controllerProps.noGiftCardOrders).toBe(true)
    expect(controllerProps.paginationSettings).toMatchObject({ pageSize: 1 })
  })

  it('gives the library the way to the checkout: without it the cart is created and nobody is taken to it', () => {
    render(<HomeReorder UIComponent={() => null} />)
    expect(typeof controllerProps.handleRedirectToCheckout).toBe('function')
    controllerProps.handleRedirectToCheckout('cart-uuid')
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'checkout', params: { cartUuid: 'cart-uuid' } })
  })

  it('reads the order to offer and its facts', () => {
    expect(lastOrder({ loading: true, orders: [{ id: 1 }] })).toBeNull()
    expect(lastOrder({ loading: false, orders: [] })).toBeNull()
    expect(lastOrder({ loading: false, orders: [{ id: 1 }, { id: 2 }] })).toEqual({ id: 1 })
    expect(orderFacts({ products: [1, 2], summary: { total: 9 } })).toEqual({ items: 2, total: 9 })
    expect(orderFacts({ total: 5 })).toEqual({ items: null, total: 5 })
  })
})
