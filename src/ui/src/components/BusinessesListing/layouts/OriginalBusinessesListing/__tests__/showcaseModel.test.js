import { describe, expect, it } from 'vitest'
import { INITIAL_LIST_STATE } from '../listModel'
import { SHOWCASE_CAP, SHOWCASE_PAGE, buildShowcaseView, pickCards } from '../showcaseModel'

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, open: true, featured: false, ...extra })
const ids = (list) => list.map((business) => business.id)
const view = (businesses, extra = {}) => buildShowcaseView({
  businesses,
  state: INITIAL_LIST_STATE,
  delivery: true,
  closedLast: true,
  hasMore: false,
  cap: SHOWCASE_CAP.phone,
  limit: SHOWCASE_PAGE.desktop,
  ...extra
})
const FEATURED = (count) => [...Array(count).keys()].map((index) => store(index + 1, { featured: true }))

describe('the cap on the block of dishes', () => {
  it('three on a phone, four on a desktop; the page sizes are 8 and 12', () => {
    expect(SHOWCASE_CAP).toEqual({ phone: 3, desktop: 4 })
    expect(SHOWCASE_PAGE).toEqual({ phone: 8, desktop: 12 })
    const stores = [...FEATURED(6), store(7), store(8)]
    expect(ids(view(stores, { cap: SHOWCASE_CAP.phone }).cards)).toEqual([1, 2, 3])
    expect(ids(view(stores, { cap: SHOWCASE_CAP.desktop }).cards)).toEqual([1, 2, 3, 4])
  })

  it('the featured stores over the cap stay in the list, in the API\'s order, with their count', () => {
    const stores = [store(10), ...FEATURED(5).map((business, index) => ({ ...business, id: index + 1 })), store(11)]
    // the API's order is kept for the rest: 10 first (it was first), then the featured that did not fit, then 11
    const result = view(stores, { cap: SHOWCASE_CAP.phone })
    expect(ids(result.items.filter((item) => item.card).map((item) => item.business))).toEqual([1, 2, 3])
    expect(ids(result.items.filter((item) => !item.card).map((item) => item.business))).toEqual([10, 4, 5, 11])
    expect(result.extraFeatured).toBe(2)
  })

  it('without featured stores there is no block: a clean list in the API\'s order', () => {
    const stores = [store(3), store(1), store(2)]
    const result = view(stores)
    expect(result.cards).toEqual([])
    expect(result.items.every((item) => !item.card)).toBe(true)
    expect(ids(result.items.map((item) => item.business))).toEqual([3, 1, 2])
    expect(result.extraFeatured).toBe(0)
  })

  it('a featured flag that is not the boolean true is not featured', () => {
    expect(pickCards([store(1, { featured: 1 }), store(2, { featured: 'true' }), store(3, { featured: null })], 3)).toEqual([])
  })
})

describe('closed and disabled featured stores', () => {
  it('a closed featured store takes a card only when there are not enough open ones', () => {
    const stores = [store(1, { featured: true, open: false }), store(2, { featured: true }), store(3, { featured: true }), store(4, { featured: true }), store(5, { featured: true })]
    // four open ones fill the three places of a phone: the closed one stays out of the block
    expect(ids(pickCards(stores, 3))).toEqual([2, 3, 4])
    // two open ones and room for four: the closed one comes after them
    expect(ids(pickCards([store(1, { featured: true, open: false }), store(2, { featured: true }), store(3, { featured: true })], 4))).toEqual([2, 3, 1])
  })

  it('a closed card stays in the block with closed_stores last; a closed row goes to "Opens later" once all is loaded', () => {
    const stores = [store(1, { featured: true, open: false }), store(2, { featured: true }), store(3), store(4, { open: false })]
    const result = view(stores, { cap: SHOWCASE_CAP.desktop })
    expect(result.items.filter((item) => item.card).map((item) => item.business.id)).toEqual([2, 1])
    expect(ids(result.later)).toEqual([4])
    expect(result.laterCount).toBe(1)
    // more to load: the closed stores wait (the API orders by distance: later pages bring open ones)
    expect(view(stores, { cap: SHOWCASE_CAP.desktop, hasMore: true }).later).toEqual([])
    // mixed: everything in its place, no group
    const mixed = view(stores, { cap: SHOWCASE_CAP.desktop, closedLast: false })
    expect(mixed.later).toEqual([])
    expect(ids(mixed.items.map((item) => item.business))).toEqual([2, 1, 3, 4])
  })

  // with only closed stores loaded and more to load, the list was only "Show more"
  it('with no open store loaded the closed ones show at once, even while there is more to load', () => {
    const closed = [store(1, { open: false }), store(2, { open: false }), store(3, { enabled: false })]
    const result = view(closed, { hasMore: true })
    expect(result.items).toEqual([])
    expect(ids(result.later)).toEqual([1, 2, 3])
    expect(result.laterCount).toBe(3)
    // one open store and they wait for the last page again
    expect(view([...closed, store(4)], { hasMore: true }).later).toEqual([])
    // closed featured stores are cards (nothing else is open): the closed rows still come, in their group
    const featuredClosed = [store(1, { featured: true, open: false }), store(2, { open: false })]
    const withCard = view(featuredClosed, { hasMore: true })
    expect(withCard.items.map((item) => item.business.id)).toEqual([1])
    expect(ids(withCard.later)).toEqual([2])
  })

  it('a disabled featured store is never a card', () => {
    expect(pickCards([store(1, { featured: true, enabled: false }), store(2, { featured: true })], 3).map((business) => business.id)).toEqual([2])
  })
})

