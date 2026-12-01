import { readFileSync } from 'node:fs'
import { resolve as resolveTheme } from '@orderingco/ordering-theme-engine'
import { expect, test } from '../../lib/fixtures.js'
import { disableMotion } from '../lib/capture.js'
import { APP_ORIGIN } from '../lib/server.cjs'
import { setSharedReadLimit } from '../lib/fixtures.js'
import { assertNoUnknownRequests } from '../lib/network.js'

// the wallet page (`/wallets`) and the offers page (`/promotions`) in both of their designs, in the browser,
// at 390 (project mobile-chromium) and 1440 (desktop-chromium), in three themes, right to left and with text 40 % longer.
//   wallets:    classic (tabs) and single_page (the default, all in one page)   components.wallets.base.template
//   promotions: classic (offer cards) and coupon (the default)                  components.promotions.base.template
//
// Safety. Nothing here reaches a real server. The app boots on the docs fixture `wallets` (a synthetic signed-in customer)
// behind the docs network guard: every request the page makes is answered by a fixture or blocked, and each test ends by
// checking that the guard blocked nothing. The wallets, their movements, the gift cards, the offers and the cart are a small
// simulated backend (`WalletBook`, `OfferBook`) that answers in front of the guard; every write the page makes (redeem, send,
// add and remove an offer) lands in its log and nowhere else, and any other write is aborted and fails the test.
// Set E2E_SHOTS_DIR to keep a screenshot of each layout check there (nothing is saved otherwise).
const API = 'https://api.docs.invalid'
const USER = 9301
const SHOTS = process.env.E2E_SHOTS_DIR
const WALLETS = ['single_page', 'classic']
const PROMOTIONS = ['coupon', 'classic']

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
// The defaults, a dark theme with square corners (grill) and a strong brand with pill shapes (cafe): the colors and shapes
// of src/ui/src/design-system/preview/themes.js, resolved by the engine as the API serves a saved theme.
const SCHEMA = JSON.parse(readFileSync(new URL('../../../product.schema.json', import.meta.url), 'utf8'))
const FIELD_BORDER = { width: '{border.thin}', color: '{color.border_strong}', style: 'solid' }
const THEMES = {
  defaults: {},
  grill: {
    tokens: {
      font: { heading: 'archivo', body: 'inter' },
      color: {
        background: '#1B1513',
        surface: '#261E1B',
        surface_alt: '#322824',
        text: '#F4ECE6',
        text_muted: '#BFAFA6',
        text_disabled: '#7A6C65',
        border: '#3E332E',
        border_strong: '#8F7F77',
        primary: '#F0B429',
        on_primary: '#1B1513',
        secondary: '#C7372F',
        on_secondary: '#FFFFFF',
        overlay: 'rgba(0,0,0,0.65)',
        on_overlay: '#FFFFFF',
        inverse_surface: '#F4ECE6',
        on_inverse: '#1B1513',
        success: '#3FB56B',
        on_success: '#0E1A12',
        warning: '#F59E0B',
        on_warning: '#1B1513',
        danger: '#E5484D',
        on_danger: '#1B1513',
        info: '#4C9AFF',
        on_info: '#0B1420',
        disabled: '#4A3F3A',
        rating: '#F0B429',
        favorite: '#FF5C6C'
      },
      border_style: { radius: 'none', width: 'thin', style: 'solid' },
      focus_ring: { width: 'thick', offset: 'xxs', color: 'primary' }
    },
    components: {
      button: { base: { radius: 0, icon_gap: 10 }, sizes: { md: { height: 46, padding_x: 22, icon_size: 20 } } },
      modal: { base: { radius: 0 } },
      input: { base: { radius: 0, border: FIELD_BORDER } }
    }
  },
  cafe: {
    tokens: {
      font: { heading: 'playfair_display', body: 'lato' },
      color: {
        background: '#F3F6F4',
        surface: '#FFFFFF',
        surface_alt: '#E7EEEA',
        text: '#18241F',
        text_muted: '#4F5F58',
        text_disabled: '#9AA8A1',
        border: '#D3DDD8',
        border_strong: '#6F827A',
        primary: '#1F5C4A',
        on_primary: '#FFFFFF',
        secondary: '#F2D27A',
        on_secondary: '#2A2208',
        overlay: 'rgba(24,36,31,0.5)',
        on_overlay: '#FFFFFF',
        inverse_surface: '#18241F',
        on_inverse: '#F3F6F4',
        success: '#1E7A46',
        on_success: '#FFFFFF',
        warning: '#F2B630',
        on_warning: '#1E1600',
        danger: '#B3261E',
        on_danger: '#FFFFFF',
        info: '#2B5FA8',
        on_info: '#FFFFFF',
        disabled: '#C9D3CE',
        rating: '#D99A00',
        favorite: '#C8364B'
      },
      border_style: { radius: 'full', width: 'thin', style: 'solid' },
      focus_ring: { width: 'thick', offset: 'xs', color: 'primary' }
    },
    components: {
      button: { base: { radius: 9999, icon_gap: 6 }, sizes: { md: { height: 52, padding_x: 28, icon_size: 22 } } },
      modal: { base: { radius: 24 } },
      input: { base: { radius: 9999, border: FIELD_BORDER } }
    }
  }
}
const THEME_IDS = Object.keys(THEMES)

const themeEnvelope = (themeId, { wallets, promotions, visibility }) => {
  const input = structuredClone(THEMES[themeId])
  input.components ||= {}
  if (wallets) input.components.wallets = { base: { template: wallets } }
  if (promotions) input.components.promotions = { base: { template: promotions } }
  const values = resolveTheme(SCHEMA, input)
  // what the store shows or hides (`visibility`, by key)
  if (visibility) values.visibility = { ...values.visibility, ...visibility }
  return { version: 2, values }
}

// ── the wallets: a simulated backend ────────────────────────────────────────────────────────────────────────────────
const DAY = 24 * 60 * 60 * 1000
const movementOf = (id, daysAgo, amount, description) => ({
  id,
  description,
  amount,
  created_at: new Date(Date.UTC(2026, 7, 9, 12) - daysAgo * DAY).toISOString()
})
// 25 cash movements, newest first, over four months (the page shows 10, then 10 and 5 more)
const cashMovements = (count) => Array.from({ length: count }, (_, index) => movementOf(
  9900 - index,
  index * 4,
  index % 3 === 1 ? -(4 + index) : 10 + index,
  index === 4 ? '' : `Cash movement ${index + 1}`
))
const giftCardOf = (id, status, price) => ({
  id,
  status,
  created_at: '2026-08-01T12:00:00Z',
  order_product: { price, name: `Synthetic gift card ${price}` }
})

const REDEEM = { code: 'GIFT-7Q4M-2KXD', password: 'feliz2026', amount: 30 }

class WalletBook {
  constructor ({ cash = 25, points = 3, bought = 3, wallets = 'both', amounts = true } = {}) {
    this.wallets = [
      ...(wallets === 'none' ? [] : [{ id: 9701, type: 'cash', balance: 125 }]),
      ...(wallets === 'both' ? [{ id: 9702, type: 'credit_point', balance: 420, redemption_rate: 100 }] : [])
    ]
    this.events = {
      9701: cashMovements(cash),
      9702: Array.from({ length: points }, (_, index) => movementOf(9800 - index, index * 9, index % 2 ? -15 : 40, `Points movement ${index + 1}`))
    }
    this.cards = [
      giftCardOf(9601, 'pending', 25),
      giftCardOf(9602, 'sent', 50),
      giftCardOf(9603, 'activated', 25),
      ...Array.from({ length: Math.max(bought - 3, 0) }, (_, index) => giftCardOf(9604 + index, 'activated', 25))
    ].slice(0, bought)
    this.products = amounts
      ? [25, 50, 100].map((price, index) => ({ id: 9501 + index, name: `Synthetic gift card ${price}`, price, type: 'gift_card' }))
      : []
    this.writes = []
    this.reads = []
    this.refuse = null
  }

  get cash () { return this.wallets.find((wallet) => wallet.type === 'cash') }
}

