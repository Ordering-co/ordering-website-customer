import { describe, expect, it } from 'vitest'
import { business } from '../../../__tests__/landingFixtures'
import { directionsUrl } from '../index'

describe('directionsUrl', () => {
  it('goes to the store\'s point', () => {
    expect(directionsUrl({ ...business, location: { lat: 29.9, lng: -95.6 } })).toBe('https://www.google.com/maps/dir/?api=1&destination=29.9,-95.6')
  })

  it('a store without a point goes to its address', () => {
    expect(directionsUrl({ ...business, location: null })).toBe(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(business.address)}`)
    expect(directionsUrl({ ...business, location: { lat: 'x', lng: null } })).toContain(encodeURIComponent(business.address))
  })
})
