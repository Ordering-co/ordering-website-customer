import { describe, expect, it, vi } from 'vitest'
import { autoFeatured, dealsByCategory, fetchDeals, fetchFeatured, fetchFeaturedState, fetchMenu, fetchReviews, homeMenu, isFoodCategory, menuByCategory, nextOpenMoment, orderMenuCategories, pickLeadDish } from '../landingReads'

// A menu like Demo Kitchen's (public API, shortened): promotion list, sides, drinks, the store's own "Featured items", mains
const categories = [
  { id: 1, name: 'Save on Select Items', rank: 1 },
  { id: 2, name: 'SIDE DISHES', rank: 2 },
  { id: 3, name: 'DRINKS', rank: 3 },
  { id: 4, name: 'Featured items', rank: 4 },
  { id: 5, name: 'DONBURI', rank: 5 },
  { id: 6, name: 'NABE & UDON', rank: 6 },
  { id: 7, name: 'Meal Deals', rank: 7 },
  { id: 8, name: 'Extras', rank: 8 }
]
const photo = (id) => `https://img.test/${id}.jpg`
const product = (id, categoryId, extra = {}) => ({ id, name: `Dish ${id}`, price: 5 + id, featured: false, images: photo(id), slug: `dish-${id}`, category_id: categoryId, ...extra })
const products = [
  product(1, 1), product(2, 2), product(3, 3), product(4, 5), product(5, 5), product(6, 6), product(7, 6), product(8, 8),
  product(9, 2), product(10, 7), product(11, 5, { images: null })
]

const ids = (dishes) => dishes.map((dish) => dish.id)

describe('isFoodCategory', () => {
  it.each([
    'Extras', 'EXTRAS', 'Extra', 'Drinks', 'Soft Drinks', 'Beverages', 'Add-ons', 'Add ons', 'Sauces', 'Save on Select Items', 'SAVE ON lunch', 'Meal Deals', 'Combos', 'Deals',
    // the live API's names carry a suffix in another script (nabe)
    'DRINKS 飲料', 'Extras 其他', 'Popular Meal Deals 套餐', 'Sauces 醬汁'
  ])('%s is not food', (name) => {
    expect(isFoodCategory({ name })).toBe(false)
  })

  it.each([
    'Donburi', 'SIDE DISHES', 'Nabe & Udon', 'Featured items', 'Ideal for sharing', 'Extra spicy',
    'SIDE DISHES 小吃', 'BLACK CURRY 黑咖喱', 'DONBURI 丼飯', 'NABE 鍋物', 'APPETIZER 前菜', 'UDON & NOODLES 烏冬 & 面'
  ])('%s is food', (name) => {
    expect(isFoodCategory({ name })).toBe(true)
  })
})

