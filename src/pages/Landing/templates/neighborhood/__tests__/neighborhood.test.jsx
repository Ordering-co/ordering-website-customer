import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { franchiseFetch } from '../../../__tests__/landingFixtures'
import { DEALS_SECTIONS, EDITORIAL_SECTIONS, HOSPITALITY_SECTIONS, MOSAIC_SECTIONS, NEIGHBORHOOD_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { pickStore } from '../../partyShoppe/useOrderStore'
import neighborhood from '../index'
import { MAX_STORIES, MAX_TRENDING, cityGroups, storiesOf, trendingOf } from '../text'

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
  dish(1, 10, 'Round Pizza 14"', 12, { description: 'Cheese and pepperoni', featured: true }),
  dish(2, 10, 'Torpedo Meal', 12),
  dish(21, 11, 'Italian Sub', 10.99, { featured: true }),
  dish(30, 12, 'Detroit Deep Dish', 13.99, { description: 'Square, sauce on top', featured: true }),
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

// `sections`: how the theme orders or hides the home's sections (`pages.landing.sections`)
const withHome = (home, site = {}, sections) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 5, name: 'Buscemi Group', ...site }
  values.components.landing.base.franchise_home = home
  if (sections) values.pages.landing.sections = sections
  return values
})
const theme = (site, sections) => withHome('neighborhood', site, sections)

const Part = ({ name }) => {
  const Section = neighborhood.franchise[name]
  return <Section />
}

// jsdom measures nothing: a row wider than its box
const wide = () => {
  vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1500)
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500)
}

