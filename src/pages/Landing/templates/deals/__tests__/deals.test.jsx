import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { franchiseFetch } from '../../../__tests__/landingFixtures'
import { DEALS_SECTIONS, EDITORIAL_SECTIONS, PARTY_SHOPPE_SECTIONS, TEMPLATE_SECTIONS } from '../../eager'
import { landingSections } from '../../index'
import { Coupons, priceFit } from '../../shared/Coupons'
import { couponsOf } from '../../shared/couponsOf'
import { pickStore } from '../../partyShoppe/useOrderStore'
import deals from '../index'
import { browseRows, cheapestOf, cityChips } from '../text'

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
  dish(3, 10, 'Wings Meal', 12),
  dish(21, 11, 'Italian Sub', 10.99, { featured: true }),
  dish(22, 11, 'Meatball Sub', 8.99, { featured: true }),
  dish(30, 12, '24 Pc Party Tray Pizza', 34.99),
  dish(40, 14, 'Family Meal Deal', 30.99, { images: null, description: 'Pizza, salad and cheese stix' }),
  dish(50, 15, 'Steak Sub', 9.99, { images: null })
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

const withHome = (home, site = {}) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, main_store: 5, name: 'Buscemi Group', ...site }
  values.components.landing.base.franchise_home = home
  return values
})

const Part = ({ name }) => {
  const Section = deals.franchise[name]
  return <Section />
}

describe('landingSections: the Deals home', () => {
  it('is the map of a franchise whose home is deals, whatever its design; the other homes do not change', () => {
    expect(landingSections(withHome('deals'))).toBe(DEALS_SECTIONS.franchise)
    const classic = withHome('deals')
    classic.values.components.landing.base.template = 'classic'
    expect(landingSections(classic)).toBe(DEALS_SECTIONS.franchise)
    expect(landingSections(withHome('editorial'))).toBe(EDITORIAL_SECTIONS.franchise)
    expect(landingSections(withHome('party_shoppe'))).toBe(PARTY_SHOPPE_SECTIONS.franchise)
    expect(landingSections(withHome('brand'))).toBe(TEMPLATE_SECTIONS.menu.franchise)
    expect(landingSections(withHome('deals', { mode: 'single_store' }))).toBe(TEMPLATE_SECTIONS.menu.single_store)
  })

  it('has the contract of a map: the sections it paints, a header, a footer and the order bar', () => {
    expect(Object.keys(deals.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'deals', 'featured', 'hero'])
  })
})

