import React from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { PlatformThemeProvider, themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { pageSectionComponent } from '../../../../../ui/src/components/PageSections/registry'
import '../../../../CustomPage/landingSections'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, franchiseFetch } from '../../../__tests__/landingFixtures'
import { EDITORIAL_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import editorial from '../index'
import { MAX_TILES, cateringOf, citiesOf, menuTiles, safeHref, tilePlan, trays } from '../text'
import { matchStores } from '../Find'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))
const order = vi.hoisted(() => ({ changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, order] }))

const dish = (id, category, extra = {}) => ({ id, name: `Dish ${id}`, price: 10 + id, images: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: category, ...extra })
const products = [
  dish(1, 10), dish(2, 10), dish(3, 10),
  dish(21, 11), dish(22, 11),
  dish(30, 13, { images: null }),
  dish(31, 12, { name: 'Party Tray', description: 'Twenty four pieces' }), dish(32, 12, { name: 'Family Meal', images: null, description: 'Pizza and a salad' })
]
const categories = [
  { id: 10, name: 'Pizza', rank: 1 },
  { id: 11, name: 'Subs', rank: 2 },
  { id: 12, name: 'Party Packs Deals', rank: 3 },
  { id: 13, name: 'Salads', rank: 4 }
]
const answer = (result) => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })

const setup = (overrides = {}) => {
  const read = franchiseFetch({ products, ...overrides })
  global.fetch = vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories') ? answer(overrides.categories || categories) : read(url)))
}

const withHome = (home, site = {}, landing = {}) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, name: 'Lupita Group', ...site }
  Object.assign(values.components.landing.base, { franchise_home: home, ...landing })
  return values
})

const Part = ({ name }) => {
  const Section = editorial.franchise[name]
  return <Section />
}

describe('landingSections: the editorial home', () => {
  it('is the map of a franchise whose home is editorial, whatever its design', () => {
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('editorial', {}, { template: 'classic' }))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('editorial', {}, { template: 'magazine' }))).toBe(EDITORIAL_SECTIONS.franchise)
  })

  it.each(['classic', 'menu', 'magazine'])('does not change `brand` and `my_store` in the %s design', (template) => {
    expect(landingSections(withHome('brand', {}, { template }))).toBe(TEMPLATE_SECTIONS[template].franchise)
    expect(landingSections(withHome('my_store', {}, { template }))).toBe(TEMPLATE_SECTIONS[template].franchise)
  })

  it('is only for a franchise: a one-store site keeps its design even with that value saved', () => {
    expect(landingSections(withHome('editorial', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(editorial.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'featured', 'gallery', 'hero', 'locations'])
  })
})

