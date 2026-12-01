import { describe, expect, it } from 'vitest'
import { annotate, assign, cartConflict, citiesOf, distanceKm, filterStores, isOnline, matchesQuery, nextOpening, sortByCity, sortStores, telHref } from '../storeSelection'

// 2026-11-26 15:00 UTC: inside 09:00-21:00 of a store in UTC; 03:00 UTC (below) is outside
const NOON = Date.UTC(2026, 10, 26, 15, 0)
const NIGHT = Date.UTC(2026, 10, 26, 3, 0)
const day = { enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 21, minute: 0 } }] }
const SCHEDULE = [day, day, day, day, day, day, day]

// Detroit area: one degree of latitude is ~111 km, so the distances below are easy to read
const HOME = { lat: 42, lng: -83 }
const store = (id, name, km, extra = {}) => ({ id, name, slug: `s${id}`, address: `${id} Main St`, location: { lat: 42 + km / 111, lng: -83 }, timezone: 'UTC', schedule: SCHEDULE, open: true, phone: '5551230000', ...extra })
const view = (stores, now = NOON, point = HOME) => annotate(stores, point, now)
const ids = (stores) => stores.map((entry) => entry.id)

describe('distance and the stores\' own facts', () => {
  it('the haversine of two points is in km and null when one is not a point', () => {
    expect(distanceKm({ lat: 40.7128, lng: -74.006 }, { lat: 42.3601, lng: -71.0589 })).toBeCloseTo(306, -1)
    expect(distanceKm(HOME, HOME)).toBe(0)
    expect(distanceKm(null, HOME)).toBeNull()
    expect(distanceKm(HOME, { lat: 'x', lng: 1 })).toBeNull()
    expect(distanceKm(HOME, { lat: 0, lng: 0 })).toBeNull()
  })

  it('a store takes orders online unless the API says online_ordering is false', () => {
    expect(isOnline({})).toBe(true)
    expect(isOnline({ online_ordering: true })).toBe(true)
    expect(isOnline({ online_ordering: undefined })).toBe(true)
    expect(isOnline({ online_ordering: false })).toBe(false)
    expect(isOnline({ online_ordering: 0 })).toBe(false)
  })

  it('the phone link keeps the digits and the plus, and is null without a phone', () => {
    expect(telHref({ phone: '(586) 286-1300' })).toBe('tel:5862861300')
    expect(telHref({ phone: '+1 586 286 1300' })).toBe('tel:+15862861300')
    expect(telHref({ phone: '' })).toBeNull()
    expect(telHref({})).toBeNull()
  })

  it('annotate adds the distance, whether it is open in its own zone and whether it takes online orders', () => {
    const [open, closed, phone] = view([store(1, 'A', 1), store(2, 'B', 2), store(3, 'C', 3, { online_ordering: false })], NIGHT)
    expect(open.distance).toBeCloseTo(1, 1)
    expect(open.isOpen).toBe(false)
    expect(closed.online).toBe(true)
    expect(phone.online).toBe(false)
    expect(view([store(1, 'A', 1)], NOON)[0].isOpen).toBe(true)
    // no schedule: open unless the API paused it
    expect(view([{ id: 9, name: 'Z' }])[0].isOpen).toBe(true)
    expect(view([{ id: 9, name: 'Z', open: false }])[0].isOpen).toBe(false)
  })

  it('without a point there is no distance', () => {
    expect(view([store(1, 'A', 1)], NOON, null)[0].distance).toBeNull()
  })
})

describe('order of the stores', () => {
  it('the open ones first, each group by distance; a store with no distance goes last', () => {
    const stores = view([
      store(1, 'Far open', 9),
      store(2, 'Near closed', 1, { open: false }),
      store(3, 'Near open', 2),
      store(4, 'Nowhere', 0, { location: null })
    ])
    expect(ids(sortStores(stores))).toEqual([3, 1, 4, 2])
  })
})

