import React from 'react'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, franchiseFetch, landingFetch } from '../../../__tests__/landingFixtures'
import '../../eager'
import { landingSections } from '../../index'
import { aboutTime, capitalizeFirst, cuisineLine, dealParts, inLine, joinList, orderWays, sentenceCase, statusParts } from '../text'
import { useHours } from '../useHours'
import { MenuCarta } from '../Carta'
import { MenuDeals } from '../Deals'
import { MenuGallery } from '../Gallery'
import { MenuHero } from '../Hero'
import menuDesign from '../index'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))
const order = vi.hoisted(() => ({ changeType: vi.fn(() => Promise.resolve()) }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [{}, order] }))

const COMBO = 'A complete meal with 1 Donburi + 1 Side(3pcs) + 1 Drink'
const dish = (id, category, extra = {}) => ({ id, name: `Dish ${id}`, price: 10 + id, images: `https://img.test/${id}.jpg`, slug: `dish-${id}`, category_id: category, ...extra })
const products = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((id) => dish(id, 10)),
  dish(21, 11), dish(22, 11),
  dish(31, 12, { name: 'Solo Box', description: COMBO }), dish(32, 12, { name: 'Couple Feast', description: 'Two bowls to share' }),
  dish(41, 13, { name: 'Cola' })
]
const categories = [
  { id: 10, name: 'DONBURI 丼飯', rank: 1 },
  { id: 11, name: 'Sides', rank: 2 },
  { id: 12, name: 'Popular Meal Deals 套餐', rank: 3 },
  { id: 13, name: 'Drinks', rank: 4 }
]
const answer = (result) => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })

const setup = (overrides = {}) => {
  const read = landingFetch({ products, ...overrides })
  global.fetch = vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories') ? answer(overrides.categories || categories) : read(url)))
}

const withLanding = (set) => themeWithValues((values) => {
  values.site = { ...values.site, experience: 'full_website', mode: 'single_store' }
  Object.assign(values.components.landing.base, set)
  return values
})

describe('the menu design: text helpers', () => {
  it('sentenceCase softens capitals and leaves the store\'s own case', () => {
    expect(sentenceCase('UDON & NOODLES')).toBe('Udon & noodles')
    expect(sentenceCase('Black curry 黑咖喱')).toBe('Black curry 黑咖喱')
    expect(sentenceCase('')).toBe('')
  })

  it('inLine drops the suffix in another script and what it leaves hanging', () => {
    expect(inLine('Udon & Noodles 烏冬 & 面')).toBe('Udon & Noodles')
    expect(inLine('DONBURI 丼飯')).toBe('donburi')
  })

  it('joinList reads "A, B and C"', () => {
    expect(joinList(['a', 'b', 'c'], 'en')).toBe('a, b, and c')
  })

  it('capitalizeFirst changes only the first letter, in the language of the page', () => {
    expect(capitalizeFirst('donburi, black curry and nabe', 'en')).toBe('Donburi, black curry and nabe')
    expect(capitalizeFirst('Already Capitalized', 'en')).toBe('Already Capitalized')
    expect(capitalizeFirst('iç pilav', 'tr')).toBe('İç pilav')
    expect(capitalizeFirst('éclair and tea', 'fr')).toBe('Éclair and tea')
    expect(capitalizeFirst('丼飯 and tea', 'en')).toBe('丼飯 and tea')
    expect(capitalizeFirst('', 'en')).toBe('')
    expect(capitalizeFirst(null, 'en')).toBe('')
    // a language tag the engine does not know does not break the page
    expect(capitalizeFirst('donburi', 'not a locale!')).toBe('Donburi')
  })

  it('cuisineLine is the first categories of the menu as a phrase that starts with a capital', () => {
    const menu = [{ id: 1, name: 'DONBURI 丼飯', count: 8, dishes: [] }, { id: 2, name: 'Black curry', count: 5, dishes: [] }]
    expect(cuisineLine(menu, 'en')).toBe('Donburi and Black curry')
    expect(cuisineLine([], 'en')).toBe('')
    expect(cuisineLine(null, 'en')).toBe('')
  })

  it('dealParts lists what a combo holds, or nothing', () => {
    expect(dealParts(COMBO)).toEqual(['1 Donburi', '1 Side (3pcs)', '1 Drink'])
    expect(dealParts('Two bowls to share')).toBeNull()
    expect(dealParts(null)).toBeNull()
  })
})