describe('the editorial home: the pure parts', () => {
  it('tilePlan never leaves a hole: the cells of the tiles fill whole rows of four', () => {
    const cells = { big: 4, normal: 1, wide: 2, full: 4 }
    for (let count = 1; count <= MAX_TILES; count += 1) {
      const plan = tilePlan(count)
      expect(plan).toHaveLength(count)
      expect(plan.reduce((sum, kind) => sum + cells[kind], 0) % 4).toBe(0)
    }
    expect(tilePlan(7)).toEqual(['big', 'normal', 'normal', 'normal', 'normal', 'wide', 'wide'])
    expect(tilePlan(0)).toEqual([])
  })

  it('menuTiles keeps the categories with a photo, the main ones first', () => {
    const list = [
      { id: 1, name: 'Sides', count: 3, dishes: [{ id: 1, price: 2, image: 'a.jpg' }] },
      { id: 2, name: 'Pizza', count: 9, dishes: [{ id: 2, price: 9, image: null }, { id: 3, price: 11, image: 'p.jpg' }] },
      { id: 3, name: 'Plain', count: 2, dishes: [{ id: 4, price: 5, image: null }] }
    ]
    expect(menuTiles(list).map((tile) => [tile.name, tile.image])).toEqual([['Pizza', 'p.jpg'], ['Sides', 'a.jpg']])
  })

  it('trays: the deals with a photo first, a deal without one only closes the row', () => {
    const photo = (id) => ({ id, image: `${id}.jpg` })
    const plain = { id: 9, image: null }
    expect(trays([{ dishes: [photo(1), plain, photo(2)] }]).map((tray) => tray.id)).toEqual([1, 2, 9])
    expect(trays([{ dishes: [photo(1), photo(2), photo(3), photo(4), plain] }]).map((tray) => tray.id)).toEqual([1, 2, 3])
    expect(trays([])).toEqual([])
  })

  it('safeHref lets through only what can be followed', () => {
    expect(safeHref(' https://shop.test/gift ')).toBe('https://shop.test/gift')
    expect(safeHref('/page/gifts')).toBe('/page/gifts')
    expect(safeHref('mailto:hi@shop.test')).toBe('mailto:hi@shop.test')
    expect(safeHref('javascript:alert(1)')).toBe('')
    expect(safeHref('//evil.test')).toBe('')
    expect(safeHref('')).toBe('')
  })

  it('safeHref rejects the backslash, spaces and control characters a browser would read as another address', () => {
    expect(safeHref('/\\evil.test')).toBe('')
    expect(safeHref('/\\x')).toBe('')
    expect(safeHref('/\t/x')).toBe('')
    expect(safeHref('/\n/x')).toBe('')
    expect(safeHref('/a b')).toBe('')
    expect(safeHref('https://shop.test/a b')).toBe('')
    expect(safeHref('https://shop.test/\\x')).toBe('')
    expect(safeHref('https://shop.test/\u0001')).toBe('')
    expect(safeHref('mailto:a b@shop.test')).toBe('')
  })

  it('cateringOf: the deals and the menu\'s categories for a group are the band, and those leave the grid', () => {
    const photo = (id) => ({ id, image: `${id}.jpg` })
    const menu = [
      { id: 1, name: 'Pizza', dishes: [photo(1)] },
      { id: 2, name: 'Party Packs', dishes: [photo(2)] },
      { id: 3, name: 'Family Trays', dishes: [{ id: 3, image: null }] }
    ]
    const deals = [{ id: 9, name: 'Meal Deals', dishes: [photo(9)] }]
    const { trays: shown, grid } = cateringOf(menu, deals)
    expect(shown.map((dish) => dish.id)).toEqual([9, 2, 3])
    expect(grid.map((category) => category.name)).toEqual(['Pizza'])
    // a group category the band has no room for stays in the grid
    const crowded = cateringOf(menu, [{ id: 9, dishes: [photo(8), photo(9), photo(7)] }])
    expect(crowded.grid.map((category) => category.name)).toEqual(['Pizza', 'Party Packs', 'Family Trays'])
    expect(cateringOf(null, null)).toEqual({ trays: [], grid: [] })
  })

  it('citiesOf: the cities of the addresses, once each, up to six; none when the addresses do not tell one', () => {
    const at = (address) => ({ address })
    expect(citiesOf([at('1 Main St, Troy, MI 48083'), at('2 Oak Ave, troy, MI 48084'), at('9 Katy Fwy, Katy, TX')])).toEqual(['Troy', 'Katy'])
    expect(citiesOf(Array.from({ length: 9 }, (_, n) => at(`1 St, Town${'abcdefghi'[n]}, TX`)))).toHaveLength(6)
    expect(citiesOf([at('Main St'), at(''), { name: 'Downtown' }])).toEqual([])
  })

  it('matchStores narrows by name or address, whatever the case', () => {
    const stores = [{ name: 'Downtown', address: '1 Main St, Houston' }, { name: 'Katy', address: '9 Katy Fwy' }]
    expect(matchStores(stores, 'HOUSTON')).toHaveLength(1)
    expect(matchStores(stores, 'katy')).toHaveLength(1)
    expect(matchStores(stores, '  ')).toHaveLength(2)
    expect(matchStores(stores, 'zzz')).toHaveLength(0)
  })
})

