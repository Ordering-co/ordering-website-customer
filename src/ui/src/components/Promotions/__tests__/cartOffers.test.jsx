import React, { useEffect, useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { CartOffers } from '../CartOffers'

// What the offers page keeps when the customer's cart appears or goes away while it is open : the view is the
// same view, so the filter, the store and the offer opened are still there. The submodule's real CouponControl controller
// runs; only the contexts it reads are small stand-ins.

const world = vi.hoisted(() => ({ carts: {}, mounts: 0 }))

vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ carts: world.carts, options: { type: 1 } }, { applyCoupon: vi.fn(), applyOffer: vi.fn(), removeOffer: vi.fn() }]
}))
vi.mock('~components/contexts/ConfigContext', () => {
  const state = [{ configs: { advanced_offers_module: { value: '1' } } }]
  return { useConfig: () => state }
})
vi.mock('~components/contexts/SessionContext', () => {
  const state = [{ auth: true, token: 'token', user: { id: 7 } }]
  return { useSession: () => state }
})
vi.mock('~components/contexts/ApiContext', () => {
  const state = [{ setAccessToken: () => ({ carts: () => ({ getOffers: async () => ({ content: { result: [] } }) }) }) }]
  return { useApi: () => state }
})
vi.mock('~components/contexts/EventContext', () => {
  const state = [{ on: vi.fn(), off: vi.fn() }]
  return { useEvent: () => state }
})

const CART = { uuid: 'cart-1', business_id: 1, status: 0, total: 25, subtotal: 25, products: [{ id: 1 }] }

const View = ({ cartApi }) => {
  const [text, setText] = useState('')
  useEffect(() => { world.mounts += 1 }, [])
  return (
    <>
      <input aria-label='filter' value={text} onChange={(event) => setText(event.target.value)} />
      <output>{cartApi ? `cart ${cartApi.cart.uuid}` : 'no cart'}</output>
    </>
  )
}
// a new element each time: React skips the render of the very same one
const page = () => <CartOffers>{(cartApi) => <View cartApi={cartApi} />}</CartOffers>

beforeEach(() => {
  world.carts = {}
  world.mounts = 0
})

describe('the offers page when the cart comes and goes', () => {
  it('stays the same view: what the customer typed is kept and nothing mounts again', async () => {
    const view = render(page())
    expect(screen.getByRole('status')).toHaveTextContent('no cart')
    fireEvent.change(screen.getByLabelText('filter'), { target: { value: 'summer' } })

    // the cart appears (a product added in another tab, the order refreshed)
    world.carts = { 'businessId:1': CART }
    await act(async () => { view.rerender(page()) })
    expect(screen.getByRole('status')).toHaveTextContent('cart cart-1')
    expect(screen.getByLabelText('filter')).toHaveValue('summer')

    // and goes away (it was paid)
    world.carts = {}
    await act(async () => { view.rerender(page()) })
    expect(screen.getByRole('status')).toHaveTextContent('no cart')
    expect(screen.getByLabelText('filter')).toHaveValue('summer')
    expect(world.mounts).toBe(1)
  })
})
