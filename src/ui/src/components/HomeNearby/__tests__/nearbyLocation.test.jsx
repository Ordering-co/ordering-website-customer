import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { approximatePlace, useNearbyLocation } from '../nearbyLocation'

let orderState = { options: {} }
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [orderState]
}))

const setGeo = (geo) => { window.__GEO__ = geo }
const grant = (state, coords) => {
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: vi.fn(() => Promise.resolve({ state })) } })
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn((ok) => ok({ coords })) }
  })
}

describe('approximatePlace', () => {
  it('reads the city, region and both coordinates the Worker injected', () => {
    expect(approximatePlace({ country_code: 'US', city: ' New York ', region: 'NY', latitude: 40.71, longitude: -74.01 })).toEqual({
      city: 'New York', region: 'NY', location: { lat: 40.71, lng: -74.01 }
    })
  })

  it('has no location without both coordinates, and none for 0,0', () => {
    expect(approximatePlace({ country_code: 'US', latitude: 40.7 }).location).toBeNull()
    expect(approximatePlace({ latitude: 0, longitude: 0 }).location).toBeNull()
    expect(approximatePlace(undefined)).toEqual({ city: null, region: null, location: null })
  })
})

describe('useNearbyLocation', () => {
  beforeEach(() => {
    orderState = { options: {} }
    delete window.__GEO__
    delete navigator.permissions
    delete navigator.geolocation
  })
  afterEach(() => {
    delete window.__GEO__
  })

  it('the order\'s address wins and the list reads it by itself', () => {
    orderState = { options: { address: { location: { lat: 1, lng: 2 } } } }
    setGeo({ country_code: 'US', latitude: 40.7, longitude: -74 })
    const { result } = renderHook(() => useNearbyLocation(null))
    expect(result.current).toMatchObject({ source: 'address', location: { lat: 1, lng: 2 }, customLocation: null, hasAddress: true, resolving: false })
  })

  it('the link\'s own point comes next', () => {
    setGeo({ country_code: 'US', latitude: 40.7, longitude: -74 })
    const { result } = renderHook(() => useNearbyLocation({ lat: 10, lng: 20 }))
    expect(result.current).toMatchObject({ source: 'url', customLocation: { lat: 10, lng: 20 }, hasAddress: false })
  })

  it('without a browser location API it uses the approximate place of the visit', () => {
    setGeo({ country_code: 'US', city: 'Lima', latitude: -12.04, longitude: -77.03 })
    const { result } = renderHook(() => useNearbyLocation(null))
    expect(result.current).toMatchObject({ source: 'approximate', customLocation: { lat: -12.04, lng: -77.03 }, hasAddress: false, city: 'Lima' })
  })

  it('uses the browser\'s location only when it is already granted, and never asks for it', async () => {
    setGeo({ country_code: 'US', latitude: 40.7, longitude: -74 })
    grant('granted', { latitude: 41.1, longitude: -73.9 })
    const { result } = renderHook(() => useNearbyLocation(null))
    expect(result.current.resolving).toBe(true)
    await waitFor(() => expect(result.current.source).toBe('browser'))
    expect(result.current.customLocation).toEqual({ lat: 41.1, lng: -73.9 })
    expect(result.current.resolving).toBe(false)
  })

  it.each(['prompt', 'denied'])('a %s permission leaves the approximate place and does not read the position', async (state) => {
    setGeo({ country_code: 'US', latitude: 40.7, longitude: -74 })
    grant(state, { latitude: 41.1, longitude: -73.9 })
    const { result } = renderHook(() => useNearbyLocation(null))
    await waitFor(() => expect(result.current.resolving).toBe(false))
    expect(result.current.source).toBe('approximate')
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('a permissions answer that never comes does not hold the stores back: after 1.5 s it goes on without the browser', async () => {
    vi.useFakeTimers()
    try {
      setGeo({ country_code: 'US', latitude: 40.7, longitude: -74 })
      Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: vi.fn(() => new Promise(() => {})) } })
      Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn() } })
      const { result } = renderHook(() => useNearbyLocation(null))
      expect(result.current.resolving).toBe(true)
      await act(async () => { await vi.advanceTimersByTimeAsync(1600) })
      expect(result.current.resolving).toBe(false)
      expect(result.current.source).toBe('approximate')
      expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('has no source at all without an address, a link, a granted position or an approximate place', () => {
    const { result } = renderHook(() => useNearbyLocation(null))
    expect(result.current).toMatchObject({ source: null, location: null, customLocation: null, hasAddress: false })
  })
})