describe('autoFeatured', () => {
  it('the dishes the store flagged, and it is not automatic', () => {
    const flagged = products.map((item) => (item.id === 6 || item.id === 2 ? { ...item, featured: true } : item))
    const { dishes, auto } = autoFeatured(flagged, categories)
    expect(ids(dishes)).toEqual([2, 6])
    expect(auto).toBe(false)
    expect(dishes[0]).toEqual({ id: 2, name: 'Dish 2', description: null, price: 7, image: photo(2), slug: 'dish-2', category_id: 2 })
  })

  it('at most the limit of flagged dishes', () => {
    const many = Array.from({ length: 12 }, (_, index) => product(index + 1, 5, { featured: true }))
    expect(autoFeatured(many, categories).dishes).toHaveLength(8)
    expect(autoFeatured(many, categories, 3).dishes).toHaveLength(3)
  })

  it('none flagged: the store\'s own "Featured…" list with a photo first, then one dish of each food category', () => {
    const own = [...products, product(20, 4), product(21, 4, { images: null }), product(22, 4)]
    const { dishes, auto } = autoFeatured(own, categories)
    expect(auto).toBe(true)
    // the list's two dishes with a photo (the third has none), then the rounds over the food categories in the menu's order
    expect(ids(dishes)).toEqual([20, 22, 2, 4, 6, 9, 5, 7])
  })

  it('no own list: one dish with a photo of each food category by rounds, in the menu\'s order', () => {
    const { dishes, auto } = autoFeatured(products, categories.filter((category) => category.id !== 4))
    expect(auto).toBe(true)
    // SIDE DISHES (2), DONBURI (4), NABE & UDON (6), then the second round 9, 5, 7: promotions, drinks, deals and extras are skipped
    expect(ids(dishes)).toEqual([2, 4, 6, 9, 5, 7])
  })

  it('never takes a dish without a photo, and skips a deals list even when it is called "Best deals"', () => {
    const list = [{ id: 1, name: 'Best deals' }, { id: 2, name: 'Mains' }]
    const items = [product(1, 1), product(2, 2, { images: null }), product(3, 2)]
    expect(ids(autoFeatured(items, list).dishes)).toEqual([3])
  })

  it('the menu\'s order is the categories\' rank when the API gives one', () => {
    const list = [{ id: 1, name: 'B', rank: 2 }, { id: 2, name: 'A', rank: 1 }]
    expect(ids(autoFeatured([product(1, 1), product(2, 2)], list).dishes)).toEqual([2, 1])
  })

  it('without the categories (their read failed) one dish per category id, in the order they appear', () => {
    const { dishes, auto } = autoFeatured([product(1, 7), product(2, 7), product(3, 9), product(4, 9)], [])
    expect(auto).toBe(true)
    expect(ids(dishes)).toEqual([1, 3, 2, 4])
  })

  it('a store with no dishes has none, automatic', () => {
    expect(autoFeatured([], categories)).toEqual({ dishes: [], auto: true })
    expect(autoFeatured(undefined, undefined)).toEqual({ dishes: [], auto: true })
  })

  it('takes a dish already read (`image`) as well as a product of the API (`images`)', () => {
    const read = { id: 1, name: 'Birria', price: 14, image: photo(1), category_id: 5 }
    expect(autoFeatured([read], [{ id: 5, name: 'Mains' }]).dishes[0].image).toBe(photo(1))
  })
})

describe('pickLeadDish', () => {
  it('is the first dish at or above the median price, not an opening side', () => {
    const dishes = [{ id: 1, price: 3.9 }, { id: 2, price: 8.88 }, { id: 3, price: 4.5 }, { id: 4, price: 12 }]
    // the median is (4.5 + 8.88) / 2
    expect(pickLeadDish(dishes).id).toBe(2)
  })

  it('an odd list: the middle price counts', () => {
    expect(pickLeadDish([{ id: 1, price: 2 }, { id: 2, price: 9 }, { id: 3, price: 5 }]).id).toBe(2)
    expect(pickLeadDish([{ id: 1, price: 6 }, { id: 2, price: 9 }, { id: 3, price: 5 }]).id).toBe(1)
  })

  it('all the same price: the first', () => {
    expect(pickLeadDish([{ id: 1, price: 7 }, { id: 2, price: 7 }]).id).toBe(1)
  })

  it('one dish is the lead; none is null; dishes without a price count only when none has one', () => {
    expect(pickLeadDish([{ id: 1, price: 3 }]).id).toBe(1)
    expect(pickLeadDish([])).toBeNull()
    expect(pickLeadDish(undefined)).toBeNull()
    expect(pickLeadDish([{ id: 1 }, { id: 2, price: 4 }]).id).toBe(2)
    expect(pickLeadDish([{ id: 1 }, { id: 2 }]).id).toBe(1)
  })
})