describe('the Deals home: the pure parts', () => {
  const menu = [
    { id: 1, name: '$12 Meals', count: 3, dishes: [{ id: 1, name: 'Round', price: 12, image: 'a.jpg' }] },
    { id: 2, name: 'Steak Subs', count: 2, dishes: [{ id: 2, name: 'Steak', price: 9, image: null }] },
    { id: 3, name: '', count: 1, dishes: [] }
  ]

  it('browseRows: every named category in the menu\'s order, with the photo of its lead dish or none', () => {
    expect(browseRows(menu)).toEqual([{ id: 1, name: '$12 Meals', image: 'a.jpg' }, { id: 2, name: 'Steak Subs', image: null }])
    expect(browseRows(null)).toEqual([])
  })

  it('cheapestOf: the lowest price that says a number; nothing for a price that does not', () => {
    expect(cheapestOf([{ price: '$30.99' }, { price: '$12' }, { price: '$14' }])).toBe('$12')
    expect(cheapestOf([{ price: '2 for 1' }, { price: '$0' }])).toBe('')
    expect(cheapestOf([])).toBe('')
  })

  it('cityChips: each city once with a store of it, never a store with no slug or no city', () => {
    const at = (slug, city) => ({ slug, address: `1 Main St, ${city}, MI 48083, USA` })
    expect(cityChips([at('a', 'Troy'), at('b', 'Troy'), at('c', 'Warren'), { address: '1 Main St, Ann Arbor, MI 48104, USA' }, at('d', '')], 8)).toEqual([{ city: 'Troy', slug: 'a' }, { city: 'Warren', slug: 'c' }])
    expect(cityChips([at('a', 'Troy'), at('c', 'Warren')], 1)).toHaveLength(1)
  })

  it('couponsOf with packs: the meal deals of any category join the price-point ones; without it they do not', () => {
    const list = [
      { id: 10, name: '$12 Meals', dishes: [{ id: 1, name: 'Round Pizza', price: 12, image: 'a.jpg' }] },
      { id: 14, name: 'Party Packs', dishes: [{ id: 40, name: 'Family Meal Deal', price: 30.99, image: null }, { id: 41, name: '24 Pc Party Tray', price: 34.99, image: null }] }
    ]
    const format = (price) => `$${price.toFixed(2)}`
    expect(couponsOf({ menu: list, format }).map((coupon) => coupon.name)).toEqual(['Round Pizza'])
    const all = couponsOf({ menu: list, packs: true, format })
    expect(all.map((coupon) => [coupon.name, coupon.price, coupon.fine])).toEqual([['Round Pizza', '$12', '$12 Meals'], ['Family Meal Deal', '$30.99', 'Party Packs']])
  })

  it('couponsOf with packs: an upsell ("Make it a Meal Deal (+$2.99)") and a meal deal cheaper than the cheapest offer are not coupons', () => {
    const list = [
      { id: 10, name: '$12 Meals', dishes: [{ id: 1, name: 'Round Pizza', price: 12, image: 'a.jpg' }] },
      { id: 11, name: 'Subs', dishes: [{ id: 5, name: 'Make it a Meal Deal (+$2.99)', price: 2.99, image: null }, { id: 6, name: 'Add a Meal Deal', price: 14, image: null }] },
      { id: 14, name: 'Party Packs', dishes: [{ id: 40, name: 'Family Meal Deal', price: 30.99, image: null }, { id: 42, name: 'Kids Meal Deal', price: 4.5, image: null }] }
    ]
    expect(couponsOf({ menu: list, packs: true, format: (price) => `$${price}` }).map((coupon) => coupon.name)).toEqual(['Round Pizza', 'Family Meal Deal'])
  })
})