describe('the first page decides the cards', () => {
  it('a featured store that arrives on a later page does not climb to the block', () => {
    const first = [...Array(12).keys()].map((index) => store(index + 1))
    const later = store(99, { featured: true })
    expect(view([...first, later]).cards).toEqual([])
    // within the first twelve it does
    expect(ids(view([store(1), store(2, { featured: true }), ...first.slice(2)]).cards)).toEqual([2])
  })
})

// ordering, filtering or searching must not make other stores ask for their dishes
describe('the block of dishes is the default view\'s', () => {
  const stores = [
    store(1, { featured: true, delivery_price: 3 }),
    store(2, { featured: true, delivery_price: 3 }),
    store(3, { featured: true, delivery_price: 3 }),
    store(4, { featured: true, delivery_price: 0 }),
    store(5, { featured: true, delivery_price: 0 }),
    store(6, { delivery_price: 0 })
  ]
  const cardIds = (result) => ids(result.items.filter((item) => item.card).map((item) => item.business))

  it('a filter takes cards away or keeps them, and never makes another store a card', () => {
    expect(cardIds(view(stores))).toEqual([1, 2, 3])
    const free = view(stores, { state: { ...INITIAL_LIST_STATE, free: true } })
    expect(free.items.map((item) => item.business.id)).toEqual([4, 5, 6])
    expect(cardIds(free)).toEqual([])
    expect(free.cards).toEqual([])
    // the cards that pass the filter stay cards
    const some = view(stores, { state: { ...INITIAL_LIST_STATE, openOnly: true } })
    expect(cardIds(some)).toEqual([1, 2, 3])
  })

  it('another order moves a card, and still at most the cap are cards', () => {
    const fastest = view(stores.map((business, index) => ({ ...business, delivery_time: `00:${50 - index * 5}` })), { state: { ...INITIAL_LIST_STATE, sort: 'fast' } })
    expect(fastest.items.map((item) => item.business.id)).toEqual([6, 5, 4, 3, 2, 1])
    expect(cardIds(fastest)).toEqual([3, 2, 1])
    expect(fastest.items.filter((item) => item.card)).toHaveLength(SHOWCASE_CAP.phone)
  })
})

describe('paging and the other orders', () => {
  it('shows `limit` stores (cards first) and counts the rest as hidden; the closed ones wait for them', () => {
    const stores = [...FEATURED(2), ...[...Array(10).keys()].map((index) => store(index + 3)), store(20, { open: false })]
    const result = view(stores, { limit: 8 })
    expect(result.items).toHaveLength(8)
    expect(result.hidden).toBe(4)
    expect(result.later).toEqual([])
    const all = view(stores, { limit: 16 })
    expect(all.hidden).toBe(0)
    expect(ids(all.later)).toEqual([20])
  })

  it('another order or a filter puts every store where it belongs, cards among rows', () => {
    const stores = [store(1, { delivery_time: '00:50' }), store(2, { featured: true, delivery_time: '00:10' }), store(3, { delivery_time: '00:30' })]
    const fastest = view(stores, { state: { ...INITIAL_LIST_STATE, sort: 'fast' } })
    expect(fastest.plain).toBe(false)
    expect(fastest.items.map((item) => [item.business.id, item.card])).toEqual([[2, true], [3, false], [1, false]])
    const sorted = view(stores, { state: { ...INITIAL_LIST_STATE, sort: 'fast' }, cap: 0 })
    expect(sorted.items.every((item) => !item.card)).toBe(true)
  })

  it('the featured stores are not moved up in the recommended order: the API\'s order stands', () => {
    const stores = [store(1), store(2), store(3, { featured: true })]
    expect(ids(view(stores, { cap: 0 }).items.map((item) => item.business))).toEqual([1, 2, 3])
  })
})
