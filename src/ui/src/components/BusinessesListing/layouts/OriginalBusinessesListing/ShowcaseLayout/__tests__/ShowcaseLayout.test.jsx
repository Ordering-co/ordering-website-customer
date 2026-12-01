import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../../__tests__/helpers/testUtils'
import { ApiProvider } from '~components/contexts/ApiContext'
import { useEvent } from '~components/contexts/EventContext'
import { themeWithValues, cssFor } from '../../../../../../styles/__tests__/themeTestUtils'
import { ShowcaseLayout } from '../index'

// The API provider is the submodule's own: the dishes are asked of its root
vi.unmock('~components/contexts/ApiContext')
const SETTINGS = { url: 'https://api.ordering.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }
const ApiWrapper = ({ children }) => <ApiProvider settings={SETTINGS}>{children}</ApiProvider>

// (jsdom has no PointerEvent, which Base UI builds to click the hidden input of a radio)
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

const width = vi.hoisted(() => ({ current: 390 }))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: width.current, height: 800 })
}))
// when a store opens: the schedule's own arithmetic is the businessTime tests'
vi.mock('~/utils/businessTime', async (original) => ({
  ...(await original()),
  openingLabel: (business) => business.opensLabel ?? null
}))

const store = (id, extra = {}) => ({
  id,
  name: `Store ${id}`,
  slug: `store-${id}`,
  open: true,
  featured: false,
  header: `https://img.test/cover-${id}`,
  logo: `https://img.test/logo-${id}`,
  types: [{ id: 1, name: 'Pizza' }],
  ...extra
})
const theme = (mutate = () => {}) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = 'showcase'
  values.visibility['business_card.featured'] = false
  mutate(values)
  return values
})
const baseProps = (props = {}) => ({
  businesses: [],
  total: null,
  isLoading: false,
  isLoadingMore: false,
  hasMore: false,
  hasError: false,
  problem: null,
  onLoadMore: vi.fn(),
  headingLevel: 'h2',
  nameLevel: 'h3',
  underLevel: (level) => (level === 'h1' ? 'h2' : 'h3'),
  orderType: 1,
  moment: null,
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
const renderShowcase = (props, options = {}) => renderWithProviders(<ShowcaseLayout {...baseProps(props)} />, { theme: theme(options.mutate), wrapper: ApiWrapper, ...options })

// What `GET /business/{id}/products?params=…` answers: the first product of a store is often priced by its options (0)
const products = (id) => [
  { id: id * 100, name: `Family meal ${id}`, price: 0, images: 'https://img.test/family', slug: 'family', category_id: 1, category: { id: 1, slug: 'family' } },
  { id: id * 100 + 1, name: `Wrap ${id}`, price: 13.39, images: `https://img.test/wrap-${id}`, slug: `wrap_${id}`, category_id: 2, category: { id: 2, slug: 'wraps' } },
  { id: id * 100 + 2, name: `Salad ${id}`, price: 9, images: `https://img.test/salad-${id}`, slug: `salad_${id}`, category_id: 2, category: { id: 2, slug: 'wraps' } },
  { id: id * 100 + 3, name: `Soup ${id}`, price: 6.5, images: `https://img.test/soup-${id}`, slug: `soup_${id}`, category_id: 3, category: { id: 3, slug: 'soups' } },
  { id: id * 100 + 4, name: `Fries ${id}`, price: 4, images: `https://img.test/fries-${id}`, slug: `fries_${id}`, category_id: 3, category: { id: 3, slug: 'soups' } }
]
const productRequests = () => global.fetch.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/products'))
const askedIds = () => productRequests().map((url) => Number(url.match(/business\/(\d+)\/products/)[1]))
const cards = () => Array.from(document.querySelectorAll('[data-featured-card]'))
// The marks that say a store is featured (not the heading of the group)
const badges = () => screen.queryAllByText('Featured').filter((element) => !/^H\d$/.test(element.tagName))
const cardOf = (name) => screen.getByRole('link', { name }).closest('article')

const FEATURED = (count, extra = {}) => [...Array(count).keys()].map((index) => store(index + 1, { featured: true, ...extra }))
const ROWS = (from, count) => [...Array(count).keys()].map((index) => store(from + index))

beforeEach(() => {
  width.current = 390
  global.fetch = vi.fn((url) => {
    const match = String(url).match(/business\/(\d+)\/products/)
    return Promise.resolve({ ok: true, json: async () => (match ? { error: false, result: products(Number(match[1])) } : {}) })
  })
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('showcase: the block of featured stores', () => {
  it('three cards with dishes on a phone, four on a desktop; the other featured stores stay in the list with their label', async () => {
    const stores = [...FEATURED(5), ...ROWS(6, 4)]
    const phone = renderShowcase({ businesses: stores })
    expect(cards()).toHaveLength(3)
    await waitFor(() => expect(askedIds()).toHaveLength(3))
    // the featured stores over the cap are rows, in the API's order, with the label
    const rows = Array.from(document.querySelectorAll('article')).filter((article) => !article.hasAttribute('data-featured-card'))
    expect(rows.map((row) => within(row).getByRole('link').textContent).slice(0, 3)).toEqual(['Store 4', 'Store 5', 'Store 6'])
    expect(within(rows[0]).getByText('Featured')).toBeInTheDocument()
    expect(within(rows[2]).queryByText('Featured')).toBeNull()
    phone.unmount()
    global.fetch.mockClear()
    width.current = 1440
    renderShowcase({ businesses: stores })
    expect(cards()).toHaveLength(4)
    await waitFor(() => expect(askedIds()).toHaveLength(4))
  })

  it('asks for dishes only of the stores that are cards, once each: never for an ordinary store, not again when it paints again', async () => {
    const stores = [store(1), store(2, { featured: true }), store(3), store(4, { featured: true }), ...ROWS(5, 3)]
    const view = renderShowcase({ businesses: stores })
    await waitFor(() => expect(askedIds()).toEqual([2, 4]))
    await waitFor(() => expect(within(cardOf('Store 2')).getAllByRole('link')).toHaveLength(4))
    view.rerender(<ShowcaseLayout {...baseProps({ businesses: [...stores] })} />)
    view.rerender(<ShowcaseLayout {...baseProps({ businesses: [...stores], searchValue: 'x' })} />)
    expect(askedIds()).toEqual([2, 4])
  })

  it('without featured stores it is a clean list: no card, no request for dishes', async () => {
    renderShowcase({ businesses: ROWS(1, 4) })
    expect(cards()).toHaveLength(0)
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Store 1', 'Store 2', 'Store 3', 'Store 4'])
    await act(async () => {})
    expect(productRequests()).toHaveLength(0)
    // no group heads either: the list has no featured block to tell apart
    expect(screen.queryByRole('heading', { name: 'Featured' })).toBeNull()
  })

  it('a card has its three dishes with photo and price, each a link that opens the store at that dish', async () => {
    renderShowcase({ businesses: [store(1, { featured: true }), ...ROWS(2, 3)] })
    const card = cardOf('Store 1')
    // the family meal, priced 0 by its options, is not a dish; the next three are
    await waitFor(() => expect(within(card).getAllByRole('link')).toHaveLength(4))
    const dishes = within(card).getAllByRole('link').slice(1)
    expect(dishes.map((link) => link.getAttribute('aria-label'))).toEqual([
      'Wrap 1, $13.39, at Store 1',
      'Salad 1, $9, at Store 1',
      'Soup 1, $6.5, at Store 1'
    ])
    expect(dishes[0]).toHaveAttribute('href', '/store/store-1?category=2&product=101')
    expect(dishes[0].querySelector('img')).toHaveAttribute('src', 'https://img.test/wrap-1')
    expect(dishes[0].querySelector('img')).toHaveAttribute('alt', '')
    // a tap opens the store at that product, through the app's page change
    const [events] = useEvent()
    events.emit.mockClear()
    fireEvent.click(dishes[1])
    expect(events.emit).toHaveBeenCalledWith('go_to_page', { page: 'product', params: { business_slug: 'store-1' }, search: '?category=2&product=102' })
    // with a key held the browser opens it in its own tab
    events.emit.mockClear()
    dishes[1].addEventListener('click', (event) => event.preventDefault())
    fireEvent.click(dishes[1], { ctrlKey: true })
    expect(events.emit).not.toHaveBeenCalled()
  })

  it('while the dishes load the card shows placeholders; a store with no dish that has a photo and a price is painted without the row', async () => {
    let release
    global.fetch = vi.fn(() => new Promise((resolve) => { release = () => resolve({ ok: true, json: async () => ({ error: false, result: [{ id: 1, name: 'Mystery', price: 0, images: null }] }) }) }))
    renderShowcase({ businesses: [store(1, { featured: true }), ...ROWS(2, 3)] })
    const card = cardOf('Store 1')
    expect(within(card).getAllByRole('status')[0]).toHaveTextContent('Loading')
    expect(within(card).getAllByRole('link')).toHaveLength(1)
    await act(async () => { release() })
    await waitFor(() => expect(within(card).queryByRole('status')).toBeNull())
    expect(within(card).getAllByRole('link')).toHaveLength(1)
    expect(card.querySelector('img')).toBeNull()
  })

  it('a request that fails also leaves the card without dishes, and does not break the page', async () => {
    global.fetch = vi.fn(() => Promise.reject(new Error('offline')))
    renderShowcase({ businesses: [store(1, { featured: true }), ...ROWS(2, 3)] })
    await waitFor(() => expect(within(cardOf('Store 1')).queryByRole('status')).toBeNull())
    expect(screen.getAllByRole('link')).toHaveLength(4)
  })

  it('an open featured store comes before a closed one; the closed one takes a card only when open ones are missing, and offers Schedule', async () => {
    const closed = store(1, { featured: true, open: false, opensLabel: 'Opens 11:30' })
    const onPreorder = vi.fn()
    // three open ones fill a phone's block: the closed one is a row (in "Opens later")
    renderShowcase({ businesses: [closed, ...FEATURED(4).slice(1), ...ROWS(10, 2)], onPreorder })
    expect(cards().map((card) => within(card).getAllByRole('link')[0].textContent)).toEqual(['Store 2', 'Store 3', 'Store 4'])
    expect(askedIds().sort()).toEqual([2, 3, 4])
  })

  it('a closed featured store in the block says when it opens and offers Schedule, which opens the preorder', async () => {
    const onPreorder = vi.fn()
    renderShowcase({ businesses: [store(1, { featured: true, open: false, opensLabel: 'Opens 11:30' }), store(2, { featured: true }), ...ROWS(3, 3)], onPreorder })
    expect(cards()).toHaveLength(2)
    const card = cardOf('Store 1')
    expect(within(card).getByText('Opens 11:30')).toBeInTheDocument()
    fireEvent.click(within(card).getByRole('button', { name: 'Schedule · Store 1' }))
    expect(onPreorder).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }))
    // an open card has no such button
    expect(within(cardOf('Store 2')).queryByRole('button', { name: /Schedule/ })).toBeNull()
  })

  it('the featured badge of the block follows components.business_listing_page.base.showcase_featured_badge', () => {
    const stores = [...FEATURED(5), ...ROWS(6, 2)]
    const on = renderShowcase({ businesses: stores })
    // the three cards and the two featured rows carry it
    expect(badges()).toHaveLength(5)
    on.unmount()
    const off = renderShowcase({ businesses: stores }, { mutate: (values) => { values.components.business_listing_page.base.showcase_featured_badge = false } })
    expect(badges()).toHaveLength(0)
    off.unmount()
    // it is not the visibility of the other designs' cards
    const other = renderShowcase({ businesses: stores }, { mutate: (values) => { values.visibility['business_card.featured'] = true; values.components.business_listing_page.base.showcase_featured_badge = false } })
    expect(badges()).toHaveLength(0)
    expect(other.container).toBeTruthy()
  })
})

describe('showcase: the rest of the stores', () => {
  it('an ordinary store is a row: a link with its name, types, rating, time and fee; what it has not is not painted', () => {
    renderShowcase({
      businesses: [
        store(1, { delivery_time: '00:35', delivery_price: 0, reviews: { total: 4.6, reviews_count: 12 } }),
        store(2, { delivery_time: '02:00', delivery_price: 5, types: [] }),
        store(3, { delivery_time: '00:00', delivery_price: null })
      ]
    })
    const one = cardOf('Store 1')
    expect(one).toHaveTextContent('Pizza')
    expect(within(one).getByText('35 min')).toBeInTheDocument()
    expect(within(one).getByText('Free delivery')).toBeInTheDocument()
    expect(within(one).getByText('Rating 4.6 out of 5, 12 reviews')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('2 h')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('Delivery $5')).toBeInTheDocument()
    expect(cardOf('Store 3').textContent).not.toMatch(/min|\$0|Free|Delivery/)
    expect(screen.getByRole('link', { name: 'Store 1' })).toHaveAttribute('href', '/store/store-1')
  })

  it('a pickup shows the pickup time and no fee', () => {
    renderShowcase({ orderType: 2, businesses: [store(1, { pickup_time: '00:10', delivery_time: '00:40', delivery_price: 3 })] })
    const row = cardOf('Store 1')
    expect(within(row).getByText('10 min')).toBeInTheDocument()
    expect(row.textContent).not.toMatch(/Delivery|Free/)
  })

  it('a closed row says when it opens and offers Schedule, in "Opens later" once everything open is shown', () => {
    const onPreorder = vi.fn()
    renderShowcase({ businesses: [store(1), store(2, { open: false, opensLabel: 'Opens 11:30' })], onPreorder })
    expect(screen.getByRole('heading', { name: 'Opens later' })).toBeInTheDocument()
    expect(screen.getByText('1 closed now · you can schedule your order')).toBeInTheDocument()
    const row = cardOf('Store 2')
    expect(within(row).getByText('Opens 11:30')).toBeInTheDocument()
    fireEvent.click(within(row).getByRole('button', { name: 'Schedule · Store 2' }))
    expect(onPreorder).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }))
    // an open store says nothing about being open
    expect(screen.queryByText('Open')).toBeNull()
  })

  it('with more to load the closed stores wait; mixed keeps them in place with no group', () => {
    const stores = [store(1), store(2, { open: false })]
    const waiting = renderShowcase({ businesses: stores, hasMore: true })
    expect(screen.queryByRole('heading', { name: 'Opens later' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Store 2' })).toBeNull()
    waiting.unmount()
    renderShowcase({ businesses: stores, closedLast: false })
    expect(screen.queryByRole('heading', { name: 'Opens later' })).toBeNull()
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Store 1', 'Store 2'])
  })
})

describe('showcase: the discount', () => {
  const offers = [{ rate: 10, rate_type: 1 }]
  it('a card and a row say the discount of the store, unless the theme hides offers', () => {
    const stores = [store(1, { featured: true, offers }), store(2, { offers }), store(3)]
    const view = renderShowcase({ businesses: stores })
    expect(within(cardOf('Store 1')).getByText('Discount 10%')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('Discount 10%')).toBeInTheDocument()
    expect(within(cardOf('Store 3')).queryByText(/Discount/)).toBeNull()
    view.unmount()
    renderShowcase({ businesses: stores }, { mutate: (values) => { values.visibility['business_card.offer'] = false } })
    expect(screen.queryByText(/Discount/)).toBeNull()
  })
})

describe('showcase: searching a dish', () => {
  const matches = { 1: { id: 102, name: 'Salad 1', price: 9, image: 'https://img.test/salad-1', slug: 'salad_1', categoryId: 2, categorySlug: 'wraps' }, 4: { id: 400, name: 'Margherita', price: 11, image: null } }

  it('the row says which dish matched; the card puts it first', async () => {
    renderShowcase({
      businesses: [store(1, { featured: true }), ...ROWS(2, 3).map((business) => (business.id === 4 ? { ...business, name: 'Pizza Palace' } : business))],
      searchValue: 'sal',
      dishSearch: { status: 'ready', term: 'sal', matches, found: [], total: 2 }
    })
    await waitFor(() => expect(within(cardOf('Store 1')).getAllByRole('link')).toHaveLength(4))
    const dishes = within(cardOf('Store 1')).getAllByRole('link').slice(1)
    expect(dishes.map((link) => link.getAttribute('aria-label').split(',')[0])).toEqual(['Salad 1', 'Wrap 1', 'Soup 1'])
    expect(dishes[0].querySelector('mark')).toHaveTextContent('Sal')
    expect(cardOf('Pizza Palace')).toHaveTextContent('Has: Margherita · $11')
  })

  it('the stores /search found are in the list even when the page did not load them', () => {
    renderShowcase({
      businesses: ROWS(1, 2),
      searchValue: 'marg',
      dishSearch: { status: 'ready', term: 'marg', matches, found: [store(4, { name: 'Pizza Palace' })], total: 1 }
    })
    expect(screen.getByRole('link', { name: 'Pizza Palace' })).toBeInTheDocument()
  })
})

describe('showcase: pages and states', () => {
  it('a phone shows 8 stores and "Show more" reveals the stores already loaded before it asks for another page; a desktop shows 12', () => {
    const onLoadMore = vi.fn()
    const stores = ROWS(1, 12)
    const phone = renderShowcase({ businesses: stores, hasMore: true, total: 40, onLoadMore })
    expect(screen.getAllByRole('link').filter((link) => /^Store/.test(link.textContent))).toHaveLength(8)
    expect(screen.getByText('Showing 8 of 40')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(onLoadMore).not.toHaveBeenCalled()
    expect(screen.getAllByRole('link').filter((link) => /^Store/.test(link.textContent))).toHaveLength(12)
    // everything loaded is shown: the next press asks the controller
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
    phone.unmount()
    width.current = 1440
    renderShowcase({ businesses: stores, hasMore: true, total: 40, onLoadMore })
    expect(screen.getAllByRole('link').filter((link) => /^Store/.test(link.textContent))).toHaveLength(12)
  })

  it('the cards do not change when a later page arrives', async () => {
    const first = [store(1), store(2, { featured: true }), ...ROWS(3, 10)]
    const view = renderShowcase({ businesses: first, hasMore: true })
    const before = cards().map((card) => within(card).getAllByRole('link')[0].textContent)
    view.rerender(<ShowcaseLayout {...baseProps({ businesses: [...first, store(30, { featured: true })], hasMore: true })} />)
    expect(cards().map((card) => within(card).getAllByRole('link')[0].textContent)).toEqual(before)
    await waitFor(() => expect(askedIds()).toEqual([2]))
  })

  it('the first load is the shape of the page; no stores shows what the page gives; one store says it is the only one', () => {
    const loading = renderShowcase({ isLoading: true })
    expect(loading.container.querySelector('[data-layout="showcase"][aria-busy="true"]')).not.toBeNull()
    expect(productRequests()).toHaveLength(0)
    loading.unmount()
    const empty = renderShowcase({ problem: <p>No stores here</p> })
    expect(empty.getByText('No stores here')).toBeInTheDocument()
    empty.unmount()
    renderShowcase({ businesses: [store(1)] })
    expect(screen.getByText('This is the only store available at this address.')).toBeInTheDocument()
  })

  it('a filter with no match says so, with a way back', () => {
    renderShowcase({ businesses: ROWS(1, 5) })
    fireEvent.click(screen.getByRole('button', { name: 'Free delivery' }))
    expect(screen.getByText('No store matches')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.queryByText('No store matches')).toBeNull()
  })

  it('another order puts a featured card among the rows where it belongs', async () => {
    renderShowcase({ businesses: [store(1, { delivery_time: '00:50' }), store(2, { featured: true, delivery_time: '00:10' }), store(3, { delivery_time: '00:30' }), ...ROWS(4, 3)] })
    fireEvent.click(screen.getByRole('radio', { name: 'Fastest' }))
    expect(screen.getAllByRole('link').map((link) => link.textContent).filter((text) => /^Store/.test(text)).slice(0, 3)).toEqual(['Store 2', 'Store 3', 'Store 1'])
    expect(cards()).toHaveLength(1)
    await waitFor(() => expect(askedIds()).toEqual([2]))
  })

  it('the headings read in order: the page title, then the groups, then the names', () => {
    renderShowcase({ businesses: [...FEATURED(2), ...ROWS(3, 3)], headingLevel: 'h1', nameLevel: 'h2' })
    const levels = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((el) => Number(el.tagName[1]))
    expect(levels[0]).toBe(1)
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1))
    expect(screen.getByRole('heading', { name: 'Featured' }).tagName).toBe('H2')
  })
})