describe('assign: pickup', () => {
  it('lists every store by distance, open first; a phone-only store is shown but never assigned', () => {
    const plan = assign({ stores: view([store(1, 'Phone', 1, { online_ordering: false }), store(2, 'Online', 2), store(3, 'Far', 5)]) })
    expect(ids(plan.primary)).toEqual([1, 2, 3])
    expect(plan.nearest.id).toBe(1)
    expect(plan.assigned.id).toBe(2)
    expect(plan.alternative.id).toBe(2)
    expect(plan.direct).toBeNull()
    expect(plan.secondary).toEqual([])
  })

  it('the nearest that takes online orders is assigned as it is; there is no alternative', () => {
    const plan = assign({ stores: view([store(1, 'A', 1), store(2, 'B', 2, { online_ordering: false })]) })
    expect(plan.assigned.id).toBe(1)
    expect(plan.alternative).toBeNull()
  })

  it('when every store is phone-only nothing is assigned', () => {
    const plan = assign({ stores: view([store(1, 'A', 1, { online_ordering: false })].concat(store(2, 'B', 2, { online_ordering: false }))) })
    expect(plan.assigned).toBeNull()
    expect(plan.nearest.id).toBe(1)
  })

  it('every store closed: allClosed, and the next opening is the soonest one', () => {
    const stores = view([store(1, 'A', 1), store(2, 'B', 2, { schedule: SCHEDULE.map(() => ({ enabled: true, lapses: [{ open: { hour: 5, minute: 0 }, close: { hour: 8, minute: 0 } }] })) })], NIGHT)
    expect(assign({ stores }).allClosed).toBe(true)
    const next = nextOpening(stores, NIGHT)
    expect(next.store.id).toBe(2)
    expect(next.dayOffset).toBe(0)
    expect(next.instant.utc().format('HH:mm')).toBe('05:00')
    expect(assign({ stores: view([store(1, 'A', 1)], NOON) }).allClosed).toBe(false)
  })

  it('a store that is open among closed ones is not "all closed"', () => {
    const stores = view([store(1, 'A', 1), store(2, 'B', 2, { open: false })])
    expect(assign({ stores }).allClosed).toBe(false)
  })

  it('nearestOpenOnly: the open nearest is not the closest by distance (that one is closed now)', () => {
    const early = SCHEDULE.map(() => ({ enabled: true, lapses: [{ open: { hour: 5, minute: 0 }, close: { hour: 8, minute: 0 } }] }))
    const plan = assign({ stores: view([store(1, 'Closed near', 1, { schedule: early }), store(2, 'Open far', 2)], NOON) })
    expect(plan.nearest.id).toBe(2)
    expect(plan.nearestOpenOnly).toBe(true)
    // the closest one is open, or every one is closed (the nearest is then the closest): nothing to qualify
    expect(assign({ stores: view([store(1, 'Open near', 1), store(2, 'Open far', 2)], NOON) }).nearestOpenOnly).toBe(false)
    expect(assign({ stores: view([store(1, 'A', 1), store(2, 'B', 2)], NIGHT) }).nearestOpenOnly).toBe(false)
    // without a point there is no "closest"
    expect(assign({ stores: view([store(1, 'Closed', 1, { schedule: early }), store(2, 'Open', 2)], NOON, null) }).nearestOpenOnly).toBe(false)
  })

  it('nothing to open: nextOpening is null', () => {
    expect(nextOpening(view([store(1, 'A', 1)], NOON), NOON)).toBeNull()
    expect(nextOpening([], NOON)).toBeNull()
  })
})

