import React, { useEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, renderHook } from '@testing-library/react'
import { OfflineRouteGate, useRoutesLocation } from '..'

// implementation notes
describe('OfflineRouteGate', () => {
  it('keeps the page mounted while offline: hidden and inert, and back as it was online', () => {
    const mounts = vi.fn()
    const Page = () => { useEffect(() => { mounts() }, []); return <p>store</p> }
    const { container, rerender } = render(<OfflineRouteGate online><Page /></OfflineRouteGate>)
    const gate = container.querySelector("[data-slot='offline-route-gate']")
    expect(gate.hidden).toBe(false)
    expect(gate.hasAttribute('inert')).toBe(false)
    expect(gate.style.display).toBe('contents')

    rerender(<OfflineRouteGate online={false}><Page /></OfflineRouteGate>)
    expect(gate.hidden).toBe(true)
    expect(gate.getAttribute('inert')).toBe('')
    expect(gate.textContent).toBe('store')

    rerender(<OfflineRouteGate online><Page /></OfflineRouteGate>)
    expect(gate.hidden).toBe(false)
    expect(mounts).toHaveBeenCalledTimes(1)
  })

  it('mounts no page when the app starts offline, until the network comes', () => {
    const { container, rerender } = render(<OfflineRouteGate online={false}><p>store</p></OfflineRouteGate>)
    expect(container.textContent).toBe('')
    rerender(<OfflineRouteGate online><p>store</p></OfflineRouteGate>)
    expect(container.textContent).toBe('store')
  })
})

describe('useRoutesLocation', () => {
  it('keeps the last location it had online while offline', () => {
    const store = { pathname: '/store/a' }
    const other = { pathname: '/store/b' }
    const { result, rerender } = renderHook(({ location, online }) => useRoutesLocation(location, online), { initialProps: { location: store, online: true } })
    rerender({ location: other, online: false })
    expect(result.current).toBe(store)
    rerender({ location: other, online: true })
    expect(result.current).toBe(other)
  })
})
