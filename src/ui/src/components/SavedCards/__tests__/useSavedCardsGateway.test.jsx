import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { ApiContext } from '~components/contexts/ApiContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { GATEWAY_STATUS, useSavedCardsGateway } from '../useSavedCardsGateway'

// the hook says loading, ready, unavailable and error apart. It runs on the real contexts (the app's own
// ApiContext, SessionContext and WebsocketContext providers with their values), only the network is simulated.
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')

const ordering = { project: 'demo', root: 'https://api.test', appId: 'app', appInternalName: 'web' }
// one project and token per test: the hook keeps its answer by them
let count = 0
const wrapperFor = (project, token) => ({ children }) => (
  <ApiContext.Provider value={[{ ...ordering, project }, {}]}>
    <SessionContext.Provider value={[{ token }, {}]}>
      <WebsocketContext.Provider value={{ getId: () => 'socket-1' }}>
        {children}
      </WebsocketContext.Provider>
    </SessionContext.Provider>
  </ApiContext.Provider>
)
const answer = (body) => vi.fn(() => Promise.resolve({ ok: true, json: async () => body }))
const braintree = { id: 7, gateway: 'braintree', featured: ['get_cards'], enabled: true }

describe('useSavedCardsGateway', () => {
  let wrapper
  beforeEach(() => {
    count += 1
    wrapper = wrapperFor(`project-${count}`, `token-${count}`)
  })
  afterEach(() => { vi.restoreAllMocks() })

  it('is loading until the store answers, then ready with Braintree and its paymethod', async () => {
    global.fetch = answer({ error: false, result: [{ id: 1, gateway: 'stripe' }, braintree] })
    const { result } = renderHook(() => useSavedCardsGateway(), { wrapper })
    expect(result.current).toMatchObject({ status: GATEWAY_STATUS.loading, loading: true, isAvailable: false })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current).toMatchObject({ gateway: 'braintree', paymethodId: 7, isAvailable: true, loading: false, error: false })
    expect(global.fetch).toHaveBeenCalledWith('https://api.test/paymethods', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: `Bearer token-${count}`, 'X-Socket-Id-X': 'socket-1' })
    }))
  })

  it('a store with no Braintree to get cards, or only Stripe (hidden), is unavailable: no menu link, nothing to retry', async () => {
    global.fetch = answer({ error: false, result: [{ id: 1, gateway: 'stripe', enabled: true }, { id: 2, gateway: 'braintree', featured: [], enabled: true }] })
    const { result } = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('unavailable'))
    expect(result.current).toMatchObject({ gateway: null, isAvailable: false, error: false })
  })

  it.each([
    ['the network fails', () => vi.fn(() => Promise.reject(new Error('offline')))],
    ['the API answers with an error', () => answer({ error: true, result: ['Unauthorized'] })],
    ['the answer is not a list', () => answer({ error: false, result: { id: 1 } })],
    ['the answer is not JSON', () => vi.fn(() => Promise.resolve({ json: async () => { throw new Error('bad json') } }))]
  ])('%s: error, and the menu link stays so the customer reaches Retry', async (_name, makeFetch) => {
    global.fetch = makeFetch()
    const { result } = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current).toMatchObject({ gateway: null, error: true, isAvailable: true, loading: false })
  })

  it('retry() clears what was kept for that key, asks again and can end ready', async () => {
    global.fetch = answer({ error: true, result: ['Down'] })
    const { result } = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(global.fetch).toHaveBeenCalledTimes(1)

    global.fetch = answer({ error: false, result: [braintree] })
    act(() => result.current.retry())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(result.current).toMatchObject({ gateway: 'braintree', paymethodId: 7 })
  })

  it('a retry that fails again is an error again (and can be retried again)', async () => {
    global.fetch = answer({ error: true, result: ['Down'] })
    const { result } = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('error'))
    act(() => result.current.retry())
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.status).toBe('error'))
    act(() => result.current.retry())
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3))
  })

  it('a failure is not kept: the next mount for the same store asks again', async () => {
    global.fetch = answer({ error: true, result: ['Down'] })
    const first = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(first.result.current.status).toBe('error'))
    first.unmount()
    global.fetch = answer({ error: false, result: [braintree] })
    const second = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(second.result.current.status).toBe('ready'))
  })

  it('an answer that did arrive is kept: a second mount for the same store does not ask again', async () => {
    global.fetch = answer({ error: false, result: [braintree] })
    const first = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    const second = renderHook(() => useSavedCardsGateway(), { wrapper })
    await waitFor(() => expect(second.result.current.status).toBe('ready'))
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})