describe('assign: delivery to an address', () => {
  const stores = () => view([store(1, 'Near', 1), store(2, 'Mid', 2), store(3, 'Far', 3), store(4, 'Phone', 0.5, { online_ordering: false })])

  it('exactly one store delivers: it is entered directly', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['2']) })
    expect(plan.direct.id).toBe(2)
    expect(plan.assigned.id).toBe(2)
    expect(plan.highlightId).toBeNull()
  })

  it('with ?change_store=1 the only store is not skipped: it is highlighted', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['2']), changeStore: true })
    expect(plan.direct).toBeNull()
    expect(plan.highlightId).toBe(2)
    expect(ids(plan.primary)).toEqual([2])
    expect(ids(plan.secondary)).toEqual([4, 1, 3])
  })

  it('several deliver: they are listed first, the rest is pickup only, and the nearest of them is assigned', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['2', '3']) })
    expect(plan.direct).toBeNull()
    expect(ids(plan.primary)).toEqual([2, 3])
    expect(ids(plan.secondary)).toEqual([4, 1])
    expect(plan.assigned.id).toBe(2)
  })

  it('a phone-only store the project lists is shown (with "Call") but is never entered by itself nor assigned', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['4', '3']) })
    expect(plan.direct).toBeNull()
    expect(ids(plan.primary)).toEqual([4, 3])
    expect(plan.assigned.id).toBe(3)
    expect(plan.alternative.id).toBe(3)
    expect(plan.phoneCoverage).toBe(false)
  })

  it('only phone-only stores reach the address: they are listed, none is assigned, and it is not "nobody delivers" ', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['4']) })
    expect(plan.phoneCoverage).toBe(true)
    expect(plan.noDelivery).toBe(false)
    expect(ids(plan.primary)).toEqual([4])
    expect(ids(plan.secondary)).toEqual([1, 2, 3])
    expect(plan.direct).toBeNull()
    expect(plan.assigned).toBeNull()
  })

  it('a site that only delivers (no pickup type) lists the phone-only stores that reach the address, never an empty list', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set(['4']), pickup: false })
    expect(plan.phoneCoverage).toBe(true)
    expect(ids(plan.primary)).toEqual([4])
    expect(plan.secondary).toEqual([])
  })

  it('with closed stores: the nearest OPEN one that delivers is assigned; with none open, the nearest (it offers "Schedule for later")', () => {
    const list = (now) => view([store(1, 'Near', 1), store(2, 'Mid', 2), store(3, 'Far', 3)].map((entry) => (entry.id === 1 ? { ...entry, schedule: SCHEDULE.map(() => ({ enabled: true, lapses: [{ open: { hour: 5, minute: 0 }, close: { hour: 8, minute: 0 } }] })) } : entry)), now)
    const mixed = assign({ stores: list(NOON), delivery: true, deliverIds: new Set(['1', '2', '3']) })
    expect(ids(mixed.primary)).toEqual([2, 3, 1])
    expect(mixed.assigned.id).toBe(2)
    expect(mixed.nearestOpenOnly).toBe(true)
    const nobody = assign({ stores: list(NIGHT), delivery: true, deliverIds: new Set(['1', '2', '3']) })
    expect(nobody.allClosed).toBe(true)
    expect(nobody.assigned.id).toBe(1)
    expect(nobody.assigned.isOpen).toBe(false)
  })

  it('nobody delivers: noDelivery, with the nearest store to pick up from', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: new Set() })
    expect(plan.noDelivery).toBe(true)
    expect(plan.primary).toEqual([])
    expect(plan.nearestPickup.id).toBe(1)
    expect(plan.assigned).toBeNull()
    expect(plan.allClosed).toBe(false)
  })

  it('a site without a pickup type has nothing to offer where nobody delivers: no pickup-only stores, no nearest pickup', () => {
    const several = assign({ stores: stores(), delivery: true, deliverIds: new Set(['2', '3']), pickup: false })
    expect(ids(several.primary)).toEqual([2, 3])
    expect(several.secondary).toEqual([])
    const none = assign({ stores: stores(), delivery: true, deliverIds: new Set(), pickup: false })
    expect(none.noDelivery).toBe(true)
    expect(none.nearestPickup).toBeNull()
  })

  it('without the answer (no exact address) it asks for the address and lists every store', () => {
    const plan = assign({ stores: stores(), delivery: true, deliverIds: null })
    expect(plan.needsAddress).toBe(true)
    expect(plan.noDelivery).toBe(false)
    expect(plan.primary).toHaveLength(4)
    expect(plan.direct).toBeNull()
  })

  it('a pickup never asks for an address', () => {
    expect(assign({ stores: stores(), delivery: false }).needsAddress).toBe(false)
  })
})

describe('assign: one store', () => {
  it('a franchise of one store that takes orders online has no selector, whatever the type and change_store', () => {
    const one = view([store(1, 'Only', 1)])
    expect(assign({ stores: one }).direct.id).toBe(1)
    expect(assign({ stores: one, delivery: true, deliverIds: null }).direct.id).toBe(1)
    expect(assign({ stores: one, delivery: true, deliverIds: new Set(), changeStore: true }).direct.id).toBe(1)
  })

  it('a single phone-only store is shown: there is no menu to enter', () => {
    const plan = assign({ stores: view([store(1, 'Only', 1, { online_ordering: false })]) })
    expect(plan.direct).toBeNull()
    expect(plan.primary).toHaveLength(1)
  })
})