// ── the offers: a simulated backend ─────────────────────────────────────────────────────────────────────────────────
const ADDRESS = { id: 9401, address: '100 Synthetic Market Street, Test City, TX 78701', zipcode: '78701', country_code: 'US', location: { lat: 30.2672, lng: -97.7431 } }
const KITCHEN = { id: 8101, name: 'Synthetic Kitchen', slug: 'synthetic-kitchen', logo: '' }
const BAKERY = { id: 8102, name: 'Fixture Bakery', slug: 'fixture-bakery', logo: '' }
const GRILL = { id: 8103, name: 'Docs Grill', slug: 'docs-grill', logo: '' }
const offerOf = (id, name, extra = {}) => ({
  id,
  name,
  description: `${name}, a synthetic offer.`,
  start: '2026-08-01 00:00:00',
  end: '2026-08-31 23:59:59',
  image: '',
  type: 2,
  coupon: `CODE${id}`,
  rate_type: 1,
  rate: 15,
  target: 1,
  auto: false,
  minimum: 0,
  max_discount: 0,
  stackable: false,
  businesses: [KITCHEN],
  ...extra
})
const SUMMER = offerOf(8401, 'Synthetic Summer Savings', { coupon: 'SYNTHETIC20', rate: 20, minimum: 25, max_discount: 15, limit_per_user: 1, businesses: [KITCHEN, BAKERY] })
const DELIVERY = offerOf(8402, 'Fixture Delivery Credit', { type: 1, coupon: '', rate_type: 2, rate: 5, target: 2, auto: true, end: '2026-09-15 23:59:59' })
const MORNING = offerOf(8403, 'Bakery Morning Deal', { coupon: 'BAKE10', rate: 10, minimum: 10, end: '2026-08-14 23:59:59', businesses: [BAKERY] })
const FREESHIP = offerOf(8404, 'Free Delivery Weekend', { coupon: 'FREESHIP', rate: 100, target: 2, end: '2026-08-12 23:59:59' })
const BIG = offerOf(8405, 'Big Spender Reward', { coupon: 'BIG50', rate: 50, minimum: 100, max_discount: 40 })
// $ 5 off the order with a code, at the one store the cart is of: what "Replace" replaces the first code with
const FIVE = offerOf(8406, 'Five Off Your Order', { coupon: 'FIVE', rate_type: 2, rate: 5 })
const FOUR = [SUMMER, DELIVERY, MORNING, FREESHIP, BIG]
// twelve offers over five stores: the offers page with many to list
const MANY = [
  ...FOUR,
  ...[
    ['Docs Grill Lunch', GRILL, 8, '2026-08-13 12:00:00'],
    ['Weekend Brunch Treat', BAKERY, 12, '2026-08-20 12:00:00'],
    ['Late Night Bites', GRILL, 25, '2026-08-25 12:00:00'],
    ['Family Pack Special', KITCHEN, 30, '2026-09-10 12:00:00'],
    ['Loyalty Bonus Week', BAKERY, 5, '2026-08-11 12:00:00'],
    ['Student Meal Deal', GRILL, 18, '2026-09-30 12:00:00'],
    ['Fresh Start Offer', KITCHEN, 22, '2026-10-31 12:00:00']
  ].map(([name, store, rate, end], index) => offerOf(8410 + index, name, { coupon: index % 3 === 2 ? '' : `MANY${index}`, type: index % 3 === 2 ? 1 : 2, rate, end, businesses: [store] }))
]

const cartOf = (offers = []) => ({
  uuid: 'synthetic-cart-offers',
  business_id: KITCHEN.id,
  user_id: USER,
  status: 0,
  type: 1,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 1000,
  subtotal: 30,
  subtotal_with_discount: 30,
  discount: 0,
  discount_type: 2,
  discount_rate: 0,
  delivery_price_with_discount: 0,
  driver_tip: 0,
  tax: 0,
  taxes: [],
  fees: [],
  metafields: [],
  total: 30,
  balance: 30,
  offers,
  coupon: null,
  products: [{ id: 8421, code: 'DOCS-OFFERS-LINE-8421', business_id: KITCHEN.id, category_id: 8311, name: 'Synthetic Custom Bowl', price: 30, total: 30, quantity: 1, balance: 1, stock: 20, inventoried: false, images: '', valid: true, valid_menu: true, valid_quantity: true, ingredients: {}, options: {} }],
  business: { id: KITCHEN.id, slug: KITCHEN.slug, name: KITCHEN.name, vertical: 'food', tax_type: 2, delivery_time: '00:25', pickup_time: '00:15', configs: [] }
})

class OfferBook {
  constructor ({ offers = FOUR, cart = false, error = false } = {}) {
    this.offers = structuredClone(offers)
    this.error = error
    this.cart = cart ? cartOf() : null
    this.writes = []
    this.cartReads = 0
    this.refuse = null
  }

  // what the cart says of each offer (`applicable`): the ones of its store whose minimum it reaches
  answers () {
    return this.offers
      .filter((offer) => (offer.businesses || []).some((business) => business.id === this.cart.business_id))
      .map((offer) => ({ ...offer, applicable: !(Number(offer.minimum) > this.cart.subtotal) }))
  }
}

// ── the page and its network ────────────────────────────────────────────────────────────────────────────────────────
const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
const refuse = (route, ...messages) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: messages }) })
const bodyOf = (request) => {
  try { return JSON.parse(request.postData() || '{}') } catch { return {} }
}
const pageOf = (items, query) => {
  const size = Number(query.get('page_size')) || 10
  const page = Number(query.get('page')) || 1
  const total = Math.max(Math.ceil(items.length / size), 1)
  return { slice: items.slice((page - 1) * size, page * size), pagination: { current_page: page, total_pages: total, total: items.length, page_size: size, from: (page - 1) * size + 1, to: Math.min(page * size, items.length) } }
}

