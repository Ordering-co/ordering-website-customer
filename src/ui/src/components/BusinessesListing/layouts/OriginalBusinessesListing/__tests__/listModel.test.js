import { describe, expect, it } from 'vitest'
import {
  INITIAL_LIST_STATE,
  activeFilterCount,
  buildListView,
  businessDistance,
  businessFee,
  businessMinutes,
  businessRating,
  effectiveListState,
  filterBusinesses,
  formatMinutes,
  formatRating,
  hasActiveListState,
  hasFewStores,
  headingUnder,
  isBusinessOpen,
  isDeliveryOrder,
  knownTypeCounts,
  listingPageSize,
  parseTimeMinutes,
  sortBusinesses,
  storeCount,
  typeCounts
} from '../listModel'

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, open: true, featured: false, ...extra })
const ids = (list) => list.map((business) => business.id)
const state = (changes = {}) => ({ ...INITIAL_LIST_STATE, ...changes })

describe('what a store says', () => {
  it('reads the time as minutes, and a time of nothing is no data', () => {
    expect(parseTimeMinutes('00:25')).toBe(25)
    expect(parseTimeMinutes('1:15')).toBe(75)
    expect(parseTimeMinutes('02:00:00')).toBe(120)
    expect(parseTimeMinutes('00:00')).toBeNull()
    expect(parseTimeMinutes(null)).toBeNull()
    expect(parseTimeMinutes(undefined)).toBeNull()
    expect(parseTimeMinutes('soon')).toBeNull()
  })

  it('a delivery reads the delivery time, a pickup the pickup time', () => {
    const business = store(1, { delivery_time: '00:30', pickup_time: '00:10' })
    expect(businessMinutes(business, true)).toBe(30)
    expect(businessMinutes(business, false)).toBe(10)
  })

  it('a fee of 0 is free, a missing fee is no data', () => {
    expect(businessFee(store(1, { delivery_price: 0 }))).toBe(0)
    expect(businessFee(store(1, { delivery_price: 4.5 }))).toBe(4.5)
    expect(businessFee(store(1))).toBeNull()
    expect(businessFee(store(1, { delivery_price: null }))).toBeNull()
  })

  it('nobody rated is no rating', () => {
    expect(businessRating(store(1, { reviews: { total: 4.6 } }))).toBe(4.6)
    expect(businessRating(store(1, { reviews: { total: 0 } }))).toBeNull()
    expect(businessRating(store(1))).toBeNull()
  })

  it('a distance of 0 is a store next door; a missing one is no data', () => {
    expect(businessDistance(store(1, { distance: 0 }))).toBe(0)
    expect(businessDistance(store(1, { distance: 2.4 }))).toBe(2.4)
    expect(businessDistance(store(1))).toBeNull()
    expect(businessDistance(store(1, { distance: null }))).toBeNull()
    expect(businessDistance(store(1, { distance: -1 }))).toBeNull()
  })

  it('open means open and not disabled; only the delivery types deliver', () => {
    expect(isBusinessOpen(store(1))).toBe(true)
    expect(isBusinessOpen(store(1, { enabled: false }))).toBe(false)
    expect(isBusinessOpen(store(1, { open: false }))).toBe(false)
    expect([1, 7].map(isDeliveryOrder)).toEqual([true, true])
    expect([2, 3, 4, 5, 8].map(isDeliveryOrder)).toEqual([false, false, false, false, false])
  })

  it('writes minutes and a rating as the list shows them', () => {
    const units = { min: 'min', hour: 'h' }
    expect(formatMinutes(25, units)).toBe('25 min')
    expect(formatMinutes(120, units)).toBe('2 h')
    expect(formatMinutes(75, units)).toBe('1 h 15 min')
    expect(formatRating(4.96)).toBe('4.9')
    expect(formatRating(5)).toBe('5.0')
  })
})

