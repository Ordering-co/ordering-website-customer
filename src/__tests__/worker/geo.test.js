import { describe, it, expect } from 'vitest'
import { geoFromCf } from '../../../worker/geo.js'

describe('geoFromCf (window.__GEO__)', () => {
  it('keeps the country the boot shim reads and adds the city, region and approximate coordinates', () => {
    expect(geoFromCf({ country: 'US', city: 'New York', region: 'New York', latitude: '40.71427', longitude: '-74.00597' })).toEqual({
      country_code: 'US',
      city: 'New York',
      region: 'New York',
      latitude: 40.71,
      longitude: -74.01
    })
  })

  it('has no country when Cloudflare gives none, so the page injects nothing', () => {
    expect(geoFromCf({ city: 'Lima' }).country_code).toBeNull()
    expect(geoFromCf(undefined)).toEqual({ country_code: null })
  })

  it('leaves out what Cloudflare did not give', () => {
    expect(geoFromCf({ country: 'MX' })).toEqual({ country_code: 'MX' })
    expect(geoFromCf({ country: 'MX', city: '  ' })).toEqual({ country_code: 'MX' })
  })

  it('needs both coordinates, valid and in range', () => {
    expect(geoFromCf({ country: 'US', latitude: '40.7' })).toEqual({ country_code: 'US' })
    expect(geoFromCf({ country: 'US', latitude: 'abc', longitude: '1' })).toEqual({ country_code: 'US' })
    expect(geoFromCf({ country: 'US', latitude: '95', longitude: '1' })).toEqual({ country_code: 'US' })
    expect(geoFromCf({ country: 'US', latitude: 0, longitude: 0 })).toMatchObject({ latitude: 0, longitude: 0 })
  })

  it('caps long texts', () => {
    expect(geoFromCf({ country: 'US', city: 'x'.repeat(500) }).city).toHaveLength(80)
  })
})