// Opens `route` as a signed-in customer (or a guest), with the theme and the two designs the test asks for.
const open = async ({ app, page }, route, { book = new WalletBook(), offers = new OfferBook(), themeId = 'defaults', wallets = 'single_page', promotions = 'coupon', session = true, offersModule = true, giftCards = true, visibility, rtl = false } = {}) => {
  const net = { book, offers, aborted: [], optionsWrites: [] }
  // `app.open` installs the docs guard and then navigates; the simulated API must sit in front of the guard before the first
  // request, so that navigation is held back here and made below, once it is installed
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('wallets', route, {
      authenticated: session,
      mutate: (loaded) => {
        const { configs } = loaded.firstLoad
        Object.assign(configs, {
          // the way the app formats money: `$ 1,250.00`
          format_number_currency: { key: 'format_number_currency', value: '$' },
          format_number_decimal_length: { key: 'format_number_decimal_length', value: '2' },
          format_number_decimal_separator: { key: 'format_number_decimal_separator', value: '.' },
          format_number_thousand_separator: { key: 'format_number_thousand_separator', value: ',' },
          currency_position: { key: 'currency_position', value: 'left' },
          // the date the store writes (without it the app writes `2026-08-09 07:00:00`)
          dates_general_format: { key: 'dates_general_format', value: 'MM/DD/YYYY hh:mm A' },
          advanced_offers_module: { key: 'advanced_offers_module', value: offersModule ? '1' : '0' },
          unaddressed_order_types_allowed: { key: 'unaddressed_order_types_allowed', value: '1|2' },
          platform_store_giftcard_enabled: { key: 'platform_store_giftcard_enabled', value: giftCards ? '1' : '0' }
        })
        // each boot of the app reads the languages, the configs and the pages again (a reload is a boot): the shared fallbacks of
        // the fixture allow one or two
        for (const endpoint of ['languages', 'configs', 'pages']) setSharedReadLimit(loaded, endpoint, 8)
        loaded.firstLoad.site = { ...loaded.firstLoad.site, business_url_template: '/store/:business_slug' }
        // a guest has chosen where to order (the offers page needs an address); a customer's address comes from the account
        if (!session) loaded.localStorage.options = JSON.stringify({ type: 1, address: ADDRESS })
        loaded.firstLoad.theme = themeEnvelope(themeId, { wallets, promotions, visibility })
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))

  await page.route((url) => url.origin === API, async (apiRoute) => {
    const request = apiRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && method === 'GET' && path === '/languages') return reply(apiRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && method === 'GET' && path === '/translations') return reply(apiRoute, {})

    // wallets
    if (method === 'GET' && path === `/users/${USER}/wallets`) return reply(apiRoute, structuredClone(book.wallets))
    const events = path.match(new RegExp(`^/users/${USER}/wallets/(\\d+)/events$`))
    if (method === 'GET' && events) return reply(apiRoute, structuredClone(book.events[events[1]] || []))
    if (method === 'GET' && path === '/gift_cards') {
      const { slice, pagination } = pageOf(book.cards, url.searchParams)
      return reply(apiRoute, structuredClone(slice), { pagination })
    }
    if (method === 'GET' && path === '/platform_products') return reply(apiRoute, structuredClone(book.products))
    if (method === 'POST' && path === '/gift_cards/redeem') {
      const body = bodyOf(request)
      book.writes.push({ method, path, body })
      if (book.refuse) {
        const message = book.refuse
        book.refuse = null
        return refuse(apiRoute, message)
      }
      if (body.code !== REDEEM.code || body.password !== REDEEM.password) return refuse(apiRoute, 'The gift card code or password is not valid.')
      book.cash.balance += REDEEM.amount
      book.events[9701].unshift(movementOf(9999, 0, REDEEM.amount, 'Redeemed gift card'))
      return reply(apiRoute, { id: 9990, type: 'cash', amount: REDEEM.amount, title: 'Happy birthday', message: 'Enjoy it!', author: { name: 'Synthetic', lastname: 'Friend' } })
    }
    const send = path.match(/^\/gift_cards\/(\d+)\/send$/)
    if (method === 'POST' && send) {
      const body = bodyOf(request)
      book.writes.push({ method, path, body })
      const card = book.cards.find((item) => item.id === Number(send[1]))
      if (!card) return refuse(apiRoute, 'Not found')
      card.status = 'sent'
      return reply(apiRoute, structuredClone(card))
    }

    // offers and the cart
    if (method === 'GET' && path === '/offers/public') return offers.error ? refuse(apiRoute, 'Synthetic offers are temporarily unavailable.') : reply(apiRoute, structuredClone(offers.offers), { pagination: null })
    if (path === '/order_options') {
      if (method !== 'GET') net.optionsWrites.push({ method, body: bodyOf(request) })
      return reply(apiRoute, { user_id: USER, type: 1, address_id: ADDRESS.id, address: ADDRESS, carts: offers.cart ? [structuredClone(offers.cart)] : [] })
    }
    const cartOffers = path.match(/^\/carts\/([\w-]+)\/offers$/)
    if (method === 'GET' && cartOffers && offers.cart) {
      offers.cartReads += 1
      return reply(apiRoute, structuredClone(offers.answers()))
    }
    if (method === 'POST' && path === '/carts/add_offer' && offers.cart) {
      const body = bodyOf(request)
      offers.writes.push({ method, path, body })
      if (offers.refuse) {
        const message = offers.refuse
        offers.refuse = null
        return refuse(apiRoute, message)
      }
      const offer = offers.offers.find((item) => item.id === Number(body.offer_id))
      if (!offer) return refuse(apiRoute, 'Offer not found')
      offers.cart = { ...offers.cart, offers: [{ id: offer.id, name: offer.name, coupon: offer.coupon }] }
      return reply(apiRoute, structuredClone(offers.cart))
    }
    if (method === 'POST' && path === '/carts/remove_offer' && offers.cart) {
      offers.writes.push({ method, path, body: bodyOf(request) })
      offers.cart = { ...offers.cart, offers: [] }
      return reply(apiRoute, structuredClone(offers.cart))
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      net.aborted.push(`${method} ${path}`)
      return apiRoute.abort('blockedbyclient')
    }
    return apiRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// What the page asked that nothing answered (the docs guard blocks it and says so), and any write nobody simulated
const expectGuarded = (app, net) => {
  expect(net.aborted, 'a write nobody simulates').toEqual([])
  assertNoUnknownRequests(app.requestLog)
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const phone = (page) => page.viewportSize().width < 769
const wallet = (page) => page.locator("[data-doc-section='wallets']")
const activity = (page) => wallet(page).locator("[data-doc-section='wallet-activity']:visible")
const movements = (page) => activity(page).locator("[data-doc-section='wallet-transaction']")
const balanceOf = (page, type) => page.locator(`[data-doc-section='wallet-balance'][data-doc-wallet-type='${type}']`)
const redeemBlock = (page) => page.locator("[data-doc-section='gift-card-redeem-block']")
const boughtBlock = (page) => page.locator("[data-doc-section='gift-card-bought-list']")
const NAME = { cash: /^Cash/, credit_point: /^Points/ }

// the gift cards of the classic design have a view of their own (`?wallet=gift_card`); the other design has them on the page
const giftRoute = (design, query = '') => (design === 'classic' ? `/wallets?wallet=gift_card${query}` : `/wallets${query ? `?${query.slice(1)}` : ''}`)

const readyWallet = async (page, state = 'activity') => {
  await expect(wallet(page)).toBeVisible({ timeout: 30_000 })
  await expect(wallet(page)).toHaveAttribute('data-doc-state', 'results')
  if (state) await expect(activity(page)).toHaveAttribute('data-doc-state', state, { timeout: 15_000 })
}
// the redeem block is folded under its title on a phone (single page)
const openRedeem = async (page) => {
  const toggle = redeemBlock(page).getByRole('button', { name: 'Redeem a gift card' })
  if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click()
  await expect(redeemBlock(page).getByLabel('Gift card code')).toBeVisible()
}
const selectWallet = (page, design, type) => (design === 'classic'
  ? page.getByRole('tab', { name: NAME[type] }).click()
  : balanceOf(page, type).click())

const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}

// Base UI says with a console.error that an uncontrolled field's default value changed (the offers page once gave the field the text it
// was typed in as its default). `the search raises no console error` counts it; the fixture fails every other test on any console error.
const SEARCH_WARNING = 'changing the default value state of an uncontrolled FieldControl'
const countSearchWarning = (page) => page.addInitScript((text) => {
  const original = console.error
  console.error = (...args) => {
    if (String(args[0]).includes(text)) window.__SEARCH_WARNINGS__ = (window.__SEARCH_WARNINGS__ || 0) + 1
    original.apply(console, args)
  }
}, SEARCH_WARNING)

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
// All of them run in the page. `spill`: something visible whose box leaves the screen sideways (unless an ancestor clips or
// scrolls it on purpose); `clipped`: an element whose content is wider than it (scrollWidth > clientWidth, it clips or spills
// the text); `small`: a control whose box (with the touch area a ::before / ::after gives it) is under the floor, which is
// 44 px for a coarse pointer (the phone) and 24 px (WCAG 2.5.8) for a mouse.
const measureLayout = (rootSelector) => {
  const root = document.querySelector(rootSelector)
  const width = document.documentElement.clientWidth
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const floor = coarse ? 44 : 24
  const visible = (el) => {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && style.display !== 'none'
  }
  const describe = (el) => `${el.tagName.toLowerCase()}${el.getAttribute('data-doc-control') ? `[${el.getAttribute('data-doc-control')}]` : ''} "${(el.getAttribute('aria-label') || el.textContent || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 42)}"`
  const scrolledByAncestor = (el) => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible') return true
    }
    return false
  }
  // the page's own width: the app header is another zone (in right to left on a phone its `#left-side` ends 2 px outside the
  // screen, a known bug of the header, not of these pages), so it is left out of this one number
  const header = document.querySelector('[data-app-header]')
  if (header) header.style.display = 'none'
  const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
  if (header) header.style.display = ''
  const out = { width, coarse, document: scroll, spill: [], clipped: [], small: [], under44: [] }
  if (!root) return { ...out, missing: true }
  for (const el of root.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement) || !visible(el)) continue
    const rect = el.getBoundingClientRect()
    if ((rect.right > width + 1 || rect.left < -1) && !scrolledByAncestor(el)) out.spill.push(`${describe(el)} ${Math.round(rect.left)}..${Math.round(rect.right)} of ${width}`)
    const style = getComputedStyle(el)
    const input = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
    if (!input && el.textContent.trim() && style.display !== 'inline' && !['auto', 'scroll'].includes(style.overflowX) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      out.clipped.push(`${describe(el)} ${el.scrollWidth} > ${el.clientWidth}`)
    }
  }
  for (const el of root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=radio], [role=tab], [role=checkbox]')) {
    if (!(el instanceof HTMLElement) || !visible(el) || el.getAttribute('aria-hidden') === 'true') continue
    const rect = el.getBoundingClientRect()
    let w = rect.width
    let h = rect.height
    // a plain field keeps its painted height and its wrapper is its touch box (Input.jsx, implementation notes): a tap on it focuses the field
    const touchBox = ['INPUT', 'TEXTAREA'].includes(el.tagName) ? el.closest("[data-slot='input-touch'], [data-slot='input-group']") : null
    if (touchBox) {
      const box = touchBox.getBoundingClientRect()
      w = Math.max(w, box.width)
      h = Math.max(h, box.height)
    }
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(el, pseudo)
      if (style.content === 'none' || style.content === 'normal') continue
      w = Math.max(w, parseFloat(style.width) || 0)
      h = Math.max(h, parseFloat(style.height) || 0)
    }
    if (w < floor - 0.5 || h < floor - 0.5) out.small.push(`${describe(el)} ${Math.round(w)}x${Math.round(h)}`)
    if (w < 43.5 || h < 43.5) out.under44.push(`${describe(el)} ${Math.round(w)}x${Math.round(h)}`)
  }
  return out
}

// Text 40 % longer, the way a translation can be: each text with letters gets the first 40 % of itself again
const lengthenText = (rootSelector) => {
  const root = document.querySelector(rootSelector)
  const done = (window.__LENGTHENED__ ||= new WeakSet())
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  let count = 0
  for (const node of nodes) {
    const text = node.nodeValue.trim()
    if (done.has(node) || !/\p{L}/u.test(text) || ['SCRIPT', 'STYLE'].includes(node.parentElement?.tagName)) continue
    const extra = Math.ceil(text.length * 0.4)
    node.nodeValue = `${node.nodeValue} ${`${text} ${text}`.slice(0, extra)}`
    done.add(node)
    count += 1
  }
  return count
}