// The categories of nabe as the live API names them (business 1, rank order), the store's own list among them
describe('menuByCategory with the names of the live API', () => {
  const live = [
    'Save on Select Items', 'SIDE DISHES 小吃', 'DRINKS 飲料', 'Featured items', 'Extras 其他', 'Popular Meal Deals 套餐',
    'BLACK CURRY 黑咖喱', 'DONBURI 丼飯', 'NABE 鍋物', 'APPETIZER 前菜', 'UDON & NOODLES 烏冬 & 面'
  ].map((name, index) => ({ id: index + 1, name, rank: index + 1 }))
  const idOf = (name) => live.find((category) => category.name === name).id
  // the favorites list repeats dishes and has the most of them: by number of dishes it would come first
  const items = []
  let id = 1
  const add = (name, count) => { for (let n = 0; n < count; n++) items.push(product(id++, idOf(name))) }
  add('Featured items', 9)
  add('SIDE DISHES 小吃', 5)
  add('DRINKS 飲料', 3)
  add('Extras 其他', 4)
  add('Popular Meal Deals 套餐', 6)
  add('Save on Select Items', 6)
  add('BLACK CURRY 黑咖喱', 3)
  add('DONBURI 丼飯', 7)
  add('NABE 鍋物', 4)
  add('APPETIZER 前菜', 4)
  add('UDON & NOODLES 烏冬 & 面', 5)

  it('has only the food categories: not the favorites list, the deals, the drinks, the extras nor the promotions', () => {
    const names = menuByCategory(items, live).map((category) => category.name)
    expect(names).toEqual(['SIDE DISHES 小吃', 'BLACK CURRY 黑咖喱', 'DONBURI 丼飯', 'NABE 鍋物', 'APPETIZER 前菜', 'UDON & NOODLES 烏冬 & 面'])
  })

  it('the automatic order opens with the main with most dishes, never the favorites list', () => {
    const ordered = orderMenuCategories(menuByCategory(items, live)).map((category) => category.name)
    expect(ordered).toEqual(['DONBURI 丼飯', 'UDON & NOODLES 烏冬 & 面', 'NABE 鍋物', 'BLACK CURRY 黑咖喱', 'SIDE DISHES 小吃', 'APPETIZER 前菜'])
  })

  it('the featured dishes of a store that flagged none come from its own list first, then one dish of each food category', () => {
    const { dishes } = autoFeatured(items, live, 12)
    const categoryOf = (dish) => live.find((category) => category.id === dish.category_id).name
    expect(dishes.slice(0, 9).every((dish) => categoryOf(dish) === 'Featured items')).toBe(true)
    // the rounds after it never take the deals, drinks, extras or promotions
    expect(dishes.slice(9).map(categoryOf)).toEqual(['SIDE DISHES 小吃', 'BLACK CURRY 黑咖喱', 'DONBURI 丼飯'])
  })

  it('the meal deals are the deals categories only: not the "Save on…" promotion list', () => {
    const deals = dealsByCategory(items, live)
    expect(deals.map((category) => [category.name, category.count])).toEqual([['Popular Meal Deals 套餐', 6]])
    expect(deals[0].dishes[0]).toMatchObject({ category_id: idOf('Popular Meal Deals 套餐') })
  })

  it('a store without deals has none', () => {
    expect(dealsByCategory([product(1, 1)], [{ id: 1, name: 'Mains' }])).toEqual([])
  })

  it('a second favorites list ("Best sellers") is not food either', () => {
    expect(menuByCategory([product(1, 1), product(2, 2)], [{ id: 1, name: 'Best sellers' }, { id: 2, name: 'Mains' }]).map((category) => category.id)).toEqual([2])
  })
})

