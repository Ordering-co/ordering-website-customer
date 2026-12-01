import { afterEach, describe, expect, it, vi } from 'vitest'
import { geocodeMapbox } from '../mapboxForwardGeocode'

const respond = (body, ok = true, status = 200) => vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok, status, json: async () => body })

afterEach(() => vi.restoreAllMocks())

describe('geocodeMapbox', () => {
  it('asks for the one place of the text and returns its point (Mapbox gives longitude first)', async () => {
    const fetch = respond({ features: [{ geometry: { coordinates: [-95.62, 30.09] } }] })
    expect(await geocodeMapbox(' 77375 ', { token: 'tk', language: 'en' })).toEqual({ lat: 30.09, lng: -95.62 })
    const url = new URL(fetch.mock.calls[0][0])
    expect(url.origin + url.pathname).toBe('https://api.mapbox.com/search/geocode/v6/forward')
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: '77375', limit: '1', access_token: 'tk', language: 'en' })
  })

  it('is null, without asking, with no token or no text', async () => {
    const fetch = respond({ features: [] })
    expect(await geocodeMapbox('77375', {})).toBeNull()
    expect(await geocodeMapbox('  ', { token: 'tk' })).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('is null when Mapbox knows no place, answers an error or the request fails', async () => {
    respond({ features: [] })
    expect(await geocodeMapbox('zzz', { token: 'tk' })).toBeNull()
    vi.restoreAllMocks()
    respond({}, false, 401)
    expect(await geocodeMapbox('77375', { token: 'tk' })).toBeNull()
    vi.restoreAllMocks()
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'))
    expect(await geocodeMapbox('77375', { token: 'tk' })).toBeNull()
  })
})