describe('Coupons as a carousel', () => {
  const items = [1, 2, 3, 4].map((id) => ({ id, price: `$${id}`, name: `Deal ${id}`, text: '', image: '', url: '', fine: '' }))
  const action = (item) => ({ label: 'Order', href: `/deal/${item.id}` })
  const metrics = (row, { scrollLeft, clientWidth, scrollWidth }) => {
    Object.defineProperty(row, 'scrollLeft', { configurable: true, writable: true, value: scrollLeft })
    Object.defineProperty(row, 'clientWidth', { configurable: true, value: clientWidth })
    Object.defineProperty(row, 'scrollWidth', { configurable: true, value: scrollWidth })
  }
  afterEach(() => vi.restoreAllMocks())

  it('renders a focusable row of tickets with their price, name and link, and previous and next buttons', () => {
    // jsdom measures nothing: a row wider than its box
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1500)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500)
    renderWithProviders(<Coupons items={items} action={action} layout='carousel' label='Deals' scale={2.6} />)
    const list = screen.getByRole('list', { name: 'Deals' })
    expect(list).toHaveAttribute('tabindex', '0')
    expect(within(list).getAllByRole('listitem')).toHaveLength(4)
    expect(within(list).getByText('$3')).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: 'Order: Deal 2' })).toHaveAttribute('href', '/deal/2')
    // at the start the previous button waits; the next one is ready
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Next' })).not.toHaveAttribute('aria-disabled')
  })

  it('moves the row with the buttons and stops them at its ends', () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1500)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500)
    renderWithProviders(<Coupons items={items} action={action} layout='carousel' label='Deals' />)
    const list = screen.getByRole('list', { name: 'Deals' })
    list.scrollBy = vi.fn()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(list.scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 400 }))
    metrics(list, { scrollLeft: 500, clientWidth: 500, scrollWidth: 1500 })
    fireEvent.scroll(list)
    expect(screen.getByRole('button', { name: 'Previous' })).not.toHaveAttribute('aria-disabled')
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(list.scrollBy).toHaveBeenLastCalledWith(expect.objectContaining({ left: -400 }))
    metrics(list, { scrollLeft: 1000, clientWidth: 500, scrollWidth: 1500 })
    fireEvent.scroll(list)
    expect(screen.getByRole('button', { name: 'Next' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('keeps the focus on a button that reaches its end, and does nothing when pressed there', () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1500)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500)
    renderWithProviders(<Coupons items={items} action={action} layout='carousel' label='Deals' />)
    const list = screen.getByRole('list', { name: 'Deals' })
    list.scrollBy = vi.fn()
    const next = screen.getByRole('button', { name: 'Next' })
    next.focus()
    metrics(list, { scrollLeft: 1000, clientWidth: 500, scrollWidth: 1500 })
    fireEvent.scroll(list)
    expect(next).toHaveAttribute('aria-disabled', 'true')
    expect(document.activeElement).toBe(next)
    fireEvent.click(next)
    expect(list.scrollBy).not.toHaveBeenCalled()
  })

  it('moves the focus to the row when the arrows go away, and measures again when the tickets change', () => {
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1500)
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(500)
    const view = renderWithProviders(<Coupons items={items} action={action} layout='carousel' label='Deals' />)
    const list = screen.getByRole('list', { name: 'Deals' })
    screen.getByRole('button', { name: 'Next' }).focus()
    // fewer tickets: all of them fit, so the arrows leave
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(500)
    view.rerender(<Coupons items={items.slice(0, 1)} action={action} layout='carousel' label='Deals' />)
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
    expect(document.activeElement).toBe(list)
  })

  it('sets a price in words smaller and lets it wrap inside its ticket; a figure stays on one line', () => {
    expect(priceFit('$12', 2.6, true)).toEqual({ scale: 2.6, wrap: false })
    expect(priceFit('$30.99', 2.6, true)).toEqual({ scale: 2.6 * 0.72, wrap: false })
    expect(priceFit('$30.99', 2.6, false)).toEqual({ scale: 2.6, wrap: false })
    expect(priceFit('2 for $20', 2.6, true).wrap).toBe(true)
    expect(priceFit('2 for $20', 2.6, true).scale).toBeLessThan(2.6)
    expect(priceFit('Two for twenty dollars', 2.6, true).scale).toBeLessThan(priceFit('2 for $20', 2.6, true).scale)
  })

  it('paints no buttons when every ticket fits, and none in the grid layout', () => {
    renderWithProviders(<Coupons items={items} action={action} layout='carousel' label='Deals' />)
    const list = screen.getByRole('list', { name: 'Deals' })
    metrics(list, { scrollLeft: 0, clientWidth: 1500, scrollWidth: 1500 })
    fireEvent.scroll(list)
    expect(screen.queryByRole('button', { name: 'Next' })).toBeNull()
    const grid = renderWithProviders(<Coupons items={items} label='Grid' />)
    expect(within(grid.container).queryByRole('button')).toBeNull()
    expect(within(grid.container).getByRole('list', { name: 'Grid' })).not.toHaveAttribute('tabindex')
  })
})

