import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { franchiseFetch, franchiseStores } from '../../../__tests__/landingFixtures'
import { DEALS_SECTIONS, EDITORIAL_SECTIONS, HOSPITALITY_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { readChosenStore } from '~/utils/franchiseStore'
import { pickStore } from '../../partyShoppe/useOrderStore'
import hospitality from '../index'
import { cateringPathOf, closestStores, heroSlides } from '../text'

// jsdom has no PointerEvent, which Base UI builds to click a radio
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))
const order = vi.hoisted(() => ({ changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, order] }))

const dish = (id, category, name, price, extra = {}) => ({ id, name, price, images: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: category, ...extra })
const products = [
  dish(1, 10, 'Round Pizza 14"', 12, { description: 'Cheese and pepperoni' }),
  dish(2, 10, 'Torpedo Meal', 12),
  dish(21, 11, 'Italian Sub', 10.99, { featured: true }),
  dish(30, 12, 'Detroit Deep Dish', 13.99, { description: 'Square, sauce on top' }),
  dish(40, 14, 'Family Meal Deal', 30.99, { images: null, description: 'Pizza, salad and cheese stix' }),
  dish(41, 14, '24 Pc Party Tray Pizza', 34.99)
]
const categories = [
  { id: 10, name: '$12 Meals', rank: 1 },
  { id: 11, name: 'Subs', rank: 2 },
  { id: 12, name: 'Pizza', rank: 3 },
  { id: 14, name: 'Party Packs', rank: 4 }
]
const answer = (result) => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })

const setup = (overrides = {}) => {
  const read = franchiseFetch({ products, ...overrides })
  global.fetch = vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories') ? answer(overrides.categories || categories) : read(url)))
}

const withHome = (home, site = {}) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 5, name: 'Buscemi Group', ...site }
  values.components.landing.base.franchise_home = home
  return values
})
const theme = (site) => withHome('hospitality', site)

const Part = ({ name }) => {
  const Section = hospitality.franchise[name]
  return <Section />
}

// where the app is: the hero's buttons navigate
const Where = () => {
  const { pathname, search } = useLocation()
  return <i data-testid='where' data-at={`${pathname}${search}`} />
}
const at = () => screen.getByTestId('where').dataset.at

