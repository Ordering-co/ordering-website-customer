import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useNow } from '../useNow'

const Clock = () => <p>{useNow()}</p>

describe('useNow', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => vi.useRealTimers())

  it('starts at the time of the render and moves on every minute', () => {
    render(<Clock />)
    expect(screen.getByText('1000000')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(59 * 1000) })
    expect(screen.getByText('1000000')).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByText('1060000')).toBeInTheDocument()
  })

  it('stops with the component', () => {
    const { unmount } = render(<Clock />)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('renders on the server without a timer', () => {
    expect(renderToString(<Clock />)).toContain('1000000')
    expect(vi.getTimerCount()).toBe(0)
  })
})
