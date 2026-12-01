import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'

// a failed or timed-out request is not "no languages": the list stays unknown, nothing waits on it
// forever, and the next consumer that mounts asks again (one request in flight at a time). `[]` is only an answer.
const api = vi.hoisted(() => ({ ordering: undefined }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [api.ordering] }))

const ENGLISH = [{ id: 1, code: 'en', name: 'English', default: true }, { id: 2, code: 'es', name: 'Spanish' }]
const orderingWith = (get) => ({ languages: () => ({ where: () => ({ get }) }) })

const mount = async (hook) => {
  const seen = {}
  const Probe = () => {
    Object.assign(seen, hook())
    return null
  }
  const view = render(<Probe />)
  return { seen, view }
}

const freshHook = async () => {
  vi.resetModules()
  return (await import('../useEnabledLanguages')).useEnabledLanguages
}

describe('useEnabledLanguages', () => {
  it.each([
    ['rejects', () => Promise.reject(new Error('timeout'))],
    ['answers with an error', () => Promise.resolve({ content: { error: true, result: ['boom'] } })]
  ])('a request that %s is not remembered as "no languages": the next consumer asks again', async (_, fail) => {
    const useEnabledLanguages = await freshHook()
    const get = vi.fn(fail)
    api.ordering = orderingWith(get)
    const first = await mount(useEnabledLanguages)
    await waitFor(() => expect(first.seen.loading).toBe(false))
    expect(first.seen.languages).toEqual([])
    expect(get).toHaveBeenCalledTimes(1)
    first.view.unmount()

    get.mockResolvedValue({ content: { error: false, result: ENGLISH } })
    const second = await mount(useEnabledLanguages)
    await waitFor(() => expect(second.seen.hasMultiple).toBe(true))
    expect(get).toHaveBeenCalledTimes(2)

    // and once known it is asked for no more
    await mount(useEnabledLanguages)
    expect(get).toHaveBeenCalledTimes(2)
  })

  it('an OK answer with an empty list is "no languages" and is remembered', async () => {
    const useEnabledLanguages = await freshHook()
    const get = vi.fn().mockResolvedValue({ content: { error: false, result: [] } })
    api.ordering = orderingWith(get)
    const first = await mount(useEnabledLanguages)
    await waitFor(() => expect(first.seen.loading).toBe(false))
    first.view.unmount()
    const second = await mount(useEnabledLanguages)
    expect(second.seen.loading).toBe(false)
    expect(second.seen.hasMultiple).toBe(false)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('consumers that mount while a request is in flight share it', async () => {
    const useEnabledLanguages = await freshHook()
    const get = vi.fn(() => new Promise(() => {}))
    api.ordering = orderingWith(get)
    await mount(useEnabledLanguages)
    await mount(useEnabledLanguages)
    expect(get).toHaveBeenCalledTimes(1)
  })
})