describe('search and filters', () => {
  const stores = view([
    store(1, 'Warren – Hoover Rd', 1, { city: { id: 1, name: 'Warren' } }),
    store(2, 'Sterling Heights', 2, { city: { id: 2, name: 'Sterling Heights' }, address: '40428 Van Dyke' }),
    store(3, 'Troy', 3, { city: 'Troy', open: false }),
    store(4, 'Montréal', 4)
  ])

  it('matches the name, the address and the city, without caring for case or accents', () => {
    expect(ids(filterStores(stores, { query: 'warren' }))).toEqual([1])
    expect(ids(filterStores(stores, { query: 'VAN dyke' }))).toEqual([2])
    expect(ids(filterStores(stores, { query: 'troy' }))).toEqual([3])
    expect(ids(filterStores(stores, { query: 'montreal' }))).toEqual([4])
    expect(ids(filterStores(stores, { query: 'nothing here' }))).toEqual([])
    expect(matchesQuery(stores[0], '  ')).toBe(true)
  })

  it('filters by city and by open now, together', () => {
    expect(ids(filterStores(stores, { city: 'Sterling Heights' }))).toEqual([2])
    expect(ids(filterStores(stores, { openNow: true }))).toEqual([1, 2, 4])
    expect(ids(filterStores(stores, { city: 'Troy', openNow: true }))).toEqual([])
  })

  it('lists the cities once, sorted', () => {
    expect(citiesOf(stores)).toEqual(['Sterling Heights', 'Troy', 'Warren'])
    expect(citiesOf([])).toEqual([])
  })
})

describe('sortByCity', () => {
  it('orders by city, then name; a store without a city goes last', () => {
    const listed = [{ id: 1, name: 'B', city: { name: 'Troy' } }, { id: 2, name: 'A' }, { id: 3, name: 'C', city: { name: 'Troy' } }, { id: 4, name: 'Z', city: { name: 'Auburn' } }]
    expect(ids(sortByCity(listed))).toEqual([4, 1, 3, 2])
  })
})

describe('cartConflict', () => {
  const stores = [{ id: 1, name: 'Warren' }, { id: 2, name: 'Troy' }, { id: 3, name: 'Utica' }]
  const carts = {
    'businessId:1': { business_id: 1, products: [{ quantity: 2 }, { quantity: 1 }] },
    'businessId:9': { business_id: 9, products: [{ quantity: 1 }] },
    'businessId:3': { business_id: 3, products: [] }
  }

  it('is the cart with products of another store of the franchise, with its store and its units', () => {
    const conflict = cartConflict({ carts, stores, target: stores[1] })
    expect(conflict.store.name).toBe('Warren')
    expect(conflict.items).toBe(3)
  })

  it('is null for the same store, for an empty cart and for a cart of a store outside the franchise', () => {
    expect(cartConflict({ carts, stores, target: stores[0] })).toBeNull()
    expect(cartConflict({ carts: { 'businessId:3': carts['businessId:3'] }, stores, target: stores[1] })).toBeNull()
    expect(cartConflict({ carts: { 'businessId:9': carts['businessId:9'] }, stores, target: stores[1] })).toBeNull()
    expect(cartConflict({ carts: {}, stores, target: stores[1] })).toBeNull()
    expect(cartConflict({ carts: undefined, stores, target: stores[1] })).toBeNull()
  })

  describe('two carts with products (A and B) when choosing C', () => {
    const franchise = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }]
    const both = {
      'businessId:1': { business_id: 1, updated_at: '2026-11-26 10:00:00', products: [{ quantity: 1 }] },
      'businessId:2': { business_id: 2, updated_at: '2026-11-26 12:00:00', products: [{ quantity: 2 }] }
    }

    it('is the cart of the current store, the remembered one, even when the other is newer', () => {
      expect(cartConflict({ carts: both, stores: franchise, target: franchise[2], currentId: 1 }).store.name).toBe('A')
      expect(cartConflict({ carts: both, stores: franchise, target: franchise[2], currentId: '2' }).store.name).toBe('B')
    })

    it('without a remembered store (or one with no products) is the most recently updated cart', () => {
      expect(cartConflict({ carts: both, stores: franchise, target: franchise[2] }).store.name).toBe('B')
      expect(cartConflict({ carts: both, stores: franchise, target: franchise[2], currentId: 3 }).store.name).toBe('B')
      expect(cartConflict({ carts: { b: both['businessId:2'], a: both['businessId:1'] }, stores: franchise, target: franchise[2] }).items).toBe(2)
    })
  })
})