describe('landingSections: the Neighborhood home', () => {
  it('is the map of a franchise whose home is neighborhood, whatever its design; the other homes do not change', () => {
    expect(landingSections(withHome('neighborhood'))).toBe(NEIGHBORHOOD_SECTIONS.franchise)
    const classic = withHome('neighborhood')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(NEIGHBORHOOD_SECTIONS.franchise)
    expect(landingSections(withHome('mosaic'))).toBe(MOSAIC_SECTIONS.franchise)
    expect(landingSections(withHome('hospitality'))).toBe(HOSPITALITY_SECTIONS.franchise)
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    expect(landingSections(withHome('deals'))).toBe(DEALS_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('neighborhood', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(neighborhood.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'app', 'deals', 'featured', 'hero', 'locations', 'menu', 'services'])
  })
})

describe('the Neighborhood home: the pure parts', () => {
  const category = (id, name, count, dishes) => ({ id, name, count, dishes })
  const withPhoto = (id, extra = {}) => ({ id, name: `Dish ${id}`, price: 9, image: `${id}.jpg`, ...extra })

  it('trendingOf: the featured dishes with a photo, in order, ten at most, each with its category as the kicker', () => {
    const menu = [category(1, 'Subs', 1, [withPhoto(1)])]
    const featured = [withPhoto(1), withPhoto(2, { image: null }), ...Array.from({ length: 12 }, (_, index) => withPhoto(10 + index))]
    const picked = trendingOf(featured, menu)
    expect(picked).toHaveLength(MAX_TRENDING)
    expect(picked[0]).toMatchObject({ id: 1, kicker: 'Subs' })
    expect(picked.find(({ id }) => id === 2)).toBeUndefined()
    expect(picked[1].kicker).toBe('')
    expect(trendingOf(null, null)).toEqual([])
  })

  it('storiesOf: the first categories with a photo, the dish\'s own words, never a made-up line', () => {
    const grid = [
      category(1, 'Subs', 3, [withPhoto(1, { description: 'Italian cold cuts' })]),
      category(2, 'Steak Subs', 2, [withPhoto(2, { image: null, description: 'Hot' })]),
      category(3, 'Pizza', 5, [withPhoto(3), withPhoto(4, { description: 'Square, sauce on top' })])
    ]
    const stories = storiesOf(grid)
    // the biggest category first; a category with no photo does not enter
    expect(stories.map(({ name }) => name)).toEqual(['Pizza', 'Subs'])
    expect(stories[0]).toMatchObject({ count: 5, image: '3.jpg', text: 'Square, sauce on top' })
    expect(stories[1].text).toBe('Italian cold cuts')
    expect(storiesOf([category(9, 'Rolls', 1, [withPhoto(9)])])[0].text).toBe('')
    expect(storiesOf(Array.from({ length: 12 }, (_, index) => category(index, `C${index}`, 1, [withPhoto(index)])))).toHaveLength(MAX_STORIES)
    expect(storiesOf(null)).toEqual([])
  })

  it('cityGroups: the stores by the city of their address, the city with the most first, then by name; none for an address with no city', () => {
    const store = (id, address) => ({ id, name: `S${id}`, address })
    const groups = cityGroups([store(1, '1 A St, Troy, MI'), store(2, '2 B St, Warren, MI'), store(3, '3 C St, Troy, MI'), store(4, '4 D St, Allen Park, MI'), store(5, '')])
    expect(groups.map(({ city, stores }) => [city, stores.length])).toEqual([['Troy', 2], ['Allen Park', 1], ['Warren', 1]])
    expect(cityGroups(null)).toEqual([])
  })
})

describe('the Neighborhood home: its sections', () => {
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
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('with the Locations section painted and its stores read, the hero\'s "Start order" jumps to it and the header\'s goes to the order flow', async () => {
    renderWithProviders(<><Part name='Header' /><Part name='hero' /></>, { theme: theme({}) })
    const banner = await screen.findByRole('banner')
    const hero = await screen.findByRole('heading', { level: 1 })
    // the stores have arrived when the hero jumps (before that it goes to the selector): the header's must already be, and stay, `/order`
    await waitFor(() => expect(within(hero.closest('section') || document.body).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '#landing-locations'))
    expect(within(banner).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
  })

  it('the hero: the brand\'s headline, "Start order" and "Find your shop" both to the shops, the photo inset', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Your neighborhood pizza shop.', cover: 'https://img.test/cover.jpg' } }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Your neighborhood pizza shop.' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '#landing-locations'))
    expect(screen.getByRole('link', { name: 'Find your shop' })).toHaveAttribute('href', '#landing-locations')
    expect(container.querySelector('img').getAttribute('src')).toBe('https://img.test/cover.jpg')
    expect(container.querySelector('[data-franchise-home="neighborhood"]')).not.toBeNull()
  })

  it('trending now: a row of the featured dishes with their photo, category and price, each to the order flow; the arrows stop at the ends', async () => {
    wide()
    renderWithProviders(<Part name='featured' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Trending now' })
    const row = within(section).getByRole('list', { name: 'Trending items' })
    expect(row).toHaveAttribute('tabindex', '0')
    const links = within(row).getAllByRole('link')
    expect(links).toHaveLength(3)
    expect(links.map((link) => link.textContent)).toEqual([expect.stringContaining('Round Pizza 14"'), expect.stringContaining('Italian Sub'), expect.stringContaining('Detroit Deep Dish')])
    links.forEach((link) => expect(link).toHaveAttribute('href', '/order'))
    // the category and the price are under the name
    expect(within(links[0]).getByText(/^\$12 Meals · /)).toBeInTheDocument()
    expect(within(section).getByRole('button', { name: 'Previous' })).toHaveAttribute('aria-disabled', 'true')
    expect(within(section).getByRole('button', { name: 'Next' })).not.toHaveAttribute('aria-disabled')
    row.scrollBy = vi.fn()
    fireEvent.click(within(section).getByRole('button', { name: 'Next' }))
    expect(row.scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 400 }))
  })

  it('trending now: when everything fits there are no arrows; with no dish with a photo there is no section', async () => {
    const fits = renderWithProviders(<Part name='featured' />, { theme: theme() })
    await screen.findByRole('region', { name: 'Trending now' })
    // the row is measured after it is painted
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Next' })).toBeNull())
    fits.unmount()

    setup({ products: products.map((item) => ({ ...item, images: null })) })
    resetStoreLandingCache()
    const none = renderWithProviders(<Part name='featured' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="featured"]')).toBeNull()
  })

  it('featured: a card for each category with a photo with the menu\'s own words (the item count when it has none), none for the catering\'s', async () => {
    renderWithProviders(<Part name='menu' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Featured' })
    const row = within(section).getByRole('list', { name: 'Featured categories' })
    const cards = within(row).getAllByRole('listitem')
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual(['$12 Meals', 'Subs', 'Pizza'])
    expect(within(cards[0]).getByText('Cheese and pepperoni')).toBeInTheDocument()
    expect(within(cards[1]).getByText('1 item')).toBeInTheDocument()
    expect(within(cards[2]).getByText('Square, sauce on top')).toBeInTheDocument()
    expect(within(section).queryByText('Party Packs')).toBeNull()
    expect(within(cards[2]).getByRole('link', { name: 'See Pizza' })).toHaveAttribute('href', '/order')
  })

  it('featured: with no category that has a photo there is no section', async () => {
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    resetStoreLandingCache()
    const { container } = renderWithProviders(<Part name='menu' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-landing-section="menu"]')).toBeNull()
  })

  it('perks: nothing without the brand\'s settings, never an "Example"; with them, the block with Join rewards and Sign in', async () => {
    const empty = renderWithProviders(<Part name='services' />, { theme: theme() })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.container.querySelector('[data-landing-section="services"]')).toBeNull()
    expect(empty.container.textContent).not.toMatch(/Example/)
    empty.unmount()

    renderWithProviders(<Part name='services' />, { theme: theme({ brand: { rewards_title: 'Your first sub is on us', rewards_text: 'Order once and we add a free sub.', rewards_url: 'https://perks.test/join' } }) })
    const perks = await screen.findByRole('region', { name: 'Your first sub is on us' })
    expect(within(perks).getByText('Order once and we add a free sub.')).toBeInTheDocument()
    expect(within(perks).getByRole('link', { name: 'Join rewards' })).toHaveAttribute('href', 'https://perks.test/join')
    expect(within(perks).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
  })

  it('perks: a link that cannot be followed leaves only Sign in; the brand\'s picture takes the ticket\'s place', async () => {
    const { container } = renderWithProviders(<Part name='services' />, { theme: theme({ brand: { rewards_title: 'Perks', rewards_url: 'javascript:alert(1)', rewards_image: 'https://img.test/perks.jpg' } }) })
    const perks = await screen.findByRole('region', { name: 'Perks' })
    expect(within(perks).queryByRole('link', { name: 'Join rewards' })).toBeNull()
    expect(within(perks).getByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(container.querySelector('img').getAttribute('src')).toBe('https://img.test/perks.jpg')
  })

  it('catering: the real trays with their price and "Order catering" to the order flow; the pack with no photo is a plain card', async () => {
    renderWithProviders(<Part name='deals' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Catering, neighborhood style' })
    expect(within(section).getByText('24 Pc Party Tray Pizza')).toBeInTheDocument()
    expect(within(section).getByText('$34.99')).toBeInTheDocument()
    expect(within(section).getByText('Family Meal Deal')).toBeInTheDocument()
    expect(within(section).getByText('Pizza, salad and cheese stix')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Order catering' })).toHaveAttribute('href', '/order')
  })

  it('catering: with no trays there is no band', async () => {
    setup({ products: products.filter((item) => item.category_id !== 14), categories: categories.filter((item) => item.id !== 14) })
    resetStoreLandingCache()
    const { container } = renderWithProviders(<Part name='deals' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('the app: nothing without the site\'s app ids; with them, the badges of the stores that have one', async () => {
    const empty = renderWithProviders(<Part name='app' />, { theme: theme() })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.container.querySelector('[data-landing-section="app"]')).toBeNull()
    empty.unmount()

    renderWithProviders(<Part name='app' />, { theme: theme({ smart_banner: { apple_id: '123456789', android_id: '' } }) })
    const app = await screen.findByRole('region', { name: 'Get our app' })
    expect(within(app).getByRole('link', { name: 'Download on the App Store' })).toHaveAttribute('href', 'https://apps.apple.com/app/id123456789')
    expect(within(app).queryByRole('link', { name: 'Get it on Google Play' })).toBeNull()
  })

  it('find your shop: with a shop in each city the cities sort nothing, so the shops are one list; the page of all of them', async () => {
    // 18:00 UTC: 12:00 in Houston (Downtown is open until 9 pm), 03:00 the next day in Tokyo (Katy is closed): the links do not depend on the clock
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-18T18:00:00Z'))
    renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Find your shop' })
    await waitFor(() => expect(within(section).getByText('3 shops in 3 cities')).toBeInTheDocument())
    // tabs of cities only where some city has two shops (or there are many cities)
    expect(within(section).queryByRole('group', { name: 'Choose a city' })).toBeNull()
    expect(within(section).getByText('1 Main St, Houston, TX')).toBeInTheDocument()
    expect(within(section).getByText('9 Katy Fwy, Katy, TX')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Order here: Downtown' })).toBeInTheDocument()
    // the shop is closed (its schedule says so): ordering from it is a preorder, for the time it opens
    expect(within(section).getByRole('link', { name: /^Preorder for .+: Katy$/ })).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'See all 3 shops' })).toHaveAttribute('href', '/locations')
  })

  it('find your shop: with one city there are no chips; a franchise with no stores paints nothing', async () => {
    setup({ stores: franchiseStoresOfOneCity })
    resetStoreLandingCache()
    const one = renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Find your shop' })
    await waitFor(() => expect(within(section).getByText('2 shops in 1 city')).toBeInTheDocument())
    expect(within(section).queryByRole('group', { name: 'Choose a city' })).toBeNull()
    expect(within(section).getAllByRole('listitem')).toHaveLength(2)
    one.unmount()

    setup({ stores: [] })
    resetStoreLandingCache()
    const none = renderWithProviders(<Part name='locations' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/franchises/'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="locations"]')).toBeNull()
  })

  it('the header: the links of the sections that are painted and "Start order" to the order flow, not the shops section (only the hero jumps); no gift card, no link over it', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme({ brand: { rewards_title: 'Your first sub is on us' } }) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Catering', 'Perks', 'Shops']))
    expect(within(nav).getByRole('link', { name: 'Catering' })).toHaveAttribute('href', '/catering')
    expect(within(nav).getByRole('link', { name: 'Shops' })).toHaveAttribute('href', '#landing-locations')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
    // the bar over the header says the shop the order starts at, and there is no link for a gift card or a franchising page
    expect(await screen.findByText(/Kuykendahl Rd/)).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Secondary' })).toBeNull()
    expect(screen.queryByText('Franchising')).toBeNull()
  })

  it('the header: "Gift cards" in the bar only when the brand wrote its eGift card with a link that can be followed', async () => {
    const view = renderWithProviders(<Part name='Header' />, { theme: theme({ brand: { egift_title: 'Give a gift card', egift_url: 'https://gift.test/buy' } }) })
    const bar = await screen.findByRole('navigation', { name: 'Secondary' })
    expect(within(bar).getByRole('link', { name: 'Gift cards' })).toHaveAttribute('href', 'https://gift.test/buy')
    view.unmount()

    renderWithProviders(<Part name='Header' />, { theme: theme({ brand: { egift_title: 'Give a gift card' } }) })
    await screen.findByRole('navigation', { name: 'Main' })
    expect(screen.queryByRole('link', { name: 'Gift cards' })).toBeNull()
  })

  it('the header: a section the theme hides has no link', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme({}, [{ key: 'deals', visible: false }, { key: 'locations', visible: false }]) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu']))
  })
})

const franchiseStoresOfOneCity = [
  { id: 2, name: 'Downtown', slug: 'downtown', address: '1 Main St, Houston, TX', location: { lat: 29.76, lng: -95.37 }, phone: '(713) 555-0100', open: true },
  { id: 5, name: 'Tomball', slug: 'casa-lupita', address: '14277 Kuykendahl Rd, Houston, TX 77375', location: { lat: 30.09, lng: -95.62 }, phone: '(281) 555-0142', open: true }
]
