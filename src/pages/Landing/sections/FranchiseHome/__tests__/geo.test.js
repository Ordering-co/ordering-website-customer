import { afterEach, describe, expect, it, vi } from 'vitest'
import { cityOf, distanceKm, locate, nearestStores, placesOf } from '../geo'

const store = (id, lat, lng, extra) => ({ id, name: `Store ${id}`, location: { lat, lng }, ...extra })

describe('distanceKm (haversine)', () => {
  it('is zero for the same point and symmetric', () => {
    const a = { lat: 29.76, lng: -95.37 }
    const b = { lat: 30.09, lng: -95.62 }
    expect(distanceKm(a, a)).toBe(0)
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 9)
  })

  it('knows a real distance: Houston to Tomball is about 42 km', () => {
    expect(distanceKm({ lat: 29.76, lng: -95.37 }, { lat: 30.09, lng: -95.62 })).toBeGreaterThan(40)
    expect(distanceKm({ lat: 29.76, lng: -95.37 }, { lat: 30.09, lng: -95.62 })).toBeLessThan(45)
  })

  it('crosses the antimeridian the short way', () => {
    expect(distanceKm({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 })).toBeCloseTo(111.2, 0)
  })
})

describe('nearestStores', () => {
  const here = { lat: 29.76, lng: -95.37 }
  const stores = [store(1, 30.09, -95.62), store(2, 29.77, -95.38), store(3, 29.79, -95.82), store(4, 40.7, -74), store(5, 29.9, -95.4)]

  it('lists the closest ones first, with their distance, at most `count`', () => {
    const nearest = nearestStores(stores, here, 3)
    // (Store 3 is a hair nearer than Store 1: 43.6 km against 43.8)
    expect(nearest.map(({ store: item }) => item.id)).toEqual([2, 5, 3])
    expect(nearest[0].km).toBeLessThan(nearest[1].km)
    expect(nearest[1].km).toBeLessThan(nearest[2].km)
    expect(nearestStores(stores, here)).toHaveLength(3)
    expect(nearestStores(stores, here, 10)).toHaveLength(5)
  })

  it('leaves out a store with no point (none, empty, text, 0,0) and keeps the others', () => {
    const list = [{ id: 1 }, store(2, null, null), store(3, 'x', 'y'), store(4, 0, 0), { id: 5, location: null }, store(6, 29.8, -95.4)]
    expect(nearestStores(list, here, 3).map(({ store: item }) => item.id)).toEqual([6])
  })

  it('keeps the list\'s order for stores at the same distance', () => {
    const list = [store(8, 30, -95), store(7, 30, -95), store(9, 30, -95)]
    expect(nearestStores(list, here, 3).map(({ store: item }) => item.id)).toEqual([8, 7, 9])
  })

  it('has nothing for no stores', () => {
    expect(nearestStores([], here)).toEqual([])
    expect(nearestStores(null, here)).toEqual([])
  })
})

describe('cityOf and placesOf', () => {
  it.each([
    ['1 Main St, Houston, TX', 'Houston'],
    ['14277 Kuykendahl Rd, Tomball, TX 77375', 'Tomball'],
    ['Carrera 7 #45-12, Bogotá, Colombia', 'Bogotá'],
    ['3176 Rochester Rd, Troy, MI 48083, USA', 'Troy'],
    ['2848 S. Old US Highway 23, Brighton, MI, USA', 'Brighton'],
    // not safe to tell: two parts, a zip in the city's part, no address, or something that is not a city
    ['Calle 5, Madrid', ''],
    ['Av. Gran Vía 12, 28001 Madrid, Spain', ''],
    ['', ''],
    [null, ''],
    ['a, ' + 'x'.repeat(60) + ', c', '']
  ])('%j → %j', (address, city) => expect(cityOf(address)).toBe(city))

  it('the places are the cities, else the names, each once and at most five', () => {
    const stores = [
      { name: 'A', address: '1 Main St, Houston, TX' },
      { name: 'B', address: '2 Oak St, houston, TX' }, // the same city, other case
      { name: 'Katy Fwy', address: '' }, // no address: its name
      { name: 'C', address: '3 Elm, Tomball, TX 77375' },
      { name: 'D', address: '4 Elm, Austin, TX' },
      { name: 'E', address: '5 Elm, Dallas, TX' },
      { name: 'F', address: '6 Elm, Plano, TX' }
    ]
    expect(placesOf(stores)).toEqual(['Houston', 'Katy Fwy', 'Tomball', 'Austin', 'Dallas'])
    expect(placesOf(stores, 2)).toEqual(['Houston', 'Katy Fwy'])
    expect(placesOf([])).toEqual([])
    expect(placesOf([{ name: '', address: '' }])).toEqual([])
  })
})

describe('locate', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('resolves the position as { lat, lng }', async () => {
    const getCurrentPosition = vi.fn((ok) => ok({ coords: { latitude: 29.76, longitude: -95.37 } }))
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })
    await expect(locate()).resolves.toEqual({ lat: 29.76, lng: -95.37 })
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
  })

  it('resolves null without permission or on an error, and without geolocation', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (_ok, fail) => fail({ code: 1 }) } })
    await expect(locate()).resolves.toBeNull()
    vi.stubGlobal('navigator', {})
    await expect(locate()).resolves.toBeNull()
    vi.stubGlobal('navigator', undefined)
    await expect(locate()).resolves.toBeNull()
  })

  it('does not take a position that is not numbers', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok) => ok({ coords: { latitude: null, longitude: undefined } }) } })
    await expect(locate()).resolves.toBeNull()
  })
})