describe('the shared readings of the store', () => {
  const t = (key, fallback) => fallback

  it('orderWays lists the ways the store has with their line and time; none without services', () => {
    const ways = orderWays({ delivery: { enabled: true, time: 30 }, pickup: { enabled: false, time: 10 }, eatin: { enabled: true } }, t)
    expect(ways.map((way) => [way.key, way.label, way.time])).toEqual([['delivery', 'Delivery', 30], ['eatin', 'Eat in', null]])
    expect(orderWays(null, t)).toEqual([])
    expect(aboutTime(30, t)).toBe('About 30 min')
  })

  it('statusParts joins the detail with a space after an open state and a comma after a closed one', () => {
    expect(statusParts({ open: true, text: 'Open now', detail: 'until 21:00' })).toEqual({ text: 'Open now', rest: ' until 21:00' })
    expect(statusParts({ open: false, text: 'Closed', detail: 'opens 07:00' })).toEqual({ text: 'Closed', rest: ', opens 07:00' })
    expect(statusParts({ open: false, text: 'Closed', detail: '' }).rest).toBe('')
  })

  it('useHours reads the state again every minute', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    vi.setSystemTime(new Date('2026-11-24T02:59:00Z')) // 20:59 in Chicago: open until 21:00
    try {
      const { result } = renderHook(() => useHours(business))
      expect(result.current.status.open).toBe(true)
      act(() => { vi.advanceTimersByTime(2 * 60 * 1000) })
      expect(result.current.status.open).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the maps', () => {
  it('a site that never chose a design paints this one', () => {
    expect(landingSections(themeWithValues((values) => { values.site.mode = 'single_store'; return values }))).toBe(menuDesign.single_store)
  })

  it('one store paints the hero, the menu, the deals, the strip, the photos and visit; a franchise its locations', () => {
    expect(Object.keys(menuDesign.single_store).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'deals', 'faq', 'featured', 'gallery', 'hero', 'services', 'visit'])
    expect(Object.keys(menuDesign.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'deals', 'faq', 'featured', 'gallery', 'hero', 'locations'])
  })
})

describe('MenuCarta', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    setup()
  })
  afterEach(() => { vi.restoreAllMocks() })

  it('paints the food categories as tabs, the main ones first, each with its name, the name in the other script and its number of dishes, and no extras, drinks or deals', async () => {
    renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({}) })
    const tabs = await screen.findAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Donburi丼飯8', 'Sides2'])
    // the native part is a line of its own under the name (Han characters alone have no `lang` unless the app is Chinese or Japanese)
    expect(within(tabs[0]).getByText('丼飯')).toBeInTheDocument()
    expect(within(tabs[0]).getByText('Donburi')).toBeInTheDocument()
    expect(screen.getByRole('tablist', { name: 'Menu categories' })).toBeInTheDocument()
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('10 items in 2 categories')).toBeInTheDocument()
  })

  it('shows as many dishes as the setting says and "See all N" only when there are more', async () => {
    renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({ menu_dishes_per_category: 3 }) })
    const panel = await screen.findByRole('tabpanel')
    expect(within(panel).getAllByRole('listitem')).toHaveLength(3)
    expect(within(panel).getByRole('link', { name: 'See all 8 in Donburi 丼飯' })).toHaveAttribute('href', '/order')
    expect(within(panel).getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('Donburi丼飯')
    fireEvent.click(screen.getByRole('tab', { name: /Sides/ }))
    expect(within(screen.getByRole('tabpanel')).getAllByRole('listitem')).toHaveLength(2)
    expect(within(screen.getByRole('tabpanel')).queryByRole('link', { name: /See all/ })).toBeNull()
  })

  it('the default is six dishes', async () => {
    renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({}) })
    expect(within(await screen.findByRole('tabpanel')).getAllByRole('listitem')).toHaveLength(6)
  })

  it('arrows, Home and End move and select with the keyboard alone, and each tab controls its panel', async () => {
    renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({}) })
    const [first, second] = await screen.findAllByRole('tab')
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowRight' })
    await waitFor(() => expect(second).toHaveAttribute('aria-selected', 'true'))
    expect(second).toHaveFocus()
    expect(screen.getByRole('tabpanel')).toHaveAttribute('id', second.getAttribute('aria-controls'))
    fireEvent.keyDown(second, { key: 'Home' })
    await waitFor(() => expect(first).toHaveAttribute('aria-selected', 'true'))
    fireEvent.keyDown(first, { key: 'End' })
    await waitFor(() => expect(second).toHaveAttribute('aria-selected', 'true'))
    // a column on a wide screen: the vertical arrows move too, and they wrap around the ends
    fireEvent.keyDown(second, { key: 'ArrowDown' })
    await waitFor(() => expect(first).toHaveAttribute('aria-selected', 'true'))
    fireEvent.keyDown(first, { key: 'ArrowUp' })
    await waitFor(() => expect(second).toHaveAttribute('aria-selected', 'true'))
    // only the selected tab is in the tab order (roving), and the others do not point at a panel that is not there
    expect(first).toHaveAttribute('tabindex', '-1')
    expect(second).toHaveAttribute('tabindex', '0')
    expect(first).not.toHaveAttribute('aria-controls')
  })

  it('is there when the store flagged no featured dish; draws nothing when it has no menu', async () => {
    const view = renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({}) })
    expect(await screen.findByRole('tablist')).toBeInTheDocument()
    view.unmount()
    resetStoreLandingCache()
    setup({ products: [] })
    const empty = renderWithProviders(<MenuCarta store={5} />, { theme: withLanding({}) })
    await waitFor(() => expect(empty.container.querySelector('[aria-busy="true"]')).toBeNull())
    expect(empty.container.querySelector('[role="tablist"]')).toBeNull()
  })
})