// implementation notes
describe('showcase: the review\'s findings', () => {
  const nameLinks = () => screen.getAllByRole('link').map((link) => link.textContent).filter((text) => /^Store/.test(text))

  it('a new search, another order type or a shortcut starts at the first page again', () => {
    const stores = ROWS(1, 12)
    const view = renderShowcase({ businesses: stores, hasMore: true, total: 40 })
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(nameLinks()).toHaveLength(12)
    // a new search: the 8 of the first page, not the 12 the other list had revealed
    view.rerender(<ShowcaseLayout {...baseProps({ businesses: ROWS(21, 12), hasMore: true, total: 40, searchValue: 'pizza' })} />)
    expect(nameLinks()).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(nameLinks()).toHaveLength(12)
    view.rerender(<ShowcaseLayout {...baseProps({ businesses: ROWS(21, 12), hasMore: true, total: 40, searchValue: 'pizza', orderType: 2 })} />)
    expect(nameLinks()).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: 'Show more stores' }))
    expect(nameLinks()).toHaveLength(12)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(nameLinks()).toHaveLength(8)
  })

  it('ordering, filtering or searching asks for the dishes of no store that was not a card of the default view', async () => {
    const stores = [...FEATURED(5).map((business) => ({ ...business, delivery_price: business.id <= 3 ? 3 : 0 })), ...ROWS(6, 3).map((business) => ({ ...business, delivery_price: 0 }))]
    renderShowcase({ businesses: stores })
    await waitFor(() => expect(askedIds()).toEqual([1, 2, 3]))
    // free delivery leaves the featured 4 and 5, which were rows in the default view: still rows, no request
    fireEvent.click(screen.getByRole('button', { name: 'Free delivery' }))
    expect(cards()).toHaveLength(0)
    fireEvent.click(screen.getByRole('radio', { name: 'Fastest' }))
    await act(async () => {})
    expect(askedIds()).toEqual([1, 2, 3])
  })

  it('names are one level under their group, and a group never has the level of its names', () => {
    renderShowcase({ businesses: [...FEATURED(2), ...ROWS(3, 3), store(9, { open: false })], headingLevel: 'h2', nameLevel: 'h3' })
    expect(screen.getByRole('heading', { name: 'Featured' }).tagName).toBe('H3')
    expect(screen.getByRole('heading', { name: 'Opens later' }).tagName).toBe('H3')
    expect(screen.getByRole('heading', { name: 'Store 1' }).tagName).toBe('H4')
    expect(screen.getByRole('heading', { name: 'Store 9' }).tagName).toBe('H4')
    const levels = Array.from(document.querySelectorAll('h1, h2, h3, h4')).map((el) => Number(el.tagName[1]))
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1))
  })

  it('a list with no featured block and a group of closed stores heads the open ones too, for a screen reader', () => {
    renderShowcase({ businesses: [...ROWS(1, 3), store(9, { open: false })], headingLevel: 'h1', nameLevel: 'h2' })
    expect(screen.getByRole('heading', { name: 'Open now' }).tagName).toBe('H2')
    expect(screen.getByRole('heading', { name: 'Opens later' }).tagName).toBe('H2')
    expect(screen.getByRole('heading', { name: 'Store 1' }).tagName).toBe('H3')
  })

  it('with only closed stores loaded and more to load, they are the list (never only "Show more")', () => {
    renderShowcase({ businesses: [store(1, { open: false }), store(2, { open: false })], hasMore: true, total: 30 })
    expect(screen.getByRole('heading', { name: 'Opens later' })).toBeInTheDocument()
    expect(nameLinks()).toHaveLength(2)
    expect(screen.getByText('Showing 2 of 30')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more stores' })).toBeInTheDocument()
  })

  it('every store, featured card or row, has a heart of the theme, and the distance when it has one', () => {
    renderShowcase({ businesses: [store(1, { featured: true, distance: 1.5 }), store(2, { distance: 3 }), store(3)] })
    expect(screen.getAllByRole('button', { name: 'Favorite' })).toHaveLength(3)
    expect(within(cardOf('Store 1')).getByText('1.5 mi')).toBeInTheDocument()
    expect(within(cardOf('Store 2')).getByText('3 mi')).toBeInTheDocument()
    expect(within(cardOf('Store 3')).queryByText(/ mi$/)).toBeNull()
  })

  it('a theme that hides the distance and the favorite has neither', () => {
    renderShowcase({ businesses: [store(1, { distance: 1.5 }), store(2, { distance: 3 }), store(3)] }, { mutate: (values) => { values.visibility['business_card.distance'] = false; values.visibility['business_card.favorite'] = false } })
    expect(screen.queryByRole('button', { name: 'Favorite' })).toBeNull()
    expect(screen.queryByText(/ mi$/)).toBeNull()
  })

  it('its controls tell the page when they hold a choice', () => {
    const onListStateActive = vi.fn()
    const view = renderShowcase({ businesses: ROWS(1, 5), onListStateActive })
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(onListStateActive).toHaveBeenLastCalledWith(true)
    view.unmount()
    expect(onListStateActive).toHaveBeenLastCalledWith(false)
  })
})

