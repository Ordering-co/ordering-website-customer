import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { ApiProvider, useApi } from '~components/contexts/ApiContext'
import { SessionContext, useSession } from '~components/contexts/SessionContext'
import { Ordering } from '~components/sdk/lib/index'
import {
  DISH_SEARCH_MIN_LENGTH,
  dishSearchRequest,
  dishSearchTerm,
  dishesByBusiness,
  mergeDishBusinesses,
  pickDish,
  useDishSearch
} from '../useDishSearch'

// The real API provider and the real session context: the setup of the tests stubs both, here they are the submodule's
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')

const SETTINGS = { url: 'https://api.example.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }

const wrapper = ({ children }) => (
  <ApiProvider settings={SETTINGS}>
    <SessionContext.Provider value={[{ token: 'user-token' }, {}]}>{children}</SessionContext.Provider>
  </ApiProvider>
)

// The shape of the `/search` answer (read from the public project orderingv1: `GET /search?order_type_id=1&term=pizza`):
// each store with its categories and, in them, the products that matched, and `featured` on the store
const search = (extra = {}) => ({
  error: false,
  pagination: { total: 6, current_page: 1, total_pages: 1, page_size: 25 },
  result: [
    {
      id: 6,
      name: "Dono's Pizza",
      slug: 'donospizza',
      featured: true,
      open: true,
      categories: [{
        id: 57,
        slug: '11-inch_pizzas',
        products: [
          { id: 590, name: 'Blazed BBQ (11-inch)', price: 13.79, images: 'https://img.test/bbq', slug: 'blazed_bbq' },
          { id: 591, name: 'Margherita Pizza', price: 11, in_offer: true, offer_price: 9.5, images: 'https://img.test/marg', slug: 'margherita' }
        ]
      }]
    },
    {
      id: 19,
      name: 'Delicious Pasta',
      slug: 'pasta',
      featured: false,
      open: true,
      categories: [{ id: 3, slug: 'kids', products: [{ id: 700, name: 'Castaway Kids Pizza', price: 8, image: 'https://img.test/kids' }] }]
    }
  ],
  ...extra
})

const answer = (body) => vi.fn(() => Promise.resolve({ ok: true, json: async () => body }))
const LOCATION = { lat: 40.758, lng: -73.9855 }
const params = (overrides = {}) => ({ term: 'pizza', orderType: 1, location: LOCATION, ...overrides })

// the debounce of the request and the promises behind it
const settle = async () => {
  await act(async () => { await vi.advanceTimersByTimeAsync(300) })
}

describe('what the hook stands on', () => {
  it('the submodule exports what it uses: the API provider and its hook, the session context and its hook, the SDK', () => {
    expect(typeof ApiProvider).toBe('function')
    expect(typeof useApi).toBe('function')
    expect(typeof useSession).toBe('function')
    expect(SessionContext).toBeDefined()
    // the root of every request is the SDK's: the API, its version, the language and the project
    const ordering = new Ordering(SETTINGS)
    expect(ordering.root).toBe('https://api.example.test/v400/en/demo')
    expect(ordering.appId).toBe('web-app')
    expect(ordering.appInternalName).toBe('website')
  })

  it('the provider gives the hook that root', () => {
    const { result } = renderHook(() => useApi()[0].root, { wrapper })
    expect(result.current).toBe('https://api.example.test/v400/en/demo')
  })
})

describe('the term, the dish and the request', () => {
  it('searches from three letters, trimmed and lowercased', () => {
    expect(DISH_SEARCH_MIN_LENGTH).toBe(3)
    expect(dishSearchTerm('  Piz ')).toBe('piz')
    expect(dishSearchTerm('pi')).toBe('')
    expect(dishSearchTerm('  pi ')).toBe('')
    expect(dishSearchTerm(undefined)).toBe('')
  })

  it('the dish of a store is its first product with the term in its name', () => {
    const [dono] = search().result
    expect(pickDish(dono, 'margherita')).toMatchObject({ id: 591, name: 'Margherita Pizza', businessId: 6, image: 'https://img.test/marg', slug: 'margherita', categorySlug: '11-inch_pizzas', categoryId: 57 })
    // an offer is the price, and the price it had is kept
    expect(pickDish(dono, 'margherita')).toMatchObject({ price: 9.5, regularPrice: 11 })
    expect(pickDish(dono, 'bbq')).toMatchObject({ id: 590, price: 13.79, regularPrice: null })
  })

  it('a store that matched by its category has the first product it answered; one without products has none', () => {
    const [dono] = search().result
    expect(pickDish(dono, 'pizza')).toMatchObject({ id: 591 })
    expect(pickDish(dono, 'zzz')).toMatchObject({ id: 590 })
    expect(pickDish({ id: 1, categories: [] }, 'pizza')).toBeNull()
    expect(pickDish({ id: 1 }, 'pizza')).toBeNull()
  })

  it('the stores found by a dish are added after the loaded ones, once', () => {
    const loaded = [{ id: 19 }, { id: 2 }]
    expect(mergeDishBusinesses(loaded, search().result).map((business) => business.id)).toEqual([19, 2, 6])
    expect(mergeDishBusinesses(undefined, undefined)).toEqual([])
    expect(Object.keys(dishesByBusiness(search().result, 'pizza'))).toEqual(['6', '19'])
  })

  it('asks the search page\'s endpoint: order type, term, distance, page, the place and the order moment', () => {
    const url = new URL(dishSearchRequest({ root: 'https://api.example.test/v400/en/demo', term: 'pizza', orderType: 2, location: LOCATION, moment: '2026-11-25 18:00:00', cityId: 9 }))
    expect(url.origin + url.pathname).toBe('https://api.example.test/v400/en/demo/search')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ order_type_id: '2', term: 'pizza', orderBy: 'distance', page: '1', page_size: '25' })
    expect(JSON.parse(url.searchParams.get('location'))).toEqual(LOCATION)
    expect(JSON.parse(url.searchParams.get('where'))).toEqual({ conditions: [{ attribute: 'city_id', value: 9 }], conector: 'AND' })
    expect(Number(url.searchParams.get('timestamp'))).toBe(Math.floor(Date.UTC(2026, 10, 25, 18) / 1000))
    // as soon as possible and no city: neither is sent
    const plain = new URL(dishSearchRequest({ root: 'https://x.test', term: 'pizza', orderType: 1, location: LOCATION, moment: null }))
    expect(plain.searchParams.has('timestamp')).toBe(false)
    expect(plain.searchParams.has('where')).toBe(false)
  })
})

