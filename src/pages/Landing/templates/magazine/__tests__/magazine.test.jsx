import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { cssFor, themeWithValues } from '../../../../../ui/src/styles/__tests__/themeTestUtils'
import { resetStoreLandingCache } from '../../../useStoreLanding'
import { business, landingFetch } from '../../../__tests__/landingFixtures'

vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../../__tests__/landingFixtures')
  return { useApi: () => [api] }
})
const configState = vi.hoisted(() => ({ configs: {} }))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))

const { default: magazine } = await import('../index')
const { MagazineMenu } = await import('../Menu')

// A store like Demo Kitchen: names with their native part, a list of favorites that opens with a side, no about
const named = { ...business, name: 'Demo Kitchen 一鍋', about: null, description: null, logo: null, gallery: [], schedule: Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 12, minute: 0 }, close: { hour: 23, minute: 59 } }] })) }
const product = (id, name, price, categoryId, extra = {}) => ({ id, name, price, featured: false, images: `https://img.test/${id}.jpg`, slug: `p${id}`, category_id: categoryId, description: `Description of ${name} that is long enough to be told.`, ...extra })
const products = [
  product(1, 'Salt & Pepper Corn 椒鹽粟米', 2.33, 2, { featured: true }),
  product(2, 'Prawn Katsu with Udon 吉列蝦野菜烏冬', 8.88, 3, { featured: true }),
  product(3, 'Crispy Chicken Wings 脆香雞翅', 2.97, 2, { featured: true }),
  product(4, 'Teriyaki Eggplant 照燒茄子', 2.88, 2, { featured: true }),
  product(5, 'Beef Donburi 牛丼', 8.88, 4),
  product(6, 'Chicken Donburi 雞丼', 8.28, 4),
  product(7, 'Coke 可樂', 1.5, 5)
]
const categories = [
  { id: 2, name: 'SIDE DISHES 小吃', rank: 1, enabled: true }, { id: 3, name: 'UDON & NOODLES 烏冬 & 面', rank: 2, enabled: true },
  { id: 4, name: 'DONBURI 丼飯', rank: 3, enabled: true }, { id: 5, name: 'DRINKS 飲料', rank: 4, enabled: true }
]

const fullWebsite = (values = () => {}) => themeWithValues((draft) => {
  draft.site = { ...draft.site, experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita' }
  draft.components.landing.base.template = 'magazine'
  values(draft)
  return draft
})

const render = (Part, theme = fullWebsite()) => renderWithProviders(<Part />, { theme })

// the public reads of the store, with its categories, which the shared fixtures do not answer
const storeFetch = (overrides = {}) => {
  const answers = landingFetch({ business: named, products, ...overrides })
  return vi.fn(async (url) => (String(url).split('?')[0].endsWith('/categories')
    ? { ok: true, status: 200, json: async () => ({ error: false, result: categories }) }
    : answers(url)))
}

beforeEach(() => {
  resetStoreLandingCache()
  configState.configs = {}
  global.fetch = storeFetch()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-23T20:00:00Z'))
})
afterEach(() => vi.useRealTimers())

describe('the magazine maps', () => {
  it('has the sections the design paints and its chrome, for one store and for a franchise', () => {
    expect(Object.keys(magazine.single_store).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'faq', 'featured', 'gallery', 'hero', 'menu', 'reviews', 'visit'])
    expect(Object.keys(magazine.franchise).sort()).toEqual(['Footer', 'Header', 'OrderBar', 'about', 'faq', 'featured', 'gallery', 'hero', 'locations', 'menu', 'reviews'])
  })
})

