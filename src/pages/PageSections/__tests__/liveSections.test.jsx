import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { PageSections } from '~ui/src/components/PageSections'
import { readChosenStore } from '~/utils/franchiseStore'
import { api, business, franchiseFetch } from '../../Landing/__tests__/landingFixtures'
import { resetStoreLandingCache } from '../../Landing/useStoreLanding'
import { seedLanding } from '../../Landing/useFranchiseStores'
import '..'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api: fixture } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [fixture] }
})
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ configs: {} }] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, { changeType: vi.fn() }] }))

const theme = themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', name: 'Lupita Group' }
  return values
})

const section = (type, settings = {}, text = {}, id = type) => ({ id, type, order: 0, visible: true, settings, text })
let location
const Probe = () => { location = useLocation(); return null }
const render = (...sections) => renderWithProviders(<><PageSections sections={sections} /><Probe /></>, { theme })

const dish = (id, name, price, category, image = null) => ({ id, name, price, image, description: null, category_id: category })
const menu = [
  { id: 10, name: 'Pizza', count: 2, dishes: [dish(1, 'Round Pizza 14"', 12, 10), dish(2, '24 Pc Party Tray Pizza', 40, 10, 'https://img.test/tray.jpg')] },
  { id: 12, name: 'Party Packs', count: 1, dishes: [dish(4, 'Meal for the whole family', 55, 12)] }
]

const day = { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }
const michigan = (id, name, city) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/\W+/g, '-'),
  address: `1 Main St, ${city}, MI 48083, USA`,
  location: { lat: 42.5, lng: -83.1 },
  phone: `(248) 555-010${id}`,
  timezone: 'America/Detroit',
  schedule: Array.from({ length: 7 }, () => day)
})
const stores = [michigan(2, 'Troy Store', 'Troy'), michigan(3, 'Warren Store', 'Warren'), michigan(4, 'Canton Store', 'Canton'), { ...michigan(5, 'Phone Only', 'Troy'), online_ordering: false, phone: '' }]

// What the Worker seeds before the server render: the cache the sections read, so the first render paints it with no effect
const seed = ({ list = stores, deals = [] } = {}) => seedLanding(api.root, theme, { franchiseStores: list, business: { ...business, id: list[0]?.id }, menu, deals })
const pending = () => { global.fetch = vi.fn(() => new Promise(() => {})) }
// the store's products and categories as the API answers them, with the franchise's stores and the main store (seeded data
// is refreshed quietly on mount, so those reads must answer what was seeded)
const menuFetch = (products, categories) => vi.fn(async (url) => {
  const path = String(url).split('?')[0]
  const result = path.endsWith('/products')
    ? products
    : path.endsWith('/categories') ? categories : path.endsWith('/businesses') ? stores : path.endsWith('/business/2') ? { ...business, id: 2 } : []
  return { ok: true, status: 200, json: async () => ({ error: false, result }) }
})

beforeEach(() => {
  resetStoreLandingCache()
  window.localStorage.clear()
  pending()
})

