import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { LOAD_DEADLINE_MS, useLoadDeadline } from '../useLoadDeadline'

const reportLoadTimeout = vi.hoisted(() => vi.fn())
vi.mock('../../../../utils/reportLoadTimeout', () => ({ reportLoadTimeout }))

// implementation notes
describe('useLoadDeadline', () => {
  beforeEach(() => { vi.useFakeTimers(); reportLoadTimeout.mockClear() })
  afterEach(() => { vi.useRealTimers() })

  it('fires once `loading` has lasted the deadline, and reports it', () => {
    const { result } = renderHook(() => useLoadDeadline(true, { ms: 1000, label: 'store' }))
    act(() => { vi.advanceTimersByTime(999) })
    expect(result.current.timedOut).toBe(false)
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current.timedOut).toBe(true)
    expect(reportLoadTimeout).toHaveBeenCalledWith('store', 1000)
  })

  it('uses the default deadline', () => {
    const { result } = renderHook(() => useLoadDeadline(true, { label: 'store' }))
    act(() => { vi.advanceTimersByTime(LOAD_DEADLINE_MS - 1) })
    expect(result.current.timedOut).toBe(false)
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current.timedOut).toBe(true)
  })

  it('never fires without `loading`', () => {
    const { result } = renderHook(() => useLoadDeadline(false, { ms: 1000, label: 'store' }))
    act(() => { vi.advanceTimersByTime(10000) })
    expect(result.current.timedOut).toBe(false)
    expect(reportLoadTimeout).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('is false in the render in which `loading` ends, and stays false', () => {
    const { result, rerender } = renderHook(({ loading }) => useLoadDeadline(loading, { ms: 1000, label: 'store' }), { initialProps: { loading: true } })
    act(() => { vi.advanceTimersByTime(1000) })
    expect(result.current.timedOut).toBe(true)
    rerender({ loading: false })
    expect(result.current.timedOut).toBe(false)
    act(() => { vi.advanceTimersByTime(10000) })
    expect(result.current.timedOut).toBe(false)
  })

  it('restart() clears the error and arms the deadline again', () => {
    const { result } = renderHook(() => useLoadDeadline(true, { ms: 1000, label: 'store' }))
    act(() => { vi.advanceTimersByTime(1000) })
    expect(result.current.timedOut).toBe(true)
    act(() => { result.current.restart() })
    expect(result.current.timedOut).toBe(false)
    act(() => { vi.advanceTimersByTime(999) })
    expect(result.current.timedOut).toBe(false)
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current.timedOut).toBe(true)
    expect(reportLoadTimeout).toHaveBeenCalledTimes(2)
  })

  it('clears its timer when `loading` ends or the screen unmounts', () => {
    const { rerender, unmount } = renderHook(({ loading }) => useLoadDeadline(loading, { ms: 1000, label: 'store' }), { initialProps: { loading: true } })
    expect(vi.getTimerCount()).toBe(1)
    rerender({ loading: false })
    expect(vi.getTimerCount()).toBe(0)
    rerender({ loading: true })
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    act(() => { vi.advanceTimersByTime(5000) })
    expect(reportLoadTimeout).not.toHaveBeenCalled()
  })
})
