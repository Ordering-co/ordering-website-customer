import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'

// "no program" is a normal state, asked for once; with a program everything keeps working.
const ctx = vi.hoisted(() => ({
  ordering: { root: 'https://api.test/v400/en/shop', appId: 'app', project: 'shop' },
  session: { auth: false, token: '' }
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [ctx.ordering] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [ctx.session] }))

const NOT_AVAILABLE = { error: true, result: ['The referral program is not available.'], error_codes: ['referral_program.not_available'] }
const CONDITIONS = { error: false, result: { status: 'active', coupon_mode: 'exclusive', participants: {} } }
const MINE = { error: false, result: { code: 'ABC', remaining_rewarded_invites: 2 } }

// `status` is what the conditions endpoint answers with: 200, or 404 for a project without a program
const mockApi = (conditions, status = conditions === NOT_AVAILABLE ? 404 : 200) => {
  const calls = []
  global.fetch = vi.fn((url) => {
    calls.push(String(url).replace('https://api.test/v400/en/shop', ''))
    const isConditions = String(url).endsWith('/conditions')
    const code = isConditions ? status : 200
    return Promise.resolve({ ok: code >= 200 && code < 300, status: code, json: async () => (isConditions ? conditions : MINE) })
  })
  return calls
}

const load = async () => {
  vi.resetModules()
  return (await import('../useReferralProgram')).useReferralProgram
}

// header, side menu, banner, checkout offer and sign-up field: several consumers on one page
const renderConsumers = (useReferralProgram, count = 4) => {
  const seen = []
  const Consumer = ({ index }) => {
    seen[index] = useReferralProgram()
    return null
  }
  render(<>{Array.from({ length: count }, (_, index) => <Consumer key={index} index={index} />)}</>)
  return seen
}

describe('useReferralProgram', () => {
  beforeEach(() => {
    ctx.session = { auth: false, token: '' }
    delete window.__EDGE_XHR__
  })

  it('without a program asks for the conditions once, however many consumers, and ends without a program', async () => {
    const calls = mockApi(NOT_AVAILABLE)
    const seen = renderConsumers(await load())
    await waitFor(() => expect(seen.every((state) => !state.loading)).toBe(true))
    expect(calls).toEqual(['/referral_program/conditions'])
    expect(seen.every((state) => state.conditions === null && state.mine === null)).toBe(true)
  })

  it('without a program does not ask for the customer\'s own program either', async () => {
    ctx.session = { auth: true, token: 'jwt' }
    const calls = mockApi(NOT_AVAILABLE)
    const seen = renderConsumers(await load())
    await waitFor(() => expect(seen.every((state) => !state.loading)).toBe(true))
    expect(calls).toEqual(['/referral_program/conditions'])
  })

  it('uses what the worker injected and asks for nothing', async () => {
    window.__EDGE_XHR__ = { project: 'shop', referral_conditions: NOT_AVAILABLE }
    const calls = mockApi(CONDITIONS)
    const seen = renderConsumers(await load())
    await waitFor(() => expect(seen.every((state) => !state.loading)).toBe(true))
    expect(calls).toEqual([])
    expect(seen[0].conditions).toBeNull()
  })

  it('with a program (from the worker or the API) gives its conditions, and the customer\'s when signed in', async () => {
    window.__EDGE_XHR__ = { project: 'shop', referral_conditions: CONDITIONS }
    ctx.session = { auth: true, token: 'jwt' }
    const calls = mockApi(CONDITIONS)
    const seen = renderConsumers(await load())
    await waitFor(() => expect(seen.every((state) => state.mine?.code === 'ABC')).toBe(true))
    expect(calls).toEqual(['/referral_program/mine'])
    expect(seen[0].conditions.status).toBe('active')

    delete window.__EDGE_XHR__
    const calls2 = mockApi(CONDITIONS)
    ctx.session = { auth: false, token: '' }
    const seen2 = renderConsumers(await load())
    await waitFor(() => expect(seen2.every((state) => state.conditions?.coupon_mode === 'exclusive')).toBe(true))
    expect(calls2).toEqual(['/referral_program/conditions'])
  })

  it('a failed request is not remembered as "no program"', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    const useReferralProgram = await load()
    const first = renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(first[0].loading).toBe(false))
    const calls = mockApi(CONDITIONS)
    const second = renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(second[0].conditions?.status).toBe('active'))
    expect(calls).toEqual(['/referral_program/conditions'])
  })

  it('a 503 with a JSON error is not remembered as "no program": the next consumer asks again, one request at a time', async () => {
    const outage = { error: true, result: ['Service unavailable'] }
    const useReferralProgram = await load()
    const down = mockApi(outage, 503)
    const first = renderConsumers(useReferralProgram, 3)
    await waitFor(() => expect(first.every((state) => !state.loading)).toBe(true))
    expect(down).toEqual(['/referral_program/conditions'])
    expect(first[0].conditions).toBeNull()
    const up = mockApi(CONDITIONS)
    const second = renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(second[0].conditions?.status).toBe('active'))
    expect(up).toEqual(['/referral_program/conditions'])
  })

  it('a 404 that is not referral_program.not_available is not remembered either; the contract\'s 404 is', async () => {
    const useReferralProgram = await load()
    mockApi({ error: true, result: ['Not found'], error_codes: ['other'] }, 404)
    const first = renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(first[0].loading).toBe(false))
    const calls = mockApi(NOT_AVAILABLE)
    const second = renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(second[0].loading).toBe(false))
    expect(calls).toEqual(['/referral_program/conditions'])
    const again = mockApi(CONDITIONS)
    renderConsumers(useReferralProgram, 1)
    await waitFor(() => expect(again).toEqual([]))
  })
})
