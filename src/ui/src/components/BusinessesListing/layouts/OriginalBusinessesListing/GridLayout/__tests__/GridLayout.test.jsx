import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../../../../styles/__tests__/themeTestUtils'
import { businessCardHeaderHeights } from '../../../../../BusinessController/styles'
import { GridLayout } from '../index'

// (jsdom has no PointerEvent, which Base UI builds to click the hidden input of a radio)
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

// when a store opens: the schedule's own arithmetic is the businessTime tests'
vi.mock('~/utils/businessTime', async (original) => ({
  ...(await original()),
  openingLabel: (business) => business.opensLabel ?? null
}))

const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, header: `https://img.test/cover-${id}`, logo: `https://img.test/logo-${id}`, ...extra })
const theme = (mutate = () => {}) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = 'grid'
  values.visibility['business_card.featured'] = true
  mutate(values)
  return values
})
const baseProps = (props = {}) => ({
  businesses: [],
  openBusinesses: [],
  laterBusinesses: [],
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
  isCustomerMode: false,
  showControls: true,
  searchValue: '',
  dishSearch: { status: 'idle', term: '', matches: {}, found: [], total: 0 },
  onBusinessClick: vi.fn(),
  onPreorder: vi.fn(),
  businessUrlTemplate: '/store/:business_slug',
  renderBusinessCard: (business, nameAs) => <div key={business.id} data-testid='legacy-card'>{nameAs}:{business.name}</div>,
  skeletonCards: () => <div data-testid='legacy-skeleton' />,
  ...props
})
const renderGrid = (props, options = {}) => renderWithProviders(<GridLayout {...baseProps(props)} />, { theme: theme(options.mutate), ...options })
const cardOf = (name) => screen.getByRole('link', { name }).closest('article')
const names = () => screen.queryAllByRole('link').map((link) => link.textContent)