describe('the Deals home: its sections', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = { order_types_allowed: { value: '1|2' } }
    order.changeType.mockClear()
    delete window.__GEO__
    pickStore(null)
    setup()
  })
  afterEach(() => { delete window.__GEO__ })

  it('the hero: the order box (Delivery first, Carryout, the nearest shop, "Order online"), the headline and the lowest price', async () => {
    const theme = withHome('deals', { brand: { headline: 'Square, round or Torpedo.' } })
    renderWithProviders(<Part name='hero' />, { theme })
    expect(await screen.findByRole('heading', { level: 1, name: 'Square, round or Torpedo.' })).toBeInTheDocument()
    const box = await screen.findByRole('group', { name: 'Start your order' })
    const choices = within(box).getAllByRole('radio')
    expect(choices.map((choice) => choice.getAttribute('aria-label') || choice.closest('label')?.textContent || choice.textContent)).toEqual(expect.arrayContaining([expect.stringMatching(/Delivery/), expect.stringMatching(/Carryout/)]))
    expect(within(box).getByRole('radio', { name: 'Delivery' })).toBeChecked()
    // delivery asks for the address; "Order online" takes it to the store selector
    expect(within(box).getByRole('textbox', { name: 'Enter your address or ZIP' })).toBeInTheDocument()
    expect(within(box).getByRole('button', { name: 'Order online' })).toBeInTheDocument()
    // carryout shows the shop it starts at and enters it
    fireEvent.click(within(box).getByRole('radio', { name: 'Carryout' }))
    const link = await within(box).findByRole('link', { name: 'Order online' })
    await waitFor(() => expect(link).toHaveAttribute('href', '/store/casa-lupita'))
    fireEvent.click(link)
    await waitFor(() => expect(order.changeType).toHaveBeenCalledWith(2))
    await waitFor(() => expect(screen.getByText('Deals from $12')).toBeInTheDocument())
  })

  it('a project that takes only pickup has no switch and starts at the shop', async () => {
    configState.configs = { order_types_allowed: { value: '2' } }
    renderWithProviders(<Part name='hero' />, { theme: withHome('deals', { brand: { headline: 'Pizza' } }) })
    const box = await screen.findByRole('group', { name: 'Start your order' })
    expect(within(box).queryByRole('radio')).toBeNull()
    expect(await within(box).findByRole('link', { name: 'Order online' })).toBeInTheDocument()
  })

  it('the coupons: the real $12 Meals and the Family Meal Deal as a carousel of tickets that lead to the order flow', async () => {
    renderWithProviders(<Part name='deals' />, { theme: withHome('deals') })
    const section = await screen.findByRole('region', { name: 'Deals' })
    const list = within(section).getByRole('list', { name: 'Deals' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(4)
    expect(within(list).getAllByText('$12')).toHaveLength(3)
    expect(within(list).getByText('$30.99')).toBeInTheDocument()
    expect(within(list).getByRole('link', { name: 'Order this deal: Torpedo Meal' })).toHaveAttribute('href', '/order')
    expect(within(section).getByRole('link', { name: 'See all deals' })).toHaveAttribute('href', '/order')
  })

  it('the coupons: the brand\'s own win; none at all (no offers, no brand ones) paints no section', async () => {
    renderWithProviders(<Part name='deals' />, { theme: withHome('deals', { brand: { coupon_1_price: '$5', coupon_1_title: 'Soup', coupon_1_url: 'https://shop.test/soup' } }) })
    const section = await screen.findByRole('region', { name: 'Deals' })
    expect(within(section).getAllByRole('listitem')).toHaveLength(1)
    expect(within(section).getByRole('link', { name: 'Order this deal: Soup' })).toHaveAttribute('href', 'https://shop.test/soup')

    resetStoreLandingCache()
    setup({ products: products.filter((item) => item.category_id !== 10 && item.category_id !== 14) })
    const none = renderWithProviders(<Part name='deals' />, { theme: withHome('deals') })
    await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(none.container.querySelector('[data-landing-section="deals"]')).toBeNull()
  })

  it('browse the menu: every category as a row, with the real counts and a frame with no picture for a category with no photo', async () => {
    const { container } = renderWithProviders(<Part name='featured' />, { theme: withHome('deals') })
    const section = await screen.findByRole('region', { name: 'Browse the menu' })
    const rows = within(section).getAllByRole('link').filter((link) => link.closest('li'))
    expect(rows.map((row) => row.textContent)).toEqual(['$12 Meals', 'Subs', 'Pizza', 'Party Packs', 'Steak Subs'])
    rows.forEach((row) => expect(row).toHaveAttribute('href', '/order'))
    expect(container.querySelectorAll('li img').length).toBeGreaterThanOrEqual(3)
    expect(within(section).getByRole('link', { name: /items in 5 categories/ })).toBeInTheDocument()
  })

  it('the header: the shop the order starts at with "change", Sign in and "Start order"; the shop follows the pick made in the box', async () => {
    renderWithProviders(<Part name='Header' />, { theme: withHome('deals') })
    const bar = await screen.findByRole('banner')
    expect(await within(bar).findByText('Tomball')).toBeInTheDocument()
    expect(within(bar).getByRole('link', { name: 'Change store' })).toBeInTheDocument()
    expect(within(bar).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', expect.stringMatching(/^\/acceso/))
    expect(within(bar).getByRole('link', { name: 'Start order' })).toHaveAttribute('href', '/order')
    act(() => pickStore(9))
    expect(await within(bar).findByText('Katy')).toBeInTheDocument()
  })

  it('the footer: "<product> near me" leading to the stores, the real count and a chip for each city', async () => {
    const at = (id, city, slug) => ({ id, name: `Shop ${city}`, slug, address: `1 Main St, ${city}, MI 48083, USA`, location: { lat: 42 + id / 10, lng: -83 }, open: true })
    resetStoreLandingCache()
    setup({ stores: [at(5, 'Troy', 'troy'), at(6, 'Warren', 'warren'), at(7, 'Warren', 'warren-2')] })
    const { container } = renderWithProviders(<Part name='Footer' />, { theme: withHome('deals', { brand: { product: 'Pizza' } }) })
    const band = await waitFor(() => {
      const found = container.querySelector('[data-deals-near-me]')
      expect(found).not.toBeNull()
      return found
    })
    expect(within(band).getByRole('link', { name: 'Pizza near me' })).toHaveAttribute('href', '/locations')
    expect(within(band).getByText(/^3 locations\./)).toBeInTheDocument()
    const chips = within(band).getByRole('navigation', { name: 'Locations by city' })
    expect(within(chips).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])).toEqual([['Troy', '/locations/troy'], ['Warren', '/locations/warren'], ['All 3 locations', '/locations']])
  })

  it('the footer says "Stores near me" when the brand gave no product word', async () => {
    const { container } = renderWithProviders(<Part name='Footer' />, { theme: withHome('deals') })
    await waitFor(() => expect(container.querySelector('[data-deals-near-me]')).not.toBeNull())
    expect(within(container.querySelector('[data-deals-near-me]')).getByRole('link', { name: 'Stores near me' })).toBeInTheDocument()
  })

  it('says the singular for one store ("1 location", no "All 1 locations" chip) and for one item in one category', async () => {
    const at = (id, city, slug) => ({ id, name: `Shop ${city}`, slug, address: `1 Main St, ${city}, MI 48083, USA`, location: { lat: 42, lng: -83 }, open: true })
    resetStoreLandingCache()
    setup({ stores: [at(5, 'Troy', 'troy')], products: [dish(1, 10, 'Round Pizza', 12)], categories: [{ id: 10, name: '$12 Meals', rank: 1 }] })
    const footer = renderWithProviders(<Part name='Footer' />, { theme: withHome('deals') })
    const band = await waitFor(() => {
      const found = footer.container.querySelector('[data-deals-near-me]')
      expect(found).not.toBeNull()
      return found
    })
    expect(within(band).getByText(/^1 location\./)).toBeInTheDocument()
    expect(within(band).queryByRole('link', { name: /^All / })).toBeNull()
    renderWithProviders(<Part name='featured' />, { theme: withHome('deals') })
    expect(await screen.findByRole('link', { name: '1 item in 1 category' })).toBeInTheDocument()
  })
})