describe('filters', () => {
  const stores = [
    store(1, { delivery_time: '00:20', delivery_price: 0, reviews: { total: 4.8 }, types: [{ id: 1, name: 'Pizza' }] }),
    store(2, { open: false, delivery_time: '00:50', delivery_price: 3, reviews: { total: 4.2 }, types: [{ id: 2, name: 'Sushi' }] }),
    store(3, { delivery_price: 6, types: [{ id: 1, name: 'Pizza' }, { id: 2, name: 'Sushi' }] })
  ]

  it('each shortcut narrows; no shortcut keeps them all', () => {
    expect(ids(filterBusinesses(stores, state(), true))).toEqual([1, 2, 3])
    expect(ids(filterBusinesses(stores, state({ openOnly: true }), true))).toEqual([1, 3])
    expect(ids(filterBusinesses(stores, state({ free: true }), true))).toEqual([1])
    // a store without a time is not "up to 30 minutes"
    expect(ids(filterBusinesses(stores, state({ fast: true }), true))).toEqual([1])
    expect(ids(filterBusinesses(stores, state({ top: true }), true))).toEqual([1])
    // the type is not a filter of the loaded stores: it asks the API (the controller's `businessTypeSelected`)
    expect(ids(filterBusinesses(stores, state({ typeId: 2 }), true))).toEqual([1, 2, 3])
  })

  it('a pickup has no fee: the free delivery shortcut and the order by fee do not apply', () => {
    expect(effectiveListState(state({ free: true, sort: 'cheap' }), false)).toMatchObject({ free: false, sort: 'rec' })
    expect(ids(filterBusinesses(stores, state({ free: true }), false))).toEqual([1, 2, 3])
    expect(activeFilterCount(state({ free: true }), false)).toBe(0)
    expect(activeFilterCount(state({ free: true, top: true }), true)).toBe(2)
  })

  it('counts the stores of each type, in the order the types show up', () => {
    expect(typeCounts(stores)).toEqual([{ id: 1, name: 'Pizza', count: 2 }, { id: 2, name: 'Sushi', count: 2 }])
    expect(typeCounts([store(1)])).toEqual([])
    // the counts are said only when the stores loaded are every store: no more pages and no type chosen (it asks the API)
    expect(knownTypeCounts(stores, { hasMore: false, typeSelected: null })).toEqual(new Map([[1, 2], [2, 2]]))
    expect(knownTypeCounts(stores, { hasMore: true, typeSelected: null })).toBeNull()
    expect(knownTypeCounts(stores, { hasMore: false, typeSelected: 1 })).toBeNull()
  })
})

describe('order', () => {
  const stores = [
    store(1, { delivery_time: '00:40', delivery_price: 2, reviews: { total: 4.1, reviews_count: 3 } }),
    store(2, { featured: true, delivery_time: '00:15', delivery_price: 5, reviews: { total: 4.9, reviews_count: 10 } }),
    store(3, { reviews: { total: 4.9, reviews_count: 50 } }),
    store(4, { delivery_time: '00:30', delivery_price: 0 })
  ]

  it('recommended is the API order with the featured stores first', () => {
    expect(ids(sortBusinesses(stores, 'rec', true))).toEqual([2, 1, 3, 4])
  })

  it('fastest puts the stores without a time last, and keeps the API order among them', () => {
    expect(ids(sortBusinesses(stores, 'fast', true))).toEqual([2, 4, 1, 3])
  })

  it('cheapest delivery puts the stores without a fee last', () => {
    expect(ids(sortBusinesses(stores, 'cheap', true))).toEqual([4, 1, 2, 3])
  })

  it('top rated ties on how many rated', () => {
    expect(ids(sortBusinesses(stores, 'rating', true))).toEqual([3, 2, 1, 4])
  })

  // the featured stores of a later page do not jump over what "Show more" left above them
  it('recommended raises only the featured stores of the first page; a later page is added below, in the API order', () => {
    const loaded = [store(1), store(2, { featured: true }), store(3), store(4, { featured: true }), store(5)]
    const first = new Set(loaded.slice(0, 3))
    expect(ids(sortBusinesses(loaded, 'rec', true, first))).toEqual([2, 1, 3, 4, 5])
    expect(ids(sortBusinesses(loaded, 'rec', true))).toEqual([2, 4, 1, 3, 5])
    // the first page of the view is the first page of the loaded stores, not of what a filter left
    const view = buildListView({ businesses: loaded, state: state({ openOnly: true }), delivery: true, closedLast: false, hasMore: true, firstPage: 3 })
    expect(ids(view.rows)).toEqual([2, 1, 3, 4, 5])
  })

  it('does not change the list it is given', () => {
    const copy = [...stores]
    sortBusinesses(stores, 'fast', true)
    expect(stores).toEqual(copy)
  })
})

