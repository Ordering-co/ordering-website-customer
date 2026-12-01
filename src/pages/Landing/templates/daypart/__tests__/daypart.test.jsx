import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { franchiseFetch, franchiseStores } from '../../../__tests__/landingFixtures'
import { DAYPART_SECTIONS, DEALS_SECTIONS, EDITORIAL_SECTIONS, HOSPITALITY_SECTIONS, MOSAIC_SECTIONS, NEIGHBORHOOD_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { readChosenStore } from '~/utils/franchiseStore'
import { pickStore } from '../../partyShoppe/useOrderStore'
import daypart from '../index'
import { daypartOf, initialOf, leadDishOf } from '../text'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))
// the app's own cart (its popover and dialog are the marketplace header's tests'): the header only mounts it
vi.mock('../../../sections/MarketplaceHeader/MarketplaceCart', () => ({ MarketplaceCart: () => <button type='button'>Cart of the app</button> }))
const order = vi.hoisted(() => ({ changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, order] }))

const dish = (id, category, name, price, extra = {}) => ({ id, name, price, images: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: category, ...extra })
const products = [
  dish(1, 10, 'Round Pizza 14"', 12, { description: 'Cheese and pepperoni' }),
  dish(2, 10, 'Torpedo Meal', 12),
  dish(21, 11, 'Italian Sub', 10.99),
  dish(30, 12, 'Detroit Deep Dish', 13.99),
  dish(40, 14, 'Family Meal Deal', 30.99, { images: null }),
  dish(50, 15, 'Philly Steak', 11.99, { images: null })
]
const categories = [
  { id: 10, name: '$12 Meals', rank: 1 },
  { id: 11, name: 'Subs', rank: 2 },
  { id: 12, name: 'Pizza', rank: 3 },
  { id: 14, name: 'Party Packs', rank: 4 },
  { id: 15, name: 'Steak Subs', rank: 5 }
]
const answer = (result) => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })

const setup = (overrides = {}) => {
  const read = franchiseFetch({ products, ...overrides })
  global.fetch = vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories') ? answer(overrides.categories || categories) : read(url)))
}

const withHome = (home, site = {}, sections) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 5, name: 'Buscemi Group', ...site }
  values.components.landing.base.franchise_home = home
  if (sections) values.pages.landing.sections = sections
  return values
})
const theme = (site, sections) => withHome('daypart', site, sections)

const Part = ({ name }) => {
  const Section = daypart.franchise[name]
  return <Section />
}

// where the app is: the hero's buttons navigate
const Where = () => {
  const { pathname, search } = useLocation()
  return <i data-testid='where' data-at={`${pathname}${search}`} />
}
const at = () => screen.getByTestId('where').dataset.at