describe('menuByCategory, orderMenuCategories, homeMenu', () => {
  const menu = menuByCategory(products, categories)

  it('the food categories with dishes, in the menu\'s order, each with its count and dishes', () => {
    expect(menu.map((category) => [category.id, category.name, category.count])).toEqual([[2, 'SIDE DISHES', 2], [5, 'DONBURI', 3], [6, 'NABE & UDON', 2]])
    const donburi = menu.find((category) => category.id === 5)
    expect(ids(donburi.dishes)).toEqual([4, 5, 11])
    expect(donburi.dishes[2].image).toBeNull()
  })

  it('leaves out promotion lists, drinks, extras and deals', () => {
    expect(menu.map((category) => category.id)).not.toContain(1)
    expect(menu.map((category) => category.id)).not.toContain(3)
    expect(menu.map((category) => category.id)).not.toContain(7)
    expect(menu.map((category) => category.id)).not.toContain(8)
  })

  it('the automatic order: the mains first, the one with most dishes at the front, then the sides', () => {
    expect(orderMenuCategories(menu).map((category) => category.name)).toEqual(['DONBURI', 'NABE & UDON', 'SIDE DISHES'])
  })

  it('a side list keeps the menu\'s order among the sides, and mains with the same count keep it among themselves', () => {
    const list = [
      { id: 1, name: 'Starters', count: 5, dishes: [] },
      { id: 2, name: 'Noodles', count: 3, dishes: [] },
      { id: 3, name: 'Rice', count: 3, dishes: [] },
      { id: 4, name: 'Desserts', count: 9, dishes: [] },
      { id: 5, name: 'Grill', count: 4, dishes: [] }
    ]
    expect(orderMenuCategories(list).map((category) => category.name)).toEqual(['Grill', 'Noodles', 'Rice', 'Starters', 'Desserts'])
  })

  it('the home menu shows at most N dishes of each category and keeps the total for "See all N"', () => {
    const home = homeMenu(menu, 2)
    const donburi = home.find((category) => category.id === 5)
    expect(donburi.dishes).toHaveLength(2)
    expect(donburi.count).toBe(3)
    expect(home.find((category) => category.id === 2).dishes).toHaveLength(2)
  })

  it('a store with no categories read groups the dishes by category id', () => {
    expect(menuByCategory([product(1, 7), product(2, 9), product(3, 7)], []).map((category) => [category.id, category.count])).toEqual([[7, 2], [9, 1]])
  })

  it('no products: an empty menu', () => {
    expect(menuByCategory([], categories)).toEqual([])
    expect(menuByCategory(undefined, undefined)).toEqual([])
  })
})