describe('hero', () => {
  it('the name across the page as the only h1, its native part a horizontal line of its own, with no language claimed for Han alone', async () => {
    render(magazine.single_store.hero)
    const title = await screen.findByRole('heading', { level: 1 })
    expect(title).toHaveTextContent('Demo Kitchen 一鍋')
    const native = title.querySelector('span')
    expect(native).toHaveTextContent('一鍋')
    expect(native).not.toHaveAttribute('lang')
    // the name is fitted with CSS variables from its characters: the browser measures nothing
    expect(title.getAttribute('style')).toMatch(/--k-wide: [\d.]+; --k-narrow: [\d.]+/)
    expect(title.querySelectorAll('br').length).toBeGreaterThan(0)
  })

  it('announces four dishes, the first a main dish, numbered 01 to 04 when the page has the features', async () => {
    render(magazine.single_store.hero)
    const list = await screen.findByRole('list', { name: 'Featured dishes' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(4)
    // Salt & Pepper Corn is the list's first, a side: the lead is a main dish
    expect(items[0]).toHaveTextContent('Prawn Katsu with Udon')
    expect(items[0]).toHaveTextContent('01')
    expect(items[0]).toHaveTextContent('$8.88')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '#landing-feature-1')
    expect(items[3]).toHaveTextContent('04')
  })

  it('the strip of dish names pauses with its icon button (also with the keyboard) and is a copy for assistive technology', async () => {
    render(magazine.single_store.hero)
    const strip = await screen.findByLabelText('Dishes on the menu')
    await waitFor(() => expect(strip.querySelectorAll('li').length).toBeGreaterThanOrEqual(8))
    expect(strip.querySelectorAll('ul[aria-hidden="true"]')).toHaveLength(1)
    const pause = within(strip).getByRole('button', { name: 'Pause the moving dish names' })
    expect(pause).toHaveAttribute('aria-pressed', 'false')
    // an icon alone (the base Icon, hidden from assistive technology): pause while it moves, play while it is stopped
    const glyph = () => pause.querySelector('svg')
    expect(pause).toHaveTextContent('')
    expect(glyph()).toHaveAttribute('aria-hidden', 'true')
    const whileMoving = glyph().innerHTML
    fireEvent.click(pause)
    // the name stays; the state is `aria-pressed`
    expect(pause).toHaveAttribute('aria-pressed', 'true')
    expect(strip).toHaveAttribute('data-paused', 'true')
    expect(glyph().innerHTML).not.toBe(whileMoving)
    fireEvent.click(pause)
    expect(pause).toHaveAttribute('aria-pressed', 'false')
    expect(strip).toHaveAttribute('data-paused', 'false')
    expect(glyph().innerHTML).toBe(whileMoving)
  })

  it('without `magazine_dish_ticker` there is no strip', async () => {
    render(magazine.single_store.hero, fullWebsite((draft) => { draft.components.landing.base.magazine_dish_ticker = false }))
    await screen.findByRole('heading', { level: 1 })
    await screen.findByRole('list', { name: 'Featured dishes' })
    expect(screen.queryByLabelText('Dishes on the menu')).toBeNull()
  })

  it('the state of the store in its own time and "Order now" to the menu', async () => {
    render(magazine.single_store.hero)
    expect(await screen.findByText('Open now')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/order')
  })
})

describe('hero details', () => {
  it('the sentence under the name is the description when it reads as one, cut at a word; a notice is not shown', async () => {
    global.fetch = storeFetch({ business: { ...named, description: '**Long delivery times may cause the ramen to soften' }, products })
    const { unmount } = render(magazine.single_store.hero)
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(screen.getByText(/^Udon & noodles and donburi\.$/)).toBeInTheDocument())
    expect(screen.queryByText(/Long delivery/)).toBeNull()
    unmount()
    resetStoreLandingCache()
    const long = `${'Charcoal grilled skewers and noodles served all day. '.repeat(6)}`.trim()
    global.fetch = storeFetch({ business: { ...named, description: long }, products })
    render(magazine.single_store.hero)
    const deck = await screen.findByText(/^Charcoal grilled skewers/)
    expect(deck.textContent.length).toBeLessThanOrEqual(161)
    expect(deck.textContent).toMatch(/…$/)
  })

  it('a dish without a price shows none, never 0.00', async () => {
    global.fetch = storeFetch({ business: named, products: products.map((item) => (item.id === 2 ? { ...item, price: 0 } : item)) })
    render(magazine.single_store.hero)
    const list = await screen.findByRole('list', { name: 'Featured dishes' })
    expect(list).not.toHaveTextContent('0.00')
  })

  it('the strip has no control when the theme turns motion off', async () => {
    render(magazine.single_store.hero, fullWebsite((draft) => { draft.tokens.motion_style.enabled = false }))
    const strip = await screen.findByLabelText('Dishes on the menu')
    expect(within(strip).queryByRole('button')).toBeNull()
  })
})

describe('reviews', () => {
  it('the count reads in the singular and the plural', async () => {
    global.fetch = storeFetch({ business: { ...named, reviews: { total: 4.8, reviews_count: 1, reviews: [] } }, products })
    const { unmount } = render(magazine.single_store.reviews)
    expect(await screen.findByText(/from 1 review$/)).toBeInTheDocument()
    unmount()
    resetStoreLandingCache()
    global.fetch = storeFetch({ business: { ...named, reviews: { total: 4.8, reviews_count: 212, reviews: [] } }, products })
    render(magazine.single_store.reviews)
    expect(await screen.findByText(/from 212 reviews$/)).toBeInTheDocument()
  })
})

describe('reviews and the theme', () => {
  it('hiding the customer comments leaves the rating and the count, no quote', async () => {
    global.fetch = storeFetch({ business: { ...named, reviews: { total: 4.8, reviews_count: 3, reviews: [] } }, products, reviews: [{ id: 1, quality: 5, delivery: 5, service: 5, package: 5, comment: 'Lovely', created_at: '2026-11-01 10:00:00', user: null }] })
    render(magazine.single_store.reviews, fullWebsite((draft) => { draft.visibility['business.reviews.customer_comments'] = false }))
    expect(await screen.findByText(/from 3 reviews$/)).toBeInTheDocument()
    expect(screen.queryByText('Lovely')).toBeNull()
  })
})

describe('featured', () => {
  it('four features with the real description, the price and "Order this" to the menu, the lead first', async () => {
    render(magazine.single_store.featured)
    const features = await screen.findAllByRole('article')
    expect(features).toHaveLength(4)
    expect(within(features[0]).getByRole('heading', { level: 3 })).toHaveTextContent('Prawn Katsu with Udon')
    expect(features[0]).toHaveTextContent('吉列蝦野菜烏冬')
    expect(features[0]).toHaveTextContent('Description of Prawn Katsu')
    expect(features[0]).toHaveTextContent('$8.88')
    features.forEach((feature) => expect(within(feature).getByRole('link', { name: /^Order this/ })).toHaveAttribute('href', '/order'))
    expect(features[2].getAttribute('id')).toBe('landing-feature-3')
  })
})

describe('menu', () => {
  it('the card: each food section with its name, its native part, "from" its lowest price and its dishes; drinks are not food', async () => {
    render(magazine.single_store.menu)
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(3)
    const donburi = items.find((item) => /Donburi/.test(item.textContent))
    expect(donburi).toHaveTextContent('丼飯')
    expect(donburi).toHaveTextContent('from $8.28')
    expect(donburi).toHaveTextContent('2 dishes: Beef Donburi and Chicken Donburi.')
    expect(donburi.querySelector('a')).toHaveAttribute('href', '/order')
    expect(screen.queryByText(/Drinks/i)).toBeNull()
  })

  it('`showPrice` false leaves out the "from" price and its dotted leader; the sections and their dishes stay', async () => {
    renderWithProviders(<MagazineMenu store='casa-lupita' showPrice={false} />, { theme: fullWebsite() })
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(3)
    const donburi = items.find((item) => /Donburi/.test(item.textContent))
    expect(donburi).toHaveTextContent('2 dishes: Beef Donburi and Chicken Donburi.')
    items.forEach((item) => {
      expect(item.textContent).not.toMatch(/from|\$/)
      expect(item.querySelector('[aria-hidden="true"]')).toBeNull()
    })
  })
})

describe('about', () => {
  it('without an about it is written from the facts: dishes, sections, hours, ways to order', async () => {
    render(magazine.single_store.about)
    const text = await screen.findByText(/dishes across 3 sections of the menu/)
    expect(text.textContent).toMatch(/^6 dishes across 3 sections of the menu, served every day from 12:00 until 23:59/)
  })

  it('a count of one reads in the singular', async () => {
    global.fetch = storeFetch({ products: [product(1, 'Beef Donburi 牛丼', 8.88, 4, { featured: true })] })
    render(magazine.single_store.about)
    expect(await screen.findByText(/^1 dish across 1 section of the menu/)).toBeInTheDocument()
  })

  it('with an about its first sentence is set large and the rest follows', async () => {
    global.fetch = storeFetch({ business: { ...named, about: 'We cook over charcoal. Everything is made to order.' }, products })
    render(magazine.single_store.about)
    expect(await screen.findByText('We cook over charcoal.')).toBeInTheDocument()
    expect(screen.getByText('Everything is made to order.')).toBeInTheDocument()
  })
})

describe('gallery', () => {
  const photos = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1, file: `https://img.test/g${index + 1}.jpg` }))

  it('a single photo has the whole row, with no empty column beside it', async () => {
    global.fetch = storeFetch({ business: { ...named, gallery: photos(1) } })
    const { container } = render(magazine.single_store.gallery)
    await screen.findByRole('heading', { name: 'From the kitchen' })
    expect(container.querySelector('[data-count]')).toHaveAttribute('data-count', '1')
    expect(container.querySelectorAll('figure')).toHaveLength(1)
  })

  it('the last photo of a short row takes what is left, whatever the count', async () => {
    global.fetch = storeFetch({ business: { ...named, logo: 'https://img.test/logo.png', gallery: photos(6) } })
    const { container } = render(magazine.single_store.gallery)
    await screen.findByRole('heading', { name: 'From the kitchen' })
    const figures = container.querySelectorAll('figure')
    // six photos: one lead and five in three columns, so the last one spans two
    expect(figures).toHaveLength(6)
    expect(figures[5].getAttribute('style')).toMatch(/--span-wide: 2/)
  })
})