describe('live sections with the home\'s data seeded (the server render)', () => {
  it('the first render, with no effect run, paints the stores, today\'s hours and the prices', () => {
    seed()
    const { container } = render(
      section('brand_numbers', { metrics: ['stores', 'items'] }),
      section('store_finder', {}, { title: 'Find us' }),
      section('catering_menu', {}, { title: 'Trays' })
    )
    // (a plain `getBy`: nothing waited for)
    expect(within(container.querySelector('[data-brand-numbers]')).getAllByRole('listitem').map((item) => item.querySelector('b').textContent)).toEqual(['4', '3'])
    expect(screen.getByRole('heading', { level: 2, name: 'Find us' })).toBeInTheDocument()
    const finder = container.querySelector('#page-section-store_finder')
    expect(within(finder).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Canton Store', 'Phone Only', 'Troy Store', 'Warren Store'])
    // today's hours: the card says whether the store is open
    expect(within(finder).getAllByText(/Open|Closed/).length).toBeGreaterThan(0)
    const tray = container.querySelector('#page-section-catering_menu')
    expect(within(tray).getByText('24 Pc Party Tray Pizza')).toBeInTheDocument()
    expect(within(tray).getByText(/40/)).toBeInTheDocument()
    expect(within(tray).queryByText('Round Pizza 14"')).toBeNull()
  })
})

describe('store_finder', () => {
  it('without settings: the search and the stores, no filters, no map', () => {
    seed()
    const { container } = render(section('store_finder'))
    expect(screen.getByRole('searchbox', { name: 'City, ZIP or street' })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Filter by area' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Open now' })).toBeNull()
    expect(container.querySelector('[data-doc-section="store-selector-map"]')).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(4)
  })

  it('`filters` and `open_now` turn on the area chips and "Open now"; both narrow the list', () => {
    seed()
    render(section('store_finder', { filters: true, open_now: true }))
    const areas = screen.getByRole('group', { name: 'Filter by area' })
    expect(within(areas).getAllByRole('button').map((chip) => chip.textContent)).toEqual(['All 4', 'Macomb 1', 'Oakland 2', 'Wayne 1'])
    fireEvent.click(within(areas).getByRole('button', { name: /^Wayne/ }))
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Canton Store'])
    expect(screen.getByRole('button', { name: 'Open now' })).toBeInTheDocument()
  })

  it('the search narrows the list and a search nobody matches says so, with a way to clear it', () => {
    seed()
    render(section('store_finder'))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'warren' } })
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Warren Store'])
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })
    expect(screen.getByRole('status')).toHaveTextContent('No store matches that search.')
    fireEvent.click(screen.getByRole('button', { name: 'Show every store' }))
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4)
  })

  it('`business_ids` narrows the stores; the ones it names that do not exist leave nothing', () => {
    seed()
    const { container } = render(section('store_finder', { business_ids: [3, 4] }), section('store_finder', { business_ids: [99] }, {}, 'none'))
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Canton Store', 'Warren Store'])
    expect(container.querySelector('#page-section-none')).toBeNull()
  })

  it('a store that takes phone orders only offers Call; Order remembers the others\' store and enters it', async () => {
    seed()
    render(section('store_finder', { business_ids: [2, 5] }))
    const phoneOnly = screen.getByRole('heading', { level: 3, name: 'Phone Only' }).closest('[data-store-card]')
    expect(within(phoneOnly).getByText('Phone orders only')).toBeInTheDocument()
    expect(within(phoneOnly).queryByRole('button', { name: /^Order here/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Troy Store' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 2, slug: 'troy-store' }))
  })

  it('`map: true` draws the map (loaded lazily) under the list', async () => {
    seed()
    const { container } = render(section('store_finder', { map: true }))
    await waitFor(() => expect(container.querySelector('[data-doc-section="store-selector-map"]')).not.toBeNull())
  })

  it('no stores: nothing, no gap', () => {
    seed({ list: [] })
    // (an empty list is seeded as no stores: the franchise has none)
    const { container } = render(section('store_finder'))
    expect(container).toBeEmptyDOMElement()
  })

  it('loading: a skeleton of the section; a failed read: the error with Retry, which reads again', async () => {
    const { container, unmount } = render(section('store_finder'))
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    unmount()
    resetStoreLandingCache()
    global.fetch = franchiseFetch({ stores: new Error('boom') })
    render(section('store_finder'))
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this section.')
    global.fetch = franchiseFetch()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Downtown' })).toBeInTheDocument()
  })
})

describe('store_card', () => {
  it('with a business_id: that store\'s address, phone, week and directions under the title', () => {
    seed()
    const { container } = render(section('store_card', { business_id: 3 }, { title: 'Visit us' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Visit us' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Warren Store' })).toBeInTheDocument()
    expect(screen.getByText('1 Main St, Warren, MI 48083, USA')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '(248) 555-0103' })).toHaveAttribute('href', 'tel:2485550103')
    expect(container.querySelector('dl')).toHaveTextContent('Hours')
    expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute('href', expect.stringContaining('google.com/maps'))
  })

  it('without a business_id: the main store; a store that is not the franchise\'s: nothing', () => {
    seed()
    const { container } = render(section('store_card'), section('store_card', { business_id: 99 }, {}, 'gone'))
    expect(screen.getByRole('heading', { level: 2, name: 'Troy Store' })).toBeInTheDocument()
    expect(container.querySelector('#page-section-gone')).toBeNull()
  })
})

