import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { ApiProvider, useApi } from '~components/contexts/ApiContext'
import { SessionContext, useSession } from '~components/contexts/SessionContext'
import { DISH_COUNT, pickDishes, storeDishesRequest, useStoreDishes, withMatchedDish } from '../useStoreDishes'

// The real API provider and the real session context: the setup of the tests stubs both, here they are the submodule's
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')

const SETTINGS = { url: 'https://api.example.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }
const wrapper = ({ children }) => (
  <ApiProvider settings={SETTINGS}>
    <SessionContext.Provider value={[{ token: 'user-token' }, {}]}>{children}</SessionContext.Provider>
  </ApiProvider>
)

// Products as `GET /business/16/products?params=…` answers them (read from the public project orderingv1): the first
// of a store is often a family meal priced by its options, so its price is 0
const product = (id, extra = {}) => ({ id, name: `Dish ${id}`, price: 10 + id, images: `https://img.test/${id}`, slug: `dish_${id}`, category_id: 3, category: { id: 3, slug: 'mains' }, featured: false, in_offer: false, offer_price: null, enabled: true, inventoried: false, quantity: 0, ...extra })
const answer = (result) => ({ ok: true, json: async () => ({ error: false, result }) })

describe('what the hook stands on', () => {
  it('the submodule exports what it uses: the API provider and its hook, and the session context and its hook', () => {
    expect(typeof ApiProvider).toBe('function')
    expect(typeof useApi).toBe('function')
    expect(typeof useSession).toBe('function')
    expect(SessionContext).toBeDefined()
  })
})

describe('the dishes of a card', () => {
  it('three with a photo and a price: a product priced by its options (0), without a photo, disabled or sold out is skipped', () => {
    const dishes = pickDishes([
      product(1, { price: 0 }),
      product(2, { images: null }),
      product(3, { enabled: false }),
      product(4, { inventoried: true, quantity: 0 }),
      product(5),
      product(6),
      product(7),
      product(8)
    ])
    expect(dishes.map((dish) => dish.id)).toEqual([5, 6, 7])
    expect(dishes).toHaveLength(DISH_COUNT)
    expect(dishes[0]).toEqual({ id: 5, name: 'Dish 5', price: 15, regularPrice: null, image: 'https://img.test/5', slug: 'dish_5', categoryId: 3, categorySlug: 'mains' })
  })

  it('the featured products come first; an offer is the price and the regular price is kept', () => {
    const dishes = pickDishes([product(1), product(2, { featured: true }), product(3, { in_offer: true, offer_price: 7 })])
    expect(dishes.map((dish) => dish.id)).toEqual([2, 1, 3])
    expect(dishes[2]).toMatchObject({ price: 7, regularPrice: 13 })
  })

  it('a store without a usable product has no dishes', () => {
    expect(pickDishes([product(1, { price: 0 }), product(2, { images: '' })])).toEqual([])
    expect(pickDishes(null)).toEqual([])
    expect(pickDishes([{ id: 9 }])).toEqual([])
  })

  it('the dish a search matched goes first, once', () => {
    const dishes = pickDishes([product(1), product(2), product(3)])
    const matched = { id: 2, name: 'Dish 2', price: 12 }
    expect(withMatchedDish(dishes, matched).map((dish) => dish.id)).toEqual([2, 1, 3])
    expect(withMatchedDish(dishes, { id: 90, name: 'Other', price: 5 }).map((dish) => dish.id)).toEqual([90, 1, 2])
    expect(withMatchedDish(dishes, null)).toEqual(dishes)
  })
})

describe('the request', () => {
  it('is the store\'s products with the fields a dish needs, of the order\'s type: no menu of categories', () => {
    const url = new URL(storeDishesRequest({ root: 'https://api.example.test/v400/en/demo', businessId: 16, orderType: 2, moment: null }))
    expect(url.pathname).toBe('/v400/en/demo/business/16/products')
    expect(url.searchParams.get('type')).toBe('2')
    expect(url.searchParams.get('version')).toBe('v2')
    expect(url.searchParams.get('page_size')).toBe('12')
    expect(url.searchParams.get('params')).toContain('images')
    expect(url.searchParams.get('params')).not.toContain('extras')
    expect(url.searchParams.has('timestamp')).toBe(false)
    const scheduled = new URL(storeDishesRequest({ root: 'https://api.example.test/v400/en/demo', businessId: 16, orderType: 1, moment: '2026-11-25 15:30:00' }))
    expect(Number(scheduled.searchParams.get('timestamp'))).toBeGreaterThan(0)
  })
})

describe('useStoreDishes', () => {
  let calls
  beforeEach(() => {
    calls = []
    global.fetch = vi.fn((url, options) => {
      calls.push({ url: String(url), options })
      const id = Number(String(url).match(/business\/(\d+)\/products/)[1])
      return Promise.resolve(answer([product(id * 10 + 1), product(id * 10 + 2), product(id * 10 + 3), product(id * 10 + 4)]))
    })
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('asks the API root for each store given, with the session\'s headers, and nothing else', async () => {
    const { result } = renderHook(() => useStoreDishes({ ids: [16, 9], orderType: 1 }), { wrapper })
    expect(result.current[16].status).toBe('loading')
    await waitFor(() => expect(result.current[16].status).toBe('ready'))
    await waitFor(() => expect(result.current[9].status).toBe('ready'))
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(['/v400/en/demo/business/16/products', '/v400/en/demo/business/9/products'])
    expect(calls[0].options.headers).toMatchObject({ Authorization: 'Bearer user-token', 'X-App-X': 'web-app', 'X-INTERNAL-PRODUCT-X': 'website' })
    expect(result.current[16].dishes.map((dish) => dish.id)).toEqual([161, 162, 163])
  })

  it('never asks for a store twice: not on a new render, not when the list grows or the same stores come back', async () => {
    const { result, rerender } = renderHook(({ ids }) => useStoreDishes({ ids, orderType: 1 }), { wrapper, initialProps: { ids: [16] } })
    await waitFor(() => expect(result.current[16].status).toBe('ready'))
    rerender({ ids: [16] })
    rerender({ ids: [16, 9] })
    await waitFor(() => expect(result.current[9].status).toBe('ready'))
    rerender({ ids: [9, 16] })
    rerender({ ids: [16] })
    expect(calls).toHaveLength(2)
    expect(result.current[16].status).toBe('ready')
  })

  it('a store that is not asked for has no entry; no ids, no request', () => {
    const { result } = renderHook(() => useStoreDishes({ ids: [], orderType: 1 }), { wrapper })
    expect(result.current).toEqual({})
    expect(calls).toHaveLength(0)
  })

  it('another order type or moment is another menu: it asks again', async () => {
    const { result, rerender } = renderHook(({ orderType }) => useStoreDishes({ ids: [16], orderType }), { wrapper, initialProps: { orderType: 1 } })
    await waitFor(() => expect(result.current[16].status).toBe('ready'))
    rerender({ orderType: 2 })
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(new URL(calls[1].url).searchParams.get('type')).toBe('2')
  })

  it('leaving the page cancels what is in flight', async () => {
    const aborts = []
    global.fetch = vi.fn((url, options) => new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => { aborts.push(String(url)); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })) })
    }))
    const { unmount } = renderHook(() => useStoreDishes({ ids: [16, 9], orderType: 1 }), { wrapper })
    expect(global.fetch).toHaveBeenCalledTimes(2)
    unmount()
    await act(async () => {})
    expect(aborts).toHaveLength(2)
  })

  it('an answer with an error, or a request that fails, is a card without dishes, and is not asked again', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ error: true, result: ['boom'] }) })
      .mockRejectedValueOnce(new Error('offline'))
    const { result, rerender } = renderHook(() => useStoreDishes({ ids: [16, 9], orderType: 1 }), { wrapper })
    await waitFor(() => expect(result.current[16].status).toBe('error'))
    await waitFor(() => expect(result.current[9].status).toBe('error'))
    expect(result.current[16].dishes).toEqual([])
    rerender()
    expect(global.fetch).toHaveBeenCalledTimes(2)
  })

  // a failed answer was kept for as long as the page was open
  it('a store whose request failed is asked again the next time it is shown, and not before', async () => {
    global.fetch = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(answer([product(161), product(162), product(163)]))
    const { result, rerender } = renderHook(({ ids }) => useStoreDishes({ ids, orderType: 1 }), { wrapper, initialProps: { ids: [16] } })
    await waitFor(() => expect(result.current[16].status).toBe('error'))
    rerender({ ids: [16] })
    expect(global.fetch).toHaveBeenCalledTimes(1)
    // the card leaves the screen and comes back
    rerender({ ids: [] })
    rerender({ ids: [16] })
    await waitFor(() => expect(result.current[16].status).toBe('ready'))
    expect(global.fetch).toHaveBeenCalledTimes(2)
    expect(result.current[16].dishes).toHaveLength(3)
  })

  it('opening the page again asks again for a store that failed', async () => {
    global.fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ error: true, result: ['boom'] }) })
      .mockResolvedValue(answer([product(161), product(162), product(163)]))
    const first = renderHook(() => useStoreDishes({ ids: [16], orderType: 1 }), { wrapper })
    await waitFor(() => expect(first.result.current[16].status).toBe('error'))
    first.unmount()
    const second = renderHook(() => useStoreDishes({ ids: [16], orderType: 1 }), { wrapper })
    await waitFor(() => expect(second.result.current[16].status).toBe('ready'))
    expect(global.fetch).toHaveBeenCalledTimes(2)
  })
})
