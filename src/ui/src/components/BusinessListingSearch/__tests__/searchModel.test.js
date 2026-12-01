import { describe, expect, it } from 'vitest'
import {
  CREDIBLE_DISTANCE_KM,
  buildSearchView,
  cssUrl,
  credibleDistance,
  dishOf,
  hasAnyFilter,
  isSet,
  markParts,
  moreFilterCount,
  namedStore,
  normalize,
  popularTypes,
  productsOf,
  searchEntries,
  suggestionsFor
} from '../searchModel'

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const withDishes = (id, names, extra = {}) => store(id, { categories: [{ id: id * 10, slug: `cat-${id}`, products: names.map((name, index) => ({ id: id * 100 + index, name, price: 5 + index })) }], ...extra })

describe('cssUrl', () => {
  it('quotes the address, and a quote, a backslash or a line break in it cannot end the string', () => {
    expect(cssUrl('https://img.test/a.jpg')).toBe('url("https://img.test/a.jpg")')
    expect(cssUrl('https://img.test/a"); background: red;/x\\y\n.jpg')).toBe('url("https://img.test/a%22); background: red;/x%5Cy%0A.jpg")')
  })
})

describe('words', () => {
  it('compares without case or accents, and trims', () => {
    expect(normalize('  Café Lasaña ')).toBe('cafe lasana')
  })

  it('marks the part that matches, whatever its case or accents, in the text as it is written', () => {
    expect(markParts('Pizza Margarita', 'piz')).toEqual([{ text: 'Piz', match: true }, { text: 'za Margarita', match: false }])
    expect(markParts('Crème brûlée', 'brule')).toEqual([{ text: 'Crème ', match: false }, { text: 'brûlé', match: true }, { text: 'e', match: false }])
    expect(markParts('Wrap', 'zzz')).toEqual([{ text: 'Wrap', match: false }])
    expect(markParts('Wrap', '')).toEqual([{ text: 'Wrap', match: false }])
  })
})

describe('what a store says of its distance', () => {
  it('a believable number is said, a store a continent away or without one says none', () => {
    expect(credibleDistance({ distance: 0.3 })).toBe(0.3)
    expect(credibleDistance({ distance: 0 })).toBe(0)
    expect(credibleDistance({ distance: CREDIBLE_DISTANCE_KM + 1 })).toBeNull()
    expect(credibleDistance({ distance: 804 })).toBeNull()
    expect(credibleDistance({})).toBeNull()
  })
})

describe('dishes', () => {
  it('a product is a dish with the price that is paid; a free or priceless one says none', () => {
    const offer = dishOf({ id: 1, name: 'A', price: 10, in_offer: true, offer_price: 7.5, images: 'img' }, { id: 3, slug: 'c' }, { id: 9 })
    expect(offer).toMatchObject({ id: 1, price: 7.5, regularPrice: 10, image: 'img', categoryId: 3, categorySlug: 'c', businessId: 9 })
    expect(dishOf({ id: 2, name: 'B', price: 0 }, {}, { id: 9 }).price).toBeNull()
    expect(dishOf({ id: 3, name: 'C' }, {}, { id: 9 }).price).toBeNull()
    expect(dishOf({ id: 4, name: 'D', price: 3, inventoried: true, quantity: 0 }, {}, { id: 9 }).soldOut).toBe(true)
  })

  it('only the products whose name has the term are dishes; a store that matched otherwise shows three of its menu', () => {
    const entries = searchEntries([withDishes(1, ['Pepperoni Pizza', 'Salad', 'Pizza Wrap']), withDishes(2, ['Latte', 'Mocha', 'Tea', 'Soda'])], 'pizza')
    expect(entries[0].direct.map((dish) => dish.name)).toEqual(['Pepperoni Pizza', 'Pizza Wrap'])
    expect(entries[0].menu).toEqual([])
    expect(entries[1].direct).toEqual([])
    expect(entries[1].menu.map((dish) => dish.name)).toEqual(['Latte', 'Mocha', 'Tea'])
    expect(productsOf(store(3))).toEqual([])
  })
})