describe('MenuDeals', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
  })

  it('paints the store\'s combos with what each holds and its price', async () => {
    setup()
    renderWithProviders(<MenuDeals store={5} />, { theme: withLanding({}) })
    expect(await screen.findByRole('heading', { level: 2, name: 'Popular Meal Deals 套餐' })).toBeInTheDocument()
    expect(screen.getByText('1 Side (3pcs)')).toBeInTheDocument()
    expect(screen.getByText('Two bowls to share')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Order now/ })).toHaveLength(2)
    expect(screen.getByText(/\$41/)).toBeInTheDocument()
  })

  it('`showPrice` false leaves the price out and keeps the combos and their way to order', async () => {
    setup()
    renderWithProviders(<MenuDeals store={5} showPrice={false} />, { theme: withLanding({}) })
    expect(await screen.findByRole('heading', { level: 2, name: 'Popular Meal Deals 套餐' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Order now/ })).toHaveLength(2)
    expect(screen.queryByText(/\$/)).toBeNull()
  })

  it('draws nothing when the store has no combos', async () => {
    setup({ categories: categories.filter((category) => category.id !== 12) })
    const { container } = renderWithProviders(<MenuDeals store={5} />, { theme: withLanding({}) })
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container).toBeEmptyDOMElement()
  })
})

describe('MenuGallery', () => {
  const measures = { clientWidth: 100, scrollWidth: 1000 }
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
    setup()
    Object.entries(measures).forEach(([name, value]) => Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get: () => value }))
  })
  afterEach(() => {
    delete HTMLElement.prototype.scrollBy
    Object.keys(measures).forEach((name) => delete HTMLElement.prototype[name])
  })

  // the strip paints the photos the API does not mark `site_hidden`
  it.each([
    ['one photo left of one', 1, [], 1],
    ['3 of 5 hidden', 5, [1, 2, 4], 2],
    ['every photo hidden: no section', 3, [1, 2, 3], 0]
  ])('the strip hides what the API marks hidden and leaves no gap: %s', async (_, count, hidden, shown) => {
    const gallery = Array.from({ length: count }, (__, index) => ({ id: index + 1, file: `https://img.test/g${index + 1}.jpg`, site_hidden: hidden.includes(index + 1) }))
    setup({ business: { ...business, gallery } })
    const { container } = renderWithProviders(<MenuGallery store={5} />, { theme: withLanding({}) })
    if (shown === 0) {
      await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
      expect(container).toBeEmptyDOMElement()
      return
    }
    const strip = await screen.findByRole('region', { name: /Photos of/ })
    expect(strip.querySelectorAll('img')).toHaveLength(shown)
    hidden.forEach((id) => expect(strip.querySelector(`img[src="https://img.test/g${id}.jpg"]`)).toBeNull())
  })

  // "next" goes toward the end of a strip that reads in the theme's direction: right in one, left in the other
  it.each([
    ['left to right', false, 1],
    ['right to left', true, -1]
  ])('the arrows scroll the strip the right way, reading %s, and their chevrons point the same way', async (_, rtl, sign) => {
    const scrollBy = vi.fn()
    HTMLElement.prototype.scrollBy = scrollBy
    renderWithProviders(<MenuGallery store={5} />, { theme: Object.assign(withLanding({}), { rtl }) })
    const next = await screen.findByRole('button', { name: 'Next photos' })
    await waitFor(() => expect(next).not.toBeDisabled())
    fireEvent.click(next)
    expect(scrollBy.mock.calls[0][0].left).toBe(sign * 80)
    expect(next.querySelector('svg').getAttribute('class')).toContain(rtl ? 'chevron-left' : 'chevron-right')
  })
})