describe('call_store', () => {
  it('shows the remembered store with a Call link and lets the visitor pick another; a business_id fixes it', () => {
    seed()
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 3, slug: 'warren-store', name: 'Warren Store' }))
    const { container } = render(section('call_store', {}, { title: 'Order help', body: 'Call us.' }), section('call_store', { business_id: 4 }, {}, 'fixed'))
    expect(screen.getByRole('heading', { level: 2, name: 'Order help' })).toBeInTheDocument()
    const open = container.querySelector('#page-section-call_store')
    expect(within(open).getByText('Call us.')).toBeInTheDocument()
    expect(within(open).getByRole('heading', { level: 3, name: 'Warren Store' })).toBeInTheDocument()
    expect(within(open).getByRole('link', { name: /Call Warren Store/ })).toHaveAttribute('href', expect.stringMatching(/^tel:/))
    expect(open.querySelector('[role="combobox"], button[aria-haspopup]')).not.toBeNull()
    const fixed = container.querySelector('#page-section-fixed')
    expect(within(fixed).getByRole('heading', { level: 3, name: 'Canton Store' })).toBeInTheDocument()
    expect(fixed.querySelector('[role="combobox"], button[aria-haspopup]')).toBeNull()
  })

  describe('without a business_id: the store nearest to the visitor, among those with a phone', () => {
    const at = (store, lat, lng) => ({ ...store, location: { lat, lng } })
    // Phone Only is the closest to the visitor, but cannot be called
    const spread = [at(stores[0], 42.6, -83.1), at(stores[1], 42.5, -83.0), at(stores[2], 42.3, -83.5), at(stores[3], 42.29, -83.49)]
    const heading = (container) => within(container.querySelector('#page-section-call_store')).getByRole('heading', { level: 3 }).textContent
    afterEach(() => { delete window.__GEO__ })

    it('the nearest one to the approximate position the Worker injected, never the browser\'s', () => {
      const locate = vi.fn()
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition: locate } })
      window.__GEO__ = { country_code: 'US', latitude: 42.3, longitude: -83.5 }
      seed({ list: spread })
      window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 3, slug: 'warren-store', name: 'Warren Store' }))
      const { container } = render(section('call_store'))
      expect(heading(container)).toBe('Canton Store')
      expect(locate).not.toHaveBeenCalled()
      vi.unstubAllGlobals()
    })

    it('with no position: the remembered store, else the main one', () => {
      seed({ list: spread })
      window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 3, slug: 'warren-store', name: 'Warren Store' }))
      expect(heading(render(section('call_store')).container)).toBe('Warren Store')
      cleanup()
      window.localStorage.clear()
      expect(heading(render(section('call_store')).container)).toBe('Troy Store')
    })

    it('a remembered or main store with no phone is not shown: the box always has its Call button', () => {
      seed({ list: [spread[3], spread[0]] })
      window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 5, slug: 'phone-only', name: 'Phone Only' }))
      const { container } = render(section('call_store'))
      expect(heading(container)).toBe('Troy Store')
      expect(within(container).getByRole('link', { name: /Call Troy Store/ })).toBeInTheDocument()
    })
  })

  it('with no phone to call: nothing', () => {
    seed({ list: [{ ...stores[3] }, { ...stores[3], id: 6, slug: 'other' }] })
    const { container } = render(section('call_store'), section('call_store', { business_id: 5 }, {}, 'fixed'))
    expect(container).toBeEmptyDOMElement()
  })
})