beforeEach(() => {
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({}) }))
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('grid: what a card says', () => {
  it('time and fee: "25 min", "2 h", "Free delivery", "Delivery $5"', () => {
    renderGrid({
      businesses: [
        store(1, { delivery_time: '00:25', delivery_price: 0 }),
        store(2, { delivery_time: '02:00', delivery_price: 5 }),
        store(3, { delivery_time: '01:15', delivery_price: 0.01 })
      ]
    })
    expect(within(cardOf('Store 1')).getByText('25 min')).toBeInTheDocument()
    expect(within(cardOf('Store 1')).getByText('Free delivery')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('2 h')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('Delivery $5')).toBeInTheDocument()
    expect(within(cardOf('Store 3')).getByText('1 h 15 min')).toBeInTheDocument()
    expect(within(cardOf('Store 3')).getByText('Delivery $0.01')).toBeInTheDocument()
  })

  it('a pickup says its pickup time and not the fee', () => {
    renderGrid({ orderType: 2, businesses: [store(1, { pickup_time: '00:10', delivery_time: '00:40', delivery_price: 5 }), store(2)] })
    const card = cardOf('Store 1')
    expect(within(card).getByText('10 min')).toBeInTheDocument()
    expect(card.textContent).not.toMatch(/Delivery|Free|40 min/)
    // without a pickup time, nothing is painted
    expect(cardOf('Store 2').textContent).toBe('Store 2')
  })

  it('what a store has not is not painted: no "0 min", no "$0", no empty rating', () => {
    renderGrid({ businesses: [store(1, { delivery_time: '00:00', delivery_price: null, reviews: { total: 0 } })] })
    const text = cardOf('Store 1').textContent
    expect(text).not.toMatch(/min|\$|Free|Delivery|Rating/)
  })

  it('the rating is read as a sentence and shown as a star and a number', () => {
    renderGrid({ businesses: [store(1, { reviews: { total: 4.96, reviews_count: 12 } })] })
    const card = cardOf('Store 1')
    expect(within(card).getByText('Rating 4.9 out of 5, 12 reviews')).toBeInTheDocument()
    expect(within(card).getByText('4.9')).toBeInTheDocument()
  })

  it('an open store carries no "Open" label; a closed one says when it opens and offers Schedule, with no veil over the cover', () => {
    const onPreorder = vi.fn()
    renderGrid({ businesses: [store(1), store(2, { open: false, opensLabel: 'Opens 11:30' })], onPreorder })
    expect(screen.queryByText(/^Open$/)).toBeNull()
    const closed = cardOf('Store 2')
    expect(within(closed).getByText('Opens 11:30')).toBeInTheDocument()
    fireEvent.click(within(closed).getByRole('button', { name: 'Schedule · Store 2' }))
    expect(onPreorder).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
    // the status is text of the card's body, not of the cover; the cover has nothing painted over it but the marks
    expect(closed.querySelector('[aria-hidden="true"]').textContent).toBe('')
    expect(within(cardOf('Store 1')).queryByRole('button', { name: /Schedule/ })).toBeNull()
  })

  it('a closed store without a known hour says it is closed; a disabled one cannot be entered or scheduled', () => {
    renderGrid({ businesses: [store(1, { open: false }), store(2, { open: false, enabled: false })] })
    expect(within(cardOf('Store 1')).getByText('Closed')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Store 2' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Store 2' }).closest('article')).toHaveTextContent('Closed (Disabled)')
    expect(screen.queryByRole('button', { name: 'Schedule · Store 2' })).toBeNull()
  })

  it('a card is a link with its name; a key held leaves the click to the browser', () => {
    const onBusinessClick = vi.fn()
    renderGrid({ businesses: [store(1), store(2)], onBusinessClick })
    expect(screen.getByRole('link', { name: 'Store 1' })).toHaveAttribute('href', '/store/store-1')
    fireEvent.click(screen.getByRole('link', { name: 'Store 1' }))
    expect(onBusinessClick).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    onBusinessClick.mockClear()
    const link = screen.getByRole('link', { name: 'Store 2' })
    link.addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(link, { metaKey: true })
    expect(onBusinessClick).not.toHaveBeenCalled()
  })

  it('the featured mark follows visibility.business_card.featured, and the dish a search matched is said', () => {
    const businesses = [store(1, { featured: true })]
    const view = renderGrid({ businesses, dishSearch: { status: 'ready', term: 'marg', matches: { 1: { id: 5, name: 'Margherita', price: 11 } }, found: [], total: 1 } })
    expect(within(cardOf('Store 1')).getByText('Featured')).toBeInTheDocument()
    expect(cardOf('Store 1')).toHaveTextContent('Has: Margherita · $11')
    view.unmount()
    renderGrid({ businesses }, { mutate: (values) => { values.visibility['business_card.featured'] = false } })
    expect(screen.queryByText('Featured')).toBeNull()
  })
})

describe('grid: the discount', () => {
  const offers = [{ rate: 10, rate_type: 1 }, { rate: 2, rate_type: 1 }]
  it('says the best discount the store has, when the theme shows offers', () => {
    const view = renderGrid({ businesses: [store(1, { offers })] })
    expect(within(cardOf('Store 1')).getByText('Discount 10%')).toBeInTheDocument()
    view.unmount()
    renderGrid({ businesses: [store(1, { offers })] }, { mutate: (values) => { values.visibility['business_card.offer'] = false } })
    expect(screen.queryByText(/Discount/)).toBeNull()
  })
})