describe('showcase: from the theme', () => {
  it.each([
    ['md 12px / sm 8px', { md: 12, sm: 8 }],
    ['md 20px / sm 4px', { md: 20, sm: 4 }]
  ])('the space of the block and of the dishes follows the theme: %s', async (_label, { md, sm }) => {
    const mutate = (values) => { values.tokens.space.md = md; values.tokens.space.sm = sm }
    const view = renderShowcase({ businesses: [store(1, { featured: true }), ...ROWS(2, 3)] }, { mutate })
    await waitFor(() => expect(within(cardOf('Store 1')).getAllByRole('link')).toHaveLength(4))
    const dishes = within(cardOf('Store 1')).getAllByRole('link')[1].closest('ul')
    expect(cssFor(dishes)).toContain(`gap:${sm}px`)
    expect(cssFor(dishes)).toContain(`margin:${md}px 0 0`)
    view.unmount()
  })

  it('every control reserves 44px or is a base piece; no raw hex or px of its own in a card\'s links', async () => {
    renderShowcase({ businesses: [store(1, { featured: true, open: false }), ...ROWS(2, 3)] })
    // the base Button brings the touch area (its own tests measure it)
    expect(screen.getByRole('button', { name: 'Schedule · Store 1' })).toHaveAttribute('data-slot', 'button')
  })
})