// A store with subcategories: the dishes sit in a subcategory (`category_id` is its id) and belong to its root's section
describe('subcategories', () => {
  // as the store page's categories come: nested under their root with `subcategories`
  const nested = [
    { id: 10, name: 'Mains', rank: 2, subcategories: [{ id: 11, name: 'Pasta', rank: 2, parent_category_id: 10 }, { id: 12, name: 'Grill', rank: 1, parent_category_id: 10, subcategories: [{ id: 13, name: 'Steaks', rank: 1, parent_category_id: 12 }] }] },
    { id: 20, name: 'Drinks', rank: 3, subcategories: [{ id: 21, name: 'Wine', rank: 1, parent_category_id: 20 }] },
    { id: 30, name: 'Weekday Combos', rank: 1, subcategories: [{ id: 31, name: 'Lunch', rank: 1, parent_category_id: 30 }] }
  ]
  // as `params=…,parent_category_id` lists them: every row, a subcategory with its parent's id
  const flat = [
    { id: 11, name: 'Pasta', rank: 2, parent_category_id: 10 },
    { id: 13, name: 'Steaks', rank: 1, parent_category_id: 12 },
    { id: 30, name: 'Weekday Combos', rank: 1, parent_category_id: null },
    { id: 10, name: 'Mains', rank: 2, parent_category_id: null },
    { id: 12, name: 'Grill', rank: 1, parent_category_id: 10 },
    { id: 20, name: 'Drinks', rank: 3, parent_category_id: null },
    { id: 21, name: 'Wine', rank: 1, parent_category_id: 20 },
    { id: 31, name: 'Lunch', rank: 1, parent_category_id: 30 }
  ]
  const dishes = [
    product(1, 11), product(2, 13), product(3, 12), product(4, 10), product(5, 21), product(6, 31), product(7, 11)
  ]

  it.each([['nested', nested], ['with parent_category_id', flat]])('the dishes of a subcategory are in the section of its root (%s)', (_name, list) => {
    const menu = menuByCategory(dishes, list)
    // one section per root, never one per subcategory; drinks are not food, with their subcategories; the combos are the deals
    expect(menu.map((category) => [category.id, category.name])).toEqual([[10, 'Mains']])
    // the root's own dishes first, then its subcategories' by rank (Grill 1 > Steaks, then Pasta 2), each in the API's order
    expect(ids(menu[0].dishes)).toEqual([4, 3, 2, 1, 7])
    expect(menu[0].count).toBe(5)
  })

  it.each([['nested', nested], ['with parent_category_id', flat]])('the deals read the root\'s name (%s)', (_name, list) => {
    const deals = dealsByCategory(dishes, list)
    expect(deals.map((category) => [category.id, category.name, category.count])).toEqual([[30, 'Weekday Combos', 1]])
    expect(ids(deals[0].dishes)).toEqual([6])
  })

  it.each([['nested', nested], ['with parent_category_id', flat]])('the automatic featured dishes take them: one of each food root, by rounds (%s)', (_name, list) => {
    const withPhotos = dishes.map((dish) => ({ ...dish, images: dish.id === 4 ? null : dish.images }))
    const { dishes: featured, auto } = autoFeatured(withPhotos, list)
    expect(auto).toBe(true)
    // Mains has a root dish without a photo: its first with one is Grill's Steaks (2), then the round takes the next ones
    expect(ids(featured)).toEqual([3, 2, 1, 7])
    expect(ids(featured)).not.toContain(5) // wine
    expect(ids(featured)).not.toContain(6) // combos
  })

  it('a disabled root hides its subcategories, a disabled subcategory only itself', () => {
    const hiddenRoot = menuByCategory(dishes, flat.map((category) => (category.id === 10 ? { ...category, enabled: false } : category)))
    expect(hiddenRoot).toEqual([])
    const hiddenSub = menuByCategory(dishes, flat.map((category) => (category.id === 11 ? { ...category, enabled: false } : category)))
    expect(ids(hiddenSub[0].dishes)).toEqual([4, 3, 2])
  })

  it('a list that gives both forms keeps each category once', () => {
    const both = [...nested, ...flat]
    expect(menuByCategory(dishes, both).map((category) => category.id)).toEqual([10])
    expect(ids(menuByCategory(dishes, both)[0].dishes)).toEqual([4, 3, 2, 1, 7])
  })

  it('a subcategory whose parent is not in the list is a section of its own; a loop never loses the page', () => {
    expect(menuByCategory([product(1, 11)], [{ id: 11, name: 'Pasta', parent_category_id: 99 }]).map((category) => category.id)).toEqual([11])
    expect(() => menuByCategory([product(1, 1)], [{ id: 1, name: 'A', parent_category_id: 2 }, { id: 2, name: 'B', parent_category_id: 1 }, { id: 3, name: 'C', parent_category_id: 3 }])).not.toThrow()
  })

  it('the roots keep the menu\'s rank', () => {
    const list = [{ id: 1, name: 'Late', rank: 5 }, { id: 2, name: 'Early', rank: 1 }, { id: 3, name: 'Under Late', rank: 1, parent_category_id: 1 }]
    expect(menuByCategory([product(1, 3), product(2, 2)], list).map((category) => category.name)).toEqual(['Early', 'Late'])
  })
})

const ordering = { root: 'https://api.test/v400/en/proj', appId: 'app' }
const answer = (result, error = false) => ({ ok: true, status: 200, json: async () => ({ error, result }) })
// `products` and `categories`: a value, a function of the type, or an Error (the API's `{ error: true }`)
const fetchOf = ({ products: productsRead, categories: categoriesRead }) => vi.fn(async (url) => {
  const [path, query = ''] = String(url).split('?')
  const type = Number(new URLSearchParams(query).get('type'))
  let value = path.endsWith('/products') ? productsRead : categoriesRead
  if (typeof value === 'function') value = value(type)
  return value instanceof Error ? answer([value.message], true) : answer(value)
})
const urls = (fetchMock, end) => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.split('?')[0].endsWith(end))