// `only`: judge just the elements that pattern names (a known bug's own test)
const expectFits = async (page, label, rootSelector, { only } = {}) => {
  const found = await page.evaluate(measureLayout, rootSelector)
  expect(found.missing, `${label}: ${rootSelector} is on the page`).toBeUndefined()
  // E2E_LOG_TARGETS=1: what a mouse still reaches under 44 px (the floor judged for a mouse is 24)
  if (process.env.E2E_LOG_TARGETS && !found.coarse && found.under44.length) console.log(`UNDER44 ${label}: ${[...new Set(found.under44)].join(' | ')}`)
  const rest = (entries) => entries.filter((entry) => (!only || only.test(entry)))
  expect({
    'the page scrolls sideways': !only && found.document > found.width ? [`${found.document} > ${found.width}`] : [],
    'boxes that leave the screen': rest(found.spill),
    'elements whose content is wider than they are': rest(found.clipped),
    [`controls under ${found.coarse ? 44 : 24} px`]: rest(found.small)
  }, label).toEqual({
    'the page scrolls sideways': [],
    'boxes that leave the screen': [],
    'elements whose content is wider than they are': [],
    [`controls under ${found.coarse ? 44 : 24} px`]: []
  })
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 1. WALLETS
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
for (const design of WALLETS) {
  test.describe(`wallet · ${design}`, () => {
    test('both balances, the movements of each wallet, and the wallet chosen by the URL', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets', { wallets: design })
      await readyWallet(page)
      // the balances, in money and in points, each with how it is used
      await expect(wallet(page)).toContainText('$ 125.00')
      await expect(wallet(page)).toContainText('420')
      await expect(wallet(page)).toContainText('Available for your orders')
      // cash first: its first ten movements, grouped by month, a movement with no words an adjustment of the balance
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'cash')
      await expect(movements(page)).toHaveCount(10)
      await expect(movements(page).first()).toContainText('Cash movement 1')
      await expect(movements(page).first()).toContainText('08/09/2026 07:00 AM')
      await expect(movements(page).first()).toContainText('+$ 10.00')
      await expect(movements(page).nth(1)).toContainText('−$ 5.00')
      await expect(movements(page).nth(4)).toContainText('Balance adjustment')
      await expect(activity(page).getByRole('heading', { level: 3 }).first()).toHaveText('August 2026')
      // the other wallet's movements are one choice away and in the URL
      await selectWallet(page, design, 'credit_point')
      await expect(page).toHaveURL(/wallet=credit_point/)
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'credit_point')
      await expect(movements(page)).toHaveCount(3)
      await expect(movements(page).first()).toContainText('Points movement 1')
      await expect(movements(page).first()).toContainText('+40 points')
      // what a point is worth is the theme's to show (checkout.wallet.points_equivalence, off by default), the level is shown
      await expect(wallet(page)).toContainText('Use them to pay your orders')
      await expect(wallet(page)).not.toContainText('Worth')
      await expect(wallet(page)).toContainText('Synthetic Gold')
      await expect(page.getByText('Cash movement 1', { exact: true })).toBeHidden()
      // and back, with the cash movements already loaded
      await selectWallet(page, design, 'cash')
      await expect(page).toHaveURL(/wallet=cash/)
      await expect(movements(page)).toHaveCount(10)
      expectGuarded(app, net)
    })

    test('?wallet=cash and ?wallet=credit_point open that wallet, and a reload keeps it', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets?wallet=credit_point', { wallets: design })
      await readyWallet(page)
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'credit_point')
      await expect(movements(page).first()).toContainText('Points movement 1')
      if (design === 'classic') await expect(page.getByRole('tab', { name: NAME.credit_point })).toHaveAttribute('aria-selected', 'true')
      else await expect(balanceOf(page, 'credit_point')).toHaveAttribute('aria-checked', 'true')
      await app.reload()
      await readyWallet(page)
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'credit_point')
      await page.goto('/wallets?wallet=cash')
      await readyWallet(page)
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'cash')
      // a value the page does not know opens the first wallet
      await page.goto('/wallets?wallet=nonsense')
      await readyWallet(page)
      await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'cash')
      expectGuarded(app, net)
    })

    if (design === 'classic') {
      test('the tabs are a tablist the arrow keys, Home and End move through', async ({ app, page }) => {
        const net = await open({ app, page }, '/wallets', { wallets: design })
        await readyWallet(page)
        const list = page.getByRole('tablist', { name: 'Wallet' })
        await expect(list).toBeVisible()
        await expect(list.getByRole('tab')).toHaveCount(2)
        const cash = list.getByRole('tab', { name: NAME.cash })
        const points = list.getByRole('tab', { name: NAME.credit_point })
        await expect(cash).toContainText('$ 125.00')
        await expect(points).toContainText('420')
        await cash.focus()
        await page.keyboard.press('ArrowRight')
        await expect(points).toBeFocused()
        await expect(points).toHaveAttribute('aria-selected', 'true')
        await expect(movements(page).first()).toContainText('Points movement 1')
        await page.keyboard.press('ArrowLeft')
        await expect(cash).toBeFocused()
        await expect(cash).toHaveAttribute('aria-selected', 'true')
        await page.keyboard.press('End')
        await expect(points).toHaveAttribute('aria-selected', 'true')
        await page.keyboard.press('Home')
        await expect(cash).toHaveAttribute('aria-selected', 'true')
        expectGuarded(app, net)
      })

      test('with one wallet there are no tabs, and with none the page says so', async ({ app, page }) => {
        const net = await open({ app, page }, '/wallets', { wallets: design, book: new WalletBook({ wallets: 'cash' }) })
        await readyWallet(page)
        await expect(page.getByRole('tablist')).toHaveCount(0)
        await expect(wallet(page)).toContainText('$ 125.00')
        expectGuarded(app, net)
      })
    } else {
      test('the balances are a radiogroup that chooses the movements', async ({ app, page }) => {
        const net = await open({ app, page }, '/wallets', { wallets: design })
        await readyWallet(page)
        const group = page.getByRole('radiogroup', { name: 'Choose which movements to see' })
        await expect(group).toBeVisible()
        await expect(group.getByRole('radio')).toHaveCount(2)
        await expect(balanceOf(page, 'cash')).toHaveAttribute('aria-checked', 'true')
        await expect(balanceOf(page, 'cash')).toContainText('$ 125.00')
        await expect(balanceOf(page, 'credit_point')).toContainText('420')
        await balanceOf(page, 'cash').focus()
        await page.keyboard.press('ArrowRight')
        await expect(balanceOf(page, 'credit_point')).toHaveAttribute('aria-checked', 'true')
        await expect(movements(page).first()).toContainText('Points movement 1')
        await expect(page).toHaveURL(/wallet=credit_point/)
        await page.keyboard.press('ArrowLeft')
        await expect(balanceOf(page, 'cash')).toHaveAttribute('aria-checked', 'true')
        await expect(movements(page).first()).toContainText('Cash movement 1')
        // the summary line says both, in words
        await expect(wallet(page)).toContainText('You have $ 125.00 and 420 points for your orders.')
        expectGuarded(app, net)
      })

      test('with one wallet there is no radiogroup, just its balance', async ({ app, page }) => {
        const net = await open({ app, page }, '/wallets', { wallets: design, book: new WalletBook({ wallets: 'cash' }) })
        await readyWallet(page)
        await expect(page.getByRole('radiogroup', { name: 'Choose which movements to see' })).toHaveCount(0)
        await expect(wallet(page).locator("[data-doc-section='wallet-balance']")).toHaveCount(1)
        await expect(wallet(page)).toContainText('You have $ 125.00 for your orders.')
        expectGuarded(app, net)
      })
    }

    test('Show more reveals the movements ten at a time and puts the focus on the first new one', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets?wallet=cash', { wallets: design })
      await readyWallet(page)
      await expect(movements(page)).toHaveCount(10)
      await activity(page).getByRole('button', { name: 'Show 10 more' }).click()
      await expect(movements(page)).toHaveCount(20)
      await expect(movements(page).nth(10)).toBeFocused()
      await activity(page).getByRole('button', { name: 'Show 5 more' }).click()
      await expect(movements(page)).toHaveCount(25)
      await expect(movements(page).nth(20)).toBeFocused()
      await expect(activity(page).getByRole('button', { name: /^Show \d+ more/ })).toHaveCount(0)
      // older months are their own groups
      expect(await activity(page).getByRole('heading', { level: 3 }).allTextContents()).toEqual(['August 2026', 'July 2026', 'June 2026', 'May 2026'])
      expectGuarded(app, net)
    })

    test('no movements: the page says so and offers a way out', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets?wallet=cash', { wallets: design, book: new WalletBook({ cash: 0 }) })
      await readyWallet(page, 'no-activity')
      await expect(activity(page).getByRole('heading', { name: 'No movements yet' })).toBeVisible()
      await expect(activity(page).getByRole('button', { name: 'Go to home' })).toBeVisible()
      await expect(movements(page)).toHaveCount(0)
      expectGuarded(app, net)
    })

    test('no wallet and no gift cards: the page is its empty state', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets', { wallets: design, giftCards: false, book: new WalletBook({ wallets: 'none' }) })
      await expect(wallet(page)).toHaveAttribute('data-doc-state', 'empty')
      await expect(page.getByRole('heading', { level: 1, name: 'No wallets to show at this time.' })).toBeVisible()
      expectGuarded(app, net)
    })

    test('no wallet yet but gift cards: the page says so beside the cards (redeeming one gives the customer a wallet)', async ({ app, page }) => {
      const net = await open({ app, page }, giftRoute(design), { wallets: design, book: new WalletBook({ wallets: 'none' }) })
      await expect(wallet(page)).toHaveAttribute('data-doc-state', 'empty')
      await expect(page.getByRole('heading', { name: 'No wallets to show at this time.' })).toBeVisible()
      await expect(redeemBlock(page)).toBeVisible()
      expectGuarded(app, net)
    })

    test('what a point is worth is shown only when the theme shows it (checkout.wallet.points_equivalence)', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets', { wallets: design, visibility: { 'checkout.wallet.points_equivalence': true } })
      await readyWallet(page)
      await selectWallet(page, design, 'credit_point')
      await expect(wallet(page)).toContainText('Worth $ 4.20 when you pay')
      expectGuarded(app, net)
    })

    test('a gift card is redeemed on the page: the request is the only write, and the balance goes up', async ({ app, page }) => {
      const net = await open({ app, page }, giftRoute(design), { wallets: design })
      if (design === 'classic') await readyWallet(page, null)
      else await readyWallet(page)
      await openRedeem(page)
      const form = redeemBlock(page)
      // a code is written in capitals with its dashes as it is typed
      await form.getByLabel('Gift card code').fill('gift7q4m2kxd')
      await expect(form.getByLabel('Gift card code')).toHaveValue('GIFT-7Q4M-2KXD')
      // nothing is sent without the password
      await form.getByRole('button', { name: 'Apply to your balance' }).click()
      await expect(form.getByText('Enter the password of the gift card.')).toBeVisible()
      expect(net.book.writes).toEqual([])
      // a wrong password is the server's refusal, in words, and the balance does not move
      await form.getByLabel('Gift card password').fill('wrong')
      await form.getByRole('button', { name: 'Apply to your balance' }).click()
      await expect(form.getByRole('alert')).toContainText('The gift card code or password is not valid.')
      expect(net.book.writes).toHaveLength(1)
      // the right one
      await form.getByLabel('Gift card password').fill(REDEEM.password)
      await form.getByRole('button', { name: 'Apply to your balance' }).click()
      await expect(form.getByRole('status')).toContainText('You redeemed $ 30.00 from Synthetic Friend. It is in your wallet now.')
      await expect(form.getByRole('status')).toContainText('Happy birthday')
      expect(net.book.writes.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
        { method: 'POST', path: '/gift_cards/redeem', body: { code: 'GIFT-7Q4M-2KXD', password: 'wrong' } },
        { method: 'POST', path: '/gift_cards/redeem', body: { code: REDEEM.code, password: REDEEM.password } }
      ])
      // the wallet the card went to now has more
      expect(net.book.cash.balance).toBe(155)
      if (design === 'classic') {
        await page.goto('/wallets?wallet=cash')
        await readyWallet(page)
        await expect(page.getByRole('tab', { name: NAME.cash })).toContainText('$ 155.00')
      } else {
        await expect(balanceOf(page, 'cash')).toContainText('$ 155.00')
        await expect(wallet(page)).toContainText('You have $ 155.00 and 420 points for your orders.')
        // and its movements show the card
        await expect(movements(page).first()).toContainText('Redeemed gift card')
      }
      expectGuarded(app, net)
    })

    test('giving a gift card: the amounts are there to pick (nothing is bought here)', async ({ app, page }) => {
      const net = await open({ app, page }, giftRoute(design), { wallets: design })
      await expect(wallet(page)).toBeVisible({ timeout: 30_000 })
      const give = page.locator("[data-doc-section='gift-card-purchase']")
      await expect(give.getByRole('heading', { name: 'Give a gift card' })).toBeVisible()
      const amounts = give.getByRole('group', { name: 'Choose the amount of the gift card' })
      await expect(amounts.getByRole('button')).toHaveText(['$ 25.00', '$ 50.00', '$ 100.00'])
      await expect(give.getByRole('button', { name: 'Buy a $ 25.00 gift card' })).toBeVisible()
      await amounts.getByRole('button', { name: '$ 100.00' }).click()
      await expect(give.getByRole('button', { name: 'Buy a $ 100.00 gift card' })).toBeVisible()
      expect(net.book.writes).toEqual([])
      expectGuarded(app, net)
    })

    test('The ones you bought: send the card that was not sent and resend the one that was', async ({ app, page }) => {
      const net = await open({ app, page }, giftRoute(design), { wallets: design })
      await expect(wallet(page)).toBeVisible({ timeout: 30_000 })
      const mine = boughtBlock(page)
      await expect(mine.getByRole('heading', { name: 'The ones you bought' })).toBeVisible()
      const cards = mine.locator("[data-doc-section='gift-card-bought']")
      await expect(cards).toHaveCount(3)
      await expect(cards.nth(0)).toContainText('Not sent yet')
      await expect(cards.nth(1)).toContainText('Sent')
      await expect(cards.nth(2)).toContainText('Redeemed')
      await expect(cards.nth(0).getByRole('button', { name: 'Send the $ 25.00 gift card' })).toBeVisible()
      await expect(cards.nth(1).getByRole('button', { name: 'Resend the $ 50.00 gift card' })).toBeVisible()
      await expect(cards.nth(2).getByRole('button')).toHaveCount(0)

      // send: the email is required, Escape closes the form and the focus goes back to its button
      const send = cards.nth(0).getByRole('button', { name: 'Send the $ 25.00 gift card' })
      await send.click()
      const form = page.locator("[data-doc-section='gift-card-send']")
      await expect(form.getByLabel('To')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(form).toHaveCount(0)
      await expect(send).toBeFocused()
      await send.click()
      await form.getByRole('button', { name: 'Send gift card' }).click()
      await expect(form.getByText('The field Email is required')).toBeVisible()
      expect(net.book.writes).toEqual([])
      await form.getByLabel('To').fill('friend@example.invalid')
      await form.getByLabel('Name').fill('Synthetic Friend')
      await form.getByLabel('Title').fill('For you')
      await form.getByLabel('Messages').fill('Enjoy it')
      await form.getByRole('button', { name: 'Send gift card' }).click()
      await expect(form).toHaveCount(0)
      expect(net.book.writes).toEqual([{ method: 'POST', path: '/gift_cards/9601/send', body: { email: 'friend@example.invalid', user_name: 'Synthetic Friend', title: 'For you', message: 'Enjoy it' } }])
      // the list is read again: that card is sent now, and can be resent
      await expect(cards.nth(0)).toContainText('Sent')
      await expect(cards.nth(0).getByRole('button', { name: 'Resend the $ 25.00 gift card' })).toBeVisible()

      // resend
      await cards.nth(1).getByRole('button', { name: 'Resend the $ 50.00 gift card' }).click()
      await form.getByLabel('To').fill('other@example.invalid')
      await form.getByRole('button', { name: 'Send gift card' }).click()
      await expect(form).toHaveCount(0)
      expect(net.book.writes.map(({ path }) => path)).toEqual(['/gift_cards/9601/send', '/gift_cards/9602/send'])
      expectGuarded(app, net)
    })

    test('the notice that the gift cards are in the wallet is dismissed once and does not come back after a reload', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets', { wallets: design })
      await readyWallet(page)
      const notice = page.getByRole('region', { name: 'Gift cards are now in your wallet' })
      await expect(notice).toBeVisible()
      await expect(notice).toContainText('Redeem one, give one and send the ones you bought, all on this page.')
      await notice.getByRole('button', { name: 'Dismiss' }).click()
      await expect(notice).toHaveCount(0)
      expect(await page.evaluate(() => window.localStorage.getItem('wallet_gift_cards_notice_dismissed'))).toBe('1')
      await app.reload()
      await readyWallet(page)
      await expect(page.getByRole('region', { name: 'Gift cards are now in your wallet' })).toHaveCount(0)
      expectGuarded(app, net)
    })

    test('without gift cards (the platform turned them off) the page has none of their blocks, link or notice', async ({ app, page }) => {
      const net = await open({ app, page }, '/wallets', { wallets: design, giftCards: false })
      await readyWallet(page)
      await expect(page.locator("[data-doc-section='gift-card-redeem-block'], [data-doc-section='gift-card-purchase'], [data-doc-section='gift-card-bought-list'], [data-doc-section='gift-cards']")).toHaveCount(0)
      await expect(page.getByRole('region', { name: 'Gift cards are now in your wallet' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Have a gift card? Redeem it or give one' })).toHaveCount(0)
      expectGuarded(app, net)
    })
  })
}

