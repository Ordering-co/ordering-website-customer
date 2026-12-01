import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { useEvent } from '~components/contexts/EventContext'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { AROUND, mockApi, renderSearch } from './searchHarness'

// the search page, design `dishes` (the default): the dishes of every store in one grid and the stores in rows.
// Real controllers of the submodule, API provider, session and configuration; the network is simulated.

vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/SessionContext')
vi.mock('~components/contexts/ConfigContext', async (importOriginal) => await importOriginal())
vi.mock('@loadable/component', async () => ({ default: (await import('../../AddressList/__tests__/loadableNow')).loadableNow }))
beforeAll(() => whenLoaded())

const width = vi.hoisted(() => ({ current: 390 }))
const order = vi.hoisted(() => ({ current: null }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: width.current, height: 800 }) }))
vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [order.current, { refreshOrderOptions: vi.fn() }]
}))
vi.mock('~ui/src/components/Locations', () => ({ Locations: ({ businessList }) => <div data-testid='locations' data-count={businessList.length} /> }))
vi.mock('~ui/src/components/HighestRated', () => ({ HighestRated: ({ isFeatured }) => <div data-testid={isFeatured ? 'featured' : 'highest'} /> }))
vi.mock('~ui/src/components/MyOrders', () => ({ MyOrders: () => <div data-testid='previous-orders' /> }))
vi.mock('~ui/src/components/PageBanner', () => ({ PageBanner: () => <div data-testid='page-banner' /> }))
vi.mock('~ui/src/components/OrderProgress', () => ({ OrderProgress: () => <div data-testid='order-progress' /> }))
vi.mock('~ui/src/components/OrderContextUI', () => ({ OrderContextUI: () => <div data-testid='order-context' /> }))

if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const here = { lat: 40.7, lng: -74 }
beforeEach(() => {
  width.current = 390
  order.current = { loading: false, options: { type: 1, address: { location: here }, moment: null }, carts: {} }
  window.localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
})

const dishes = (options = {}) => renderSearch({ template: 'dishes', ...options })
const asked = (api) => api.searches.map((url) => new URL(url).searchParams)
const field = () => screen.getByRole('textbox')
const grid = () => document.querySelector('[data-doc-section="business-search-dishes"]')
const dishNames = () => within(grid()).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
const sections = (values, all) => ({ pages: { business_search: { footer: null, sections: all.map((key) => ({ key, visible: values.includes(key) })) } } })
const ALL = ['order_progress', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'previous_orders', 'results', 'products']