describe('the reads', () => {
  const business = { id: 5 }

  it('the products are read by v2, which honors `params`; the categories with their parent', async () => {
    const fetchImpl = fetchOf({ products: [product(1, 5)], categories })
    await fetchMenu(ordering, business, fetchImpl)
    expect(urls(fetchImpl, '/products')[0]).toBe('https://api.test/v400/en/proj/business/5/products?type=1&version=v2&params=id,name,description,price,featured,images,slug,category_id')
    expect(urls(fetchImpl, '/categories')[0]).toBe('https://api.test/v400/en/proj/business/5/categories?type=1&params=id,name,rank,enabled,parent_category_id')
  })

  it('a store with subcategories: their dishes are in the menu, the featured dishes and the deals through the reads', async () => {
    const tree = [{ id: 1, name: 'Mains', rank: 1 }, { id: 2, name: 'Pasta', rank: 1, parent_category_id: 1 }, { id: 3, name: 'Combos', rank: 2 }, { id: 4, name: 'Lunch', rank: 1, parent_category_id: 3 }]
    const fetchImpl = fetchOf({ products: [product(1, 2), product(2, 4)], categories: tree })
    expect((await fetchMenu(ordering, business, fetchImpl)).map((category) => [category.name, category.count])).toEqual([['Mains', 1]])
    expect(ids(await fetchFeatured(ordering, business, fetchImpl))).toEqual([1])
    expect((await fetchDeals(ordering, business, fetchImpl)).map((category) => [category.name, category.count])).toEqual([['Combos', 1]])
  })

  it('flagged dishes: the categories are never asked', async () => {
    const fetchImpl = fetchOf({ products: [product(1, 5, { featured: true }), product(2, 5)], categories })
    expect(ids(await fetchFeatured(ordering, business, fetchImpl))).toEqual([1])
    expect(urls(fetchImpl, '/categories')).toHaveLength(0)
  })

  it('none flagged: the categories are asked once, for the order type the products came from, and the dishes are automatic', async () => {
    const fetchImpl = fetchOf({ products: (type) => (type === 2 ? products : []), categories })
    const state = await fetchFeaturedState(ordering, business, fetchImpl)
    expect(state.auto).toBe(true)
    expect(ids(state.dishes)).toEqual([2, 4, 6, 9, 5, 7])
    expect(urls(fetchImpl, '/categories')).toHaveLength(1)
    expect(urls(fetchImpl, '/categories')[0]).toContain('/business/5/categories?type=2&')
  })

  it('the featured section is no longer empty for a store that flagged none', async () => {
    const fetchImpl = fetchOf({ products, categories })
    const dishes = await fetchFeatured(ordering, business, fetchImpl)
    expect(dishes.length).toBeGreaterThan(0)
    expect(ids(dishes)).not.toContain(1) // "Save on Select Items"
    expect(ids(dishes)).not.toContain(3) // drinks
  })

  it('a failed categories read is not a failed page: the category ids stand in', async () => {
    const fetchImpl = fetchOf({ products, categories: new Error('down') })
    const state = await fetchFeaturedState(ordering, business, fetchImpl)
    expect(state.auto).toBe(true)
    expect(state.dishes.length).toBeGreaterThan(0)
  })

  it('a store with no products has none and asks for no categories; all order types failing is an error', async () => {
    const empty = fetchOf({ products: [], categories })
    expect(await fetchFeaturedState(ordering, business, empty)).toEqual({ dishes: [], auto: true })
    expect(urls(empty, '/categories')).toHaveLength(0)
    await expect(fetchFeatured(ordering, business, fetchOf({ products: new Error('down'), categories }))).rejects.toThrow('down')
  })

  it('fetchMenu: the food categories with their dishes', async () => {
    const menu = await fetchMenu(ordering, business, fetchOf({ products, categories }))
    expect(menu.map((category) => category.id)).toEqual([2, 5, 6])
  })

  it('a disabled category is not read', async () => {
    const fetchImpl = fetchOf({ products: [product(1, 5), product(2, 6)], categories: [{ id: 5, name: 'A' }, { id: 6, name: 'B', enabled: false }] })
    expect((await fetchMenu(ordering, business, fetchImpl)).map((category) => category.id)).toEqual([5])
  })
})