describe('the results', () => {
  const stores = [
    withDishes(1, ['Pizza Uno'], { name: 'Zeta', delivery_time: '00:40', delivery_price: 0 }),
    withDishes(2, ['Big Pizza', 'Pizza Slice'], { name: 'Alpha', featured: true, delivery_time: '00:20', delivery_price: 3 }),
    store(3, { name: 'Closed Pizzeria', open: false }),
    withDishes(4, ['Pizza Tres'], { name: 'Mid', delivery_time: '00:30', delivery_price: 2 })
  ]
  const view = (extra = {}) => buildSearchView({ businesses: stores, term: 'pizza', quick: { open: false, free: false }, sort: 'near', delivery: true, ...extra })

  it('the closed stores go after the open ones, which keep the API\'s order', () => {
    expect(view().entries.map((entry) => entry.business.id)).toEqual([1, 2, 4, 3])
    expect(view().closed.map((entry) => entry.business.id)).toEqual([3])
  })

  it('recommended puts the featured first; fastest sorts by the minutes, the ones without last', () => {
    expect(view({ sort: 'rec' }).open[0].business.id).toBe(2)
    expect(view({ sort: 'fast' }).open.map((entry) => entry.business.id)).toEqual([2, 4, 1])
  })

  it('open now and free delivery narrow the stores; free is for delivery only', () => {
    expect(view({ quick: { open: true, free: false } }).entries.map((entry) => entry.business.id)).toEqual([1, 2, 4])
    expect(view({ quick: { open: false, free: true } }).entries.map((entry) => entry.business.id)).toEqual([1])
    expect(view({ quick: { open: false, free: true }, delivery: false }).entries).toHaveLength(4)
  })

  it('the dishes are those of the open stores, by price when asked', () => {
    expect(view().dishes.map(({ dish }) => dish.name)).toEqual(['Pizza Uno', 'Big Pizza', 'Pizza Slice', 'Pizza Tres'])
    expect(view().dishCount).toBe(4)
    expect(view({ sort: 'price' }).dishes.map(({ dish }) => dish.price)).toEqual([5, 5, 5, 6])
  })

  it('the store the term names is the only open one with that name', () => {
    const { entries } = buildSearchView({ businesses: [store(1, { name: 'Subway' }), store(2, { name: 'Dono\'s Pizza' }), store(3, { name: 'Subway Express', open: false })], term: 'dono', quick: {}, sort: 'rec', delivery: true })
    expect(namedStore(entries, 'dono').business.id).toBe(2)
    expect(namedStore(entries, 'subway')).toBeNull()
    expect(namedStore(entries, '')).toBeNull()
  })
})

describe('suggestions from the first letter', () => {
  const businesses = [withDishes(1, ['Pasta Bowl'], { name: 'Pizzeria' }), withDishes(2, ['Pizza Slice'], { name: 'La Pizza' }), store(3, { name: 'Sushi' })]
  const types = [{ id: 1, name: 'Pizza' }, { id: 2, name: 'Sushi' }]

  it('stores by name (the ones that start with it first), dishes and types, with nothing for an empty term', () => {
    const items = suggestionsFor({ term: 'p', businesses, types })
    expect(items.filter((item) => item.kind === 'store').map((item) => item.business.name)).toEqual(['Pizzeria', 'La Pizza'])
    expect(items.filter((item) => item.kind === 'dish').map((item) => item.dish.name)).toEqual(['Pasta Bowl', 'Pizza Slice'])
    expect(items.filter((item) => item.kind === 'type').map((item) => item.type.name)).toEqual(['Pizza'])
    expect(suggestionsFor({ term: '  ', businesses, types })).toEqual([])
  })

  it('the popular types are the ones most stores have', () => {
    const list = popularTypes([{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C', enabled: false }], [store(1, { types: [{ id: 2, name: 'B' }] }), store(2, { types: [{ id: 2, name: 'B' }, { id: 1, name: 'A' }] })])
    expect(list.map((type) => type.name)).toEqual(['B', 'A'])
  })
})

describe('the filters', () => {
  it('the API\'s "default" and the empty ones are no filter', () => {
    ;[null, undefined, '', 'default', []].forEach((value) => expect(isSet(value)).toBe(false))
    ;[1, '2', 0.5, [3]].forEach((value) => expect(isSet(value)).toBe(true))
  })

  it('counts the brands and the maximums as one group of "More filters"', () => {
    expect(moreFilterCount({ franchise_ids: [1, 2], max_eta: 15, max_distance: 'default' })).toBe(3)
    expect(moreFilterCount({})).toBe(0)
  })

  it('any of the shortcuts or filters is a filter', () => {
    expect(hasAnyFilter({ business_types: [], franchise_ids: [] }, { open: false, free: false })).toBe(false)
    expect(hasAnyFilter({ business_types: [], franchise_ids: [] }, { open: true })).toBe(true)
    expect(hasAnyFilter({ business_types: [4], franchise_ids: [] }, {})).toBe(true)
    expect(hasAnyFilter({ price_level: '2', business_types: [], franchise_ids: [] }, {})).toBe(true)
  })
})