describe('MenuHero', () => {
  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = { order_types_allowed: { value: '1|2' } }
    order.changeType.mockClear()
  })

  const services = (delivery, pickup, eatin) => [{ id: 1, delivery, pickup, eatin, enabled: true }]

  it('the name, the kind of food from the categories, the address and the board of dishes with their price', async () => {
    setup()
    renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    expect(await screen.findByRole('heading', { level: 1, name: business.name })).toBeInTheDocument()
    expect(await screen.findByText('Donburi and Sides')).toBeInTheDocument()
    expect(screen.getByText(business.address)).toBeInTheDocument()
    const board = await screen.findByRole('list', { name: 'Dishes from the menu' })
    // a lead dish and five more, each with its price
    expect(within(board).getAllByRole('listitem').length).toBeGreaterThanOrEqual(3)
    expect(within(board).getAllByText(/^\$\d/).length).toBeGreaterThanOrEqual(3)
    expect(document.getElementById('landing-hero')).not.toBeNull()
  })

  it('offers only the ways the store has, with aria-pressed, and starts the order with the chosen one', async () => {
    setup({ menus: services(true, true, false) })
    renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    const group = await screen.findByRole('group', { name: 'How do you want your order?' })
    const [delivery, pickup] = within(group).getAllByRole('button')
    expect(within(group).getAllByRole('button')).toHaveLength(2)
    expect(delivery).toHaveAttribute('aria-pressed', 'true')
    const start = screen.getByRole('link', { name: 'Start your order' })
    expect(start).toHaveAttribute('href', '/order?order_type=1')
    fireEvent.click(pickup)
    expect(pickup).toHaveAttribute('aria-pressed', 'true')
    expect(delivery).toHaveAttribute('aria-pressed', 'false')
    expect(start).toHaveAttribute('href', '/order?order_type=2')
    expect(screen.getByText(/pick it up at the store/)).toBeInTheDocument()
    fireEvent.click(start)
    expect(order.changeType).toHaveBeenCalledWith(2)
  })

  it('does not set a type the project does not allow, and a modified click is the browser\'s', async () => {
    setup({ menus: services(false, false, true) })
    renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    const start = await screen.findByRole('link', { name: 'Start your order' })
    // one way: no choice to make, its help names it
    expect(screen.queryByRole('group', { name: 'How do you want your order?' })).toBeNull()
    expect(start).toHaveAttribute('href', '/order?order_type=3')
    fireEvent.click(start)
    expect(order.changeType).not.toHaveBeenCalled()
    let left
    document.addEventListener('click', (event) => { left = !event.defaultPrevented; event.preventDefault() }, { once: true })
    fireEvent.click(start, { ctrlKey: true })
    expect(left).toBe(true)
  })

  it('`header_photo` paints the photo in a block of its own and not the board', async () => {
    setup()
    const { container } = renderWithProviders(<MenuHero store={5} />, { theme: withLanding({ menu_hero_media: 'header_photo' }) })
    await screen.findByRole('heading', { level: 1 })
    const media = container.querySelector('[data-landing-hero-media="photo"]')
    expect(media).not.toBeNull()
    expect(media.textContent).toBe('')
    expect(media.querySelector('img')).toHaveAttribute('src', business.header)
    expect(screen.queryByRole('list', { name: 'Dishes from the menu' })).toBeNull()
  })

  it('a header photo that does not load closes the hero up: no empty column', async () => {
    setup()
    const { container } = renderWithProviders(<MenuHero store={5} />, { theme: withLanding({ menu_hero_media: 'header_photo' }) })
    await waitFor(() => expect(container.querySelector('[data-landing-hero-media="photo"]')).not.toBeNull())
    fireEvent.error(container.querySelector('[data-landing-hero-media="photo"] img'))
    expect(container.querySelector('[data-landing-hero-media]')).toBeNull()
  })

  it('a dish of the board that does not load leaves it; with fewer than three left the header photo takes its place', async () => {
    setup()
    const { container } = renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    const board = await screen.findByRole('list', { name: 'Dishes from the menu' })
    const tiles = within(board).getAllByRole('listitem')
    expect(tiles).toHaveLength(6)
    // the first three load at once, the others as they come near
    expect(tiles.map((tile) => tile.querySelector('img').getAttribute('loading'))).toEqual(['eager', 'eager', 'eager', 'lazy', 'lazy', 'lazy'])
    fireEvent.error(tiles[0].querySelector('img'))
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Dishes from the menu' })).getAllByRole('listitem')).toHaveLength(6))
    Array.from(container.querySelectorAll('[aria-label="Dishes from the menu"] img')).forEach((image) => fireEvent.error(image))
    Array.from(container.querySelectorAll('[aria-label="Dishes from the menu"] img')).forEach((image) => fireEvent.error(image))
    await waitFor(() => expect(container.querySelector('[data-landing-hero-media="photo"]')).not.toBeNull())
    expect(screen.queryByRole('list', { name: 'Dishes from the menu' })).toBeNull()
  })

  it('paints no line of details when it has none (no address, no reviews)', async () => {
    setup({ business: { ...business, address: '', reviews: { total: 0, reviews_count: 0 } } })
    const { container } = renderWithProviders(<MenuHero store={5} />, { theme: withLanding({ menu_hero_media: 'header_photo' }) })
    await screen.findByRole('heading', { level: 1 })
    expect(container.querySelectorAll('ul')).toHaveLength(0)
  })

  it('without dishes with a photo the board gives way to the header photo', async () => {
    setup({ products: products.map((product) => ({ ...product, images: null })) })
    const { container } = renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    await waitFor(() => expect(container.querySelector('[data-landing-hero-media="photo"]')).not.toBeNull())
    expect(screen.queryByRole('list', { name: 'Dishes from the menu' })).toBeNull()
  })

  const franchiseTheme = () => themeWithValues((values) => {
    values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7 }
    values.components.landing.base.menu_hero_media = 'header_photo'
    return values
  })

  it('a franchise asks for a location when it has stores, and opens its own list', async () => {
    global.fetch = franchiseFetch()
    renderWithProviders(<MenuHero store={5} franchise />, { theme: franchiseTheme() })
    expect(await screen.findByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '/order')
    expect(await screen.findByRole('link', { name: 'Choose your location' })).toHaveAttribute('href', '#landing-locations')
    expect(screen.queryByRole('group', { name: 'How do you want your order?' })).toBeNull()
  })

  it('a franchise with no stores offers no location to choose', async () => {
    global.fetch = franchiseFetch({ stores: [], business: { ...business, reviews: { total: 0, reviews_count: 0 } } })
    const { container } = renderWithProviders(<MenuHero store={5} franchise />, { theme: franchiseTheme() })
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Choose your location' })).toBeNull())
    expect(container.querySelectorAll('ul')).toHaveLength(0)
  })

  it('shows its error with a retry while the store cannot be read', async () => {
    setup({ business: new Error('boom') })
    renderWithProviders(<MenuHero store={5} />, { theme: withLanding({}) })
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this restaurant.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})