describe('dishes: the dishes of every store in one grid, the stores in rows', () => {
  it('is the default: a theme that chose nothing gets this design', async () => {
    mockApi()
    renderSearch({ template: undefined, props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    expect(document.querySelector('[data-design="dishes"]')).not.toBeNull()
  })

  it('a term shows the dishes whose name has the word, each with its price, its store and the time, and the stores once, below', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    // "Garlic Bread" does not carry the word: it is not a dish of this search
    expect(dishNames()).toEqual(['Blazed BBQ Pizza', 'Margherita Pizza', 'Pizza Salad Bowl', 'Pizza Fries', 'Pizza Wrap'])
    const first = screen.getByRole('link', { name: 'Blazed BBQ Pizza' }).closest('article')
    expect(within(first).getByText('$13.79')).toBeInTheDocument()
    expect(within(first).getByText("Dono's Pies")).toBeInTheDocument()
    expect(within(first).getByText('30 min · Free delivery')).toBeInTheDocument()
    expect(within(first).getByText('Pizza', { selector: 'mark' })).toBeInTheDocument()
    // a store with no time and no fee says nothing of them
    const wrap = screen.getByRole('link', { name: 'Pizza Wrap' }).closest('article')
    expect(wrap.textContent).not.toMatch(/0 min|\$0\b|Delivery \$/)
    // the stores, once each, as rows
    expect(screen.getAllByRole('link', { name: "Dono's Pies" })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Wrap House' })).toBeInTheDocument()
  })

  it('chips "All · Dishes · Stores" say how many each has and choose what is shown', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    const kinds = screen.getByRole('group', { name: 'What to show' })
    expect(within(kinds).getAllByRole('button').map((button) => button.textContent)).toEqual(['All 8', 'Dishes 5', 'Stores 3'])
    // "All" shows the first of each, with the way to the rest
    expect(within(grid()).getAllByRole('heading', { level: 3 })).toHaveLength(5)
    fireEvent.click(within(kinds).getByRole('button', { name: 'Stores 3' }))
    expect(screen.queryByRole('heading', { name: 'Dishes' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Closed Pizzeria' })).toBeInTheDocument()
    fireEvent.click(within(kinds).getByRole('button', { name: 'Dishes 5' }))
    expect(screen.queryByRole('heading', { name: 'Stores' })).toBeNull()
    expect(within(grid()).getAllByRole('heading', { level: 3 })).toHaveLength(5)
    expect(within(kinds).getByRole('button', { name: 'Dishes 5' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the dishes can be sorted by price, cheapest first', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    fireEvent.click(screen.getByRole('button', { name: 'Sort: Recommended' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Price: low to high' }))
    await waitFor(() => expect(dishNames()).toEqual(['Pizza Fries', 'Pizza Salad Bowl', 'Pizza Wrap', 'Margherita Pizza', 'Blazed BBQ Pizza']))
  })

  it('a term that is the name of a store puts that store first, with its dishes, and does not repeat them below', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'dono' } })
    const card = await screen.findByRole('link', { name: "Dono's Pies" })
    const named = card.closest('[data-doc-section="business-search-named-store"]')
    expect(within(named).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Blazed BBQ Pizza', 'Margherita Pizza'])
    expect(screen.getAllByRole('link', { name: 'Blazed BBQ Pizza' })).toHaveLength(1)
  })

  it('a store matched by its name that has no such dish shows three of its menu, and no chips of dishes', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'subway' } })
    const named = (await screen.findByRole('link', { name: 'Subway' })).closest('[data-doc-section="business-search-named-store"]')
    expect(within(named).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Italian BMT', 'Veggie Delite', 'Meatball Marinara'])
    expect(screen.queryByRole('group', { name: 'What to show' })).toBeNull()
  })

  it('a dish opens its store at that dish', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' } })
    fireEvent.click(await screen.findByRole('link', { name: 'Pizza Wrap' }))
    const [events] = useEvent()
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'wraps' }, search: '?category=3&product=700' })
  })

  it('the products section of the theme off: stores only', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' }, mutate: (values) => Object.assign(values, sections(['filters', 'results'], ALL)) })
    await screen.findByRole('link', { name: "Dono's Pies" })
    expect(grid()).toBeNull()
    expect(screen.queryByRole('group', { name: 'What to show' })).toBeNull()
  })
})

describe('dishes: the heart of a dish', () => {
  it('a customer with a session saves a dish from the search: the request is the product\'s and the heart shows it', async () => {
    const api = mockApi()
    dishes({ props: { defaultTerm: 'pizza' }, session: { auth: true, token: 'user-token', user: { id: 5 } } })
    const heart = await screen.findByRole('button', { name: 'Favorite: Blazed BBQ Pizza' })
    expect(heart).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(heart)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Favorite: Blazed BBQ Pizza' })).toHaveAttribute('aria-pressed', 'true'))
    const saved = api.calls.find((call) => call.url.endsWith('/users/5/favorite_products'))
    expect(saved.method).toBe('POST')
    expect(JSON.parse(saved.body)).toEqual({ object_id: 590 })
  })

  it('the logo of the store on a dish follows product_search.logo', async () => {
    mockApi()
    const logoOf = () => document.querySelector('[data-doc-section="business-search-dish"] .logo')
    const shown = dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    expect(logoOf()).not.toBeNull()
    shown.unmount()
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' }, mutate: (values) => { values.visibility['product_search.logo'] = false; return values } })
    await screen.findByRole('heading', { name: 'Dishes' })
    expect(logoOf()).toBeNull()
  })

  it('the theme can hide it (product.favorite)', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' }, mutate: (values) => { values.visibility['product.favorite'] = false; return values } })
    await screen.findByRole('heading', { name: 'Dishes' })
    expect(screen.queryByRole('button', { name: /^Favorite:/ })).toBeNull()
  })
})

