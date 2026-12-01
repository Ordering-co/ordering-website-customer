import React from 'react'
import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// the real contexts, not the suite's stubs
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')

const { ApiContext } = await import('~components/contexts/ApiContext')
const { SessionContext } = await import('~components/contexts/SessionContext')
const { useOrderTypeCheckoutFields, resetOrderTypeCheckoutFieldsCache } = await import('../useOrderTypeCheckoutFields')

const ROOT = 'https://api.example.test/v1/demo'
const apiFields = [
  { order_type_id: 1, enabled: null, required: null, required_with_guest: false, validation_field: { code: 'coupon', enabled: true, required: true } },
  { order_type_id: 2, enabled: false, required: false, required_with_guest: false, validation_field: { code: 'coupon', enabled: true, required: false } }
]

const answer = (body) => Promise.resolve({ json: async () => body })
let resolveFetch

const wrapperFor = ({ root = ROOT, token = 'tok-1', user = { id: 1 } } = {}) => ({ children }) => (
  <ApiContext.Provider value={[{ root }, {}]}>
    <SessionContext.Provider value={[{ token, user, auth: !!token }, {}]}>
      {children}
    </SessionContext.Provider>
  </ApiContext.Provider>
)

describe('useOrderTypeCheckoutFields', () => {
  beforeEach(() => {
    resetOrderTypeCheckoutFieldsCache()
    global.fetch = vi.fn(() => answer({ error: false, result: apiFields }))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('asks the order types fields with the session token and normalizes them', async () => {
    const { result } = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor() })
    expect(result.current).toEqual({ fields: null, loading: true, error: null })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(global.fetch).toHaveBeenCalledWith(`${ROOT}/validation_field_order_types`, expect.objectContaining({
      method: 'GET',
      headers: expect.objectContaining({ Authorization: 'Bearer tok-1' })
    }))
    expect(result.current.error).toBeNull()
    // a field left unset (null) takes the project's
    expect(result.current.fields[0]).toMatchObject({ enabled: true, required: true })
    expect(result.current.fields[1]).toMatchObject({ enabled: false, required: false })
  })

  it('a guest asks too (the token is what is sent)', async () => {
    const { result } = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ token: 'guest-tok', user: { id: 9, guest_id: 'g-1' } }) })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(global.fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer guest-tok' })
    }))
    expect(result.current.fields).toHaveLength(2)
  })

  it('several instances at once share one request, and a later one reuses the answer', async () => {
    global.fetch = vi.fn(() => new Promise((resolve) => { resolveFetch = () => resolve({ json: async () => ({ error: false, result: apiFields }) }) }))
    const wrapper = wrapperFor()
    const first = renderHook(() => useOrderTypeCheckoutFields(), { wrapper })
    const second = renderHook(() => useOrderTypeCheckoutFields(), { wrapper })
    expect(global.fetch).toHaveBeenCalledTimes(1)
    resolveFetch()
    await waitFor(() => expect(first.result.current.loading).toBe(false))
    await waitFor(() => expect(second.result.current.loading).toBe(false))
    expect(second.result.current.fields).toBe(first.result.current.fields)

    const late = renderHook(() => useOrderTypeCheckoutFields(), { wrapper })
    // already answered: no loading, no new request
    expect(late.result.current.loading).toBe(false)
    expect(late.result.current.fields).toHaveLength(2)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  it('another token (another session) asks again; the same one after its freshness runs out too', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const first = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ token: 'tok-1' }) })
    await waitFor(() => expect(first.result.current.loading).toBe(false))
    const other = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ token: 'tok-2' }) })
    expect(other.result.current.loading).toBe(true)
    await waitFor(() => expect(other.result.current.loading).toBe(false))
    expect(global.fetch).toHaveBeenCalledTimes(2)

    vi.advanceTimersByTime(31000)
    const again = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ token: 'tok-1' }) })
    // the old answer stays on screen while the new one comes
    expect(again.result.current.loading).toBe(false)
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3))
  })

  it('without a token or a root it does not ask and leaves the caller its fallback', () => {
    const { result } = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ token: null }) })
    expect(result.current).toEqual({ fields: null, loading: false, error: null })
    const noRoot = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor({ root: null }) })
    expect(noRoot.result.current).toEqual({ fields: null, loading: false, error: null })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('skip leaves it idle', () => {
    const { result } = renderHook(() => useOrderTypeCheckoutFields({ skip: true }), { wrapper: wrapperFor() })
    expect(result.current).toEqual({ fields: null, loading: false, error: null })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('an API error or a network failure: no fields and the error', async () => {
    global.fetch = vi.fn(() => answer({ error: true, result: ['nope'] }))
    const apiError = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor() })
    await waitFor(() => expect(apiError.result.current.loading).toBe(false))
    expect(apiError.result.current).toEqual({ fields: null, loading: false, error: ['nope'] })

    resetOrderTypeCheckoutFieldsCache()
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    const offline = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor() })
    await waitFor(() => expect(offline.result.current.loading).toBe(false))
    expect(offline.result.current).toEqual({ fields: null, loading: false, error: 'offline' })
  })

  it('the order type changes elsewhere without a new request: the fields hold every type', async () => {
    const { result, rerender } = renderHook(() => useOrderTypeCheckoutFields(), { wrapper: wrapperFor() })
    await waitFor(() => expect(result.current.loading).toBe(false))
    rerender()
    expect(result.current.fields.map((field) => field.order_type_id)).toEqual([1, 2])
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})
