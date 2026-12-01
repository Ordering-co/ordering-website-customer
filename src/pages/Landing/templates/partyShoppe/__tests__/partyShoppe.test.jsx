import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, franchiseFetch } from '../../../__tests__/landingFixtures'
import { EDITORIAL_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { couponsOf } from '../../shared/couponsOf'
import partyShoppe from '../index'
import { pickStore } from '../useOrderStore'
import { groupsOf, planFor, planTotal, shopLabel, shopLine, splitHeadline, traysOf, trayCombo, trioOf } from '../text'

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
  dish(1, 10, 'Round Pizza 14"', 12),
  dish(2, 10, 'Torpedo Meal', 12),
  dish(3, 10, 'Wings Meal', 12.5),
  dish(21, 11, 'Italian Sub', 10.99, { featured: true }),
  dish(22, 11, 'Meatball Sub', 8.99, { featured: true }),
  dish(23, 11, 'Turkey Sub', 9.99, { featured: true }),
  dish(30, 12, '24 Pc Party Tray Pizza', 34.99, { description: 'Cheese and one topping' }),
  dish(31, 12, '12 Pc Family Tray Pizza', 20.99),
  dish(32, 12, '6 Piece Family Tray Pizza', 11.99),
  dish(33, 13, '1\\2 Tray Cheese Stix 32 Pieces', 20.99),
  dish(34, 13, 'Small Tray Cheese Stix 16 Pieces', 11.99),
  dish(40, 14, 'Family Meal Deal', 30.99, { images: null, description: 'Pizza, salad and cheese stix' })
]
const categories = [
  { id: 10, name: '$12 Meals', rank: 1 },
  { id: 11, name: 'Subs', rank: 2 },
  { id: 12, name: 'Pizza', rank: 3 },
  { id: 13, name: 'Cheese Stix', rank: 4 },
  { id: 14, name: 'Party Packs', rank: 5 }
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

const Part = ({ name }) => {
  const Section = partyShoppe.franchise[name]
  return <Section />
}

describe('landingSections: the Party Shoppe home', () => {
  it('is the map of a franchise whose home is party_shoppe, whatever its design', () => {
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    const classic = withHome('party_shoppe')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(PARTY_SHOPPE_SECTIONS.franchise)
  })

  it('does not change brand, my_store and editorial, nor a one-store site with the value saved', () => {
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('my_store'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('party_shoppe', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(partyShoppe.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'featured', 'hero', 'locations', 'services'])
  })
})

describe('the Party Shoppe home: the pure parts', () => {
  const menu = (items = products) => categories.map((category) => ({ ...category, count: 0, dishes: items.filter((item) => item.category_id === category.id).map((item) => ({ ...item, image: item.images })) }))

  it('traysOf: the trays by what is on them and their size, and the packs apart', () => {
    const { trays, packs } = traysOf(menu())
    expect(trays.map(({ kind, items }) => [kind, items.map((item) => item.pieces)])).toEqual([['pizza', [6, 12, 24]], ['cheese stix', [16, 32]]])
    expect(packs.map((pack) => pack.name)).toEqual(['Family Meal Deal'])
    expect(traysOf([]).trays).toEqual([])
    expect(traysOf(null).packs).toEqual([])
  })

  it('traysOf keeps one tray per size, the one with a photo', () => {
    const twin = (id, image) => ({ id, name: '12 Pc Family Tray Pizza', price: 20, image })
    const { trays } = traysOf([{ id: 1, name: 'Pizza', dishes: [twin(1, null), twin(2, 'a.jpg')] }])
    expect(trays[0].items.map((item) => item.id)).toEqual([2])
  })

  it('trayCombo: enough pieces for two a person, the least left over, then the fewest trays', () => {
    const { trays } = traysOf(menu())
    const [pizza, stix] = trays.map(({ items }) => items)
    const names = (combo) => combo.map(({ dish: item, qty }) => `${qty}x${item.pieces}`)
    expect(names(trayCombo(12, pizza))).toEqual(['1x24'])
    expect(names(trayCombo(12, stix))).toEqual(['1x32'])
    expect(names(trayCombo(4, pizza))).toEqual(['1x12'])
    expect(names(trayCombo(8, stix))).toEqual(['1x16'])
    expect(names(trayCombo(30, pizza))).toEqual(['2x24', '1x12'])
    expect(names(trayCombo(30, stix))).toEqual(['2x32'])
  })

  it('planFor and planTotal: the combo of each kind and what it costs', () => {
    const { trays } = traysOf(menu())
    const plan = planFor(12, trays)
    expect(plan.map(({ dish: item, qty }) => [item.name, qty])).toEqual([['24 Pc Party Tray Pizza', 1], ['1\\2 Tray Cheese Stix 32 Pieces', 1]])
    expect(planTotal(plan)).toBeCloseTo(34.99 + 20.99)
  })

  it('trioOf: the first featured dishes with a photo, with the category of each', () => {
    const list = menu()
    const featured = [{ id: 21, name: 'Italian Sub', image: 'a.jpg' }, { id: 5, name: 'No photo', image: null }, { id: 1, name: 'Round', image: 'b.jpg' }, { id: 22, image: 'c.jpg' }, { id: 23, image: 'd.jpg' }]
    expect(trioOf(featured, list).map((item) => [item.id, item.kicker])).toEqual([[21, 'Subs'], [1, '$12 Meals'], [22, 'Subs']])
    expect(trioOf(null, null)).toEqual([])
  })

  it('couponsOf: the brand\'s own win; else the price-point categories and the deals, with a photo first and no .00', () => {
    const list = menu()
    const brand = [{ price: '$5', title: 'Soup', text: '', url: '/menu', image: '' }]
    expect(couponsOf({ brand, menu: list })).toEqual([{ id: 'brand-0', price: '$5', name: 'Soup', text: '', image: '', url: '/menu', fine: '' }])
    const real = couponsOf({ brand: [], menu: list, format: (price) => `$${price.toFixed(2)}` })
    expect(real.map((coupon) => [coupon.name, coupon.price, coupon.fine])).toEqual([['Round Pizza 14"', '$12', '$12 Meals'], ['Torpedo Meal', '$12', '$12 Meals'], ['Wings Meal', '$12.50', '$12 Meals']])
    const deals = [{ id: 9, name: 'Meal Deals', dishes: [{ id: 99, name: 'Combo', price: 9, image: null }] }]
    expect(couponsOf({ menu: [], deals, format: (price) => `$${price.toFixed(2)}` })[0]).toMatchObject({ name: 'Combo', price: '$9', image: '' })
    expect(couponsOf({ menu: [{ id: 1, name: 'Subs', dishes: [{ id: 1, price: 5 }] }] })).toEqual([])
    expect(couponsOf({})).toEqual([])
  })

  it('a dish with no price or a zero price is not an offer, a tray or a pack (never "$0")', () => {
    const free = { id: 1, name: 'Free Combo', price: null, image: 'a.jpg' }
    const zero = { id: 2, name: 'Zero Meal Deal', price: 0, image: 'a.jpg' }
    expect(couponsOf({ menu: [{ id: 1, name: '$12 Meals', dishes: [free, zero] }] })).toEqual([])
    const unpriced = traysOf([{ id: 1, name: 'Party Packs', dishes: [{ id: 3, name: '24 Pc Party Tray', price: null }, { id: 4, name: 'Family Pack', price: 0 }] }])
    expect(unpriced.trays).toEqual([])
    expect(unpriced.packs).toEqual([])
  })

  it('groupsOf: the counties by name, the rest last; one group when no address tells a county', () => {
    const at = (id, city, name = `Shop ${id}`) => ({ id, name, address: `1 Main St, ${city}, MI 48083, USA` })
    const stores = [at(1, 'Warren'), at(2, 'Troy'), at(3, 'Holland'), at(4, 'Livonia'), at(5, 'Sterling Heights')]
    expect(groupsOf(stores).map(({ key, stores: list }) => [key, list.length])).toEqual([['Macomb', 2], ['Oakland', 1], ['Wayne', 1], ['elsewhere', 1]])
    expect(groupsOf([{ id: 1, name: 'B', address: 'Main St' }, { id: 2, name: 'A', address: '' }]).map(({ key, stores: list }) => [key, list.map((store) => store.name)])).toEqual([['all', ['A', 'B']]])
    expect(groupsOf(null)).toEqual([])
  })

  it('shopLabel, shopLine and splitHeadline', () => {
    const store = { name: 'Original Buscemi\'s - Troy', address: '3176 Rochester Rd, Troy, MI 48083, USA' }
    expect(shopLabel(store)).toBe('Troy')
    expect(shopLine(store)).toBe('Troy · Rochester Rd')
    expect(shopLine({ name: 'Downtown', address: 'Main St' })).toBe('Downtown')
    expect(splitHeadline('Square, round or Torpedo.')).toEqual(['Square, round or ', 'Torpedo.'])
    expect(splitHeadline('Pizza')).toEqual(['Pizza', ''])
  })
})

describe('the Party Shoppe home: its sections', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = { order_types_allowed: { value: '1|2' } }
    order.changeType.mockClear()
    delete window.__GEO__
    pickStore(null)
    setup()
  })
  afterEach(() => { delete window.__GEO__ })

  it('the hero: the headline with its last word apart, the real figures and the order panel starting at the main store', async () => {
    const theme = withHome('party_shoppe', { brand: { headline: 'Square, round or Torpedo.' } })
    const { container } = renderWithProviders(<Part name='hero' />, { theme })
    expect(await screen.findByRole('heading', { level: 1, name: 'Square, round or Torpedo.' })).toBeInTheDocument()
    expect(container.querySelector('h1 span')).toHaveTextContent('Torpedo.')
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    // the main store (Tomball) is the one the panel starts at, with its real address
    await waitFor(() => expect(within(panel).getByRole('link', { name: /Start pickup order at Tomball/ })).toHaveAttribute('href', '/store/casa-lupita'))
    expect(within(panel).getByText('Your shop')).toBeInTheDocument()
    expect(container.querySelector('dl')).toHaveTextContent('3')
  })

  it('the panel starts at the nearest shop to the visitor, with its distance, and the others one tap away', async () => {
    window.__GEO__ = { country_code: 'US', latitude: 29.79, longitude: -95.82 }
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    await waitFor(() => expect(within(panel).getByText('Nearest to you')).toBeInTheDocument())
    expect(within(panel).getByRole('link', { name: /Start pickup order at Katy|Preorder at Katy/ })).toHaveAttribute('href', '/store/katy')
    // the other two nearby shops are chips; picking one changes the shop the button starts at
    fireEvent.click(within(panel).getByRole('button', { name: /Order from Downtown/ }))
    await waitFor(() => expect(within(panel).getByRole('link', { name: /at Houston/ })).toHaveAttribute('href', '/store/downtown'))
    // a shop picked among the others is "your shop", not "nearest to you"
    expect(within(panel).getByText('Your shop')).toBeInTheDocument()
    expect(within(panel).queryByText('Nearest to you')).toBeNull()
    // a store saved elsewhere (the selector's "Change store") is the newest choice: the pick made here no longer wins
    act(() => { window.dispatchEvent(new Event('franchise-store-change')) })
    await waitFor(() => expect(within(panel).getByRole('link', { name: /at Katy/ })).toBeInTheDocument())
    expect(within(panel).getByText('Nearest to you')).toBeInTheDocument()
  })

  it('a visitor far from every shop is not told which is nearest: the panel starts at the main store', async () => {
    window.__GEO__ = { country_code: 'US', latitude: 51.5, longitude: -0.12 }
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    await within(panel).findByRole('link', { name: /Start pickup order at Tomball/ })
    expect(within(panel).queryByText('Nearest to you')).toBeNull()
    expect(within(panel).queryByRole('group', { name: 'Other nearby shops' })).toBeNull()
  })

  it('"Start pickup order" enters the store as pickup through the selector\'s own entry; a modified click is the browser\'s', async () => {
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    const link = await within(panel).findByRole('link', { name: /Start pickup order at Tomball/ })
    fireEvent.click(link, { ctrlKey: true })
    expect(order.changeType).not.toHaveBeenCalled()
    fireEvent.click(link)
    await waitFor(() => expect(order.changeType).toHaveBeenCalledWith(2))
  })

  it('delivery asks for the address and takes it to the store selector with the type; a project with one type has no switch', async () => {
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    fireEvent.click(within(panel).getByRole('radio', { name: 'Delivery' }))
    const input = await within(panel).findByRole('textbox', { name: 'Enter your address or ZIP' })
    expect(input).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Check delivery' })).toBeInTheDocument()
  })

  it('a project that takes only delivery has no switch and asks for the address at once', async () => {
    configState.configs = { order_types_allowed: { value: '1' } }
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    expect(within(panel).queryByRole('radio')).toBeNull()
    expect(within(panel).getByRole('textbox', { name: 'Enter your address or ZIP' })).toBeInTheDocument()
  })

  it('a shop that takes phone orders only has Call instead of the order button', async () => {
    resetStoreLandingCache()
    setup({ stores: [{ id: 5, name: 'Tomball', slug: 'casa-lupita', address: '14277 Kuykendahl Rd, Tomball, TX 77375', phone: '(281) 555-0142', online_ordering: false, open: true }] })
    renderWithProviders(<Part name='hero' />, { theme: withHome('party_shoppe', { brand: { headline: 'Pizza' } }) })
    const panel = await screen.findByRole('group', { name: 'Start your order' })
    expect(await within(panel).findByRole('link', { name: 'Call Tomball' })).toHaveAttribute('href', 'tel:2815550142')
    expect(within(panel).queryByRole('link', { name: /Start pickup order/ })).toBeNull()
    expect(within(panel).getByText('Phone orders only')).toBeInTheDocument()
  })

  it('the trio: three featured dishes with their photo, category and price, the big one first, and the menu\'s categories', async () => {
    const { container } = renderWithProviders(<Part name='featured' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: 'What everyone orders' })
    await waitFor(() => expect(within(section).getAllByRole('heading', { level: 3 })).toHaveLength(3))
    expect(within(section).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Italian Sub', 'Meatball Sub', 'Turkey Sub'])
    expect(container.querySelectorAll('article img')).toHaveLength(3)
    expect(within(section).getByRole('link', { name: 'Order: Italian Sub' })).toHaveAttribute('href', '/order')
    expect(within(section).getByRole('navigation', { name: 'Menu categories' })).toHaveTextContent('Party Packs')
  })

  it('the trio paints nothing when no featured dish has a photo', async () => {
    resetStoreLandingCache()
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    const { container } = renderWithProviders(<Part name='featured' />, { theme: withHome('party_shoppe') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
    expect(container.querySelector('[data-landing-section="featured"]')).toBeNull()
  })

  it('the finder: the real number of shops in the title, no map, a link to /locations and a search that narrows the list', async () => {
    const { container } = renderWithProviders(<Part name='locations' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: '3 shops. One is yours.' })
    // no map of any kind (a static map costs a request per visit; /locations has it)
    expect(container.querySelector('[data-party-map], svg, img')).toBeNull()
    expect(global.fetch.mock.calls.some(([url]) => /maps\.googleapis\.com|api\.mapbox\.com/.test(String(url)))).toBe(false)
    expect(within(section).getByRole('link', { name: 'See all locations' })).toHaveAttribute('href', '/locations')
    expect(within(section).getAllByRole('listitem').length).toBeGreaterThanOrEqual(3)
    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or ZIP' }), { target: { value: 'katy' } })
    expect(within(section).getAllByRole('listitem').filter((item) => item.closest('details'))).toHaveLength(1)
    fireEvent.change(within(section).getByRole('searchbox', { name: 'City or ZIP' }), { target: { value: 'nowhere' } })
    expect(within(section).getByText('No store matches that search. Try a city name.')).toBeInTheDocument()
  })

  it('the finder groups the shops by county when the addresses tell them', async () => {
    const at = (id, city, slug) => ({ id, name: `Shop ${city}`, slug, address: `1 Main St, ${city}, MI 48083, USA`, location: { lat: 42 + id / 10, lng: -83 }, open: true })
    resetStoreLandingCache()
    setup({ stores: [at(1, 'Warren', 'warren'), at(2, 'Troy', 'troy'), at(3, 'Livonia', 'livonia')] })
    renderWithProviders(<Part name='locations' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: '3 shops. One is yours.' })
    expect(within(section).getByText('Macomb County')).toBeInTheDocument()
    expect(within(section).getByText('Oakland County')).toBeInTheDocument()
    expect(within(section).getByText('Wayne County')).toBeInTheDocument()
    expect(within(section).getByRole('link', { name: 'Troy · Main St' })).toHaveAttribute('href', '/locations/troy')
  })

  it('the finder opens the county of the shop the order starts at when it changes after the first one, unless the visitor already touched a county', async () => {
    const at = (id, city, slug, lat, lng) => ({ id, name: `Shop ${city}`, slug, address: `1 Main St, ${city}, MI 48083, USA`, location: { lat, lng }, open: true })
    resetStoreLandingCache()
    setup({ stores: [at(5, 'Troy', 'troy', 42.6, -83.14), at(9, 'Livonia', 'livonia', 42.37, -83.35), at(11, 'Warren', 'warren', 42.5, -83.0)] })
    const { container } = renderWithProviders(<Part name='locations' />, { theme: withHome('party_shoppe') })
    await screen.findByRole('region', { name: '3 shops. One is yours.' })
    const county = (key) => container.querySelector(`details[data-area="${key}"]`)
    await waitFor(() => expect(county('Oakland')).toHaveAttribute('open'))
    expect(county('Wayne')).not.toHaveAttribute('open')
    // the nearest shop arrives (here, picked) after the first one: its county opens too
    act(() => pickStore(9))
    await waitFor(() => expect(county('Wayne')).toHaveAttribute('open'))
    // once the visitor opened or closed a county, the page leaves them alone
    fireEvent.click(county('Oakland').querySelector('summary'))
    await waitFor(() => expect(county('Oakland')).not.toHaveAttribute('open'))
    act(() => pickStore(11))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(county('Macomb')).not.toHaveAttribute('open')
  })

  it('the planner: the trays that feed the people, the pack without a photo, the total, and "Order party trays" starting the pickup order', async () => {
    renderWithProviders(<Part name='services' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: 'Feeding a crowd?' })
    const plan = within(section).getByRole('list', { name: 'Your party order' })
    expect(within(plan).getByText('24 Pc Party Tray Pizza')).toBeInTheDocument()
    expect(within(plan).getByText('1\\2 Tray Cheese Stix 32 Pieces')).toBeInTheDocument()
    expect(within(section).getByText('Family Meal Deal')).toBeInTheDocument()
    expect(within(section).getByText('Pizza, salad and cheese stix')).toBeInTheDocument()
    fireEvent.click(within(section).getByRole('button', { name: 'More people' }))
    fireEvent.click(within(section).getByRole('button', { name: 'More people' }))
    expect(within(section).getByText('16')).toBeInTheDocument()
    expect(within(section).getByText(/Estimated total/)).toHaveTextContent('$')
    const orderLink = within(section).getByRole('link', { name: 'Order party trays' })
    await waitFor(() => expect(orderLink).toHaveAttribute('href', '/store/casa-lupita'))
    fireEvent.click(orderLink)
    await waitFor(() => expect(order.changeType).toHaveBeenCalledWith(2))
  })

  it('the planner has limits and paints nothing for a menu without trays', async () => {
    renderWithProviders(<Part name='services' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: 'Feeding a crowd?' })
    for (let step = 0; step < 6; step += 1) fireEvent.click(within(section).getByRole('button', { name: 'Fewer people' }))
    expect(within(section).getByRole('button', { name: 'Fewer people' })).toBeDisabled()
    expect(within(section).getByText('4')).toBeInTheDocument()

    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id < 12) })
    const none = renderWithProviders(<Part name='services' />, { theme: withHome('party_shoppe') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="services"]')).toBeNull()
  })

  it('the offers: the store\'s real $12 Meals as tickets with their price; nothing without offers', async () => {
    renderWithProviders(<Part name='deals' />, { theme: withHome('party_shoppe') })
    const section = await screen.findByRole('region', { name: 'Meal deals' })
    const list = within(section).getByRole('list', { name: 'Meal deals' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)
    expect(within(list).getAllByText(/^\$12/).length).toBeGreaterThanOrEqual(2)
    expect(within(list).getByRole('link', { name: 'Order: Torpedo Meal' })).toHaveAttribute('href', '/order')

    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 10) })
    const none = renderWithProviders(<Part name='deals' />, { theme: withHome('party_shoppe') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('the offers: the brand\'s own coupons win over the store\'s; a link the engine refuses (not an address) never reaches the page', async () => {
    const brand = { coupon_1_price: '$5', coupon_1_title: 'Soup', coupon_1_text: 'Every day', coupon_1_url: 'https://shop.test/soup', coupon_2_price: '$6', coupon_2_title: 'Salad', coupon_2_url: 'javascript:alert(1)', coupon_3_title: 'No price' }
    renderWithProviders(<Part name='deals' />, { theme: withHome('party_shoppe', { brand }) })
    const section = await screen.findByRole('region', { name: 'Meal deals' })
    expect(within(section).getAllByRole('listitem')).toHaveLength(2)
    expect(within(section).getByRole('link', { name: 'Order: Soup' })).toHaveAttribute('href', 'https://shop.test/soup')
    expect(within(section).getByRole('link', { name: 'Order: Salad' })).toHaveAttribute('href', '/order')
    expect(within(section).queryByText('Torpedo Meal')).toBeNull()
  })

  it('the story: the brand\'s text, a photo and the real number of shops; none, no section', async () => {
    const { container } = renderWithProviders(<Part name='about' />, { theme: withHome('party_shoppe', { brand: { story: 'We started in Detroit.\nStill family owned.' } }) })
    expect(await screen.findByRole('heading', { level: 2, name: 'Our story' })).toBeInTheDocument()
    expect(screen.getByText('Still family owned.')).toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeNull()
    await waitFor(() => expect(container.querySelector('dl')).toHaveTextContent('3'))

    resetStoreLandingCache()
    setup({ business: { ...business, about: '', description: '' } })
    const none = renderWithProviders(<Part name='about' />, { theme: withHome('party_shoppe') })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="about"]')).toBeNull()
  })

  it('the header has no dead link to the trio when no featured dish has a photo: Menu is the order flow\'s', async () => {
    resetStoreLandingCache()
    setup({ products: products.map((item) => ({ ...item, images: null })) })
    renderWithProviders(<Part name='Header' />, { theme: withHome('party_shoppe') })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getByRole('link', { name: /Locations/ })).toBeInTheDocument())
    expect(within(nav).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/order')
    expect(nav.querySelector('a[href="#landing-featured"]')).toBeNull()
  })

  it('the header links only to the sections the page paints, with the shop the order starts at', async () => {
    renderWithProviders(<Part name='Header' />, { theme: withHome('party_shoppe', { brand: { story: 'Our family story' } }) })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').length).toBeGreaterThanOrEqual(5))
    expect(within(nav).getAllByRole('link').map((link) => link.textContent).sort()).toEqual(['Deals', 'Locations3', 'Menu', 'Our story', 'Party trays'])
    expect(within(nav).getByRole('link', { name: /Party trays/ })).toHaveAttribute('href', '#landing-services')
    // the story is a page of the site; the home's deals are coupons, not the catering page
    expect(within(nav).getByRole('link', { name: 'Our story' })).toHaveAttribute('href', '/our-story')
    expect(within(nav).getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '#landing-deals')
    expect(within(nav).getByRole('link', { name: /Locations/ })).toHaveAttribute('href', '/locations')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
    expect(await screen.findByText('Tomball')).toBeInTheDocument()
  })
})