test.describe('wallet · classic · the gift cards view', () => {
  test('a link from the wallet opens it, with the way back', async ({ app, page }) => {
    const net = await open({ app, page }, '/wallets', { wallets: 'classic' })
    await readyWallet(page)
    await page.getByRole('button', { name: 'Have a gift card? Redeem it or give one' }).click()
    await expect(page).toHaveURL(/wallet=gift_card/)
    await expect(page.getByRole('heading', { level: 1, name: 'Gift cards' })).toBeVisible()
    await expect(redeemBlock(page).getByRole('heading', { name: 'Redeem a gift card' })).toBeVisible()
    await expect(page.locator("[data-doc-section='gift-card-purchase']")).toBeVisible()
    await expect(boughtBlock(page)).toBeVisible()
    await page.getByRole('button', { name: 'Wallet' }).click()
    await expect(page).not.toHaveURL(/wallet=gift_card/)
    await readyWallet(page)
    expectGuarded(app, net)
  })
})

test.describe('wallet · single page · the gift cards are on the page', () => {
  test('?wallet=gift_card scrolls to them and the movements are still the first wallet\'s', async ({ app, page }) => {
    const net = await open({ app, page }, '/wallets?wallet=gift_card', { wallets: 'single_page' })
    await readyWallet(page)
    await expect(page.locator("[data-doc-section='gift-cards']")).toBeVisible()
    await expect(wallet(page)).toHaveAttribute('data-doc-wallet-type', 'cash')
    await expect(page.locator('#gift-cards')).toBeInViewport()
    expectGuarded(app, net)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 2. PROMOTIONS
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const promo = (page) => page.locator("[data-doc-section='promotions']")
const cards = (page) => promo(page).locator("[data-doc-section='promotion-card']")
const cardOf = (page, name) => cards(page).filter({ hasText: name })
const searchField = (page) => promo(page).locator("[data-doc-control='promotions-search'] input")
const chip = (page, kind) => promo(page).locator(`[data-doc-control='promotions-filter-${kind}']`)
const panel = (page) => page.locator('#promotion-panel')

const readyPromo = async (page, state = 'results') => {
  await expect(promo(page)).toBeVisible({ timeout: 30_000 })
  await expect(promo(page)).toHaveAttribute('data-doc-state', state, { timeout: 15_000 })
  // the container says so before its design (a lazy chunk) has drawn anything
  if (state === 'results') await expect(cards(page).first()).toBeVisible({ timeout: 15_000 })
}
// the offer's detail: in the panel beside the list (a computer, coupon), in the card itself (a phone, coupon) or in a dialog
// (classic); `name` is the offer
const showDetail = async (page, design, name) => {
  if (design === 'classic') {
    await cardOf(page, name).getByRole('button', { name: `View details of ${name}` }).click()
    return page.getByRole('dialog', { name })
  }
  const card = cardOf(page, name)
  if (phone(page)) {
    if ((await card.locator("[data-doc-control='promotion-open']").getAttribute('aria-expanded')) !== 'true') await card.locator("[data-doc-control='promotion-open']").click()
    return card.getByRole('region', { name: `Details of ${name}` })
  }
  await card.locator("[data-doc-control='promotion-open']").click()
  await expect(panel(page).getByRole('heading', { level: 2, name })).toBeVisible()
  return panel(page)
}

for (const design of PROMOTIONS) {
  test.describe(`promotions · ${design}`, () => {
    test('lists each offer by what it is worth, where it works, when it ends and its code', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
      await readyPromo(page)
      await expect(promo(page)).toHaveAttribute('data-doc-template', design)
      await expect(cards(page)).toHaveCount(5)
      const summer = cardOf(page, 'Synthetic Summer Savings')
      await expect(summer).toContainText('20%')
      await expect(summer).toContainText('off your order')
      await expect(summer).toContainText('Synthetic Kitchen and Fixture Bakery')
      await expect(summer).toContainText('SYNTHETIC20')
      await expect(summer).toContainText(/Until Aug 31, 2026|Ends in/)
      await expect(cardOf(page, 'Free Delivery Weekend')).toContainText('Free delivery')
      await expect(cardOf(page, 'Free Delivery Weekend')).toContainText(/Ends in \d days/)
      const delivery = cardOf(page, 'Fixture Delivery Credit')
      await expect(delivery).toContainText('Applied automatically')
      await expect(delivery).not.toContainText('CODE8402')
      expectGuarded(app, net)
    })

    test('copying a code puts it on the clipboard and says so', async ({ app, page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP_ORIGIN })
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
      await readyPromo(page)
      const where = design === 'classic' ? cardOf(page, 'Synthetic Summer Savings') : await showDetail(page, design, 'Synthetic Summer Savings')
      const copy = where.locator("[data-doc-control='promotion-copy']")
      await expect(copy).toHaveAccessibleName('Copy code SYNTHETIC20')
      await copy.click()
      await expect(copy).toHaveAccessibleName('Code SYNTHETIC20 copied')
      await expect(copy).toContainText('Copied')
      await expect(promo(page).getByRole('status').filter({ hasText: 'Code SYNTHETIC20 copied' })).toHaveCount(1)
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('SYNTHETIC20')
      // it goes back to "Copy" by itself
      await expect(copy).toHaveAccessibleName('Copy code SYNTHETIC20', { timeout: 5000 })
      expect(net.offers.writes).toEqual([])
      expectGuarded(app, net)
    })

    if (design === 'classic') {
      test('View details opens a dialog with the conditions; Escape closes it and the focus goes back', async ({ app, page }) => {
        const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
        await readyPromo(page)
        const opener = cardOf(page, 'Synthetic Summer Savings').getByRole('button', { name: 'View details of Synthetic Summer Savings' })
        await opener.click()
        const dialog = page.getByRole('dialog', { name: 'Synthetic Summer Savings' })
        await expect(dialog).toBeVisible()
        await expect(dialog).toContainText('SYNTHETIC20')
        await expect(dialog).toContainText('Minimum order: $ 25.00')
        await expect(dialog).toContainText('Max discount allowed: $ 15.00')
        await expect(dialog).toContainText('1 use per customer')
        await expect(dialog.getByText('Where to use it')).toBeVisible()
        await expect(dialog.getByRole('button', { name: 'Order here at Fixture Bakery' })).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(opener).toBeFocused()
        expectGuarded(app, net)
      })
    } else {
      test('a coupon opens its detail in place on a phone and in a panel on a computer', async ({ app, page }) => {
        const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
        await readyPromo(page)
        if (phone(page)) {
          const opener = cardOf(page, 'Free Delivery Weekend').locator("[data-doc-control='promotion-open']")
          await expect(opener).toHaveAttribute('aria-expanded', 'false')
          await opener.click()
          await expect(opener).toHaveAttribute('aria-expanded', 'true')
          const region = cardOf(page, 'Free Delivery Weekend').getByRole('region', { name: 'Details of Free Delivery Weekend' })
          await expect(region).toContainText('FREESHIP')
          await expect(region).toContainText('Conditions')
          await opener.click()
          await expect(opener).toHaveAttribute('aria-expanded', 'false')
          await expect(region).toHaveCount(0)
          await expect(panel(page)).toHaveCount(0)
        } else {
          // the panel starts with the first offer and follows the one chosen
          await expect(panel(page)).toBeVisible()
          const detail = await showDetail(page, design, 'Free Delivery Weekend')
          await expect(detail).toContainText('FREESHIP')
          await expect(cardOf(page, 'Free Delivery Weekend').locator("[data-doc-control='promotion-open']")).toHaveAttribute('aria-current', 'true')
          await cardOf(page, 'Bakery Morning Deal').locator("[data-doc-control='promotion-open']").click()
          await expect(panel(page).getByRole('heading', { level: 2, name: 'Bakery Morning Deal' })).toBeVisible()
          await expect(panel(page)).toContainText('BAKE10')
        }
        expectGuarded(app, net)
      })

      test('the chips split the offers that apply by themselves from the ones with a code', async ({ app, page }) => {
        const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
        await readyPromo(page)
        await expect(chip(page, 'all')).toHaveText('All (5)')
        await expect(chip(page, 'auto')).toHaveText('Applied automatically (1)')
        await expect(chip(page, 'code')).toHaveText('With code (4)')
        await chip(page, 'auto').click()
        await expect(cards(page)).toHaveCount(1)
        await expect(cards(page).first()).toContainText('Fixture Delivery Credit')
        await expect(promo(page).getByRole('status').filter({ hasText: '1 offer' })).toHaveCount(1)
        await chip(page, 'code').click()
        await expect(cards(page)).toHaveCount(4)
        await expect(promo(page).getByRole('status').filter({ hasText: '4 offers' })).toHaveCount(1)
        await chip(page, 'all').click()
        await expect(cards(page)).toHaveCount(5)
        expectGuarded(app, net)
      })
    }

    test('the search finds an offer by its name and by the name of a store, and says when there is none', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
      await readyPromo(page)
      await searchField(page).click()
      await searchField(page).pressSequentially('summer')
      await expect(cards(page)).toHaveCount(1)
      await expect(cards(page).first()).toContainText('Synthetic Summer Savings')
      // a store: Fixture Bakery serves two offers whose own names do not say so
      await searchField(page).clear()
      await searchField(page).pressSequentially('bakery')
      await expect(cards(page)).toHaveCount(2)
      await expect(cardOf(page, 'Synthetic Summer Savings')).toHaveCount(1)
      await expect(cardOf(page, 'Bakery Morning Deal')).toHaveCount(1)
      await searchField(page).clear()
      await searchField(page).pressSequentially('no such offer or store')
      await readyPromo(page, 'search-empty')
      await expect(promo(page).getByRole('heading', { name: 'No promotions match your search' })).toBeVisible()
      await promo(page).getByRole('button', { name: 'Clear search' }).click()
      await readyPromo(page)
      await expect(cards(page)).toHaveCount(5)
      expectGuarded(app, net)
    })

    test('the search raises no console error while it is typed in', async ({ app, page }) => {
      await countSearchWarning(page)
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false })
      await readyPromo(page)
      await searchField(page).click()
      await searchField(page).pressSequentially('sum')
      await expect(cards(page)).toHaveCount(1)
      expect(await page.evaluate(() => window.__SEARCH_WARNINGS__ ?? 0), 'warnings of Base UI about the search field').toBe(0)
      expectGuarded(app, net)
    })

    test('no offers: the page says so and offers a way out', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false, offers: new OfferBook({ offers: [] }) })
      await readyPromo(page, 'empty')
      await expect(promo(page).getByRole('heading', { name: 'No promotions available right now' })).toBeVisible()
      await expect(promo(page).getByRole('button', { name: 'Browse stores' })).toBeVisible()
      await expect(cards(page)).toHaveCount(0)
      expectGuarded(app, net)
    })

    test('one offer', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false, offers: new OfferBook({ offers: [SUMMER] }) })
      await readyPromo(page)
      await expect(cards(page)).toHaveCount(1)
      expectGuarded(app, net)
    })

    test('many offers', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false, offers: new OfferBook({ offers: MANY }) })
      await readyPromo(page)
      await expect(cards(page)).toHaveCount(12)
      if (design === 'coupon') {
        // the ones that end within the week come first, as a section of their own
        await expect(promo(page).getByRole('heading', { level: 2, name: 'Ending this week' })).toBeVisible()
        await expect(promo(page).getByRole('heading', { level: 2, name: 'More offers' })).toBeVisible()
        await expect(chip(page, 'all')).toHaveText('All (12)')
        if (!phone(page)) {
          // a computer can narrow them to one store
          await promo(page).getByRole('combobox', { name: 'Store' }).click()
          await page.getByRole('option', { name: 'Docs Grill' }).click()
          await expect(cards(page)).toHaveCount(3)
        }
      }
      expectGuarded(app, net)
    })

    test('a load error says what the server said and offers Retry', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, session: false, offers: new OfferBook({ error: true }) })
      await readyPromo(page, 'error')
      await expect(promo(page)).toContainText("We couldn't load the offers")
      await expect(promo(page)).toContainText('Synthetic offers are temporarily unavailable.')
      await expect(promo(page).getByRole('button', { name: 'Retry' })).toBeVisible()
      expectGuarded(app, net)
    })

    test('with a cart but without the advanced offers module a code can only be copied', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, offersModule: false, offers: new OfferBook({ cart: true }) })
      await readyPromo(page)
      const where = design === 'classic' ? cardOf(page, 'Synthetic Summer Savings') : await showDetail(page, design, 'Synthetic Summer Savings')
      await expect(where.locator("[data-doc-control='promotion-copy']")).toBeVisible()
      await expect(page.locator("[data-doc-control='promotion-apply']")).toHaveCount(0)
      await expect(page.locator("[data-doc-section='promotion-cart']")).toHaveCount(0)
      expect(net.offers.cartReads, "the cart's offers are not read").toBe(0)
      expect(net.offers.writes).toEqual([])
      expectGuarded(app, net)
    })

    test('with the module but without a cart a code can only be copied', async ({ app, page }) => {
      const net = await open({ app, page }, '/promotions', { promotions: design, offers: new OfferBook({ cart: false }) })
      await readyPromo(page)
      const where = design === 'classic' ? cardOf(page, 'Synthetic Summer Savings') : await showDetail(page, design, 'Synthetic Summer Savings')
      await expect(where.locator("[data-doc-control='promotion-copy']")).toBeVisible()
      await expect(page.locator("[data-doc-control='promotion-apply']")).toHaveCount(0)
      expect(net.offers.cartReads).toBe(0)
      expectGuarded(app, net)
    })
  })
}

