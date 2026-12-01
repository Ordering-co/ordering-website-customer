import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../../styles/__tests__/themeTestUtils'
import { ListLayout } from '../index'

// (jsdom has no PointerEvent, which Base UI builds to click the hidden input of a radio)
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const width = vi.hoisted(() => ({ current: 390 }))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: width.current, height: 800 })
}))

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const theme = (mutate = () => {}) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = 'list'
  values.visibility['business_card.featured'] = true
  mutate(values)
  return values
})

// The store types of the page (the controller's, from the API: also types no loaded store has) and the one chosen
const TYPES = [{ id: 1, name: 'Pizza' }, { id: 2, name: 'Sushi' }, { id: 3, name: 'Vegan' }]
const typeFilter = (selected = null, onSelect = vi.fn()) => ({ types: TYPES, selected, onSelect, loading: false })

const baseProps = (props = {}) => ({
  businesses: [],
  typeFilter: typeFilter(),
  total: null,
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  hasError: false,
  problem: null,
  onLoadMore: vi.fn(),
  headingLevel: 'h2',
  nameLevel: 'h3',
  orderType: 1,
  closedLast: true,
  showControls: true,
  extraFilters: [],
  searchValue: '',
  dishSearch: { status: 'idle', term: '', matches: {}, found: [], total: 0 },
  onBusinessClick: vi.fn(),
  onPreorder: vi.fn(),
  businessUrlTemplate: '/store/:business_slug',
  ...props
})
const renderList = (props, options = {}) => renderWithProviders(<ListLayout {...baseProps(props)} />, { theme: theme(options.mutate), ...options })
// the names of the stores in the order they are painted
const names = () => screen.queryAllByRole('link').map((link) => link.textContent)

// A list of stores with every figure, and some without: the real list is as uneven
const MENU = [
  store(1, { name: 'Alpha Pizza', delivery_time: '00:35', delivery_price: 0, reviews: { total: 4.6, reviews_count: 12 }, types: [{ id: 1, name: 'Pizza' }], featured: true }),
  store(2, { name: 'Bravo Sushi', delivery_time: '00:20', delivery_price: 4.5, reviews: { total: 4.9, reviews_count: 3 }, types: [{ id: 2, name: 'Sushi' }, { id: 1, name: 'Pizza' }] }),
  store(3, { name: 'Charlie Bakery' }),
  store(4, { name: 'Delta Deli', delivery_time: '01:30', delivery_price: 2, reviews: { total: 3.9, reviews_count: 40 } })
]