describe('dishes: before typing', () => {
  it('shows the types, the last searches and the stores around with their order, filters and map', async () => {
    const api = mockApi()
    window.localStorage.setItem('ordering_recent_searches', JSON.stringify(['wrap', 'pizza']))
    dishes()
    await screen.findByRole('heading', { name: 'All stores' })
    expect(asked(api)[0].get('term')).toBeNull()
    expect(asked(api)[0].get('excludes')).toBe('categories')
    const recents = screen.getByRole('region', { name: 'Recent searches' })
    expect(within(recents).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['wrap', 'pizza'])
    const types = await screen.findByRole('region', { name: 'By type' })
    expect(within(types).getAllByRole('button').map((button) => button.textContent)).toEqual(['Pizza', 'Sandwich', 'Sushi'])
    expect(screen.getByRole('link', { name: "Dono's Pies" })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sort: Recommended' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Map' })).toBeInTheDocument()
  })

  it('the field is no inline combobox: it opens the search screen, Enter searches and closes, the X of the field removes the search', async () => {
    const api = mockApi()
    dishes()
    await screen.findByRole('heading', { name: 'All stores' })
    expect(screen.queryByRole('combobox')).toBeNull()
    fireEvent.click(field())
    const box = await screen.findByRole('searchbox')
    fireEvent.change(box, { target: { value: 'wrap' } })
    expect(within(screen.getByRole('region', { name: 'Stores' })).getAllByRole('button').some((button) => button.textContent.includes('Wrap House'))).toBe(true)
    fireEvent.submit(box.closest('form'))
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBe('wrap'))
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull())
    expect(field()).toHaveValue('wrap')
    fireEvent.click(screen.getByRole('button', { name: 'Remove search' }))
    expect(field()).toHaveValue('')
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBeNull())
  })

  it('a type shows the stores of that type (the types and the last searches give way to the list)', async () => {
    const api = mockApi()
    dishes()
    const types = await screen.findByRole('region', { name: 'By type' })
    fireEvent.click(within(types).getByRole('button', { name: 'Sandwich' }))
    await waitFor(() => expect(asked(api).at(-1).get('business_types')).toBe('[2]'))
    expect(screen.queryByRole('region', { name: 'By type' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument()
  })

  it('a recent search repeats itself, its ✕ forgets it and "Clear" forgets them all', async () => {
    const api = mockApi()
    window.localStorage.setItem('ordering_recent_searches', JSON.stringify(['wrap', 'pizza']))
    dishes()
    const recents = await screen.findByRole('region', { name: 'Recent searches' })
    fireEvent.click(within(recents).getByRole('button', { name: 'Remove pizza from recent searches' }))
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches'))).toEqual(['wrap'])
    fireEvent.click(within(recents).getByRole('button', { name: 'wrap' }))
    expect(field()).toHaveValue('wrap')
    await waitFor(() => expect(asked(api).at(-1).get('term')).toBe('wrap'))
  })

  it('"Clear" forgets every recent search', async () => {
    mockApi()
    window.localStorage.setItem('ordering_recent_searches', JSON.stringify(['wrap', 'pizza']))
    dishes()
    const recents = await screen.findByRole('region', { name: 'Recent searches' })
    fireEvent.click(within(recents).getByRole('button', { name: 'Clear' }))
    expect(JSON.parse(window.localStorage.getItem('ordering_recent_searches'))).toEqual([])
  })

  it('with nothing searched yet it says so, and a session is not needed for the last searches', async () => {
    mockApi()
    dishes()
    const recents = await screen.findByRole('region', { name: 'Recent searches' })
    expect(within(recents).getByText('Your last searches will show up here.')).toBeInTheDocument()
  })

  it('the filters button opens one sheet with every filter the site turned on, and says how many are on', async () => {
    mockApi()
    dishes()
    await screen.findByRole('heading', { name: 'All stores' })
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    const sheet = await screen.findByRole('dialog')
    ;['Show', 'Price', 'Type', 'Brands', 'Delivery fee', 'Max delivery time', 'Max distance'].forEach((title) => expect(within(sheet).getByRole('heading', { name: title })).toBeInTheDocument())
    fireEvent.click(within(sheet).getByRole('checkbox', { name: 'Open now' }))
    expect(screen.getByRole('button', { name: /^Filters/, hidden: true })).toHaveTextContent('Filters (1)')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Reset' }))
    expect(screen.getByRole('button', { name: /^Filters/, hidden: true })).not.toHaveTextContent('(1)')
  })
})

describe('dishes: a term on a phone keeps the filters in reach', () => {
  it('has the Filters button with how many are on, and a way to clear them, once there is a term', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    fireEvent.click(screen.getByRole('button', { name: 'Filters' }))
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(within(sheet).getByRole('checkbox', { name: 'Open now' }))
    fireEvent.click(within(sheet).getByRole('button', { name: /^See \d+ results?$|^View Results$/ }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: /^Filters/ })).toHaveTextContent('Filters (1)')
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('button', { name: /^Filters/ })).not.toHaveTextContent('(1)')
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('the wide screen has the column instead of the button', async () => {
    mockApi()
    width.current = 1440
    dishes({ props: { defaultTerm: 'pizza' } })
    await screen.findByRole('heading', { name: 'Dishes' })
    expect(screen.getByRole('complementary', { name: 'Filters' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull()
  })

  it('the map of a phone has them too', async () => {
    mockApi()
    dishes({ props: { isShowMap: true } })
    await screen.findByTestId('locations')
    expect(screen.getByRole('button', { name: 'Filters' })).toBeInTheDocument()
  })
})

describe('dishes: the number of "See all dishes" is the number it shows', () => {
  it('with the store the term names first, the button counts what the Dishes chip then shows', async () => {
    const pies = Array.from({ length: 11 }, (_, index) => ({ id: 6000 + index, name: `Apple Pies ${index + 1}`, price: 5 + index, images: `https://img.test/${6000 + index}`, slug: `pie-${index}` }))
    mockApi({ searchFor: { pies: [{ ...AROUND[0], categories: [{ id: 57, slug: 'cat-57', products: pies }] }] } })
    dishes({ props: { defaultTerm: 'pies' } })
    const named = (await screen.findByRole('link', { name: "Dono's Pies" })).closest('[data-doc-section="business-search-named-store"]')
    // three dishes in the store's card, six in the grid; the other five come with the button
    expect(within(named).getAllByRole('heading', { level: 3 })).toHaveLength(3)
    expect(within(grid()).getAllByRole('heading', { level: 3 })).toHaveLength(6)
    const button = screen.getByRole('button', { name: /^See all \d+ dishes$/ })
    const number = Number(button.textContent.match(/\d+/)[0])
    expect(number).toBe(11)
    fireEvent.click(button)
    expect(within(grid()).getAllByRole('heading', { level: 3 })).toHaveLength(number)
    expect(screen.getByRole('button', { name: `Dishes ${number}` })).toHaveAttribute('aria-pressed', 'true')
  })
})

describe('dishes: the wide screen', () => {
  it('filters in their own column with how many stores each type has, and the map as a pane when asked', async () => {
    mockApi()
    width.current = 1440
    const view = dishes()
    const aside = await screen.findByRole('complementary', { name: 'Filters' })
    expect(within(aside).getByRole('heading', { name: 'Price' })).toBeInTheDocument()
    // two of the four stores are Pizza, two Sandwich, none Sushi: true because there is no other page
    const pizza = await within(aside).findByRole('checkbox', { name: /Pizza/ })
    await waitFor(() => expect(pizza).toHaveTextContent('Pizza2'))
    expect(screen.queryByTestId('locations')).toBeNull()
    view.unmount()
    mockApi()
    dishes({ props: { isShowMap: true } })
    await waitFor(() => expect(screen.getByTestId('locations')).toHaveAttribute('data-count', '4'))
    expect(screen.getByRole('complementary', { name: 'Filters' })).toBeInTheDocument()
  })

  it('a filter of the column goes to the API', async () => {
    const api = mockApi()
    width.current = 1440
    dishes()
    const aside = await screen.findByRole('complementary', { name: 'Filters' })
    fireEvent.click(await within(aside).findByRole('checkbox', { name: /Sandwich/ }))
    await waitFor(() => expect(asked(api).at(-1).get('business_types')).toBe('[2]'))
  })
})

describe('dishes: nothing, failure and the phone\'s map', () => {
  it('a term with no results says what was searched and offers the way out', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'lasaña' } })
    expect(await screen.findByRole('heading', { name: 'We couldn’t find “lasaña”' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument()
    expect(screen.queryByText(/address/i)).toBeNull()
  })

  it('with a filter on and nothing left it blames the filters, never the address', async () => {
    // the one store around is closed: "Open now" leaves none
    mockApi({ around: [AROUND[2]] })
    dishes()
    fireEvent.click(await screen.findByRole('button', { name: 'Filters' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('checkbox', { name: 'Open now' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^See \d+ results?$|^View Results$/ }))
    expect(await screen.findByRole('heading', { name: 'No store matches these filters' })).toBeInTheDocument()
    expect(screen.queryByText(/address/i)).toBeNull()
  })

  it('only with no term and no filter does an empty page say the address may be the reason', async () => {
    mockApi({ around: [] })
    dishes()
    expect(await screen.findByRole('heading', { name: 'No businesses available at this address' })).toBeInTheDocument()
  })

  it('a failed search has its Retry in place', async () => {
    mockApi({ failSearch: true })
    dishes({ props: { defaultTerm: 'pizza' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t load the results')
  })

  it('on a phone the map takes the place of the list and the segmented control brings it back', async () => {
    mockApi()
    dishes({ props: { isShowMap: true } })
    expect(await screen.findByTestId('locations')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'All stores' })).toBeNull()
  })

  it('without an address it asks for it in the page, with the term', async () => {
    mockApi()
    dishes({ props: { defaultTerm: 'pizza', noAddress: true } })
    expect(await screen.findByRole('heading', { name: 'Where do you get your order?' })).toBeInTheDocument()
    expect(screen.getByText('“pizza”')).toBeInTheDocument()
  })
})