// Demo Kitchen: every day 00:00-01:45 and 12:00-23:59 in `America/New_York`, as the API gives it
const lapseOf = (from, to) => ({ open: { hour: from[0], minute: from[1] }, close: { hour: to[0], minute: to[1] } })
const NABE_WEEK = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [lapseOf([0, 0], [1, 45]), lapseOf([12, 0], [23, 59])] }))
const unix = (iso) => Date.parse(iso) / 1000

describe('nextOpenMoment: when a closed store\'s menu is read', () => {
  const nabe = { schedule: NABE_WEEK, timezone: 'America/New_York' }

  it('the middle of the next open stretch, in the store\'s zone', () => {
    // 08:17 in New York: the next stretch is 12:00-23:59, its middle 17:59
    expect(nextOpenMoment(nabe, Date.parse('2026-11-25T13:17:30Z'))).toBe(unix('2026-11-25T22:59:00Z'))
    // 23:30: today's stretches are behind, tomorrow's 00:00-01:45 is next (00:52)
    expect(nextOpenMoment(nabe, Date.parse('2026-11-26T04:30:00Z'))).toBe(unix('2026-11-26T05:52:00Z'))
  })

  it('the stretch of a coming day when today has none left; closed days are skipped', () => {
    const lunchWednesday = Array.from({ length: 7 }, (_, index) => (index === 3 ? { enabled: true, lapses: [lapseOf([11, 0], [15, 0])] } : { enabled: false, lapses: [] }))
    // Monday 2026-11-23 10:00 in London: Wednesday 13:00
    expect(nextOpenMoment({ schedule: lunchWednesday, timezone: 'Europe/London' }, Date.parse('2026-11-23T10:00:00Z'))).toBe(unix('2026-11-25T13:00:00Z'))
  })

  it('a daylight-saving change before the stretch does not move it out: the instant is checked on the zone\'s clock', () => {
    const lunch = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [lapseOf([11, 0], [12, 0])] }))
    const store = { schedule: lunch, timezone: 'America/New_York' }
    // Saturday 20:00 before each change: Sunday 11:30 on the new clock
    expect(nextOpenMoment(store, Date.parse('2026-03-08T01:00:00Z'))).toBe(unix('2026-03-08T15:30:00Z')) // EDT
    expect(nextOpenMoment(store, Date.parse('2026-11-01T00:00:00Z'))).toBe(unix('2026-11-01T16:30:00Z')) // EST
  })

  it('a stretch past midnight is one; a time that is not one is dropped, as the page\'s hours drop it', () => {
    const late = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [lapseOf([22, 0], [2, 0])] }))
    expect(nextOpenMoment({ schedule: late, timezone: 'UTC' }, Date.parse('2026-11-25T12:00:00Z'))).toBe(unix('2026-11-26T00:00:00Z'))
    const broken = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: null }, close: { hour: 1 } }, lapseOf([25, 0], [26, 0])] }))
    expect(nextOpenMoment({ schedule: broken, timezone: 'UTC' }, Date.parse('2026-11-25T00:30:00Z'))).toBeNull()
  })

  it('null without a schedule, without an open day or with a zone the runtime does not know', () => {
    expect(nextOpenMoment({ timezone: 'America/New_York' })).toBeNull()
    expect(nextOpenMoment({ schedule: Array.from({ length: 7 }, () => ({ enabled: false, lapses: [] })), timezone: 'UTC' })).toBeNull()
    expect(nextOpenMoment({ schedule: NABE_WEEK, timezone: 'Not/AZone' })).toBeNull()
  })
})