describe('useDishSearch', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('asks nothing for less than three letters', async () => {
    global.fetch = answer(search())
    const { result } = renderHook(() => useDishSearch(params({ term: 'pi' })), { wrapper })
    await settle()
    expect(global.fetch).not.toHaveBeenCalled()
    expect(result.current).toMatchObject({ status: 'idle', matches: {}, found: [] })
  })

  it('asks nothing without a place to search from or an order type', async () => {
    global.fetch = answer(search())
    renderHook(() => useDishSearch(params({ location: undefined })), { wrapper })
    renderHook(() => useDishSearch(params({ orderType: undefined })), { wrapper })
    await settle()
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('asks once, after the typing stops, with the API root, the token and the app headers; gives the dish by store', async () => {
    global.fetch = answer(search())
    const { result, rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params({ term: 'piz' }) })
    rerender(params({ term: 'pizz' }))
    rerender(params({ term: 'pizza' }))
    await settle()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    const [url, init] = global.fetch.mock.calls[0]
    expect(url).toMatch(/^https:\/\/api\.example\.test\/v400\/en\/demo\/search\?/)
    expect(new URL(url).searchParams.get('term')).toBe('pizza')
    expect(init.method).toBe('GET')
    expect(init.headers).toMatchObject({ Authorization: 'Bearer user-token', 'X-App-X': 'web-app', 'X-INTERNAL-PRODUCT-X': 'website' })
    expect(result.current.status).toBe('ready')
    expect(result.current.term).toBe('pizza')
    expect(result.current.total).toBe(6)
    expect(result.current.found.map((business) => business.id)).toEqual([6, 19])
    // `/search` answers `featured` on each store
    expect(result.current.found.map((business) => business.featured)).toEqual([true, false])
    expect(result.current.matches[6]).toMatchObject({ name: 'Margherita Pizza' })
    expect(result.current.matches[19]).toMatchObject({ name: 'Castaway Kids Pizza', image: 'https://img.test/kids' })
  })

  it('a new term asks again and the old answer is not shown for it', async () => {
    global.fetch = answer(search())
    const { result, rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params() })
    await settle()
    expect(result.current.found).toHaveLength(2)
    global.fetch = answer({ error: false, result: [], pagination: { total: 0 } })
    rerender(params({ term: 'sushi' }))
    expect(result.current.found).toEqual([])
    expect(result.current.matches).toEqual({})
    await settle()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ status: 'ready', term: 'sushi', found: [], total: 0 })
  })

  // between the debounce and the answer the hook was `loading` with the old term's stores under the new term
  it('while a new term loads, the stores of the old term are not its results', async () => {
    global.fetch = answer(search())
    const { result, rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params() })
    await settle()
    expect(result.current.found).toHaveLength(2)
    // the new request is on its way: nothing answers
    global.fetch = vi.fn(() => new Promise(() => {}))
    rerender(params({ term: 'pizzas' }))
    await settle()
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ status: 'loading', term: 'pizzas', found: [], matches: {}, total: 0 })
  })

  it('the same term asked again (the token changed) keeps its own stores while it loads', async () => {
    global.fetch = answer(search())
    const { result, rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params() })
    await settle()
    global.fetch = vi.fn(() => new Promise(() => {}))
    rerender(params({ moment: '2026-11-25 18:00:00' }))
    await settle()
    expect(result.current.status).toBe('loading')
    expect(result.current.term).toBe('pizza')
    expect(result.current.found).toHaveLength(2)
  })

  it('clearing the box clears the dishes', async () => {
    global.fetch = answer(search())
    const { result, rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params() })
    await settle()
    expect(result.current.status).toBe('ready')
    rerender(params({ term: '' }))
    expect(result.current).toMatchObject({ status: 'idle', term: '', matches: {}, found: [] })
  })

  it('the API says error, or the request fails: error, with nothing found', async () => {
    global.fetch = answer({ error: true, result: ['Nope'] })
    const first = renderHook(() => useDishSearch(params()), { wrapper })
    await settle()
    expect(first.result.current).toMatchObject({ status: 'error', found: [], matches: {} })
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    const second = renderHook(() => useDishSearch(params()), { wrapper })
    await settle()
    expect(second.result.current).toMatchObject({ status: 'error', found: [] })
  })

  it('a request that is still on its way when the term changes is aborted', async () => {
    const signals = []
    global.fetch = vi.fn((_url, init) => {
      signals.push(init.signal)
      return new Promise(() => {})
    })
    const { rerender } = renderHook((props) => useDishSearch(props), { wrapper, initialProps: params() })
    await settle()
    expect(signals[0].aborted).toBe(false)
    rerender(params({ term: 'burger' }))
    expect(signals[0].aborted).toBe(true)
  })

  it('disabled (the list controller already searches): no request, and the dishes come from the loaded stores', async () => {
    global.fetch = answer(search())
    const loaded = search().result
    const { result } = renderHook(() => useDishSearch(params({ enabled: false, loaded })), { wrapper })
    await settle()
    expect(global.fetch).not.toHaveBeenCalled()
    expect(result.current.matches[6]).toMatchObject({ name: 'Margherita Pizza' })
    expect(Object.keys(result.current.matches)).toEqual(['6', '19'])
  })
})