describe('buildListView', () => {
  const stores = [store(1), store(2, { open: false }), store(3), store(4, { enabled: false })]

  it('closed last: the open stores are the rows and the closed ones wait for the last page', () => {
    const more = buildListView({ businesses: stores, state: state(), delivery: true, closedLast: true, hasMore: true })
    expect(ids(more.rows)).toEqual([1, 3])
    expect(more.later).toEqual([])
    expect(more.laterCount).toBe(2)
    const last = buildListView({ businesses: stores, state: state(), delivery: true, closedLast: true, hasMore: false })
    expect(ids(last.later)).toEqual([2, 4])
    expect(last.openCount).toBe(2)
    expect(last.matches).toBe(4)
  })

  // with nothing open loaded and more to load the list was only "Show more"
  it('closed last and no open store loaded while there is more: the closed ones show in their group', () => {
    const closed = [store(2, { open: false }), store(4, { enabled: false })]
    const view = buildListView({ businesses: closed, state: state(), delivery: true, closedLast: true, hasMore: true })
    expect(view.rows).toEqual([])
    expect(ids(view.later)).toEqual([2, 4])
    expect(view.laterCount).toBe(2)
    expect(view.matches).toBe(2)
    // as soon as one open store is loaded they wait again for the last page
    const withOpen = buildListView({ businesses: [...closed, store(5)], state: state(), delivery: true, closedLast: true, hasMore: true })
    expect(ids(withOpen.rows)).toEqual([5])
    expect(withOpen.later).toEqual([])
    // a filter that leaves only closed stores is the same case
    const filtered = buildListView({ businesses: [store(1, { delivery_price: 3 }), store(2, { open: false, delivery_price: 0 })], state: state({ free: true }), delivery: true, closedLast: true, hasMore: true })
    expect(ids(filtered.later)).toEqual([2])
  })

  it('mixed: every store in its place, no group of closed ones', () => {
    const view = buildListView({ businesses: stores, state: state(), delivery: true, closedLast: false, hasMore: false })
    expect(ids(view.rows)).toEqual([1, 2, 3, 4])
    expect(view.later).toEqual([])
  })

  it('the filters apply before the groups', () => {
    const view = buildListView({ businesses: stores, state: state({ openOnly: true }), delivery: true, closedLast: true, hasMore: false })
    expect(ids(view.rows)).toEqual([1, 3])
    expect(view.later).toEqual([])
  })
})

describe('the number of stores the controls say', () => {
  it('is the API\'s total (a type and a search go to the API), never less than what is loaded', () => {
    expect(storeCount({ shortcuts: false, hasMore: true, total: 30, matches: 12 })).toBe(30)
    expect(storeCount({ shortcuts: false, hasMore: false, total: 30, matches: 31 })).toBe(31)
    expect(storeCount({ shortcuts: false, hasMore: false, total: null, matches: 5 })).toBe(5)
    expect(storeCount({ shortcuts: false, hasMore: false, total: 0, matches: 0 })).toBe(0)
  })

  it('with a shortcut it is what they leave of every store, and unknown while there are more pages', () => {
    expect(storeCount({ shortcuts: true, hasMore: false, total: 30, matches: 7 })).toBe(7)
    expect(storeCount({ shortcuts: true, hasMore: true, total: 30, matches: 7 })).toBeNull()
  })
})

describe('what the page keeps on screen, and the headings', () => {
  it('a shortcut or another order is something the visitor chose; a pickup drops what it cannot do', () => {
    expect(hasActiveListState(state(), true)).toBe(false)
    expect(hasActiveListState(state({ openOnly: true }), true)).toBe(true)
    expect(hasActiveListState(state({ sort: 'fast' }), false)).toBe(true)
    expect(hasActiveListState(state({ sort: 'cheap' }), true)).toBe(true)
    expect(hasActiveListState(state({ sort: 'cheap', free: true }), false)).toBe(false)
  })

  it('a heading goes one level under another and never past h4', () => {
    expect([headingUnder('h1'), headingUnder('h2'), headingUnder('h3'), headingUnder('h4')]).toEqual(['h2', 'h3', 'h4', 'h4'])
  })
})

describe('the box and the page size', () => {
  it('hides for three stores or fewer in all, unless someone searches or filters', () => {
    expect(hasFewStores({ total: 3, loaded: 3 })).toBe(true)
    expect(hasFewStores({ total: 1, loaded: 1 })).toBe(true)
    expect(hasFewStores({ total: 4, loaded: 4 })).toBe(false)
    expect(hasFewStores({ total: 2, loaded: 2, searching: true })).toBe(false)
    expect(hasFewStores({ total: 2, loaded: 2, filtering: true })).toBe(false)
  })

  it('counts the API total, and the loaded stores while the total is unknown; nothing loaded is not few', () => {
    expect(hasFewStores({ total: 40, loaded: 2 })).toBe(false)
    expect(hasFewStores({ total: null, loaded: 2 })).toBe(true)
    expect(hasFewStores({ total: null, loaded: 0 })).toBe(false)
    expect(hasFewStores({ total: 0, loaded: 0 })).toBe(false)
  })

  it('the list reads 20 a page, the grid and the showcase 12, the call center keeps 25', () => {
    expect(listingPageSize('list')).toBe(20)
    expect(listingPageSize('grid')).toBe(12)
    expect(listingPageSize('showcase')).toBe(12)
    expect(listingPageSize('list', { isCustomerMode: true })).toBe(25)
    expect(listingPageSize('grid', { isCustomerMode: true })).toBe(25)
  })
})
