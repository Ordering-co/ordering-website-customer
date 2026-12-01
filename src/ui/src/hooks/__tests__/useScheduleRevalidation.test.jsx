import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { AFTER_CHANGE_MS, MAX_WAIT_MS, useScheduleRevalidation } from '../useScheduleRevalidation'

const setVisibility = (value) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => value })
// Monday 10 August 2026 at noon in Chicago; the lapse closes two minutes later
const NOON = Date.parse('2026-08-10T12:00:00-05:00')
const CLOSE = Date.parse('2026-08-10T12:02:00-05:00')
const lapses = [{ open: { hour: 9, minute: 0 }, close: { hour: 12, minute: 2 } }]
const OPEN_STORE = {
  id: 1,
  open: true,
  timezone: 'America/Chicago',
  today: { enabled: true, lapses },
  schedule: Array.from({ length: 7 }, () => ({ enabled: true, lapses }))
}

// implementation notes
describe('useScheduleRevalidation', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOON)
    setVisibility('visible')
  })
  afterEach(() => { vi.useRealTimers() })

  it('asks for the store again a little after it closes', () => {
    const reload = vi.fn()
    renderHook(() => useScheduleRevalidation({ business: OPEN_STORE, enabled: true, reload }))
    act(() => { vi.advanceTimersByTime(CLOSE - NOON + AFTER_CHANGE_MS - 1) })
    expect(reload).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('a tab hidden when the store closed asks when it is shown, not before', () => {
    const reload = vi.fn()
    renderHook(() => useScheduleRevalidation({ business: OPEN_STORE, enabled: true, reload }))
    setVisibility('hidden')
    act(() => { vi.advanceTimersByTime(CLOSE - NOON + AFTER_CHANGE_MS) })
    expect(reload).not.toHaveBeenCalled()
    setVisibility('visible')
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('showing the tab before the change asks nothing', () => {
    const reload = vi.fn()
    renderHook(() => useScheduleRevalidation({ business: OPEN_STORE, enabled: true, reload }))
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(reload).not.toHaveBeenCalled()
  })

  it('a change far away is waited for in pieces, and still asked at its time', () => {
    const reload = vi.fn()
    const closed = { ...OPEN_STORE, open: false } // opens tomorrow at 9:00
    renderHook(() => useScheduleRevalidation({ business: closed, enabled: true, reload }))
    const due = Date.parse('2026-08-11T09:00:00-05:00') + AFTER_CHANGE_MS
    // each piece renders the next one: one act per piece, as the page renders between them
    while (Date.now() + MAX_WAIT_MS < due) {
      act(() => { vi.advanceTimersByTime(MAX_WAIT_MS) })
      expect(reload).not.toHaveBeenCalled()
    }
    act(() => { vi.advanceTimersByTime(due - Date.now()) })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does nothing while disabled (a scheduled moment, a store still loading)', () => {
    const reload = vi.fn()
    renderHook(() => useScheduleRevalidation({ business: OPEN_STORE, enabled: false, reload }))
    act(() => { vi.advanceTimersByTime(24 * 60 * 60 * 1000) })
    expect(reload).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })
})