describe('the editorial home: its sections', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    setup()
  })

  it('the hero: the brand\'s headline, its cover and "Start your order" to the stores; the promo band under it', async () => {
    const theme = withHome('editorial', { brand: { headline: 'Pizza and subs', cover: 'https://img.test/cover.jpg', promo_text: 'Gift cards', promo_link_label: 'Buy one', promo_link_url: 'https://shop.test/gift' } })
    const { container } = renderWithProviders(<Part name='hero' />, { theme })
    expect(await screen.findByRole('heading', { level: 1, name: 'Pizza and subs' })).toBeInTheDocument()
    expect(container.querySelector('img[src="https://img.test/cover.jpg"]')).not.toBeNull()
    await waitFor(() => expect(screen.getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '#landing-locations'))
    expect(screen.getByText('Gift cards')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Buy one' })).toHaveAttribute('href', 'https://shop.test/gift')
  })

  it('the hero without a promo paints no band, and a link that cannot be followed is not one', async () => {
    const { container } = renderWithProviders(<Part name='hero' />, { theme: withHome('editorial', { brand: { headline: 'Pizza and subs' } }) })
    await screen.findByRole('heading', { level: 1 })
    expect(container.querySelector('[data-editorial-promo]')).toBeNull()
    const unsafe = renderWithProviders(<Part name='hero' />, { theme: withHome('editorial', { brand: { headline: 'Pizza', promo_text: 'Sale', promo_link_label: 'Go', promo_link_url: 'javascript:alert(1)' } }) })
    await waitFor(() => expect(unsafe.container.querySelector('[data-editorial-promo]')).not.toBeNull())
    expect(within(unsafe.container.querySelector('[data-editorial-promo]')).queryByRole('link')).toBeNull()
  })

  it('the menu: a tile per category with a photo, each with "Explore", and the real total of items', async () => {
    renderWithProviders(<Part name='featured' />, { theme: withHome('editorial') })
    const section = await screen.findByRole('region', { name: 'The menu' })
    await waitFor(() => expect(within(section).getAllByRole('link', { name: /Explore/ })).toHaveLength(2))
    // Pizza (3 dishes) and Subs (2) have photos; Salads (1) has none
    expect(within(section).getByRole('heading', { level: 3, name: 'Pizza' })).toBeInTheDocument()
    expect(within(section).queryByText('Salads')).toBeNull()
    expect(within(section).getByRole('link', { name: 'See all 6 items' })).toHaveAttribute('href', '/order')
  })

  it('the menu paints nothing when no category has a photo', async () => {
    resetStoreLandingCache()
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    const { container } = renderWithProviders(<Part name='featured' />, { theme: withHome('editorial') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
    expect(container.querySelector('[data-landing-section="featured"]')).toBeNull()
  })

  it('the menu says when it could not load and asks again', async () => {
    resetStoreLandingCache()
    setup({ products: new Error('boom') })
    renderWithProviders(<Part name='featured' />, { theme: withHome('editorial') })
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this restaurant.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('the catering: the deals with their photo, description and price; the one without a photo is the accent card', async () => {
    renderWithProviders(<Part name='deals' />, { theme: withHome('editorial') })
    const section = await screen.findByRole('region', { name: 'Feeding a group?' })
    expect(within(section).getByRole('heading', { level: 3, name: 'Party Tray' })).toBeInTheDocument()
    expect(within(section).getByText('Twenty four pieces')).toBeInTheDocument()
    expect(within(section).getByRole('heading', { level: 3, name: 'Family Meal' })).toBeInTheDocument()
    expect(section.querySelectorAll('img')).toHaveLength(1)
  })

  it('the catering paints nothing for a store without deals', async () => {
    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 12) })
    const { container } = renderWithProviders(<Part name='deals' />, { theme: withHome('editorial') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('a store with its party packs as an ordinary category: they are the catering band and not a tile of the menu', async () => {
    resetStoreLandingCache()
    setup({
      products: [...products.filter((item) => item.category_id !== 12), dish(40, 14, { name: '24 Pc Party Tray' })],
      categories: [...categories.filter((category) => category.id !== 12), { id: 14, name: 'Party Packs', rank: 5 }]
    })
    renderWithProviders(<><Part name='featured' /><Part name='deals' /></>, { theme: withHome('editorial') })
    const catering = await screen.findByRole('region', { name: 'Feeding a group?' })
    expect(within(catering).getByRole('heading', { level: 3, name: '24 Pc Party Tray' })).toBeInTheDocument()
    const menu = screen.getByRole('region', { name: 'The menu' })
    expect(within(menu).queryByRole('heading', { name: 'Party Packs' })).toBeNull()
    expect(within(menu).getByRole('heading', { level: 3, name: 'Pizza' })).toBeInTheDocument()
  })

  it('a store that tells its story in its short line: the story has it and the hero is the headline and the button', async () => {
    resetStoreLandingCache()
    setup({ business: { ...business, about: '', description: 'We started in Detroit with a pizza oven.' } })
    renderWithProviders(<><Part name='hero' /><Part name='about' /></>, { theme: withHome('editorial', { brand: { headline: 'Pizza and subs' } }) })
    const story = await screen.findByRole('region', { name: 'Our story' })
    expect(within(story).getByText('We started in Detroit with a pizza oven.')).toBeInTheDocument()
    expect(screen.getAllByText('We started in Detroit with a pizza oven.')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Start your order' })).toBeInTheDocument()
  })

  it('a hero keeps its short line when the page does not paint the story', async () => {
    resetStoreLandingCache()
    setup({ business: { ...business, about: '', description: 'We started in Detroit with a pizza oven.' } })
    const theme = withHome('editorial', { brand: { headline: 'Pizza and subs' } })
    theme.values.pages.landing.sections = theme.values.pages.landing.sections.map((section) => (section.key === 'about' ? { ...section, visible: false } : section))
    renderWithProviders(<Part name='hero' />, { theme })
    expect(await screen.findByText('We started in Detroit with a pizza oven.')).toBeInTheDocument()
  })

  it('a cover that failed does not hold back the next one (a new address starts afresh)', async () => {
    const a = withHome('editorial', { brand: { headline: 'Pizza', cover: 'https://img.test/a.jpg' } })
    const b = withHome('editorial', { brand: { headline: 'Pizza', cover: 'https://img.test/b.jpg' } })
    const ui = (theme) => <PlatformThemeProvider theme={theme}><MemoryRouter><Part name='hero' /></MemoryRouter></PlatformThemeProvider>
    const { container, rerender } = render(ui(a))
    await waitFor(() => expect(container.querySelector('img[src="https://img.test/a.jpg"]')).not.toBeNull())
    fireEvent.error(container.querySelector('img[src="https://img.test/a.jpg"]'))
    expect(container.querySelector('img')).toBeNull()
    rerender(ui(b))
    await waitFor(() => expect(container.querySelector('img[src="https://img.test/b.jpg"]')).not.toBeNull())
  })

  it('the story: the brand\'s own text under "Our story"; none, no section', async () => {
    const { container } = renderWithProviders(<Part name='about' />, { theme: withHome('editorial', { brand: { story: 'We started in Detroit.\nStill family owned.' } }) })
    expect(await screen.findByRole('heading', { level: 2, name: 'Our story' })).toBeInTheDocument()
    expect(screen.getByText('Still family owned.')).toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeNull()
  })

  it('the story falls back to the main store\'s own text and paints nothing when there is none', async () => {
    resetStoreLandingCache()
    setup({ business: { ...business, about: '', description: '' } })
    const { container } = renderWithProviders(<Part name='about' />, { theme: withHome('editorial') })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.querySelector('[data-landing-section="about"]')).toBeNull()
  })

  it('find a store: a closed store says when it opens: "Preorder for <time>" (the open ones, "Order here")', async () => {
    // 18:00 UTC: 12:00 in Houston (open), 03:00 the next day in Tokyo (Katy is closed)
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-18T18:00:00Z'))
    try {
      renderWithProviders(<Part name='locations' />, { theme: withHome('editorial') })
      const section = await screen.findByRole('region', { name: 'Lupita Group stores' })
      fireEvent.change(await within(section).findByRole('searchbox', { name: 'City or address' }), { target: { value: 'katy' } })
      expect(await within(section).findByRole('link', { name: /^Preorder for \d{1,2}:\d{2}.*: Katy$/ })).toHaveAttribute('href', '/store/katy')
    } finally {
      vi.useRealTimers()
    }
  })

  it('find a store: the real number of stores, the title with the brand and a search that narrows the list', async () => {
    renderWithProviders(<Part name='locations' />, { theme: withHome('editorial') })
    const section = await screen.findByRole('region', { name: 'Lupita Group stores' })
    expect(within(section).getByText('3')).toBeInTheDocument()
    // the cities of the addresses, not the stores' names
    expect(within(section).getByText('Houston, Tomball, and Katy')).toBeInTheDocument()
    expect(within(section).getAllByRole('listitem')).toHaveLength(3)
    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or address' }), { target: { value: 'katy' } })
    expect(within(section).getAllByRole('listitem')).toHaveLength(1)
    expect(within(section).getByRole('link', { name: /: Katy$/ })).toHaveAttribute('href', '/store/katy')
    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or address' }), { target: { value: 'nowhere' } })
    expect(within(section).getByText('No store matches that search. Try a city name.')).toBeInTheDocument()
  })

  it('find a store: the button takes a search to the first store that matches, and one that matches none to the selector', async () => {
    let location
    const Probe = () => { location = useLocation(); return null }
    renderWithProviders(<><Part name='locations' /><Probe /></>, { theme: withHome('editorial') })
    const section = await screen.findByRole('region', { name: 'Lupita Group stores' })
    const box = within(section).getByRole('searchbox', { name: 'City or address' })
    fireEvent.change(box, { target: { value: 'katy' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Find a store' }))
    await waitFor(() => expect(location.pathname).toBe('/store/katy'))
  })

  it('find a store: without a city to tell, the paragraph under the number is not painted', async () => {
    resetStoreLandingCache()
    setup({ stores: [{ id: 2, name: 'Downtown', slug: 'downtown', address: 'Main St' }] })
    renderWithProviders(<Part name='locations' />, { theme: withHome('editorial') })
    const section = await screen.findByRole('region', { name: 'Lupita Group stores' })
    expect(section.querySelector('p')).toBeNull()
  })

  it('find a store: a franchise with no stores paints nothing; a failed read says it and asks again', async () => {
    resetStoreLandingCache()
    setup({ stores: [] })
    const none = renderWithProviders(<Part name='locations' />, { theme: withHome('editorial') })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="locations"]')).toBeNull()
    none.unmount()

    resetStoreLandingCache()
    setup({ stores: new Error('down') })
    renderWithProviders(<Part name='locations' />, { theme: withHome('editorial') })
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('the tiles: those the brand wrote, a link only where it can be followed; none, no section', async () => {
    const theme = withHome('editorial', { brand: { tile_1_title: 'Gift cards', tile_1_text: 'Any amount', tile_1_url: 'https://shop.test/gift', tile_2_title: 'Caps', tile_2_url: 'javascript:alert(1)' } })
    renderWithProviders(<Part name='gallery' />, { theme })
    const section = await screen.findByRole('region', { name: 'Gifts and more' })
    expect(within(section).getByRole('link', { name: /Gift cards/ })).toHaveAttribute('href', 'https://shop.test/gift')
    expect(within(section).getByRole('heading', { level: 3, name: 'Caps' }).closest('a')).toBeNull()
    expect(within(section).queryByText(/Example/)).toBeNull()
    const empty = renderWithProviders(<Part name='gallery' />, { theme: withHome('editorial') })
    expect(empty.container.querySelector('[data-landing-section="gallery"]')).toBeNull()
  })
})

describe('the editorial home on a custom page', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    setup()
  })

  // intended: a custom page's `locations` is the home page's section of the design the site chose (CustomPage/landingSections.js),
  // so for an editorial franchise it is "Find a store"; the other designs' stay as they were
  it('the `locations` of a custom page is "Find a store" for an editorial franchise', async () => {
    const Locations = pageSectionComponent('locations')
    renderWithProviders(<Locations />, { theme: withHome('editorial') })
    expect(await screen.findByRole('region', { name: 'Lupita Group stores' })).toBeInTheDocument()
  })

  it('and the design\'s own for a franchise whose home is not editorial', async () => {
    const Locations = pageSectionComponent('locations')
    renderWithProviders(<Locations />, { theme: withHome('my_store') })
    expect(await screen.findByRole('region', { name: 'Our locations' })).toBeInTheDocument()
  })
})

describe('the editorial home: header and footer', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    setup()
  })

  it('with the Locations section painted and its stores read, the hero\'s "Start your order" jumps to it and the header\'s "Order now" goes to the order flow', async () => {
    renderWithProviders(<><Part name='Header' /><Part name='hero' /></>, { theme: withHome('editorial') })
    const banner = await screen.findByRole('banner')
    await waitFor(() => expect(screen.getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '#landing-locations'))
    expect(within(banner).getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
  })

  it('the header links only to the sections the page paints, and "Order now" goes to the menu', async () => {
    renderWithProviders(<Part name='Header' />, { theme: withHome('editorial', { brand: { story: 'Our family story' } }) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    // in the theme's own order of the sections
    await waitFor(() => expect(within(nav).getAllByRole('link')).toHaveLength(5))
    expect(within(nav).getAllByRole('link').map((link) => link.textContent).sort()).toEqual(['Catering', 'Franchising', 'Locations', 'Menu', 'Our story'])
    // the franchise page closes the row
    expect(within(nav).getAllByRole('link').at(-1)).toHaveAttribute('href', '/franchising')
    expect(within(nav).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '#landing-featured')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
    // "Catering" is its own page , not the home's band
    expect(within(nav).getByRole('link', { name: 'Catering' })).toHaveAttribute('href', '/catering')
    // "Locations" is the page of all of them , not the home's finder
    expect(within(nav).getByRole('link', { name: 'Locations' })).toHaveAttribute('href', '/locations')
    expect(within(nav).getByRole('link', { name: 'Locations' })).not.toHaveAttribute('aria-current')
  })

  it('a load of the home at a section holds it in view as the page grows, until the visitor moves', async () => {
    const observers = []
    const Original = window.ResizeObserver
    window.ResizeObserver = class {
      constructor (callback) { this.callback = callback; this.on = false; observers.push(this) }
      observe () { this.on = true }
      disconnect () { this.on = false }
    }
    const target = Object.assign(document.createElement('div'), { id: 'landing-about', scrollIntoView: vi.fn() })
    document.body.appendChild(target)
    try {
      const { unmount } = render(
        <PlatformThemeProvider theme={withHome('editorial')}>
          <MemoryRouter initialEntries={['/#landing-about']}><Part name='Header' /></MemoryRouter>
        </PlatformThemeProvider>
      )
      const holding = observers.find((observer) => observer.on && observer.callback)
      observers.forEach((observer) => observer.on && observer.callback([]))
      expect(target.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
      fireEvent.wheel(window)
      expect(holding.on).toBe(false)
      unmount()
    } finally {
      target.remove()
      window.ResizeObserver = Original
    }
  })

  it('header and footer on /locations: "Locations" is the current page and the other sections load the home at them', async () => {
    let location
    const Probe = () => { location = useLocation(); return null }
    const theme = withHome('editorial', { brand: { story: 'Our family story' } })
    render(
      <PlatformThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/locations/troy']}><Part name='Header' /><Part name='Footer' /><Probe /></MemoryRouter>
      </PlatformThemeProvider>
    )
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link')).toHaveLength(5))
    expect(within(nav).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/#landing-featured')
    expect(within(nav).getByRole('link', { name: 'Our story' })).toHaveAttribute('href', '/our-story')
    const here = within(nav).getByRole('link', { name: 'Locations' })
    expect(here).toHaveAttribute('aria-current', 'page')
    expect(within(screen.getByRole('contentinfo')).getByRole('link', { name: 'Locations' })).toHaveAttribute('href', '/locations')
    fireEvent.click(here)
    expect(location.pathname).toBe('/locations')

    // the phone's menu goes to the same places
    // (hidden: the button shows by a media query, which jsdom does not read)
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Menu', hidden: true }))
    const sheet = await screen.findByRole('dialog')
    expect(within(sheet).getByRole('link', { name: 'Our story' })).toHaveAttribute('href', '/our-story')
    expect(within(sheet).getByRole('link', { name: 'Locations' })).toHaveAttribute('href', '/locations')
  })

  it('the footer: the main store\'s (the first) address and phone, the links; the app badges only with the app\'s ids', async () => {
    const plain = renderWithProviders(<Part name='Footer' />, { theme: withHome('editorial') })
    const footer = await screen.findByRole('contentinfo')
    await waitFor(() => expect(within(footer).getByText(/1 Main St, Houston/)).toBeInTheDocument())
    expect(within(footer).getByRole('link', { name: '(713) 555-0100' })).toHaveAttribute('href', 'tel:7135550100')
    expect(within(footer).queryByText('App Store')).toBeNull()
    plain.unmount()

    resetStoreLandingCache()
    renderWithProviders(<Part name='Footer' />, { theme: withHome('editorial', { smart_banner: { apple_id: '123456789', android_id: 'com.lupita.app' } }) })
    const withApps = await screen.findByRole('contentinfo')
    expect(within(withApps).getByRole('link', { name: 'Download on the App Store' })).toHaveAttribute('href', 'https://apps.apple.com/app/id123456789')
    expect(within(withApps).getByRole('link', { name: 'Get it on Google Play' })).toBeInTheDocument()
  })
})