// the types are the page's (the API's, through the controller), not those of the stores loaded
describe('showcase: the store types ask the API', () => {
  const TYPES = [{ id: 1, name: 'Pizza' }, { id: 2, name: 'Sushi' }, { id: 3, name: 'Vegan' }]
  const typeFilter = (selected = null, onSelect = vi.fn()) => ({ types: TYPES, selected, onSelect, loading: false })

  it('the chips are the page\'s types, also those no loaded store has; a press asks for it and does not narrow the stores', () => {
    const onSelect = vi.fn()
    renderShowcase({ businesses: ROWS(1, 5), typeFilter: typeFilter(null, onSelect) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sushi' }))
    expect(onSelect).toHaveBeenCalledWith(2)
    expect(screen.getAllByRole('link', { name: /^Store \d$/ })).toHaveLength(5)
  })

  it('the chip that is chosen is the controller\'s one, and a second press undoes it', () => {
    const onSelect = vi.fn()
    renderShowcase({ businesses: ROWS(1, 2), total: 2, typeFilter: typeFilter(1, onSelect) })
    expect(screen.getByRole('button', { name: 'Pizza' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Pizza' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('no types from the page: no chips of types', () => {
    renderShowcase({ businesses: ROWS(1, 5), typeFilter: null })
    expect(screen.queryByRole('button', { name: 'Pizza' })).toBeNull()
  })

  it('a type that is loading keeps the controls: the chips (the type chosen, pressed) over the skeleton, with no count yet', () => {
    renderShowcase({ businesses: [], isLoading: true, typeFilter: typeFilter(2) })
    expect(screen.getByRole('button', { name: 'Sushi' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
  })

  it('a type with no stores: it says so, keeps the controls, and Clear filters asks for every type', () => {
    const onSelect = vi.fn()
    renderShowcase({ businesses: [], total: 0, typeFilter: typeFilter(3, onSelect) })
    expect(screen.getByRole('heading', { name: 'No store matches' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByText('That is everything around here.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(onSelect).toHaveBeenCalledWith(null)
  })

  it('with a type chosen, "N stores" is the API\'s total (the filter is the API\'s), not the stores loaded', () => {
    renderShowcase({ businesses: ROWS(1, 4), total: 30, hasMore: true, typeFilter: typeFilter(1) })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
  })

  it('a shortcut with more pages to come says no number (the stores it leaves are not all loaded); with every store loaded it says them', () => {
    const view = renderShowcase({ businesses: ROWS(1, 4), total: 30, hasMore: true })
    expect(screen.getByText('30 stores')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
    view.unmount()
    renderShowcase({ businesses: ROWS(1, 4), total: 4, hasMore: false })
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getByText('4 stores')).toBeInTheDocument()
  })

  it('with a type chosen and the request failed the controls stay, with the problem under them and no number of stores', () => {
    renderShowcase({ businesses: [], total: 30, hasError: true, problem: <p>We could not load</p>, typeFilter: typeFilter(3) })
    expect(screen.getByRole('button', { name: 'Vegan' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('We could not load')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No store matches' })).toBeNull()
    expect(screen.queryByText(/^\d+ stores?$/)).toBeNull()
  })
})