describe('catering_menu', () => {
  it('a category_id: that category\'s dishes with their prices; show_prices false hides them', () => {
    seed()
    const { container } = render(section('catering_menu', { category_id: 10 }), section('catering_menu', { category_id: 12, show_prices: false }, { body: 'Order ahead.' }, 'packs'))
    const pizza = container.querySelector('#page-section-catering_menu')
    expect(within(pizza).getByRole('heading', { level: 2, name: 'Party trays and packs' })).toBeInTheDocument()
    expect(within(pizza).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Round Pizza 14"', '24 Pc Party Tray Pizza'])
    expect(within(pizza).getByText(/12/)).toBeInTheDocument()
    const packs = container.querySelector('#page-section-packs')
    expect(within(packs).getByText('Meal for the whole family')).toBeInTheDocument()
    expect(within(packs).getByText('Order ahead.')).toBeInTheDocument()
    expect(packs.textContent).not.toMatch(/55/)
  })

  it('without a category: the trays and packs the catering page picks', () => {
    seed()
    render(section('catering_menu'))
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['24 Pc Party Tray Pizza', 'Meal for the whole family'])
  })

  it('Add opens the dish on the main store\'s page', async () => {
    seed()
    render(section('catering_menu', { category_id: 12 }))
    fireEvent.click(screen.getByRole('button', { name: 'Add Meal for the whole family' }))
    await waitFor(() => expect(location.pathname).toBe('/store/troy-store'))
    expect(location.state.franchiseProductTarget).toEqual({ businessSlug: 'troy-store', categoryId: 12, productId: 4 })
  })

  it('a category the home\'s menu leaves out (drinks, combos, offers) is read from the whole menu of the store', async () => {
    seed()
    global.fetch = menuFetch([{ id: 30, name: 'Lemonade', price: 4, category_id: 20 }], [{ id: 20, name: 'Drinks', rank: 1 }])
    render(section('catering_menu', { category_id: 20 }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Lemonade' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add Lemonade' })).toBeInTheDocument()
  })

  it('a category the store does not have at all: nothing', async () => {
    seed()
    global.fetch = menuFetch([], [])
    const { container } = render(section('catering_menu', { category_id: 999 }))
    await waitFor(() => expect(fetch).toHaveBeenCalled())
    await waitFor(() => expect(container).toBeEmptyDOMElement())
  })

  it('a category the home\'s menu has is not read from the whole menu (only the home\'s quiet refresh reads the products)', async () => {
    seed()
    global.fetch = menuFetch([{ id: 4, name: 'Meal for the whole family', price: 55, category_id: 12 }], [{ id: 12, name: 'Party Packs', rank: 1 }])
    render(section('catering_menu', { category_id: 12 }))
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => String(url).includes('/products?'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(fetch.mock.calls.filter(([url]) => String(url).includes('/products?'))).toHaveLength(1)
  })
})