describe('landingSections: the Daypart home', () => {
  it('is the map of a franchise whose home is daypart, whatever its design; the other homes do not change', () => {
    expect(landingSections(withHome('daypart'))).toBe(DAYPART_SECTIONS.franchise)
    const classic = withHome('daypart')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(DAYPART_SECTIONS.franchise)
    expect(landingSections(withHome('neighborhood'))).toBe(NEIGHBORHOOD_SECTIONS.franchise)
    expect(landingSections(withHome('mosaic'))).toBe(MOSAIC_SECTIONS.franchise)
    expect(landingSections(withHome('hospitality'))).toBe(HOSPITALITY_SECTIONS.franchise)
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    expect(landingSections(withHome('deals'))).toBe(DEALS_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('daypart', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(daypart.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'app', 'deals', 'featured', 'hero', 'locations'])
  })
})

describe('the Daypart home: the pure parts', () => {
  it('daypartOf: morning until noon, afternoon until six, evening after; an hour it cannot read is the afternoon', () => {
    expect([0, 5, 11].map(daypartOf)).toEqual(['morning', 'morning', 'morning'])
    expect([12, 15, 17].map(daypartOf)).toEqual(['afternoon', 'afternoon', 'afternoon'])
    expect([18, 21, 23].map(daypartOf)).toEqual(['evening', 'evening', 'evening'])
    expect([NaN, -1, 24, 3.5, undefined].map(daypartOf)).toEqual(Array(5).fill('afternoon'))
  })

  it('initialOf: the first letter or digit, upper case; nothing for a name with none', () => {
    expect(initialOf('steak subs')).toBe('S')
    expect(initialOf('$12 Meals')).toBe('1')
    expect(initialOf('  Éclair')).toBe('É')
    expect(initialOf('***')).toBe('')
    expect(initialOf(null)).toBe('')
  })

  it('leadDishOf: the lead dish with a photo of the first category that has one; null with no photo', () => {
    const menu = [
      { id: 1, name: 'Steak Subs', count: 5, dishes: [{ id: 1, name: 'A', price: 9 }] },
      { id: 2, name: 'Pizza', count: 2, dishes: [{ id: 2, name: 'B', price: 9, image: 'b.jpg' }] }
    ]
    expect(leadDishOf(menu)).toMatchObject({ id: 2, image: 'b.jpg' })
    expect(leadDishOf([menu[0]])).toBeNull()
    expect(leadDishOf(null)).toBeNull()
  })
})

describe('the Daypart home: its sections', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = { order_types_allowed: { value: '1|2' } }
    order.changeType.mockClear()
    delete window.__GEO__
    pickStore(null)
    setup()
  })
  afterEach(() => {
    delete window.__GEO__
    vi.restoreAllMocks()
  })

  it.each([[9, 'Good morning'], [15, 'Good afternoon'], [21, 'Good evening']])('the hero: at %i o\'clock of the visitor\'s clock it greets "%s, <city>" with the city of the shop the order starts at', async (hour, greeting) => {
    vi.spyOn(Date.prototype, 'getHours').mockReturnValue(hour)
    renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' } }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Lunch is a Torpedo.' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(`${greeting}, Tomball`)).toBeInTheDocument())
  })

  it('the hero: Order pickup (filled) and Order delivery (outline) when the project takes both, the dish\'s photo on the plate with its price', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' } }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    expect(pickup).toHaveAttribute('href', '/order?order_type=2')
    expect(screen.getByRole('link', { name: 'Order delivery' })).toHaveAttribute('href', '/order?order_type=1')
    await waitFor(() => expect(container.querySelector('[data-franchise-home="daypart"] img')).not.toBeNull())
    expect(container.querySelector('[data-franchise-home="daypart"] img').getAttribute('src')).toMatch(/^https:\/\/img\.test\//)
    expect(screen.getByText(/^\$\s?12(\.00)?$/)).toBeInTheDocument()
  })

  it('the hero: "Order pickup" opens the store selector with Pickup marked, never the remembered or the main store', async () => {
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 9, slug: 'katy', name: 'Katy', type: 2 }))
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' } }) })
    fireEvent.click(await screen.findByRole('link', { name: 'Order pickup' }))
    await waitFor(() => expect(at()).toBe('/order?order_type=2'))
    expect(order.changeType).toHaveBeenCalledWith(2)
    expect(readChosenStore('7').id).toBe(9)
    window.localStorage.removeItem('franchise_store:7')
  })

  it('the hero: "Order delivery" opens the selector with Delivery marked', async () => {
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' } }) })
    fireEvent.click(await screen.findByRole('link', { name: 'Order delivery' }))
    await waitFor(() => expect(at()).toBe('/order?order_type=1'))
  })

  it('the hero: a franchise of one store that takes online orders enters it directly for pickup', async () => {
    resetStoreLandingCache()
    setup({ stores: [franchiseStores[1]] })
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' } }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    await waitFor(() => expect(pickup).toHaveAttribute('href', '/store/casa-lupita'))
    fireEvent.click(pickup)
    await waitFor(() => expect(order.changeType).toHaveBeenCalledWith(2))
    await waitFor(() => expect(readChosenStore('7')).toMatchObject({ id: 5, slug: 'casa-lupita', type: 2 }))
    expect(at()).toBe('/')
    window.localStorage.removeItem('franchise_store:7')
  })

  it('the hero: on a menu-first franchise the selector is asked as "Change store", so /order does not show the brand\'s menu', async () => {
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Lunch is a Torpedo.' }, franchise_store_choice: 'menu_first' }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    expect(pickup).toHaveAttribute('href', '/order?change_store=1&order_type=2')
    fireEvent.click(pickup)
    await waitFor(() => expect(at()).toBe('/order?change_store=1&order_type=2'))
  })

  it('the hero: only the order types the project takes', async () => {
    configState.configs = { order_types_allowed: { value: '2' } }
    renderWithProviders(<Part name='hero' />, { theme: theme() })
    await screen.findByRole('link', { name: 'Order pickup' })
    expect(screen.queryByRole('link', { name: 'Order delivery' })).toBeNull()
  })

  it('the menu: a round photo for each category, the first letter for the one with no photo; each to the order flow', async () => {
    renderWithProviders(<Part name='featured' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'What are you craving?' })
    const list = within(section).getByRole('list', { name: 'What are you craving?' })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => item.textContent)).toEqual(['$12 Meals', 'Subs', 'Pizza', 'PParty Packs', 'SSteak Subs'])
    expect(items[0].querySelector('img')).not.toBeNull()
    // Party Packs and Steak Subs have no photo: each is drawn with its letter, never an empty ring
    expect(items[3].querySelector('img')).toBeNull()
    expect(items[4].querySelector('img')).toBeNull()
    within(list).getAllByRole('link').forEach((link) => expect(link).toHaveAttribute('href', '/order'))
    expect(within(section).getByText('6 items in 5 categories')).toBeInTheDocument()
  })

  it('the deals: the tickets of the store\'s real offers; with none (and the brand wrote none) there is no section, nothing "Example"', async () => {
    const { container, unmount } = renderWithProviders(<Part name='deals' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Deals' })
    expect(within(section).getByText('Torpedo Meal')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/Example/)
    unmount()

    setup({ products: products.filter((item) => ![10, 14].includes(item.category_id)), categories: categories.filter((item) => ![10, 14].includes(item.id)) })
    resetStoreLandingCache()
    const none = renderWithProviders(<Part name='deals' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('the app: nothing without the site\'s app ids; with them, the block with the QR of /app and the button', async () => {
    const empty = renderWithProviders(<Part name='app' />, { theme: theme() })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.container.querySelector('[data-landing-section="app"]')).toBeNull()
    empty.unmount()

    renderWithProviders(<Part name='app' />, { theme: theme({ smart_banner: { apple_id: '123456789', android_id: '' } }) })
    const app = await screen.findByRole('region', { name: 'Get our app' })
    expect(within(app).getByRole('link', { name: 'Get the app' })).toHaveAttribute('href', '/app')
    const qr = await within(app).findByRole('img', { name: 'QR code to get the app' })
    expect(qr.querySelector('svg')).not.toBeNull()
  })

  it('pick your <brand>: the three closest locations with their status, and "See all N" when there are more', async () => {
    const more = [...franchiseStores, { id: 11, name: 'Conroe', slug: 'conroe', address: '5 Main St, Conroe, TX', location: { lat: 30.3, lng: -95.45 }, open: true }, { id: 12, name: 'Spring', slug: 'spring', address: '7 Main St, Spring, TX', location: { lat: 30.07, lng: -95.41 }, open: true }]
    setup({ stores: more })
    renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Pick your Buscemi Group' })
    const list = await within(section).findByRole('list', { name: 'Closest locations' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(section).getByText('The closest 3 of our 5 locations.')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'See all 5' })).toHaveAttribute('href', '/locations')
    expect(within(section).getByRole('button', { name: 'Use my location' })).toBeInTheDocument()
  })

  it('pick your <brand>: with three stores or fewer there is no "See all"; with none there is no section', async () => {
    const few = renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Pick your Buscemi Group' })
    await within(section).findByRole('list', { name: 'Closest locations' })
    expect(within(section).queryByRole('link', { name: /See all/ })).toBeNull()
    few.unmount()

    setup({ stores: [] })
    resetStoreLandingCache()
    const none = renderWithProviders(<Part name='locations' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/franchises/'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('#landing-locations')).toBeNull()
  })

  it('the header: the menu button opens the sheet with the sections the page paints and the existing pages; the account and the cart are at the end', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme() })
    const banner = screen.getByRole('banner')
    expect(within(banner).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
    // the server paints the cart's disabled button; once mounted the app's cart takes its place
    await waitFor(() => expect(within(banner).getByRole('button', { name: 'Cart of the app' })).toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument())
    // the links come with the reads of the page
    await new Promise((resolve) => setTimeout(resolve, 200))
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const sheet = await screen.findByRole('dialog')
    await waitFor(() => expect(within(sheet).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([['Menu', '#landing-featured'], ['Deals', '#landing-deals'], ['Locations', '/locations']]))
  })

  it('the header: a section the theme hides has no link', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme({}, [{ key: 'deals', visible: false }, { key: 'locations', visible: false }]) })
    await new Promise((resolve) => setTimeout(resolve, 200))
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const sheet = await screen.findByRole('dialog')
    await waitFor(() => expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu']))
  })
})