beforeEach(() => {
  width.current = 390
  // the click of a store is recorded by the submodule's controller (a POST of the session's token)
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({}) }))
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('list design: a row of the phone', () => {
  it('each store is a link with its name; the figures are the time and the fee, the rating and the types under the name', () => {
    renderList({ businesses: MENU })
    const alpha = screen.getByRole('link', { name: 'Alpha Pizza' })
    expect(alpha).toHaveAttribute('href', '/store/store-1')
    const row = alpha.closest('article')
    expect(within(row).getByText('35 min')).toBeInTheDocument()
    expect(within(row).getByText('Free delivery')).toBeInTheDocument()
    expect(within(row).getByText('Pizza')).toBeInTheDocument()
    // rating: read as a sentence, shown as a star and a number
    expect(within(row).getByText('Rating 4.6 out of 5, 12 reviews')).toBeInTheDocument()
    expect(within(row).getByText('4.6')).toBeInTheDocument()
    const bravo = screen.getByRole('link', { name: 'Bravo Sushi' }).closest('article')
    expect(within(bravo).getByText('20 min')).toBeInTheDocument()
    expect(within(bravo).getByText('Delivery $4.5')).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: 'Delta Deli' }).closest('article')).getByText('1 h 30 min')).toBeInTheDocument()
  })

  it('what a store has not is not painted: no "0 min", no "$0", no empty rating', () => {
    renderList({ businesses: [MENU[2]] })
    const row = screen.getByRole('link', { name: 'Charlie Bakery' }).closest('article')
    expect(row.textContent).toBe('CBCharlie Bakery')
    expect(within(row).queryByText(/min/)).toBeNull()
    expect(within(row).queryByText(/Delivery|Free/)).toBeNull()
  })

  it('a store without a logo has its initials; the featured one is marked when the theme shows it', () => {
    const view = renderList({ businesses: [MENU[0]] })
    const row = screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article')
    expect(within(row).getByText('AP')).toBeInTheDocument()
    expect(within(row).getByText('Featured')).toBeInTheDocument()
    view.unmount()
    renderList({ businesses: [MENU[0]] }, { mutate: (values) => { values.visibility['business_card.featured'] = false } })
    expect(screen.queryByText('Featured')).toBeNull()
  })

  it('the theme hides what it hides: no logo, time, fee or rating', () => {
    renderList({ businesses: [MENU[0]] }, {
      mutate: (values) => {
        values.visibility['business_card.logo'] = false
        values.visibility['business_card.time'] = false
        values.visibility['business_card.fee'] = false
        values.visibility['business_card.reviews'] = false
      }
    })
    const row = screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article')
    expect(within(row).queryByText('AP')).toBeNull()
    expect(within(row).queryByText('35 min')).toBeNull()
    expect(within(row).queryByText('Free delivery')).toBeNull()
    expect(within(row).queryByText('4.6')).toBeNull()
  })

  it('a click on the link opens the store through the submodule controller, once', () => {
    const onBusinessClick = vi.fn()
    renderList({ businesses: MENU, onBusinessClick })
    fireEvent.click(screen.getByRole('link', { name: 'Bravo Sushi' }))
    expect(onBusinessClick).toHaveBeenCalledTimes(1)
    expect(onBusinessClick.mock.calls[0][0]).toMatchObject({ id: 2 })
    // with a key held the browser opens it in its own tab
    fireEvent.click(screen.getByRole('link', { name: 'Alpha Pizza' }), { ctrlKey: true })
    expect(onBusinessClick).toHaveBeenCalledTimes(1)
  })

  it('a pickup shows the pickup time and no fee; without a time it says what it is', () => {
    renderList({
      orderType: 2,
      businesses: [store(1, { name: 'Alpha', pickup_time: '00:10', delivery_time: '00:40', delivery_price: 3 }), store(2, { name: 'Bravo' })]
    })
    const alpha = screen.getByRole('link', { name: 'Alpha' }).closest('article')
    expect(within(alpha).getByText('10 min')).toBeInTheDocument()
    expect(within(alpha).queryByText(/Delivery/)).toBeNull()
    expect(within(screen.getByRole('link', { name: 'Bravo' }).closest('article')).getByText('Pickup at the store')).toBeInTheDocument()
  })

  it('the names are headings of the level the page gives', () => {
    renderList({ businesses: MENU, nameLevel: 'h2', headingLevel: 'h1' })
    expect(screen.getByRole('heading', { level: 1, name: 'All Businesses' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(expect.arrayContaining(['Alpha Pizza']))
  })
})

describe('list design: closed stores', () => {
  const closed = store(5, { name: 'Echo Closed', open: false })
  const disabled = store(6, { name: 'Foxtrot Disabled', open: true, enabled: false })

  it('closed last: they fold in a strip with their count, which opens to rows with Schedule', () => {
    const onPreorder = vi.fn()
    renderList({ businesses: [...MENU, closed, disabled], onPreorder })
    expect(names()).toEqual(['Alpha Pizza', 'Bravo Sushi', 'Charlie Bakery', 'Delta Deli'])
    const strip = screen.getByRole('button', { name: /Closed now · 2/ })
    expect(strip).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(strip)
    expect(screen.getByRole('button', { name: /Closed now · 2/ })).toHaveAttribute('aria-expanded', 'true')
    // (a disabled store is not a link: it cannot be entered)
    expect(names()).toEqual(['Alpha Pizza', 'Bravo Sushi', 'Charlie Bakery', 'Delta Deli', 'Echo Closed'])
    expect(screen.getByRole('heading', { name: 'Foxtrot Disabled' })).toBeInTheDocument()
    // only the closed one that can be ordered for later offers it
    fireEvent.click(screen.getByRole('button', { name: 'Schedule · Echo Closed' }))
    expect(onPreorder).toHaveBeenCalledWith(expect.objectContaining({ id: 5 }))
    expect(screen.queryByRole('button', { name: 'Schedule · Foxtrot Disabled' })).toBeNull()
    expect(screen.getByText('Closed (Disabled)')).toBeInTheDocument()
    expect(screen.getByText('Closed')).toBeInTheDocument()
  })

  it('an open store says nothing about being open; a closed one says when it opens', () => {
    // 2026-11-24 10:00 in New York: the store opens at 11:30 the same day
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-24T15:00:00Z') })
    const schedule = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 11, minute: 30 }, close: { hour: 22, minute: 0 } }] }))
    renderList({ businesses: [store(7, { name: 'Golf Later', open: false, timezone: 'America/New_York', schedule })], closedLast: false })
    vi.useRealTimers()
    // (with the store's zone when it is not the visitor's: "Opens 11:30 EST")
    expect(screen.getByText(/^Opens 11:30/)).toBeInTheDocument()
    expect(screen.queryByText(/^Open$/)).toBeNull()
  })

  it('mixed: every store in its place, with no strip', () => {
    renderList({ businesses: [MENU[0], closed, MENU[1]], closedLast: false })
    expect(names()).toEqual(['Alpha Pizza', 'Echo Closed', 'Bravo Sushi'])
    expect(screen.queryByRole('button', { name: /Closed now/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Schedule · Echo Closed' })).toBeInTheDocument()
  })

  it('while there is another page the closed stores wait: the strip comes with the last page', () => {
    const view = renderList({ businesses: [MENU[0], closed], hasMore: true, total: 30 })
    expect(names()).toEqual(['Alpha Pizza'])
    expect(screen.queryByRole('button', { name: /Closed now/ })).toBeNull()
    view.unmount()
    renderList({ businesses: [MENU[0], closed], hasMore: false })
    expect(screen.getByRole('button', { name: /Closed now · 1/ })).toBeInTheDocument()
  })

  it('all closed: the strip is open, there is nothing else to see', () => {
    renderList({ businesses: [closed] })
    expect(names()).toEqual(['Echo Closed'])
  })
})

describe('list design: order, shortcuts and types (phone)', () => {
  it('recommended puts the featured store first; the order bar changes it', () => {
    renderList({ businesses: [MENU[3], MENU[2], MENU[1], MENU[0]] })
    expect(names()).toEqual(['Alpha Pizza', 'Delta Deli', 'Charlie Bakery', 'Bravo Sushi'])
    fireEvent.click(screen.getByRole('radio', { name: 'Fastest' }))
    expect(names()).toEqual(['Bravo Sushi', 'Alpha Pizza', 'Delta Deli', 'Charlie Bakery'])
    fireEvent.click(screen.getByRole('radio', { name: 'Top rated' }))
    expect(names()).toEqual(['Bravo Sushi', 'Alpha Pizza', 'Delta Deli', 'Charlie Bakery'])
    fireEvent.click(screen.getByRole('radio', { name: 'Cheapest delivery' }))
    expect(names()).toEqual(['Alpha Pizza', 'Delta Deli', 'Bravo Sushi', 'Charlie Bakery'])
  })

  it('a pickup has no order by fee and no free delivery shortcut', () => {
    renderList({ businesses: MENU, orderType: 2 })
    expect(screen.queryByRole('radio', { name: 'Cheapest delivery' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Free delivery' })).toBeNull()
    expect(screen.getByRole('radio', { name: 'Fastest' })).toBeInTheDocument()
  })

  it('a shortcut narrows what is loaded; the count follows', () => {
    renderList({ businesses: MENU })
    expect(screen.getByText('4 stores')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Free delivery' }))
    expect(names()).toEqual(['Alpha Pizza'])
    expect(screen.getByText('1 store')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Free delivery' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('the types are the page\'s (the API\'s, with those no loaded store has), and a type asks the API instead of narrowing the loaded stores', () => {
    const onSelect = vi.fn()
    renderList({ businesses: MENU, typeFilter: typeFilter(null, onSelect) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sushi' }))
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(names()).toHaveLength(4)
  })

  it('the chip that is chosen is the controller\'s: pressed, and a second press goes back to every type', () => {
    const onSelect = vi.fn()
    renderList({ businesses: [MENU[1]], total: 1, typeFilter: typeFilter(2, onSelect) })
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Pizza' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Sushi' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('no types from the page, no chips of types', () => {
    renderList({ businesses: MENU, typeFilter: null })
    expect(screen.queryByRole('button', { name: 'Pizza' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Free delivery' })).toBeInTheDocument()
  })

  it('a type that is loading keeps the controls on screen (to change or undo it): the chips, not a skeleton of them', () => {
    renderList({ businesses: [], isLoading: true, typeFilter: typeFilter(2) })
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('radio', { name: 'Fastest' })).toBeInTheDocument()
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
  })

  it('a first load with no type chosen is the skeleton of the controls', () => {
    renderList({ businesses: [], isLoading: true, typeFilter: typeFilter() })
    expect(screen.queryByRole('button', { name: 'Sushi' })).toBeNull()
  })

  it('a type none of the stores has: it says so, keeps the controls and Clear filters asks the API for every type', () => {
    const onSelect = vi.fn()
    renderList({ businesses: [], total: 0, typeFilter: typeFilter(3, onSelect) })
    expect(screen.getByRole('heading', { name: 'No store matches' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('That is everything around here.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('with a type chosen, "N stores" is the API\'s total (the filter is the API\'s), not the stores loaded', () => {
    renderList({ businesses: MENU, total: 30, hasMore: true, typeFilter: typeFilter(1) })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
  })

  it('a shortcut with more pages to come says no number (the stores it leaves are not all loaded); with every store loaded it says them', () => {
    const view = renderList({ businesses: MENU, total: 30, hasMore: true })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
    view.unmount()
    renderList({ businesses: MENU, total: 4, hasMore: false })
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getByText('4 stores')).toBeInTheDocument()
  })

  it('with a type chosen and the request failed the controls stay, with the problem under them and no number of stores', () => {
    renderList({ businesses: [], total: 30, hasError: true, problem: <p>We could not load</p>, typeFilter: typeFilter(3) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('We could not load')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No store matches' })).toBeNull()
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
  })

  it('nothing matches: it says so and clears the filters', () => {
    renderList({ businesses: MENU })
    fireEvent.click(screen.getByRole('button', { name: 'Up to 30 min' }))
    fireEvent.click(screen.getByRole('button', { name: 'Free delivery' }))
    expect(screen.getByRole('heading', { name: 'No store matches' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(names()).toHaveLength(4)
  })

  it('three stores or fewer in all: no controls', () => {
    renderList({ businesses: MENU.slice(0, 2), showControls: false })
    expect(screen.queryByRole('radio', { name: 'Fastest' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Free delivery' })).toBeNull()
    expect(names()).toEqual(['Alpha Pizza', 'Bravo Sushi'])
  })
})

describe('list design: the dishes of a search', () => {
  const dishSearch = {
    status: 'ready',
    term: 'marg',
    matches: { 2: { id: 9, name: 'Margherita', price: 12.5 }, 8: { id: 10, name: 'Quattro Margherita', price: 14 } },
    found: [store(8, { name: 'Hotel Pizzeria' })],
    total: 2
  }

  it('says which dish matched, with its price, and adds the stores found by a dish', () => {
    renderList({ businesses: MENU, dishSearch, searchValue: 'marg' })
    const bravo = screen.getByRole('link', { name: 'Bravo Sushi' }).closest('article')
    expect(bravo).toHaveTextContent('Has: Margherita · $12.5')
    expect(within(bravo).getByText('Marg', { selector: 'mark' })).toBeInTheDocument()
    const hotel = screen.getByRole('link', { name: 'Hotel Pizzeria' }).closest('article')
    expect(hotel).toHaveTextContent('Has: Quattro Margherita · $14')
    expect(names()).toContain('Hotel Pizzeria')
  })

  it('no search, no dish line', () => {
    renderList({ businesses: MENU })
    expect(screen.queryByText(/Has:/)).toBeNull()
  })
})

describe('list design: loading, empty, error, one store, more', () => {
  it('the first load is a skeleton of rows, busy, with no controls to use', () => {
    const view = renderList({ isLoading: true })
    expect(view.container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.getAllByTestId('skeleton').length).toBeGreaterThan(0)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('no stores: the page\'s empty state takes the place of the list', () => {
    renderList({ businesses: [], problem: <p>Nothing here, try pickup</p> })
    expect(screen.getByText('Nothing here, try pickup')).toBeInTheDocument()
  })

  it('an error with stores shown keeps them and offers the retry under them; without stores, only the error', () => {
    const view = renderList({ businesses: MENU, hasError: true, problem: <button type='button'>Retry</button> })
    expect(names()).toHaveLength(4)
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    view.unmount()
    renderList({ businesses: [], hasError: true, problem: <button type='button'>Retry</button> })
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(names()).toEqual([])
  })

  it('the empty state of the page is not shown under stores that are there (a dish found them)', () => {
    renderList({ businesses: [], problem: <p>No businesses available</p>, hasError: false, dishSearch: { status: 'ready', term: 'marg', matches: {}, found: [store(8, { name: 'Hotel' })], total: 1 } })
    expect(screen.queryByText('No businesses available')).toBeNull()
    expect(names()).toEqual(['Hotel'])
  })

  it('a single store says it is the only one', () => {
    renderList({ businesses: [MENU[0]], showControls: false })
    expect(screen.getByText('This is the only store available at this address.')).toBeInTheDocument()
  })

  it('a short list ends saying there is nothing more around', () => {
    renderList({ businesses: MENU })
    expect(screen.getByText('That is everything around here.')).toBeInTheDocument()
  })

  it('"Show more" says how many are shown, asks for the next page and is busy while it loads', () => {
    const onLoadMore = vi.fn()
    const view = renderList({ businesses: MENU, hasMore: true, total: 43, onLoadMore })
    expect(screen.getByText('Showing 4 of 43')).toBeInTheDocument()
    expect(screen.queryByText('That is everything around here.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    view.rerender(<ListLayout {...baseProps({ businesses: MENU, hasMore: true, total: 43, isLoadingMore: true, onLoadMore })} />)
    expect(screen.getByText('Loading more stores…')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Show more stores/ })).toHaveAttribute('aria-busy', 'true')
  })
})

// the box that names the columns over the cards (it sticks under the header) and the sort buttons in it
const head = () => document.querySelector('[data-doc-section=business-list-head]')
const sorters = () => within(head()).getAllByRole('button').map((button) => button.textContent)

describe('list design: the desktop cards', () => {
  beforeEach(() => {
    width.current = 1440
  })

  it('every store is a card with its rating, its time and its fee in columns, and an arrow at its end; the head names the columns', () => {
    renderList({ businesses: MENU })
    expect(screen.queryByRole('table')).toBeNull()
    expect(head()).toHaveTextContent('Business')
    expect(sorters()).toEqual(['Reviews', 'Delivery time', 'Delivery fee'])
    const card = screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article')
    expect(card.children).toHaveLength(6)
    expect([...card.children].map((cell) => cell.textContent)).toEqual([expect.stringContaining('Alpha Pizza'), expect.stringContaining('4.6'), '35 min', 'Free delivery', '', ''])
    // the arrow is decoration: the card is the link of its name
    expect(card.lastElementChild.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    // what a store has not leaves its column empty, so the others still line up
    const bare = screen.getByRole('link', { name: 'Charlie Bakery' }).closest('article')
    expect([...bare.children].slice(1, 4).map((cell) => cell.textContent)).toEqual(['', '', ''])
  })

  it('a click on a column sorts by it, a second click goes back to recommended', () => {
    renderList({ businesses: MENU })
    const time = within(head()).getByRole('button', { name: 'Delivery time' })
    expect(time).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(time)
    expect(time).toHaveAttribute('aria-pressed', 'true')
    expect(names()).toEqual(['Bravo Sushi', 'Alpha Pizza', 'Delta Deli', 'Charlie Bakery'])
    fireEvent.click(time)
    expect(time).toHaveAttribute('aria-pressed', 'false')
    expect(names()).toEqual(['Alpha Pizza', 'Bravo Sushi', 'Charlie Bakery', 'Delta Deli'])
  })

  it('a pickup has no fee column and its time column is the pickup time', () => {
    renderList({ businesses: MENU, orderType: 2 })
    expect(sorters()).toEqual(['Reviews', 'Pickup time'])
    expect(screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article').children).toHaveLength(5)
  })

  it('a store that is not enabled is a name with no link and no arrow, in the columns of the others', () => {
    // (a store that is not enabled is closed: it waits in the strip)
    renderList({ businesses: [MENU[0], store(6, { name: 'Off Store', enabled: false })] })
    fireEvent.click(screen.getByRole('button', { name: /Closed now · 1/ }))
    const off = screen.getByText('Off Store').closest('article')
    expect(within(off).queryByRole('link')).toBeNull()
    expect(off.children).toHaveLength(screen.getByRole('link', { name: 'Alpha Pizza' }).closest('article').children.length)
    expect(off.lastElementChild.querySelector('svg')).toBeNull()
  })

  it('the filters are a column beside it: order, shortcuts and each type with how many stores it has', () => {
    const onSelect = vi.fn()
    renderList({ businesses: MENU, typeFilter: typeFilter(null, onSelect), extraFilters: [{ key: 'price_range', label: 'Price', onPick: vi.fn() }] })
    const filters = screen.getByRole('complementary', { name: 'Filters' })
    expect(within(filters).getByRole('radio', { name: 'Recommended' })).toBeChecked()
    fireEvent.click(within(filters).getByRole('radio', { name: 'Top rated' }))
    expect(names()[0]).toBe('Bravo Sushi')
    fireEvent.click(within(filters).getByRole('checkbox', { name: 'Free delivery' }))
    expect(names()).toEqual(['Alpha Pizza'])
    fireEvent.click(within(filters).getByRole('checkbox', { name: 'Free delivery' }))
    // types, with their counts: Pizza is in two stores
    const pizza = within(filters).getByRole('radio', { name: /Pizza/ })
    expect(pizza).toHaveAccessibleDescription('2')
    // a type asks the API: the loaded stores are not narrowed here
    fireEvent.click(pizza)
    expect(onSelect).toHaveBeenCalledWith(1)
    expect(names()).toHaveLength(4)
    expect(within(filters).getByRole('radio', { name: /All/ })).toHaveAccessibleDescription('4')
    // a type no loaded store has is still there, with its true count
    expect(within(filters).getByRole('radio', { name: /Vegan/ })).toHaveAccessibleDescription('0')
  })

  it('the page\'s own filters (price, brands) are in the column and open the search page', () => {
    const onPick = vi.fn()
    renderList({ businesses: MENU, extraFilters: [{ key: 'price_range', label: 'Price', onPick }] })
    fireEvent.click(within(screen.getByRole('complementary', { name: 'Filters' })).getByRole('button', { name: 'Price' }))
    expect(onPick).toHaveBeenCalledTimes(1)
  })

  it('three stores or fewer: only the cards, with no column of filters', () => {
    renderList({ businesses: MENU.slice(0, 2), showControls: false })
    expect(screen.queryByRole('complementary')).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })

  it('closed stores fold in a strip that opens them, each with its status and Schedule', () => {
    renderList({ businesses: [...MENU, store(5, { name: 'Echo Closed', open: false })] })
    expect(screen.queryByRole('link', { name: 'Echo Closed' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Closed now · 1/ }))
    const card = screen.getByRole('link', { name: 'Echo Closed' }).closest('article')
    expect(within(card).getByRole('button', { name: 'Schedule · Echo Closed' })).toBeInTheDocument()
  })
})

// the list design had no favorites (the card it replaced did)
describe('list design: the favorite heart', () => {
  it.each([[390, 'row'], [1440, 'columns']])('at %ipx (%s) every store has a heart beside its name, outside the link that opens the store', (size) => {
    width.current = size
    const onBusinessClick = vi.fn()
    renderList({ businesses: MENU, onBusinessClick })
    const hearts = screen.getAllByRole('button', { name: 'Favorite' })
    expect(hearts).toHaveLength(MENU.length)
    hearts.forEach((heart) => {
      expect(heart).toHaveAttribute('aria-pressed', 'false')
      expect(heart.closest('a')).toBeNull()
    })
    // it sits in the box of its store, in the line of the name
    const alpha = screen.getByRole('link', { name: 'Alpha Pizza' })
    expect(within(alpha.closest('article')).getAllByRole('button', { name: 'Favorite' })).toHaveLength(1)
    // a heart of a guest asks for the login and does not open the store
    fireEvent.click(hearts[0])
    expect(onBusinessClick).not.toHaveBeenCalled()
  })

  it('a theme that hides the favorite (business_card.favorite) has no heart in the rows or in the cards', () => {
    renderList({ businesses: MENU }, { mutate: (values) => { values.visibility['business_card.favorite'] = false } })
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
    width.current = 1440
    renderList({ businesses: MENU }, { mutate: (values) => { values.visibility['business_card.favorite'] = false } })
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
  })

  it('a favorite store says so: the heart is pressed', () => {
    renderList({ businesses: [store(1, { name: 'Alpha Pizza', favorite: true })] })
    expect(screen.getByRole('button', { name: 'Favorite' })).toHaveAttribute('aria-pressed', 'true')
  })
})

// the figures the theme hides in the legacy card (business_card.distance) are hidden in the list too
describe('list design: the distance', () => {
  it.each([390, 1440])('at %ipx the distance of a store that has one shows beside its types, and 0 is next door', (size) => {
    width.current = size
    renderList({ businesses: [store(1, { name: 'Near', distance: 0 }), store(2, { name: 'Far', distance: 2.4 }), store(3, { name: 'Unknown' })] })
    expect(within(screen.getByRole('link', { name: 'Near' }).closest('article')).getByText('0 mi')).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: 'Far' }).closest('article')).getByText('2.4 mi')).toBeInTheDocument()
    expect(within(screen.getByRole('link', { name: 'Unknown' }).closest('article')).queryByText(/ mi$/)).toBeNull()
  })

  it('a theme that hides the distance has none', () => {
    renderList({ businesses: [store(1, { name: 'Far', distance: 2.4 })] }, { mutate: (values) => { values.visibility['business_card.distance'] = false } })
    expect(screen.queryByText('2.4 mi')).toBeNull()
  })
})

describe('list design: its controls tell the page when they hold a choice', () => {
  it('reports a shortcut as active, and not active when it is undone; it reports not active when the design leaves', () => {
    const onListStateActive = vi.fn()
    const view = renderList({ businesses: MENU, onListStateActive })
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(onListStateActive).toHaveBeenLastCalledWith(true)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
    // another order is a choice too
    fireEvent.click(screen.getByRole('radio', { name: 'Fastest' }))
    expect(onListStateActive).toHaveBeenLastCalledWith(true)
    view.unmount()
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
  })
})

describe('list design: right to left', () => {
  it('the arrow of the page\'s own filters points to the left', () => {
    width.current = 1440
    const rtl = renderList({ businesses: MENU, extraFilters: [{ key: 'price_range', label: 'Price', onPick: vi.fn() }] }, { theme: { ...theme(), rtl: true } })
    const arrow = screen.getByRole('button', { name: 'Price' }).querySelector('svg')
    expect(arrow.getAttribute('class') || '').toMatch(/chevron-left/)
    rtl.unmount()
    renderList({ businesses: MENU, extraFilters: [{ key: 'price_range', label: 'Price', onPick: vi.fn() }] })
    expect(screen.getByRole('button', { name: 'Price' }).querySelector('svg').getAttribute('class') || '').toMatch(/chevron-right/)
  })
})

// the counts are of the stores loaded, so they are not said while there are more to load
describe('list design: counts of the loaded stores', () => {
  it.each([[390, 'phone'], [1440, 'columns']])('at %ipx (%s) "Open now: N" is said only when every store is loaded', (size) => {
    width.current = size
    const view = renderList({ businesses: MENU, total: 27, hasMore: true })
    expect(screen.getByText('27 stores')).toBeInTheDocument()
    expect(screen.queryByText(/Open now:/)).toBeNull()
    view.unmount()
    renderList({ businesses: MENU, total: 4, hasMore: false })
    expect(screen.getByText('4 stores')).toBeInTheDocument()
    expect(screen.getByText(/Open now:/)).toHaveTextContent('Open now: 4')
  })

  it('the column of filters says how many stores each type has only when every store is loaded', () => {
    width.current = 1440
    const view = renderList({ businesses: MENU, total: 27, hasMore: true })
    const filters = screen.getByRole('complementary', { name: 'Filters' })
    expect(within(filters).getByRole('radio', { name: /Pizza/ })).not.toHaveAccessibleDescription()
    expect(within(filters).getByRole('radio', { name: /All/ })).not.toHaveAccessibleDescription()
    view.unmount()
    renderList({ businesses: MENU, total: 4, hasMore: false })
    expect(within(screen.getByRole('complementary', { name: 'Filters' })).getByRole('radio', { name: /Pizza/ })).toHaveAccessibleDescription('2')
  })

  it('and not with a type chosen: the stores loaded are then the ones of an API filter, not every store', () => {
    width.current = 1440
    renderList({ businesses: [MENU[0], MENU[2]], total: 2, hasMore: false, typeFilter: typeFilter(1) })
    const filters = screen.getByRole('complementary', { name: 'Filters' })
    expect(within(filters).getByRole('radio', { name: /Pizza/ })).toBeChecked()
    expect(within(filters).getByRole('radio', { name: /Pizza/ })).not.toHaveAccessibleDescription()
    expect(within(filters).getByRole('radio', { name: /All/ })).not.toHaveAccessibleDescription()
  })

  it('a type that is loading keeps the column of filters, with the type checked', () => {
    width.current = 1440
    renderList({ businesses: [], isLoading: true, typeFilter: typeFilter(2) })
    expect(within(screen.getByRole('complementary', { name: 'Filters' })).getByRole('radio', { name: /Sushi/ })).toBeChecked()
  })
})