describe('gallery: photos hidden by the API', () => {
  const photos = (count, hidden) => Array.from({ length: count }, (_, index) => ({ id: index + 1, file: `https://img.test/g${index + 1}.jpg`, site_hidden: hidden.includes(index + 1) }))

  it('one photo left of one has the whole row', async () => {
    global.fetch = storeFetch({ business: { ...named, gallery: photos(1, []) } })
    const { container } = render(magazine.single_store.gallery)
    await screen.findByRole('heading', { name: 'From the kitchen' })
    expect(container.querySelectorAll('figure')).toHaveLength(1)
    expect(container.querySelector('[data-count]')).toHaveAttribute('data-count', '1')
  })

  it('3 of 5 hidden: the grid closes on the 2 that are left, and the hidden ones are not in the page', async () => {
    global.fetch = storeFetch({ business: { ...named, gallery: photos(5, [1, 2, 4]) } })
    const { container } = render(magazine.single_store.gallery)
    await screen.findByRole('heading', { name: 'From the kitchen' })
    expect(container.querySelectorAll('figure')).toHaveLength(2)
    expect(container.querySelector('[data-count]')).toHaveAttribute('data-count', '2')
    ;[1, 2, 4].forEach((id) => expect(container.querySelector(`img[src="https://img.test/g${id}.jpg"]`)).toBeNull())
  })

  it('every photo hidden: no section', async () => {
    global.fetch = storeFetch({ business: { ...named, gallery: photos(3, [1, 2, 3]) } })
    const { container } = render(magazine.single_store.gallery)
    await waitFor(() => expect(container.querySelector('[aria-busy]')).toBeNull())
    expect(container.querySelector('figure')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'From the kitchen' })).toBeNull()
  })
})

describe('footer', () => {
  it('the name, the hours in one line when it is every day, the address and the way to order', async () => {
    render(magazine.single_store.Footer)
    expect(await screen.findByText('Hours')).toBeInTheDocument()
    expect(screen.getByText(/Every day/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Order online' })).toHaveAttribute('href', '/order')
    expect(screen.getAllByText('Demo Kitchen').length).toBeGreaterThan(0)
  })

  it('the name large with its native suffix small beside it, on the same line; "Get directions" in sentence case', async () => {
    render(magazine.single_store.Footer)
    const native = await screen.findByText('一鍋')
    // the suffix is inside the name's own paragraph, after the Latin part, not a block under it
    expect(native.parentElement).toHaveTextContent('Demo Kitchen 一鍋')
    expect(native.parentElement.tagName).toBe('P')
    expect(cssFor(native).replace(/\s+/g, '')).toContain('display:inline-block')
    expect(cssFor(native).replace(/\s+/g, '')).toContain('font-size:0.3em')
    expect(screen.getByRole('link', { name: 'Get directions' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Get Directions' })).toBeNull()
  })
})