describe('a One store site (single_store): the store sections use its one store', () => {
  const single = themeWithValues((values) => {
    values.site = { ...values.site, mode: 'single_store', experience: 'full_website', business_slug: 'casa-lupita', franchise_id: null, franchise_slug: '', name: 'Casa Lupita' }
    return values
  })
  const renderOne = (...sections) => renderWithProviders(<PageSections sections={sections} />, { theme: single })
  // what the Worker seeds for a one-store site: the store and its menu under its slug (as the home reads them)
  const seedOne = () => seedLanding(api.root, single, { business, menu, deals: [] })

  it('store_card, call_store, store_finder, catering_menu and brand_numbers paint with no franchise', async () => {
    seedOne()
    const { container } = renderOne(
      section('store_card', {}, { title: 'Visit us' }),
      section('call_store', {}, { title: 'Call the store' }),
      section('store_finder', { business_ids: [99] }, { title: 'Find us' }, 'finder'),
      section('catering_menu', { category_id: 12 }, {}, 'trays'),
      section('brand_numbers', { metrics: ['stores', 'items'] })
    )
    expect(within(container.querySelector('#page-section-store_card')).getByRole('heading', { level: 3, name: 'Casa Lupita' })).toBeInTheDocument()
    expect(within(container.querySelector('#page-section-call_store')).getByRole('link', { name: /Call Casa Lupita/ })).toHaveAttribute('href', expect.stringMatching(/^tel:/))
    // (business_ids name a franchise's stores: they do not narrow the one store away)
    expect(within(container.querySelector('#page-section-finder')).getByRole('heading', { level: 3, name: 'Casa Lupita' })).toBeInTheDocument()
    expect(within(container.querySelector('#page-section-trays')).getByText('Meal for the whole family')).toBeInTheDocument()
    expect(within(container.querySelector('[data-brand-numbers]')).getAllByRole('listitem').map((item) => item.querySelector('b').textContent)).toEqual(['1', '3'])
    // (the seeded data is refreshed quietly; no franchise's stores are ever asked for)
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(fetch.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/franchises/'))).toEqual([])
  })

  it('reads the store itself (by its slug) when nothing was seeded', async () => {
    global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: business }) }))
    const { container } = renderOne(section('store_card'))
    expect(await screen.findByRole('heading', { level: 2, name: 'Casa Lupita' })).toBeInTheDocument()
    expect(fetch.mock.calls.map(([url]) => String(url))).toEqual([expect.stringContaining('/business/casa-lupita?')])
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })
})

describe('brand_numbers', () => {
  it('metrics choose the figures and their order; text.labels rename them; the year is the section\'s', () => {
    seed()
    render(section('brand_numbers', { metrics: ['founded', 'stores', 'items'], founded_year: 1955 }, { labels: { stores: 'Stores in Michigan' } }))
    const items = screen.getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['1955The year it started.', '4Stores in Michigan', '3Items on the menu.'])
  })

  it('a figure with no value is left out; with none, nothing', () => {
    seed()
    const { container } = render(section('brand_numbers', { metrics: ['founded'] }), section('brand_numbers', { metrics: ['founded', 'stores'] }, {}, 'two'))
    expect(container.querySelector('#page-section-brand_numbers')).toBeNull()
    expect(within(container.querySelector('#page-section-two')).getAllByRole('listitem')).toHaveLength(1)
  })

  it('only the year reads nothing: it paints with no store', () => {
    render(section('brand_numbers', { metrics: ['founded'], founded_year: 1990 }))
    expect(screen.getByText('1990')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('timeline and steps', () => {
  it('timeline: the milestones in order, one is enough, and without items it is hidden', () => {
    const { container } = render(
      section('timeline', {}, { title: 'Along the way', items: [{ year: '1955', title: 'Opened', body: 'The first store.' }, { year: 2005, title: 'Second store' }] }),
      section('timeline', {}, { items: [{ year: '2020', title: 'Alone' }] }, 'one'),
      section('timeline', {}, { title: 'Empty', items: [] }, 'none')
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Along the way' })).toBeInTheDocument()
    expect(within(container.querySelector('#page-section-timeline')).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['1955OpenedThe first store.', '2005Second store'])
    expect(within(container.querySelector('#page-section-one')).getAllByRole('listitem')).toHaveLength(1)
    expect(container.querySelector('#page-section-none')).toBeNull()
  })

  it('steps: numbered by place; without items it is hidden', () => {
    const { container } = render(
      section('steps', {}, { title: 'How it works', items: [{ title: 'Apply', body: 'Send a form.' }, { title: 'Visit' }, { body: 'no title' }] }),
      section('steps', {}, {}, 'none')
    )
    expect(within(container.querySelector('#page-section-steps')).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['1ApplySend a form.', '2Visit'])
    expect(container.querySelector('#page-section-none')).toBeNull()
  })
})