describe('landingSections: the Hospitality home', () => {
  it('is the map of a franchise whose home is hospitality, whatever its design; the other homes do not change', () => {
    expect(landingSections(withHome('hospitality'))).toBe(HOSPITALITY_SECTIONS.franchise)
    const classic = withHome('hospitality')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(HOSPITALITY_SECTIONS.franchise)
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    expect(landingSections(withHome('deals'))).toBe(DEALS_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('hospitality', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(hospitality.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'featured', 'gallery', 'hero', 'locations', 'services'])
  })
})

describe('the Hospitality home: the pure parts', () => {
  const menu = [
    { id: 1, name: '$12 Meals', count: 3, dishes: [{ id: 1, name: 'Round', price: 12, image: 'a.jpg', description: 'Cheese' }] },
    { id: 2, name: 'Steak Subs', count: 2, dishes: [{ id: 2, name: 'Steak', price: 9, image: null }] },
    { id: 3, name: 'Pizza', count: 2, dishes: [{ id: 3, name: 'Deep dish', price: 14, image: 'b.jpg' }, { id: 4, name: 'Same photo', price: 14, image: 'a.jpg' }] }
  ]

  it('heroSlides: the brand\'s cover and words first, then the lead dishes with a photo, no photo twice, at most three', () => {
    const slides = heroSlides({ cover: 'cover.jpg', headline: 'Pizza since 1955', tagline: 'Made to order' }, menu)
    expect(slides).toEqual([
      { image: 'cover.jpg', title: 'Pizza since 1955', line: 'Made to order' },
      { image: 'a.jpg', title: 'Round', line: 'Cheese' },
      { image: 'b.jpg', title: 'Deep dish', line: 'Pizza' }
    ])
    expect(heroSlides({ cover: 'a.jpg', headline: 'H', tagline: '' }, menu).map((slide) => slide.image)).toEqual(['a.jpg', 'b.jpg'])
  })

  it('heroSlides: with no cover the brand\'s slide takes the first dish\'s photo; with no photos at all it is one slide with the words', () => {
    expect(heroSlides({ cover: '', headline: 'H', tagline: 'T' }, menu)[0]).toEqual({ image: 'a.jpg', title: 'H', line: 'T' })
    expect(heroSlides({ cover: '', headline: 'H', tagline: '' }, [])).toEqual([{ image: '', title: 'H', line: '' }])
  })

  it('cateringPathOf: the Catering page of a franchise\'s Full Website, the menu\'s order flow where the site has none', () => {
    expect(cateringPathOf(withHome('hospitality'), {})).toBe('/catering')
    expect(cateringPathOf(withHome('hospitality', { experience: 'online_ordering_only' }), {})).toBe('/')
    expect(cateringPathOf(withHome('hospitality', { mode: 'marketplace', franchise_id: null }), {})).toBe('/order')
  })

  it('closestStores: the closest to the visitor, else to the main store, else the first ones; three at most', () => {
    const at = (id, lat, lng) => ({ id, location: { lat, lng } })
    const list = [at(1, 0.5, 0.5), at(2, 0.1, 0.1), at(3, 0.2, 0.2), at(4, 0.3, 0.3)]
    expect(closestStores(list, { lat: 0, lng: 0 }, list[0]).map(({ store }) => store.id)).toEqual([2, 3, 4])
    expect(closestStores(list, { lat: 0, lng: 0 }, list[0])[0].km).toBeGreaterThan(0)
    expect(closestStores(list, null, list[0]).map(({ store, km }) => [store.id, km])).toEqual([[1, null], [4, null], [3, null]])
    expect(closestStores([{ id: 1 }, { id: 2 }], null, null).map(({ store }) => store.id)).toEqual([1, 2])
  })
})

describe('the Hospitality home: its sections', () => {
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
    delete navigator.geolocation
  })

  it('the hero: the brand\'s headline, three equal buttons and a button for each slide', async () => {
    renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Home style pizza and the Torpedo.' } }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Home style pizza and the Torpedo.' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Order pickup' })).toHaveAttribute('href', '/order?order_type=2')
    expect(screen.getByRole('link', { name: 'Order delivery' })).toHaveAttribute('href', '/order?order_type=1')
    expect(screen.getByRole('link', { name: 'Order catering' })).toHaveAttribute('href', '/catering')
    const slides = within(screen.getByRole('group', { name: 'Choose a slide' })).getAllByRole('button')
    expect(slides).toHaveLength(3)
    expect(slides[0]).toHaveAttribute('aria-current', 'true')
  })

  it('the hero: "Order pickup" opens the store selector with Pickup marked, never the remembered or the main store', async () => {
    window.localStorage.setItem('franchise_store:7', JSON.stringify({ id: 9, slug: 'katy', name: 'Katy', type: 2 }))
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Pizza' } }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/franchises/'))).toBe(true))
    expect(pickup).toHaveAttribute('href', '/order?order_type=2')
    fireEvent.click(pickup)
    await waitFor(() => expect(at()).toBe('/order?order_type=2'))
    expect(order.changeType).toHaveBeenCalledWith(2)
    // the remembered store is not entered by this button: it stays the one remembered
    expect(readChosenStore('7').id).toBe(9)
    window.localStorage.removeItem('franchise_store:7')
  })

  it('the hero: "Order delivery" opens the selector with Delivery marked', async () => {
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Pizza' } }) })
    fireEvent.click(await screen.findByRole('link', { name: 'Order delivery' }))
    await waitFor(() => expect(at()).toBe('/order?order_type=1'))
  })

  it('the hero: a franchise of one store that takes online orders enters it directly for pickup', async () => {
    resetStoreLandingCache()
    setup({ stores: [franchiseStores[1]] })
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Pizza' } }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    await waitFor(() => expect(pickup).toHaveAttribute('href', '/store/casa-lupita'))
    fireEvent.click(pickup)
    await waitFor(() => expect(order.changeType).toHaveBeenCalledWith(2))
    // the store's own entry (it remembers the store and goes to it; the app's event, not the router, opens its page): the selector is not opened
    await waitFor(() => expect(readChosenStore('7')).toMatchObject({ id: 5, slug: 'casa-lupita', type: 2 }))
    expect(at()).toBe('/')
    window.localStorage.removeItem('franchise_store:7')
  })

  it('the hero: on a menu-first franchise the selector is asked as "Change store", so /order does not show the brand\'s menu', async () => {
    renderWithProviders(<><Part name='hero' /><Where /></>, { theme: theme({ brand: { headline: 'Pizza' }, franchise_store_choice: 'menu_first' }) })
    const pickup = await screen.findByRole('link', { name: 'Order pickup' })
    expect(pickup).toHaveAttribute('href', '/order?change_store=1&order_type=2')
    expect(screen.getByRole('link', { name: 'Order delivery' })).toHaveAttribute('href', '/order?change_store=1&order_type=1')
    fireEvent.click(pickup)
    await waitFor(() => expect(at()).toBe('/order?change_store=1&order_type=2'))
  })

  it('the hero: "Order catering" goes to the Catering page, even when the home paints its catering section', async () => {
    renderWithProviders(<><Part name='hero' /><Part name='deals' /><Where /></>, { theme: theme({ brand: { headline: 'Pizza' } }) })
    await screen.findByRole('region', { name: 'Party trays and family meals' })
    const hero = (await screen.findAllByRole('link', { name: 'Order catering' })).find((link) => link.closest('[data-landing-section="hero"]'))
    expect(hero).toHaveAttribute('href', '/catering')
    fireEvent.click(hero)
    await waitFor(() => expect(at()).toBe('/catering'))
  })

  it('the hero: a slide button shows that slide\'s dish and photo, and stops the rotation; Pause and Play are one button', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Pizza' } }) })
    await screen.findByRole('heading', { level: 1, name: 'Pizza' })
    const group = screen.getByRole('group', { name: 'Choose a slide' })
    fireEvent.click(within(group).getByRole('button', { name: 'Slide 2' }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/\S/)
    expect(screen.queryByRole('heading', { level: 1, name: 'Pizza' })).toBeNull()
    expect(within(group).getByRole('button', { name: 'Slide 2' })).toHaveAttribute('aria-current', 'true')
    expect(container.querySelectorAll('img[aria-hidden="true"]').length).toBeGreaterThan(0)
    // choosing a slide pauses the rotation: the one control says Play, and Play starts it again
    fireEvent.click(await screen.findByRole('button', { name: 'Play' }))
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument()
  })

  it('the hero: with reduced motion nothing rotates and there is no Pause button', async () => {
    const original = window.matchMedia
    window.matchMedia = (query) => ({ matches: /reduce/.test(query), media: query, addEventListener () {}, removeEventListener () {} })
    try {
      renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Pizza' } }) })
      await screen.findByRole('heading', { level: 1, name: 'Pizza' })
      expect(screen.getByRole('group', { name: 'Choose a slide' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /^(Pause|Play)$/ })).toBeNull()
    } finally {
      window.matchMedia = original
    }
  })

  it('the hero: only the order types the project takes, and catering only when the menu has trays', async () => {
    configState.configs = { order_types_allowed: { value: '2' } }
    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 14), categories: categories.filter((item) => item.id !== 14) })
    renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Pizza' } }) })
    expect(await screen.findByRole('link', { name: 'Order pickup' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Order delivery' })).toBeNull()
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('link', { name: 'Order catering' })).toBeNull()
  })

  it('the menu: every category as a text link to the order flow, with the real counts', async () => {
    renderWithProviders(<Part name='featured' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Explore the full menu' })
    const links = within(within(section).getByRole('list')).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual(['$12 Meals', 'Subs', 'Pizza', 'Party Packs'])
    links.forEach((link) => expect(link).toHaveAttribute('href', '/order'))
    expect(within(section).getByText(/6 items in 4 categories/)).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'See the full menu' })).toHaveAttribute('href', '/order')
  })

  it('catering: the real trays and packs with their prices; none, no section', async () => {
    const { container } = renderWithProviders(<><Part name='deals' /><Where /></>, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Party trays and family meals' })
    expect(within(section).getByText('24 Pc Party Tray Pizza')).toBeInTheDocument()
    expect(within(section).getByText('$34.99')).toBeInTheDocument()
    expect(within(section).getByText('Family Meal Deal')).toBeInTheDocument()
    // "Order catering" leads to the Catering page
    const cater = within(section).getByRole('link', { name: 'Order catering' })
    expect(cater).toHaveAttribute('href', '/catering')
    fireEvent.click(cater)
    await waitFor(() => expect(at()).toBe('/catering'))
    expect(container.querySelectorAll('img').length).toBeGreaterThanOrEqual(1)

    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 14), categories: categories.filter((item) => item.id !== 14) })
    const none = renderWithProviders(<Part name='deals' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('rewards and the eGift card: nothing without the brand\'s settings, never an "Example"; with them, the block and its link', async () => {
    const empty = renderWithProviders(<><Part name='services' /><Part name='gallery' /></>, { theme: theme() })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.container.querySelector('[data-landing-section="services"], [data-landing-section="gallery"]')).toBeNull()
    expect(empty.container.textContent).not.toMatch(/Example/)
    empty.unmount()

    const brand = { rewards_title: 'Every order gets you closer to a free sub.', rewards_text: 'Earn points on pickup and delivery.', rewards_url: 'https://rewards.test/join', egift_title: 'Send an eGift card.', egift_url: '/gift' }
    renderWithProviders(<><Part name='services' /><Part name='gallery' /></>, { theme: theme({ brand }) })
    const rewards = await screen.findByRole('region', { name: 'Every order gets you closer to a free sub.' })
    expect(within(rewards).getByRole('link', { name: 'Join rewards' })).toHaveAttribute('href', 'https://rewards.test/join')
    expect(within(rewards).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
    const gift = screen.getByRole('region', { name: 'Send an eGift card.' })
    expect(within(gift).getByRole('link', { name: 'Buy an eGift card' })).toHaveAttribute('href', '/gift')
    expect(within(gift).getByRole('img', { name: /Send an eGift card/ })).toBeInTheDocument()
  })

  it('rewards without a link that can be followed has no "Join rewards" button', async () => {
    renderWithProviders(<Part name='services' />, { theme: theme({ brand: { rewards_title: 'Rewards', rewards_url: 'javascript:alert(1)' } }) })
    const rewards = await screen.findByRole('region', { name: 'Rewards' })
    expect(within(rewards).queryByRole('link', { name: 'Join rewards' })).toBeNull()
  })

  it('find a location: the three closest to the main store with their status; "Use my location" brings the closest to the visitor', async () => {
    renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Find a location' })
    const results = await within(section).findByRole('list', { name: 'Closest locations' })
    await waitFor(() => expect(within(results).getAllByRole('heading', { level: 3 })).toHaveLength(3))
    expect(within(results).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(/Tomball/)
    expect(within(results).getAllByText(/Open|Closed|Opens/).length).toBeGreaterThan(0)
    expect(within(results).getAllByRole('link', { name: /^(Order here|Preorder)/ })).toHaveLength(3)
    // a closed one says when it opens
    expect(within(results).getAllByRole('link', { name: /^Preorder for \d{1,2}:\d{2}/ }).length).toBeGreaterThan(0)

    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (done) => done({ coords: { latitude: 29.79, longitude: -95.82 } }) } })
    await act(async () => { fireEvent.click(within(section).getByRole('button', { name: 'Use my location' })) })
    await waitFor(() => expect(within(results).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(/Katy/))
  })

  it('find a location: a position the network gave decides the closest ones only after mounting and when a store is near', async () => {
    window.__GEO__ = { latitude: 29.76, longitude: -95.37, city: 'Houston', region: 'TX' }
    renderWithProviders(<Part name='locations' />, { theme: theme() })
    const results = await screen.findByRole('list', { name: 'Closest locations' })
    await waitFor(() => expect(within(results).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent(/Houston|Main St/))
    delete window.__GEO__
  })

  it('the header: a bar with Find a location and Sign in, and links only to the sections that are painted', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme() })
    const bar = await screen.findByRole('banner')
    const nav = await within(bar).findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Catering']))
    expect(within(bar).getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    expect(screen.getByRole('link', { name: 'Find a location' })).toHaveAttribute('href', '#landing-locations')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
  })

  it('the header: rewards and gift cards join the links when the brand wrote them', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme({ brand: { rewards_title: 'Rewards', egift_title: 'eGift' } }) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Catering', 'Rewards', 'Gift cards']))
    expect(within(nav).getByRole('link', { name: 'Catering' })).toHaveAttribute('href', '/catering')
    expect(within(nav).getByRole('link', { name: 'Rewards' })).toHaveAttribute('href', '#landing-services')
  })
})