describe('the header and the footer of the page', () => {
  const oneStore = () => themeWithValues((values) => {
    values.site = { ...values.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita' }
  })
  const Part = ({ name, design = menuDesign.single_store }) => {
    const Section = design[name]
    return <Section />
  }

  beforeEach(() => {
    resetStoreLandingCache()
    configState.configs = {}
  })

  it('the header: the logo on its plate with the name beside it, the links of the sections painted, the state and "Start your order"', async () => {
    // the store opens 07:00 – 21:00 in its zone: at noon there (18:00 UTC) the header says it is open, whatever the hour of the run
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-24T18:00:00Z'))
    onTestFinished(() => vi.useRealTimers())
    setup()
    renderWithProviders(<Part name='Header' />, { theme: oneStore() })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Menu', 'Meal deals', 'Photos', 'Visit']))
    // the menu and the deals are sections of this page: their links go there, not to the app
    expect(within(nav).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '#landing-featured')
    expect(within(nav).getByRole('link', { name: 'Meal deals' })).toHaveAttribute('href', '#landing-deals')
    const header = screen.getByRole('banner')
    expect(within(header).getByRole('img', { name: business.name })).toHaveAttribute('src', business.logo)
    expect(within(header).getByText(business.name)).toBeInTheDocument()
    expect(within(header).getByText(/^Open now until/)).toBeInTheDocument()
    expect(within(header).getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '/order')
  })

  it('the header keeps the app\'s menu as its link when the page paints no menu of its own', async () => {
    setup({ products: [], categories: [] })
    renderWithProviders(<Part name='Header' />, { theme: oneStore() })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getByRole('link', { name: 'Menu' })).toHaveAttribute('href', '/order'))
    expect(within(nav).queryByRole('link', { name: 'Meal deals' })).toBeNull()
  })

  it('the franchise header has its brand\'s name and a link to its locations, and no state of one store', async () => {
    global.fetch = franchiseFetch()
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, name: 'Lupita Group' }
    })
    renderWithProviders(<Part name='Header' design={menuDesign.franchise} />, { theme })
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    await waitFor(() => expect(within(nav).getByRole('link', { name: 'Our locations' })).toHaveAttribute('href', '#landing-locations'))
    expect(screen.getByRole('banner')).not.toHaveTextContent(/Open now|Closed/)
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Start your order' })).toBeInTheDocument()
  })

  it('the footer: the brand and what it cooks, the ways to order, the hours in the store\'s zone, the address and the phone', async () => {
    setup()
    renderWithProviders(<Part name='Footer' />, { theme: oneStore() })
    const footer = await screen.findByRole('contentinfo')
    expect(within(footer).getByText(business.name)).toBeInTheDocument()
    expect(await within(footer).findByText('Donburi and Sides')).toBeInTheDocument()
    const order = within(footer).getByRole('heading', { level: 2, name: 'Order' }).parentElement
    await waitFor(() => expect(within(order).getAllByRole('link').map((link) => link.textContent)).toEqual(['Delivery', 'Pickup', 'Meal deals', 'Full menu']))
    expect(within(order).getByRole('link', { name: 'Delivery' })).toHaveAttribute('href', '/order?order_type=1')
    expect(within(order).getByRole('link', { name: 'Pickup' })).toHaveAttribute('href', '/order?order_type=2')
    expect(within(order).getByRole('link', { name: 'Full menu' })).toHaveAttribute('href', '/order')
    expect(within(footer).getByRole('link', { name: 'Start your order' })).toHaveAttribute('href', '/order')
    // every day has the same hours: one row, in the store's zone
    expect(within(footer).getByRole('heading', { level: 2, name: 'Opening hours' })).toBeInTheDocument()
    expect(within(footer).getByText('Every day')).toBeInTheDocument()
    expect(within(footer).getByText('07:00 – 21:00')).toBeInTheDocument()
    expect(within(footer).getByText('Hours are in the restaurant’s local time.')).toBeInTheDocument()
    expect(within(footer).getByRole('heading', { level: 2, name: 'Find us' })).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: business.address })).toBeInTheDocument()
    expect(within(footer).getByRole('link', { name: business.phone })).toHaveAttribute('href', 'tel:2815550142')
  })

  it('the franchise footer lists its locations in the place of the hours and the address', async () => {
    global.fetch = franchiseFetch()
    const theme = themeWithValues((values) => {
      values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, name: 'Lupita Group' }
    })
    renderWithProviders(<Part name='Footer' design={menuDesign.franchise} />, { theme })
    const footer = await screen.findByRole('contentinfo')
    expect(await within(footer).findByRole('heading', { level: 2, name: 'Our locations' })).toBeInTheDocument()
    expect(within(footer).getByText('Downtown')).toBeInTheDocument()
    expect(within(footer).queryByRole('heading', { name: 'Opening hours' })).toBeNull()
    expect(within(footer).queryByRole('heading', { name: 'Find us' })).toBeNull()
    expect(within(footer).getByRole('link', { name: 'Start your order' })).toBeInTheDocument()
  })
})