describe('a closed store\'s menu', () => {
  const closed = { id: 5, schedule: NABE_WEEK, timezone: 'America/New_York' }
  const when = new Date('2026-11-25T13:17:00Z')
  const moment = unix('2026-11-25T22:59:00Z')
  const atMoment = (url) => new URLSearchParams(String(url).split('?')[1]).get('timestamp') === String(moment)

  it('reads empty now, so it is read at the next opening: the dishes and the categories of that menu', async () => {
    vi.useFakeTimers({ now: when, toFake: ['Date'] })
    try {
      const fetchImpl = vi.fn(async (url) => {
        const isProducts = String(url).split('?')[0].endsWith('/products')
        if (!atMoment(url)) return answer([])
        return answer(isProducts ? [product(1, 5), product(2, 6)] : [{ id: 5, name: 'Mains' }, { id: 6, name: 'Bowls' }])
      })
      expect((await fetchMenu(ordering, closed, fetchImpl)).map((category) => [category.name, category.count])).toEqual([['Mains', 1], ['Bowls', 1]])
      expect(urls(fetchImpl, '/products').filter(atMoment)).toHaveLength(1)
      expect(urls(fetchImpl, '/categories').every(atMoment)).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })

  it('an open store is read once, now', async () => {
    const fetchImpl = fetchOf({ products: [product(1, 5)], categories })
    await fetchMenu(ordering, closed, fetchImpl)
    expect(urls(fetchImpl, '/products')).toHaveLength(1)
    expect(urls(fetchImpl, '/products')[0]).not.toContain('timestamp')
  })

  it('a failed read at the next opening is a failed read (the Worker caches answers, never an error as an empty menu)', async () => {
    const fetchImpl = vi.fn(async (url) => (atMoment(url) ? answer(['down'], true) : answer([])))
    vi.useFakeTimers({ now: when, toFake: ['Date'] })
    try {
      await expect(fetchMenu(ordering, closed, fetchImpl)).rejects.toThrow()
    } finally {
      vi.useRealTimers()
    }
  })

  it('a store the API says is closed is read only at the next opening: no more reads than an open one', async () => {
    vi.useFakeTimers({ now: when, toFake: ['Date'] })
    try {
      const fetchImpl = vi.fn(async (url) => (atMoment(url) ? answer(String(url).split('?')[0].endsWith('/products') ? [product(1, 5)] : [{ id: 5, name: 'Deals' }]) : answer([])))
      expect((await fetchDeals(ordering, { ...closed, open: false }, fetchImpl)).map((category) => category.name)).toEqual(['Deals'])
      expect(urls(fetchImpl, '/products')).toHaveLength(1)
      expect([...urls(fetchImpl, '/products'), ...urls(fetchImpl, '/categories')].every(atMoment)).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('fetchReviews: the author ', () => {
  const business = { id: 5, reviews: { total: 4.5, reviews_count: 3 } }
  const review = (id, extra) => ({ id, quality: 5, delivery: 5, service: 5, package: 5, comment: `Comment ${id}`, created_at: `2026-11-0${id} 10:00:00`, ...extra })
  const read = async (list) => {
    const fetchImpl = vi.fn(async () => answer(list))
    return { fetchImpl, recent: (await fetchReviews(ordering, business, fetchImpl)).recent }
  }

  it('asks for `author_name` only: never the reviewer\'s user', async () => {
    const { fetchImpl } = await read([])
    const params = new URLSearchParams(String(fetchImpl.mock.calls[0][0]).split('?')[1]).get('params').split(',')
    expect(params).toContain('author_name')
    expect(params).not.toEqual(expect.arrayContaining(['user']))
    expect(params).not.toContain('user_id')
  })

  it('uses the API\'s `author_name` and nothing else of the reviewer', async () => {
    const { recent } = await read([review(3, { author_name: ' Laura S. ', user: { name: 'Other', lastname: 'Person' } })])
    expect(recent).toEqual([{ id: 3, author: 'Laura S.', comment: 'Comment 3', rating: 5, createdAt: '2026-11-03 10:00:00' }])
  })

  it('no author at all (`author_name` null, no user): the review stays, without author', async () => {
    const { recent } = await read([review(3, { author_name: null })])
    expect(recent).toHaveLength(1)
    expect(recent[0].author).toBe('')
  })
})