describe('grid: cover, logo and the order of the stores', () => {
  it('with a cover, its logo rides over it; without one, the large logo takes its place and no generic photo is painted', () => {
    const view = renderGrid({ businesses: [store(1), store(2, { header: null }), store(3, { header: null, logo: null })] })
    // the cover of a card is a background of the store's own header
    const withCover = cardOf('Store 1')
    expect(cssFor(withCover.querySelector('[aria-hidden="true"]'))).toContain('https://img.test/cover-1')
    // no cover: no header image at all, not the theme's placeholder
    const plain = cardOf('Store 2')
    expect(plain.innerHTML).not.toContain('cover-')
    expect(plain.innerHTML).not.toContain('placeholder')
    // a store with neither has its initials, large
    expect(within(cardOf('Store 3')).getByText('S3')).toBeInTheDocument()
    view.unmount()
  })

  // the logo of a store for the surface it is on
  it('the logo by surface: logo in light, logo_dark in dark, the logo on the light plate in dark without one, the dark-only one on a dark plate in light', () => {
    const logoBox = (url) => [...screen.getByRole('link', { name: 'Store 1' }).closest('article').querySelectorAll('span[class][aria-hidden="true"]')].find((el) => cssFor(el).includes(url))
    const draw = (business, mode) => {
      const built = theme()
      const view = renderWithProviders(<GridLayout {...baseProps({ businesses: [store(1, business)] })} />, { theme: mode === 'dark' ? built.dark : built })
      return view
    }
    const both = { logo: 'https://img.test/l', logo_dark: 'https://img.test/d' }
    let view = draw(both, 'light')
    expect(logoBox('https://img.test/l')).not.toHaveAttribute('data-logo-plate')
    view.unmount()
    view = draw(both, 'dark')
    expect(logoBox('https://img.test/d')).not.toHaveAttribute('data-logo-plate')
    expect(logoBox('https://img.test/l')).toBeUndefined()
    view.unmount()
    view = draw({ logo: both.logo }, 'dark')
    expect(logoBox('https://img.test/l')).toHaveAttribute('data-logo-plate', 'light')
    view.unmount()
    view = draw({ logo: both.logo, logo_dark: both.logo }, 'light')
    expect(logoBox('https://img.test/l')).toHaveAttribute('data-logo-plate', 'dark')
    view.unmount()
  })

  it.each([
    ['header 140px', 140],
    ['header 96px', 96]
  ])('the cover is lower than the listing\'s: the card\'s header height of the theme (%s)', (_label, height) => {
    const mutate = (values) => { values.components.business_card.base.header_height = height }
    const t = theme(mutate)
    renderWithProviders(<GridLayout {...baseProps({ businesses: [store(1)] })} />, { theme: t })
    const media = cardOf('Store 1').firstChild
    expect(cssFor(media)).toContain(`height:${businessCardHeaderHeights(t).size}`)
    expect(businessCardHeaderHeights(t).size).toBe(`${height}px`)
    expect(businessCardHeaderHeights(t).size).not.toBe(businessCardHeaderHeights(t).listing)
  })

  it('the featured stores go first, and no store shows twice', () => {
    renderGrid({ businesses: [store(1), store(2, { featured: true }), store(3), store(4, { featured: true })] })
    expect(names()).toEqual(['Store 2', 'Store 4', 'Store 1', 'Store 3'])
    expect(new Set(names()).size).toBe(names().length)
  })

  it('with closed stores last they are their own group, after the open ones, once there is no more to load', () => {
    const stores = [store(1, { open: false, opensLabel: 'Opens 9:00' }), store(2), store(3, { open: false })]
    const view = renderGrid({ businesses: stores, hasMore: true, total: 20 })
    expect(names()).toEqual(['Store 2'])
    expect(screen.queryByRole('heading', { name: 'Opens later' })).toBeNull()
    view.unmount()
    renderGrid({ businesses: stores })
    expect(names()).toEqual(['Store 2', 'Store 1', 'Store 3'])
    expect(screen.getByRole('heading', { name: 'Opens later' })).toBeInTheDocument()
    expect(screen.getByText('2 closed now · you can schedule your order')).toBeInTheDocument()
  })

  it('mixed keeps the search order, with no group', () => {
    renderGrid({ closedLast: false, businesses: [store(1, { open: false }), store(2), store(3, { open: false })] })
    expect(names()).toEqual(['Store 1', 'Store 2', 'Store 3'])
    expect(screen.queryByRole('heading', { name: 'Opens later' })).toBeNull()
  })

  it('the shortcuts filter the loaded stores: "Open now" leaves the open ones', () => {
    renderGrid({ closedLast: false, businesses: [store(1, { open: false }), store(2), store(3)] })
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(names()).toEqual(['Store 2', 'Store 3'])
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(names()).toEqual(['Store 1', 'Store 2', 'Store 3'])
  })
})