test.describe('promotions · coupon · with a cart and the advanced offers module', () => {
  const cartPanel = (page) => page.locator("[data-doc-section='promotion-cart']")
  const rowOf = (page, name) => cartPanel(page).getByRole('listitem').filter({ hasText: name })

  test('the cart is told what each offer is for it, and one is applied, replaced and removed', async ({ app, page }) => {
    const net = await open({ app, page }, '/promotions', { promotions: 'coupon', offers: new OfferBook({ offers: [...FOUR, FIVE], cart: true }) })
    await readyPromo(page)
    // what serves this cart (the store's offers) first, how far it is from a minimum, and nothing from another store
    await expect(cartPanel(page)).toBeVisible()
    await expect(cartPanel(page).getByRole('heading', { level: 2 })).toHaveText('For your cart at Synthetic Kitchen · $ 30.00')
    await expect(rowOf(page, 'Synthetic Summer Savings')).toContainText('Your cart meets its conditions.')
    await expect(rowOf(page, 'Big Spender Reward')).toContainText('$ 70.00 more to reach the minimum order.')
    await expect(rowOf(page, 'Bakery Morning Deal')).toHaveCount(0)
    await expect(rowOf(page, 'Big Spender Reward').getByRole('button', { name: /^Apply/ })).toHaveCount(0)
    expect(net.offers.cartReads).toBeGreaterThanOrEqual(1)

    // apply: the request carries the offer, and the cart's answer is what the page then says
    const summer = rowOf(page, 'Synthetic Summer Savings')
    await summer.getByRole('button', { name: 'Apply Synthetic Summer Savings to your cart' }).click()
    await expect(summer).toContainText('Applied to your cart.')
    await expect(summer.getByRole('button', { name: 'Remove Synthetic Summer Savings from your cart' })).toBeVisible()
    expect(net.offers.writes).toHaveLength(1)
    expect(net.offers.writes[0]).toMatchObject({ method: 'POST', path: '/carts/add_offer', body: { business_id: 8101, offer_id: 8401, force: false } })
    await expect(cardOf(page, 'Synthetic Summer Savings')).toContainText('In your cart')

    // a code that cannot stack with it says Replace, and sends `force`
    const five = rowOf(page, 'Five Off Your Order')
    const replace = five.getByRole('button', { name: 'Replace the applied offer with FIVE' })
    await expect(replace).toHaveText('Replace')
    await replace.click()
    await expect(five).toContainText('Applied to your cart.')
    await expect(summer).not.toContainText('Applied to your cart.')
    expect(net.offers.writes[1]).toMatchObject({ method: 'POST', path: '/carts/add_offer', body: { business_id: 8101, offer_id: 8406, force: true } })

    // remove: the button goes, "Apply" takes its place and has the focus
    await five.getByRole('button', { name: 'Remove Five Off Your Order from your cart' }).click()
    await expect(five).not.toContainText('Applied to your cart.')
    expect(net.offers.writes[2]).toMatchObject({ method: 'POST', path: '/carts/remove_offer', body: { business_id: 8101, offer_id: 8406 } })
    expect(net.offers.writes.map(({ method }) => method)).toEqual(['POST', 'POST', 'POST'])
    expectGuarded(app, net)
  })

  // After Remove the Apply button only comes back when the cart's offers are read again (the row says "Checking your cart…" until then):
  // the focus waits for it.
  test('after Remove the focus goes to the Apply button that takes its place', async ({ app, page }) => {
    const net = await open({ app, page }, '/promotions', { promotions: 'coupon', offers: new OfferBook({ offers: [...FOUR, FIVE], cart: true }) })
    await readyPromo(page)
    const five = rowOf(page, 'Five Off Your Order')
    await five.getByRole('button', { name: 'Apply Five Off Your Order to your cart' }).click()
    await five.getByRole('button', { name: 'Remove Five Off Your Order from your cart' }).click()
    await expect(five.getByRole('button', { name: 'Apply Five Off Your Order to your cart' })).toBeFocused()
    expectGuarded(app, net)
  })

  test('a refusal shows the server\'s reason and the offer is not applied', async ({ app, page }) => {
    const offers = new OfferBook({ cart: true })
    offers.refuse = 'This offer is not valid for this cart.'
    const net = await open({ app, page }, '/promotions', { promotions: 'coupon', offers })
    await readyPromo(page)
    const summer = rowOf(page, 'Synthetic Summer Savings')
    await summer.getByRole('button', { name: 'Apply Synthetic Summer Savings to your cart' }).click()
    // the order context tells the customer in the app's own "Error" window (as it does at the checkout) and the page says it
    // again beside the offer. The window stays open: while it is, the page behind it is not in the accessibility tree, so the
    // row is read by its box. (Closing it with Accept logs a React hooks-order warning of ConfirmDialog, an old component: a
    // note of the report, not of these pages.)
    await expect(page.getByRole('dialog', { name: 'Error' })).toContainText('This offer is not valid for this cart.')
    const row = cartPanel(page).locator('li').filter({ hasText: 'Synthetic Summer Savings' })
    await expect(row.locator("[role='alert']")).toContainText('This offer is not valid for this cart.')
    await expect(row).not.toContainText('Applied to your cart.')
    expect(net.offers.writes).toHaveLength(1)
    expect(net.offers.cart.offers).toEqual([])
    expectGuarded(app, net)
  })

  test('the classic design does not act on the cart: it only copies the code', async ({ app, page }) => {
    const net = await open({ app, page }, '/promotions', { promotions: 'classic', offers: new OfferBook({ cart: true }) })
    await readyPromo(page)
    await expect(cardOf(page, 'Synthetic Summer Savings').locator("[data-doc-control='promotion-copy']")).toBeVisible()
    await expect(page.locator("[data-doc-control='promotion-apply']")).toHaveCount(0)
    expect(net.offers.writes).toEqual([])
    expectGuarded(app, net)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 3. THE FULLEST PAGE IN EACH DESIGN, IN EACH THEME, RIGHT TO LEFT AND WITH LONGER TEXT
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// The wallet with everything on it (two wallets, 25 movements, the gift cards, a send form open) and the offers with a
// cart, then the sweep: the page does not scroll sideways, nothing is wider than its box, every control is at least 44 px
// on a phone (24 for a mouse).
const fullestWallet = async ({ app, page }, design, options = {}) => {
  const net = await open({ app, page }, '/wallets?wallet=cash', { wallets: design, book: new WalletBook({ bought: 4 }), ...options })
  await readyWallet(page)
  await activity(page).getByRole('button', { name: 'Show 10 more' }).click()
  await expect(movements(page)).toHaveCount(20)
  return net
}
const fullestOffers = async ({ app, page }, design, options = {}) => {
  const net = await open({ app, page }, '/promotions', { promotions: design, offers: new OfferBook({ offers: MANY, cart: design === 'coupon' }), ...options })
  await readyPromo(page)
  await expect(cards(page)).toHaveCount(12)
  if (design === 'coupon') await expect(page.locator("[data-doc-section='promotion-cart']")).toBeVisible()
  // a coupon's detail opens in place on a phone (the panel is already beside the list on a computer)
  if (design === 'coupon' && phone(page)) await showDetail(page, design, 'Synthetic Summer Savings')
  return net
}
// the classic design's details are a dialog, which is outside the page's own box
const DIALOG = "[data-doc-section='promotion-details-dialog']"
const openDialog = async (page) => {
  await showDetail(page, 'classic', 'Synthetic Summer Savings')
  await expect(page.locator(DIALOG)).toBeVisible()
}
// the gift cards of the wallet: the redeem block open, a send form open
const openGiftBlocks = async (page) => {
  await openRedeem(page)
  const pending = boughtBlock(page).getByRole('button', { name: /^Send the/ }).first()
  await pending.scrollIntoViewIfNeeded()
  await pending.click()
  await expect(page.locator("[data-doc-section='gift-card-send']")).toBeVisible()
}

for (const themeId of THEME_IDS) {
  for (const design of WALLETS) {
    test(`layout · wallet · ${design} · ${themeId}: fits, and every control can be touched`, async ({ app, page }, testInfo) => {
      const net = await fullestWallet({ app, page }, design, { themeId })
      await expectFits(page, `wallet ${design} ${themeId}`, "[data-doc-section='wallets']")
      await shot(page, `wallet-${design}-${themeId}-${testInfo.project.name}`)
      // the gift cards: on the page (single page) or in the view of their own (classic)
      if (design === 'classic') {
        await page.getByRole('button', { name: 'Have a gift card? Redeem it or give one' }).click()
        await expect(redeemBlock(page)).toBeVisible()
      }
      await openGiftBlocks(page)
      await expectFits(page, `wallet ${design} ${themeId} gift cards`, "[data-doc-section='wallets']")
      await shot(page, `wallet-${design}-${themeId}-gift-${testInfo.project.name}`)
      expectGuarded(app, net)
    })
  }
  for (const design of PROMOTIONS) {
    test(`layout · promotions · ${design} · ${themeId}: fits, and every control can be touched`, async ({ app, page }, testInfo) => {
      const net = await fullestOffers({ app, page }, design, { themeId })
      await expectFits(page, `promotions ${design} ${themeId}`, "[data-doc-section='promotions']")
      await shot(page, `promotions-${design}-${themeId}-${testInfo.project.name}`)
      if (design === 'classic') {
        await openDialog(page)
        await expectFits(page, `promotions classic ${themeId} details`, DIALOG)
      }
      expectGuarded(app, net)
    })
  }
}

// right to left (Arabic: the page's direction and what is on each side) and text 40 % longer, each in its own theme
const VARIANTS = [
  { name: 'right to left', themeId: 'grill', rtl: true, longer: false },
  { name: 'text 40 % longer', themeId: 'cafe', rtl: false, longer: true },
  { name: 'right to left and text 40 % longer', themeId: 'defaults', rtl: true, longer: true }
]
// the first box is on the starting side of the second one: left in left to right, right in right to left
const startsBefore = async (first, second, rtl, what) => {
  const a = await first.boundingBox()
  const b = await second.boundingBox()
  expect(a, `${what}: first box on screen`).not.toBeNull()
  expect(b, `${what}: second box on screen`).not.toBeNull()
  // only boxes on the same row are ordered by x
  if (Math.abs(a.y - b.y) > Math.min(a.height, b.height)) return
  if (rtl) expect(a.x + a.width / 2, `${what}: ${rtl ? 'right' : 'left'} first`).toBeGreaterThan(b.x + b.width / 2)
  else expect(a.x + a.width / 2, `${what}: left first`).toBeLessThan(b.x + b.width / 2)
}

for (const variant of VARIANTS) {
  for (const design of WALLETS) {
    test(`layout · wallet · ${design} · ${variant.name}`, async ({ app, page }, testInfo) => {
      const net = await fullestWallet({ app, page }, design, { themeId: variant.themeId, rtl: variant.rtl })
      if (variant.rtl) {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        expect(await wallet(page).evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')
        // the first wallet is at the starting side (the right)
        const first = design === 'classic' ? page.getByRole('tab', { name: NAME.cash }) : balanceOf(page, 'cash')
        const second = design === 'classic' ? page.getByRole('tab', { name: NAME.credit_point }) : balanceOf(page, 'credit_point')
        await startsBefore(first, second, true, `wallet ${design} rtl`)
      }
      if (variant.longer) expect(await page.evaluate(lengthenText, "[data-doc-section='wallets']")).toBeGreaterThan(20)
      await expectFits(page, `wallet ${design} ${variant.name}`, "[data-doc-section='wallets']")
      await shot(page, `wallet-${design}-${variant.name.replaceAll(' ', '-')}-${testInfo.project.name}`)
      if (design === 'classic') {
        await page.getByRole('button', { name: 'Have a gift card? Redeem it or give one' }).click()
        await expect(redeemBlock(page)).toBeVisible()
      }
      await openGiftBlocks(page)
      if (variant.longer) await page.evaluate(lengthenText, "[data-doc-section='wallets']")
      await expectFits(page, `wallet ${design} ${variant.name} gift cards`, "[data-doc-section='wallets']")
      expectGuarded(app, net)
    })
  }
  for (const design of PROMOTIONS) {
    test(`layout · promotions · ${design} · ${variant.name}`, async ({ app, page }, testInfo) => {
      const net = await fullestOffers({ app, page }, design, { themeId: variant.themeId, rtl: variant.rtl })
      if (variant.rtl) {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        expect(await promo(page).evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')
        // a coupon's stub (what it is worth) is at the starting side of what it says
        if (design === 'coupon') await startsBefore(cards(page).first().locator("[data-doc-section='promotion-value']"), cards(page).first().locator("[data-doc-text='promotion-name']"), true, 'coupon stub')
      }
      if (variant.longer) expect(await page.evaluate(lengthenText, "[data-doc-section='promotions']")).toBeGreaterThan(20)
      await expectFits(page, `promotions ${design} ${variant.name}`, "[data-doc-section='promotions']")
      await shot(page, `promotions-${design}-${variant.name.replaceAll(' ', '-')}-${testInfo.project.name}`)
      if (design === 'classic') {
        await openDialog(page)
        if (variant.longer) await page.evaluate(lengthenText, DIALOG)
        await expectFits(page, `promotions classic ${variant.name} details`, DIALOG)
      }
      expectGuarded(app, net)
    })
  }
}

// Each in its own test, so the cause shows: with the café theme (wider letters) and text 40 % longer, on a phone, the label of the folded
// «Redeem a gift card» and the amount in a classic tab wrap or scroll instead of leaving their control; and the search of the offers is a
// touch target (44 px) on a phone, in both designs.
const CAFE_CLIPS = [
  { name: 'the folded Redeem a gift card holds its label with the café theme and text 40 % longer', wallets: 'single_page', only: /^span "Redeem a gift card/ },
  { name: 'a classic tab holds its label and amount with the café theme and text 40 % longer', wallets: 'classic', only: /^span "(Cash|Points) · / }
]
for (const clip of CAFE_CLIPS) {
  test(clip.name, async ({ app, page }) => {
    const net = await open({ app, page }, '/wallets', { wallets: clip.wallets, themeId: 'cafe' })
    await readyWallet(page)
    await page.evaluate(lengthenText, "[data-doc-section='wallets']")
    await expectFits(page, clip.name, "[data-doc-section='wallets']", { only: clip.only })
    expectGuarded(app, net)
  })
}
for (const design of PROMOTIONS) {
  test(`the offers search is a touch target on a phone (${design})`, async ({ app, page }) => {
    const net = await open({ app, page }, '/promotions', { promotions: design })
    await readyPromo(page)
    await expectFits(page, `offers search (${design})`, "[data-doc-section='promotions']", { only: /^input "Search by offer or store"/ })
    expectGuarded(app, net)
  })
}

// Shapes that no sweep above measures
test('single page, on a computer: each balance card has the room to say what it is for', async ({ app, page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the width of the page beside the gift cards is a computer\'s')
  const net = await open({ app, page }, '/wallets', { wallets: 'single_page' })
  await readyWallet(page)
  const balances = page.locator("[data-doc-section='wallet-balance']")
  await expect(balances).toHaveCount(2)
  for (const balance of await balances.all()) {
    expect((await balance.boundingBox()).width, 'width of a balance card').toBeGreaterThanOrEqual(300)
    // what the card says about the balance takes one or two lines, not four
    const lines = await balance.evaluate((el) => Math.max(...[...el.querySelectorAll('span, p, div')].filter((node) => node.children.length === 0 && node.textContent.trim()).map((node) => node.getBoundingClientRect().height / parseFloat(getComputedStyle(node).lineHeight))))
    expect(lines, 'lines of the longest text of a balance card').toBeLessThanOrEqual(2.2)
  }
  expectGuarded(app, net)
})

test('the logo of a store in the offer panel keeps its own square', async ({ app, page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'the side panel is a computer\'s')
  const net = await open({ app, page }, '/promotions', { promotions: 'coupon', session: false })
  await readyPromo(page)
  const logos = panel(page).locator("[data-slot='avatar']")
  expect(await logos.count()).toBeGreaterThan(0)
  for (const logo of await logos.all()) {
    const box = await logo.boundingBox()
    expect(Math.abs(box.width - box.height), 'a logo is as wide as it is high').toBeLessThanOrEqual(1)
  }
  expectGuarded(app, net)
})

test('the classic design lays every code out the same: the Copy button is beside the code', async ({ app, page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'the codes wrap under the button on a phone')
  const net = await open({ app, page }, '/promotions', { promotions: 'classic' })
  await readyPromo(page)
  const rows = promo(page).locator("[data-doc-section='promotion-code']")
  expect(await rows.count()).toBeGreaterThan(1)
  for (const row of await rows.all()) {
    const text = await row.locator('span').first().boundingBox()
    const copy = await row.locator("[data-doc-control='promotion-copy']").boundingBox()
    expect(copy.y, 'the button is not under the code').toBeLessThan(text.y + text.height)
  }
  expectGuarded(app, net)
})

test('the docs guard the whole file relies on: it blocks what no one answered', async ({ app, page }) => {
  const net = await open({ app, page }, '/wallets', {})
  await readyWallet(page)
  // a read nobody answered is blocked, not sent: the guard answers 418
  const status = await page.evaluate(() => fetch('https://api.docs.invalid/v400/en/docsmarket/nobody-answers', { headers: { Authorization: 'Bearer docs-fixture-wallets-cash-token' } }).then((response) => response.status))
  expect(status).toBe(418)
  expect(app.requestLog.unknown.some((entry) => entry.includes('nobody-answers'))).toBe(true)
  // and a write nobody simulates is aborted, never sent
  const failed = await page.evaluate(() => fetch('https://api.docs.invalid/v400/en/docsmarket/users/9301/wallets', { method: 'POST', body: '{}' }).then(() => 'sent', () => 'aborted'))
  expect(failed).toBe('aborted')
  expect(net.aborted).toEqual(['POST /users/9301/wallets'])
  expect(() => assertNoUnknownRequests(app.requestLog)).toThrow(/nobody-answers/)
  // (this test is the one that expected it: clear what it provoked so the fixture's teardown stays about the others)
  net.aborted.length = 0
  app.requestLog.unknown.length = 0
})
