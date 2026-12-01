import { describe, expect, it, vi } from 'vitest'
import { cityOf, goToStore, groupByCity, minutesOf, ratingOf, splitByOpen, typesText } from '../nearbyStores'

describe('nearbyStores', () => {
  it('reads H:MM as minutes, and nothing from a store that gives none', () => {
    expect(minutesOf('0:25')).toBe(25)
    expect(minutesOf('1:05')).toBe(65)
    expect(minutesOf('0:00')).toBeNull()
    expect(minutesOf(null)).toBeNull()
    expect(minutesOf('abc')).toBeNull()
  })

  it('names the first three types and the rating with one decimal rounded down', () => {
    expect(typesText({ types: [{ name: 'Food' }, { name: 'Pizza' }, 'Bar', { name: 'Extra' }] })).toBe('Food, Pizza, Bar')
    expect(typesText({})).toBe('')
    expect(ratingOf({ reviews: { total: 4.57 } })).toBe('4.5')
    expect(ratingOf({ reviews: { total: 0 } })).toBeNull()
    expect(ratingOf({})).toBeNull()
  })

  it('splits open from closed and leaves out disabled stores', () => {
    const list = [{ id: 1, open: true }, { id: 2, open: false }, { id: 3, open: true, enabled: false }, null]
    expect(splitByOpen(list)).toEqual({ open: [{ id: 1, open: true }], closed: [{ id: 2, open: false }] })
    expect(splitByOpen(undefined)).toEqual({ open: [], closed: [] })
  })

  it('opens a store as the listing does', () => {
    const events = { emit: vi.fn() }
    goToStore(events, '/store/:business_slug', { slug: 'pizza' })
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'pizza' } })
    goToStore(events, '/menu?store=:business_slug', { slug: 'pizza' })
    expect(events.emit).toHaveBeenLastCalledWith('go_to_page', { page: 'business', search: '?store=pizza' })
    events.emit.mockClear()
    goToStore(events, '/store/:business_slug', {})
    expect(events.emit).not.toHaveBeenCalled()
  })

  it('reads the city of a store as the API gives it (an object with its name) or as a string', () => {
    expect(cityOf({ city: { id: 1, name: ' Leavenworth ', country: { name: 'US' } } })).toBe('Leavenworth')
    expect(cityOf({ city: 'Peshastin' })).toBe('Peshastin')
    expect(cityOf({ city: null })).toBe('')
    expect(cityOf({ city: { id: 3 } })).toBe('')
    expect(cityOf(undefined)).toBe('')
  })

  it('groups the stores by city in the order each city first shows, those with no city last', () => {
    const list = [
      { id: 1, city: { name: 'B' } },
      { id: 2 },
      { id: 3, city: { name: 'A' } },
      { id: 4, city: { name: 'B' } }
    ]
    expect(groupByCity(list).map((group) => [group.city, group.list.map((store) => store.id)])).toEqual([['B', [1, 4]], ['A', [3]], ['', [2]]])
    expect(groupByCity(undefined)).toEqual([])
  })
})
