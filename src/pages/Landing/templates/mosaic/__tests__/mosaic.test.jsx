import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { franchiseFetch } from '../../../__tests__/landingFixtures'
import { DEALS_SECTIONS, EDITORIAL_SECTIONS, HOSPITALITY_SECTIONS, MOSAIC_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { pickStore } from '../../partyShoppe/useOrderStore'
import mosaic from '../index'
import { MAX_SQUARES, squaresOf } from '../text'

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

// `sections`: how the theme orders or hides the home's sections (`pages.landing.sections`)
const withHome = (home, site = {}, sections) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 5, name: 'Buscemi Group', ...site }
  values.components.landing.base.franchise_home = home
  if (sections) values.pages.landing.sections = sections
  return values
})
const theme = (site, sections) => withHome('mosaic', site, sections)

const Part = ({ name }) => {
  const Section = mosaic.franchise[name]
  return <Section />
}

describe('landingSections: the Mosaic home', () => {
  it('is the map of a franchise whose home is mosaic, whatever its design; the other homes do not change', () => {
    expect(landingSections(withHome('mosaic'))).toBe(MOSAIC_SECTIONS.franchise)
    const classic = withHome('mosaic')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(MOSAIC_SECTIONS.franchise)
    expect(landingSections(withHome('hospitality'))).toBe(HOSPITALITY_SECTIONS.franchise)
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    expect(landingSections(withHome('deals'))).toBe(DEALS_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('mosaic', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(mosaic.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'featured', 'gallery', 'hero', 'locations', 'services'])
  })
})

describe('the Mosaic home: the pure parts', () => {
  const tile = (id, name, image) => ({ id, name, count: 2, dishes: [{ id, name: `${name} dish`, price: 9, image }] })

  it('squaresOf: the first categories with a photo, four at most, in the menu\'s home order; none without a photo', () => {
    const grid = [tile(1, 'Subs', 'a.jpg'), tile(2, 'Steak Subs', null), tile(3, 'Pizza', 'b.jpg'), tile(4, 'Rolls', 'c.jpg'), tile(5, 'Salads', 'd.jpg'), tile(6, 'Sides', 'e.jpg')]
    const squares = squaresOf(grid)
    expect(squares).toHaveLength(MAX_SQUARES)
    expect(squares.map(({ name }) => name)).toEqual(['Subs', 'Pizza', 'Rolls', 'Salads'])
    expect(squares.every(({ image }) => image)).toBe(true)
    expect(squaresOf([tile(1, 'Steak Subs', null)])).toEqual([])
    expect(squaresOf(null)).toEqual([])
  })
})

describe('the Mosaic home: its sections', () => {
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
  })

  it('with the Locations section painted and its stores read, the hero\'s "Start order" jumps to it and the header\'s goes to the order flow', async () => {
    renderWithProviders(<><Part name='Header' /><Part name='hero' /></>, { theme: theme({}) })
    const banner = await screen.findByRole('banner')
    const hero = await screen.findByRole('heading', { level: 1 })
    // the stores have arrived when the hero jumps (before that it goes to the selector): the header's must already be, and stay, `/order`
    await waitFor(() => expect(within(hero.closest('section') || document.body).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '#landing-locations'))
    expect(within(banner).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
  })

  it('the hero: the brand\'s headline, "Start order" to the locator, "Find a location" and a bar for each real photo', async () => {
    renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Subs and pizza, made fresh.' } }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Subs and pizza, made fresh.' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '#landing-locations'))
    expect(screen.getByRole('link', { name: 'Find a location' })).toHaveAttribute('href', '#landing-locations')
    const slides = within(screen.getByRole('group', { name: 'Choose a slide' })).getAllByRole('button')
    expect(slides.length).toBeGreaterThanOrEqual(2)
    expect(slides[0]).toHaveAttribute('aria-current', 'true')
    fireEvent.click(slides[1])
    expect(slides[1]).toHaveAttribute('aria-current', 'true')
    expect(slides[0]).toHaveAttribute('aria-current', 'false')
  })

  it('the hero: with no second real photo there is no indicator', async () => {
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    resetStoreLandingCache()
    renderWithProviders(<Part name='hero' />, { theme: theme({ brand: { headline: 'Fresh', cover: 'https://img.test/cover.jpg' } }) })
    await screen.findByRole('heading', { level: 1, name: 'Fresh' })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByRole('group', { name: 'Choose a slide' })).toBeNull()
  })

  it('the menu: a square for each of the first categories with a photo, none for the catering\'s, and the real count of categories', async () => {
    renderWithProviders(<Part name='featured' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Explore our menu' })
    const links = within(section).getAllByRole('link', { name: /^(\$12 Meals|Subs|Pizza|Party Packs)$/ })
    expect(links.map((link) => link.getAttribute('aria-label'))).toEqual(expect.arrayContaining(['$12 Meals', 'Subs', 'Pizza']))
    expect(links.map((link) => link.getAttribute('aria-label'))).not.toContain('Party Packs')
    links.forEach((link) => expect(link).toHaveAttribute('href', '/order'))
    expect(within(section).getByRole('link', { name: 'See all 4 categories' })).toHaveAttribute('href', '/order')
  })

  it('the menu: with no category that has a photo there is no section', async () => {
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    resetStoreLandingCache()
    const { container } = renderWithProviders(<Part name='featured' />, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-landing-section="featured"]')).toBeNull()
  })

  it('the club: nothing without the brand\'s settings, never an "Example"; with them, the block with Join now and Sign in', async () => {
    const empty = renderWithProviders(<Part name='services' />, { theme: theme() })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(empty.container.querySelector('[data-landing-section="services"]')).toBeNull()
    expect(empty.container.textContent).not.toMatch(/Example/)
    empty.unmount()

    renderWithProviders(<Part name='services' />, { theme: theme({ brand: { rewards_title: 'Join the club', rewards_text: 'A stamp with every order.', rewards_url: 'https://club.test/join' } }) })
    const club = await screen.findByRole('region', { name: 'Join the club' })
    expect(within(club).getByRole('link', { name: 'Join now' })).toHaveAttribute('href', 'https://club.test/join')
    expect(within(club).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
  })

  it('the story: the brand\'s words under "Made fresh by <brand>" with the real numbers and no year', async () => {
    const { container } = renderWithProviders(<Part name='about' />, { theme: theme({ brand: { story: 'Family owned since forever.\nHome style pizza.' } }) })
    const section = await screen.findByRole('region', { name: 'Made fresh by Buscemi Group' })
    expect(within(section).getByText('Family owned since forever.')).toBeInTheDocument()
    await waitFor(() => expect(within(section).getByText('stores').parentElement).toHaveTextContent('3'))
    expect(container.textContent).not.toMatch(/\b(19|20)\d\d\b/)
  })

  it('catering and gift card: two blocks in one band, painted once, each with its own link target', async () => {
    const brand = { egift_title: 'Give a gift card', egift_text: 'Pizza night for someone you like.', egift_url: '/gift' }
    const { container } = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme({ brand }) })
    const catering = await screen.findByRole('article', { name: 'Catering for your crowd' })
    const gift = screen.getByRole('article', { name: 'Give a gift card' })
    expect(container.querySelectorAll('[data-landing-section="deals"], [data-landing-section="gallery"]')).toHaveLength(1)
    expect(container.querySelector('#landing-deals')).toContainElement(catering)
    expect(container.querySelector('#landing-gallery')).toBe(gift)
    expect(within(catering).getByText('24 Pc Party Tray Pizza')).toBeInTheDocument()
    expect(within(catering).getByText('$34.99')).toBeInTheDocument()
    const cta = within(catering).getByRole('link', { name: 'Order catering' })
    expect(cta).toHaveAttribute('href', '/order')
    // over the carbon block the button is drawn with the page's paper, not with the block's own color (it would vanish)
    expect(getComputedStyle(cta).backgroundColor).not.toBe('')
    expect(getComputedStyle(catering).backgroundColor).not.toBe('')
    expect(getComputedStyle(cta).backgroundColor).not.toBe(getComputedStyle(catering).backgroundColor)
    expect(within(gift).getByRole('link', { name: 'Buy an eGift card' })).toHaveAttribute('href', '/gift')
  })

  it('catering and gift card: the one that is there takes the band alone; none, no band; a hidden key paints nothing', async () => {
    const only = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme() })
    await screen.findByRole('article', { name: 'Catering for your crowd' })
    expect(only.container.querySelectorAll('article')).toHaveLength(1)
    only.unmount()

    // the gift card alone, with the catering key hidden by the theme
    const gift = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme({ brand: { egift_title: 'Give a gift card' } }, [{ key: 'deals', visible: false }]) })
    await screen.findByRole('article', { name: 'Give a gift card' })
    expect(gift.container.querySelectorAll('article')).toHaveLength(1)
    expect(gift.container.querySelector('#landing-gallery')).not.toBeNull()
    gift.unmount()

    // the gift card hidden by the theme: its title is not painted even when the brand wrote it
    const hidden = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme({ brand: { egift_title: 'Give a gift card' } }, [{ key: 'gallery', visible: false }]) })
    await screen.findByRole('article', { name: 'Catering for your crowd' })
    expect(screen.queryByText('Give a gift card')).toBeNull()
    hidden.unmount()

    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 14), categories: categories.filter((item) => item.id !== 14) })
    const none = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme() })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('article')).toBeNull()
  })

  it('catering and gift card: the band is painted where the theme puts the first of the two', async () => {
    const brand = { egift_title: 'Give a gift card' }
    const first = [{ key: 'gallery', visible: true }, { key: 'deals', visible: true }]
    const { container } = renderWithProviders(<><Part name='deals' /><Part name='gallery' /></>, { theme: theme({ brand }, first) })
    await screen.findByRole('article', { name: 'Catering for your crowd' })
    expect(container.querySelectorAll('article')).toHaveLength(2)
    expect(container.querySelectorAll('[data-landing-section]')).toHaveLength(1)
  })

  it('find a location: a card for each store with no map, a search that narrows them and "See all locations" to /locations', async () => {
    const { container } = renderWithProviders(<Part name='locations' />, { theme: theme() })
    const section = await screen.findByRole('region', { name: 'Find a location' })
    const list = await within(section).findByRole('list', { name: 'Stores' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(3))
    // no map of any kind (a static map costs a request per visit; /locations has it): no drawing, no image, no request to a map service
    expect(container.querySelector('[data-mosaic-map], svg, img, circle')).toBeNull()
    expect(global.fetch.mock.calls.some(([url]) => /maps\.googleapis\.com|api\.mapbox\.com/.test(String(url)))).toBe(false)
    expect(within(section).getAllByRole('link', { name: /^(Order here|Preorder)/ })).toHaveLength(3)
    expect(within(section).getByRole('link', { name: 'See all locations' })).toHaveAttribute('href', '/locations')

    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or address' }), { target: { value: 'houston' } })
    expect(within(list).getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('Showing 1 of 3 stores.')).toBeInTheDocument()
    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or address' }), { target: { value: 'zzz' } })
    expect(screen.getByText('No store matches that search. Try a city name.')).toBeInTheDocument()
  })

  it('the header: the links of the sections that are painted and "Start order" to the order flow, though the Locations section is painted (only the hero jumps to it)', async () => {
    renderWithProviders(<Part name='Header' />, { theme: theme({ brand: { rewards_title: 'Join the club', egift_title: 'Give a gift card' } }) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Catering', 'Locations', 'Our story', 'Rewards', 'Gift cards']))
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
    // the catering and the story are pages of the site; the stores stay a section of the home
    expect(within(nav).getByRole('link', { name: 'Catering' })).toHaveAttribute('href', '/catering')
    expect(within(nav).getByRole('link', { name: 'Our story' })).toHaveAttribute('href', '/our-story')
    expect(within(nav).getByRole('link', { name: 'Locations' })).toHaveAttribute('href', '#landing-locations')
  })
})