describe('grid: pages and states', () => {
  it('"Show more" asks for the next page; the count says how many of how many', () => {
    const onLoadMore = vi.fn()
    renderGrid({ businesses: [...Array(12).keys()].map((index) => store(index + 1)), hasMore: true, total: 30, onLoadMore })
    expect(screen.getByText('Showing 12 of 30')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('the first load is the shape of the grid; no stores show what the page gives; one store says it is the only one', () => {
    const loading = renderGrid({ isLoading: true })
    expect(loading.container.querySelector('[data-layout="grid"][aria-busy="true"] ul')).not.toBeNull()
    loading.unmount()
    const empty = renderGrid({ problem: <p>No stores here</p> })
    expect(empty.getByText('No stores here')).toBeInTheDocument()
    empty.unmount()
    renderGrid({ businesses: [store(1)] })
    expect(screen.getByText('This is the only store available at this address.')).toBeInTheDocument()
  })

  it('the headings read in order and the names are one level under the title', () => {
    renderGrid({ businesses: [store(1), store(3)], headingLevel: 'h1', nameLevel: 'h2' })
    const levels = Array.from(document.querySelectorAll('h1, h2, h3, h4')).map((el) => Number(el.tagName[1]))
    expect(levels[0]).toBe(1)
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1))
    expect(screen.getByRole('heading', { name: 'Store 1' }).tagName).toBe('H2')
  })

  it.each([['h1', 'h2', 'H3'], ['h2', 'h3', 'H4']])('with the closed stores as a group (title level %s): the groups are under the title and the names under their group', (headingLevel, nameLevel, names) => {
    renderGrid({ businesses: [store(1), store(2, { open: false })], headingLevel, nameLevel })
    const levels = Array.from(document.querySelectorAll('h1, h2, h3, h4')).map((el) => Number(el.tagName[1]))
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1))
    // the group of the open stores is headed too (a title only a screen reader reads): no title at the level of the names it holds
    expect(screen.getByRole('heading', { name: 'Open now' }).tagName).toBe(nameLevel.toUpperCase())
    expect(screen.getByRole('heading', { name: 'Opens later' }).tagName).toBe(nameLevel.toUpperCase())
    expect(screen.getByRole('heading', { name: 'Store 1' }).tagName).toBe(names)
    expect(screen.getByRole('heading', { name: 'Store 2' }).tagName).toBe(names)
  })

  it('the call center keeps the legacy grid of cards and its infinite scroll: no "Show more", no refined controls', () => {
    renderGrid({ isCustomerMode: true, closedLast: false, businesses: [store(1), store(2)], hasMore: true, total: 30 })
    expect(screen.getAllByTestId('legacy-card').map((card) => card.textContent)).toEqual(['h3:Store 1', 'h3:Store 2'])
    expect(screen.queryByRole('button', { name: 'Show more stores' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open now' })).toBeNull()
  })
})

// implementation notes
describe('grid: the review\'s findings', () => {
  it('with only closed stores loaded and more to load, they are the group "Opens later" (never only "Show more")', () => {
    renderGrid({ businesses: [store(1, { open: false }), store(2, { open: false })], hasMore: true, total: 30 })
    expect(screen.getByRole('heading', { name: 'Opens later' })).toBeInTheDocument()
    expect(names()).toEqual(['Store 1', 'Store 2'])
    expect(screen.getByText('Showing 2 of 30')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more stores' })).toBeInTheDocument()
    // with an open one loaded they wait for the last page again
    renderGrid({ businesses: [store(1, { open: false }), store(3)], hasMore: true, total: 30 })
    expect(screen.queryAllByRole('heading', { name: 'Opens later' })).toHaveLength(1)
  })

  it('only the featured stores of the first page go up in the recommended order', () => {
    const first = [...Array(12).keys()].map((index) => store(index + 1))
    renderGrid({ businesses: [...first, store(40, { featured: true })], hasMore: true, total: 60, closedLast: false })
    expect(names()[12]).toBe('Store 40')
    expect(names()[0]).toBe('Store 1')
  })

  it('every card has its heart, and the distance of the store when it has one; the theme can hide both', () => {
    renderGrid({ businesses: [store(1, { distance: 1.5 }), store(2)] })
    expect(screen.getAllByRole('button', { name: 'Favorite' })).toHaveLength(2)
    expect(within(cardOf('Store 1')).getByText('1.5 mi')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).queryByText(/ mi$/)).toBeNull()
  })

  it('a theme that hides the distance and the favorite has neither', () => {
    renderGrid({ businesses: [store(1, { distance: 1.5 }), store(2)] }, { mutate: (values) => { values.visibility['business_card.distance'] = false; values.visibility['business_card.favorite'] = false } })
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
    expect(screen.queryByText('1.5 mi')).toBeNull()
  })

  it('its controls tell the page when they hold a choice', () => {
    const onListStateActive = vi.fn()
    const view = renderGrid({ businesses: [store(1), store(2), store(3), store(4), store(5)], onListStateActive })
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(onListStateActive).toHaveBeenLastCalledWith(true)
    view.unmount()
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
  })

  it('a closed card says when it opens only when it is closed, with the store\'s zone', () => {
    renderGrid({ businesses: [store(1, { opensLabel: 'Opens 11:30 EST', open: false }), store(2, { opensLabel: 'WRONG' })] })
    expect(screen.getByText('Opens 11:30 EST')).toBeInTheDocument()
    expect(screen.queryByText('WRONG')).toBeNull()
  })

  it('"Open now: N" counts the stores loaded, so it is said only when no more stores are to load', () => {
    const view = renderGrid({ businesses: [store(1), store(2), store(3), store(4)], total: 30, hasMore: true })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
    expect(screen.queryByText(/Open now:/)).toBeNull()
    view.unmount()
    renderGrid({ businesses: [store(1), store(2), store(3), store(4)], total: 4 })
    expect(screen.getByText(/Open now:/)).toHaveTextContent('Open now: 4')
  })
})

// the types are the page's (the API's, through the controller), not those of the stores loaded
describe('grid: the store types ask the API', () => {
  const TYPES = [{ id: 1, name: 'Pizza' }, { id: 2, name: 'Sushi' }, { id: 3, name: 'Vegan' }]
  const typeFilter = (selected = null, onSelect = vi.fn()) => ({ types: TYPES, selected, onSelect, loading: false })
  const typed = (id) => store(id, { types: [{ id: 1, name: 'Pizza' }] })

  it('the chips are the page\'s types, also those no loaded store has; a press asks for it and does not narrow the stores', () => {
    const onSelect = vi.fn()
    renderGrid({ businesses: [typed(1), typed(2), typed(3), typed(4)], typeFilter: typeFilter(null, onSelect) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sushi' }))
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(names()).toHaveLength(4)
  })

  it('the chip that is chosen is the controller\'s one, and a second press undoes it', () => {
    const onSelect = vi.fn()
    renderGrid({ businesses: [typed(1)], total: 1, typeFilter: typeFilter(1, onSelect) })
    expect(screen.getByRole('button', { name: 'Pizza' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Pizza' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('no types from the page (the call center, a list with no controls): no chips of types', () => {
    renderGrid({ businesses: [typed(1), typed(2), typed(3), typed(4)], typeFilter: null })
    expect(screen.queryByRole('button', { name: 'Pizza' })).toBeNull()
  })

  it('a type that is loading keeps the controls: the chips (the type chosen, pressed) over the skeleton, with no count yet', () => {
    renderGrid({ businesses: [], isLoading: true, typeFilter: typeFilter(2) })
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('a first load with no type chosen has no controls yet', () => {
    renderGrid({ businesses: [], isLoading: true, typeFilter: typeFilter() })
    expect(screen.queryByRole('button', { name: 'Sushi' })).toBeNull()
  })

  it('a type with no stores: it says so, keeps the controls, and Clear filters asks for every type', () => {
    const onSelect = vi.fn()
    renderGrid({ businesses: [], total: 0, typeFilter: typeFilter(3, onSelect) })
    expect(screen.getByRole('heading', { name: 'No store matches' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('That is everything around here.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('with a type chosen, "N stores" is the API\'s total (the filter is the API\'s), not the stores loaded', () => {
    renderGrid({ businesses: [store(1), store(2), store(3), store(4)], total: 30, hasMore: true, typeFilter: typeFilter(1) })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
  })

  it('a shortcut with more pages to come says no number (the stores it leaves are not all loaded); with every store loaded it says them', () => {
    const view = renderGrid({ businesses: [store(1), store(2), store(3), store(4)], total: 30, hasMore: true })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
    view.unmount()
    renderGrid({ businesses: [store(1), store(2), store(3), store(4)], total: 4, hasMore: false })
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getByText('4 stores')).toBeInTheDocument()
  })

  it('with a type chosen and the request failed the controls stay, with the problem under them and no number of stores', () => {
    renderGrid({ businesses: [], total: 30, hasError: true, problem: <p>We could not load</p>, typeFilter: typeFilter(3) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('We could not load')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No store matches' })).toBeNull()
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
  })
})
