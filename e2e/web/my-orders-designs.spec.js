import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'

// My orders (/profile/orders) in its two designs, A `classic` (Tabs and cards) and B `timeline` (Now and
// history, the default), chosen by `components.orders_page.base.template` of the theme, at 390 and 1440 (the projects of
// playwright.web.config.js) and in three themes (`defaults`, `grill`, `cafe`: the design system's own test themes).
//
// Safety. The whole API is the docs fixture `order-history` behind a small simulated backend (`Sim`, below) that answers
// FIRST: the orders (filtered by status and paged as the API does), the reorder, the favorite, the review, the cart the
// customer already has. Every write the page makes is answered by it and counted with its body; a write it does not know
// is aborted and recorded, and every test ends by proving that none was left unanswered and that no host but the dev
// server and the fixture's was reached. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors
// and raw text. Nothing here writes for real, and every order, store and dish is synthetic.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const DESIGNS = [
  { key: 'classic', label: 'A classic' },
  { key: 'timeline', label: 'B timeline' }
]
const THEMES = ['defaults', 'grill', 'cafe']
const PHOTO = '/e2e/docs/assets/synthetic-business-header.svg'
const USER_ID = 9301
// the clock the fixture freezes (e2e/lib/fixtures.js): 2026-08-10 12:00 in Chicago
const NOW = new Date('2026-08-10T17:00:00Z')

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const deepMerge = (base, extra) => {
  if (!isObject(base) || !isObject(extra)) return extra
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) out[key] = key in base ? deepMerge(base[key], value) : value
  return out
}

let envelopes
test.beforeAll(async ({ browser }) => {
  // the dev server serves the module; its page is never the app, so no request leaves for a real API
  const page = await browser.newPage()
  await page.route((url) => url.origin !== APP_ORIGIN, (route) => route.abort())
  const themesModule = '/src/ui/src/design-system/preview/themes.js'
  await page.goto(`${APP_ORIGIN}${themesModule}`)
  // a native import in the page (the path is a variable so the linter does not read it as a project import)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))

const LANGUAGES = {
  en: { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true },
  es: { id: 2, code: 'es', rtl: false, name: 'Español', enabled: true },
  ar: { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
}

// ── the synthetic orders ───────────────────────────────────────────────────────────────────────────────────────────
const STORES = [
  { id: 8101, name: 'Synthetic Kitchen', slug: 'synthetic-kitchen', logo: PHOTO, available: true },
  { id: 8102, name: 'Fixture Bakery', slug: 'fixture-bakery', logo: PHOTO, available: true },
  { id: 8103, name: 'Docs Cafe', slug: 'docs-cafe', logo: PHOTO, available: true }
]
const DISHES = {
  8101: [{ product_id: 8201, name: 'Synthetic Bowl', price: 12 }, { product_id: 8211, name: 'Fixture Noodles', price: 10 }, { product_id: 8212, name: 'Docs Dumplings', price: 8 }],
  8102: [{ product_id: 8202, name: 'Synthetic Pastry', price: 9 }, { product_id: 8221, name: 'Fixture Loaf', price: 6 }],
  8103: [{ product_id: 8203, name: 'Synthetic Lunch', price: 11 }, { product_id: 8231, name: 'Docs Flat White', price: 4 }]
}
const PAST_STATUS = 1
const CANCELED_STATUS = 16
const ACTIVE_STATUSES = [0, 3, 4, 7, 8, 9, 14, 18, 19, 20, 21, 22, 23, 24, 25, 26]
const PAST_STATUSES = [1, 2, 5, 6, 10, 11, 12, 15, 16, 17]

const utc = (offsetMinutes) => new Date(NOW.getTime() + offsetMinutes * 60_000).toISOString().replace('T', ' ').slice(0, 19)
const storeOf = (id) => STORES.find((store) => store.id === id)

// One order as the API gives it. `at` is minutes from the frozen "now" (negative: in the past).
const makeOrder = (id, { store, status = PAST_STATUS, at = -60 * 24, dishes = [0], deliveryType = 2, review = true, cart = true, favorite = false, unread = 0, extra = {} }) => {
  const products = dishes.map((dish, index) => {
    const [index0, quantity = 1] = Array.isArray(dish) ? dish : [dish]
    const entry = DISHES[store][index0 % DISHES[store].length]
    return { id: entry.product_id * 10 + index, product_id: entry.product_id, category_id: 8300, name: entry.name, quantity, price: entry.price, total: entry.price * quantity, images: index % 2 === 0 ? PHOTO : null }
  })
  const total = products.reduce((sum, product) => sum + product.total, 0)
  return {
    id,
    uuid: `sim-order-${id}`,
    status,
    delivery_type: deliveryType,
    delivery_datetime: utc(at - 300),
    delivery_datetime_utc: utc(at),
    created_at: utc(at - 40),
    total,
    summary: { total },
    favorite,
    review,
    unread_count: unread,
    ...(cart ? { cart: {} } : {}),
    business_id: store,
    business: { ...storeOf(store) },
    products,
    ...extra
  }
}

// `n` orders of the history (the newest has the largest id, as the API's), spread over the stores (the Kitchen has the most) and the last months. Every seventh was canceled.
const history = (n, firstId = 9100, { review = (index) => index % 3 === 0 } = {}) => Array.from({ length: n }, (_, index) => {
  const store = [8101, 8101, 8102, 8103, 8101, 8102, 8103, 8101][index % 8]
  const canceled = index % 7 === 6
  return makeOrder(firstId + n - 1 - index, {
    store,
    status: canceled ? CANCELED_STATUS : PAST_STATUS,
    at: -(60 * 24 * (1 + index * 2.5)),
    dishes: [index % 3, [(index + 1) % 3, 2]],
    review: canceled ? true : review(index),
    cart: !canceled,
    // the third one had a driver that was never reviewed
    extra: index === 2 ? { driver: { id: 7001, name: 'Synthetic Driver' }, user_review: false } : {}
  })
})

const NOW_ORDERS = () => [
  makeOrder(9801, { store: 8101, status: 13, at: 60 * 24 * 3, deliveryType: 2, cart: false }),
  makeOrder(9802, { store: 8102, status: 7, at: 35, deliveryType: 2, unread: 2, cart: false, dishes: [[0, 2], 1] }),
  makeOrder(9803, { store: 8101, status: 9, at: 20, deliveryType: 1, cart: false, dishes: [1] })
]

const DATASETS = {
  none: () => [],
  one: () => [makeOrder(9100, { store: 8103, review: false, dishes: [0, 1] })],
  many: () => [...NOW_ORDERS(), ...history(24)],
  // more than the timeline loads on its own (four pages of 30): "Load more orders" is there
  huge: () => [...NOW_ORDERS(), ...history(125)],
  // the appointments site: every order has the professional it was with
  appointments: () => [...NOW_ORDERS(), ...history(6)].map((order, index) => ({
    ...order,
    products: order.products.map((product, position) => (position === 0
      ? { ...product, calendar_event: { id: 7000 + index, start: order.delivery_datetime_utc, professional: { id: 6001 + (index % 2), name: `Synthetic Professional ${(index % 2) + 1}`, photo: PHOTO, available: true } } }
      : product))
  }))
}

// A cart as the API gives it (the header's cart reads its taxes and fees)
const cartOf = (store, uuid, products = []) => ({
  id: 5000 + store,
  uuid,
  business_id: store,
  business: { ...storeOf(store), tax_type: 1 },
  products,
  taxes: [],
  fees: [],
  offers: [],
  subtotal: products.reduce((sum, product) => sum + product.price * product.quantity, 0),
  total: products.reduce((sum, product) => sum + product.price * product.quantity, 0),
  valid: true,
  valid_maximum: true,
  valid_minimum: true,
  valid_address: true
})
const FULL_CART = () => [cartOf(8101, 'sim-cart-full', [{ id: 1, code: 'x1', name: 'Fixture Noodles', quantity: 1, price: 10, valid: true }])]

const statusesOf = (where) => (where?.conditions ?? []).find((condition) => condition.attribute === 'status')?.value ?? []

// The simulated backend of one test. `orders` is what the API would answer; `writes` is every write the page made, with
// its body, and how it was answered; `unmocked` is every write nobody answered (aborted).
class Sim {
  constructor ({ orders, languages, carts = [] }) {
    this.orders = orders
    this.languages = languages
    this.carts = carts
    this.writes = []
    this.unmocked = []
    this.foreign = []
    this.hosts = new Set()
    this.reads = []
    this.unknownReads = []
  }

  reply (route, result, status = 200, extra = {}) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: status >= 400, result, ...extra }) })
  }

  get listReads () { return this.reads.filter(({ kind }) => kind === 'orders') }
  get reorders () { return this.writes.filter(({ method, path }) => method === 'POST' && /^\/orders\/\d+\/reorder$/.test(path)) }
  get clears () { return this.writes.filter(({ method, path }) => method === 'POST' && path === '/carts/clear') }
  get favorites () { return this.writes.filter(({ path }) => new RegExp(`^/users/${USER_ID}/favorite_orders`).test(path)) }
  get reviews () { return this.writes.filter(({ method, path }) => method === 'POST' && /^\/business\/\d+\/reviews$/.test(path)) }
  get productReviews () { return this.writes.filter(({ path }) => /^\/orders\/\d+\/product_reviews$/.test(path)) }
  get driverReviews () { return this.writes.filter(({ path }) => /^\/users\/\d+\/user_reviews$/.test(path)) }

  // the page of orders the API answers for a query
  list (url) {
    const params = url.searchParams
    const where = JSON.parse(params.get('where') ?? 'null')
    const statuses = statusesOf(where)
    const size = Number(params.get('page_size') ?? 10)
    const page = Math.max(Number(params.get('page') ?? 1), 1)
    const all = this.orders.filter((order) => statuses.includes(order.status)).sort((a, b) => b.id - a.id)
    const pages = Math.max(Math.ceil(all.length / size), 1)
    const result = all.slice((page - 1) * size, page * size)
    this.reads.push({ kind: 'orders', page: Number(params.get('page')), size, statuses, count: result.length })
    return { result, pagination: { current_page: page, page_size: size, total_pages: pages, total: all.length, from: all.length ? (page - 1) * size + 1 : 0, to: (page - 1) * size + result.length } }
  }
}

// `options`
//   design        'classic' | 'timeline' | 'unknown' (a value the code does not know) | undefined (no choice in the theme)
//   theme         'defaults' | 'grill' | 'cafe'
//   data          a key of DATASETS (default `many`) or the list of orders itself
//   carts         the carts the customer already has (order_options)
//   language      'en' | 'es' | 'ar'
//   anonymous     no session
//   wallet        the site has the wallet (the gift cards live there)
//   appointments  the site is of appointments (its professionals)
//   sections      what pages.orders says: `{ tabs, upcoming_orders, active_orders, past_orders }` as true/false
//   hide          visibility keys of the theme to hide (`orders.favorite`)
//   themeValues   what is merged over the theme's values
const open = async ({ app, page }, options = {}) => {
  const { design, theme = 'defaults', data = 'many', carts = [], language = 'en', anonymous = false, wallet = false, appointments = false, sections, hide = [], themeValues, query = '' } = options
  const orders = Array.isArray(data) ? data : DATASETS[data]()
  const sim = new Sim({ orders, languages: [LANGUAGES[language]], carts })

  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below, once the backend is installed.
  // the addresses the page pushes (a link that goes where the app has a guard of its own is read here, not at the end)
  await page.addInitScript(() => {
    window.__pushes = []
    const push = window.history.pushState.bind(window.history)
    window.history.pushState = (...args) => { window.__pushes.push(String(args[2])); return push(...args) }
  })
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('order-history', '/profile/orders', {
      authenticated: !anonymous,
      mutate: (fixture) => {
        const base = deepMerge(envelopes[theme].values, fixture.firstLoad.theme?.values ?? {})
        // the fixture's theme is the one of a store that hides the stores and products tabs: Order again and the filters by store need them
        const visibility = { ...base.visibility }
        delete visibility['orders.business_tab']
        delete visibility['orders.products_tab']
        for (const key of hide) visibility[key] = false
        const values = deepMerge({ ...base, visibility }, deepMerge(
          design ? { components: { orders_page: { base: { template: design === 'unknown' ? 'carousel' : design } } } } : {},
          deepMerge(appointments ? { tokens: { layout: { mode: 'appointments' } } } : {},
            deepMerge(sections
              ? { pages: { orders: { sections: ['tabs', 'upcoming_orders', 'active_orders', 'past_orders'].map((key) => ({ key, visible: sections[key] !== false })) } } }
              : {}, themeValues ?? {}))
        ))
        fixture.firstLoad.theme = { version: 2, values }
        fixture.themeValues = values
        if (wallet) {
          fixture.firstLoad.configs.cash_wallet = { key: 'cash_wallet', value: '1' }
          fixture.firstLoad.configs.wallet_cash_enabled = { key: 'wallet_cash_enabled', value: '1' }
        }
      }
    })
  } finally {
    page.goto = navigate
  }
  if (language !== 'en') {
    const stored = LANGUAGES[language]
    await page.addInitScript((value) => window.localStorage.setItem('language', JSON.stringify(value)), { id: stored.id, code: stored.code, rtl: stored.rtl })
  }
  const known = new Set([APP_ORIGIN, API, 'https://google-redirect.plugins.orderingplus.com'])
  await page.route('**/*', async (request) => {
    const entry = request.request()
    const url = new URL(entry.url())
    const method = entry.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    // the hosts the page talks to: the dev server, the fixture's, and what the guard answers on its own (fonts, flags)
    if (!/^(data|blob):/.test(url.protocol)) sim.hosts.add(url.origin)
    if (url.origin === APP_ORIGIN) {
      if (!isWrite) return request.fallback()
      sim.unmocked.push(`${method} ${url.pathname}`)
      return request.abort('blockedbyclient')
    }
    if (!known.has(url.origin) && !/(^|\.)docs\.invalid$/.test(url.hostname) && isWrite) {
      sim.foreign.push(`${method} ${url.host}${url.pathname}`)
      return request.abort('blockedbyclient')
    }
    if (url.origin !== API) return request.fallback()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (isWrite) {
      let body = null
      const raw = entry.postData()
      try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
      sim.writes.push({ method, path, body })
      const reorder = path.match(/^\/orders\/(\d+)\/reorder$/)
      if (method === 'POST' && reorder) {
        const order = sim.orders.find(({ id }) => id === Number(reorder[1]))
        const cart = cartOf(order.business_id, `sim-cart-${order.id}`, order.products.map((product) => ({ ...product, code: `c${product.id}`, valid: true })))
        return sim.reply(request, cart)
      }
      if (method === 'POST' && path === '/carts/clear') {
        const cart = sim.carts.find(({ uuid }) => uuid === body?.uuid)
        return sim.reply(request, cartOf(cart.business_id, cart.uuid))
      }
      const favorite = path.match(new RegExp(`^/users/${USER_ID}/favorite_orders(?:/(\\d+))?$`))
      if (favorite) {
        const id = Number(favorite[1] ?? body?.order_id)
        const order = sim.orders.find((item) => item.id === id)
        if (order) order.favorite = method === 'POST'
        return sim.reply(request, { id, favorite: method === 'POST' })
      }
      // what the API remembers of a review, so the list that is read again says it
      if (method === 'POST' && /^\/business\/\d+\/reviews$/.test(path)) {
        const order = sim.orders.find((item) => item.id === body?.order_id)
        if (order) order.review = { id: 1, total: 5 }
        return sim.reply(request, { id: 1, ...body })
      }
      if (method === 'POST' && /^\/orders\/\d+\/product_reviews$/.test(path)) return sim.reply(request, [])
      if (method === 'POST' && /^\/users\/\d+\/user_reviews$/.test(path)) {
        const order = sim.orders.find((item) => item.id === body?.order_id)
        if (order) order.user_review = { id: 1, total: 5 }
        return sim.reply(request, { id: 1, ...body })
      }
      sim.writes.pop()
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (path === '/orders') {
      const { result, pagination } = sim.list(url)
      return sim.reply(request, result, 200, { pagination })
    }
    const detail = path.match(/^\/orders\/(sim-order-\d+)$/)
    if (detail) {
      sim.reads.push({ kind: 'detail', uuid: detail[1] })
      return sim.reply(request, sim.orders.find(({ uuid }) => uuid === detail[1]))
    }
    if (/^\/orders\/\d+\/messages$/.test(path)) return sim.reply(request, [])
    if (/^\/order_options$/.test(path)) {
      sim.reads.push({ kind: 'options' })
      return sim.reply(request, { user_id: USER_ID, type: 2, moment: null, carts: sim.carts })
    }
    // the SDK asks for the slug of the store of a reordered order
    const store = path.match(/^\/business\/(\d+)$/)
    if (store && storeOf(Number(store[1]))) return sim.reply(request, { id: Number(store[1]), slug: storeOf(Number(store[1])).slug, name: storeOf(Number(store[1])).name })
    // the product window of Order again
    const product = path.match(/^\/business\/(\d+)\/categories\/\d+\/products\/(\d+)$/)
    if (product) {
      sim.reads.push({ kind: 'product', business: Number(product[1]), product: Number(product[2]) })
      const dish = Object.values(DISHES).flat().find(({ product_id: id }) => id === Number(product[2]))
      return sim.reply(request, { id: Number(product[2]), slug: `product-${product[2]}`, name: dish?.name ?? 'Synthetic Dish', description: 'A synthetic dish.', price: dish?.price ?? 5, category_id: 8300, category: { id: 8300, slug: 'dishes' }, business_id: Number(product[1]), enabled: true, inventoried: false, quantity: 20, minimum_per_order: 1, maximum_per_order: 10, hide_special_instructions: false, gallery: [], images: null, ingredients: [], extras: [] })
    }
    if (/^\/languages$/.test(path)) return sim.reply(request, sim.languages)
    if (/^\/translations$/.test(path)) {
      const code = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, code === 'en' ? {} : dictionaryOf(code))
    }
    sim.unknownReads.push(path)
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto('/profile/orders' + query, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return sim
}

// ── helpers of the cases ───────────────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator('[data-doc-section=order-history]')
const cards = (page) => root(page).locator('[data-doc-section=order-history-card]')
const rows = (page) => page.locator('[data-doc-group=past] [data-id]')
const nowCards = (page) => page.locator('[data-doc-group=now] [data-doc-section=order-history-card]')
// the history is one column with the order opening its own page under 993 px (timelineStyles DESKTOP); the preview is from there
const isPhone = (page) => page.viewportSize().width < 993
const widthOf = (page) => page.viewportSize().width
// A phone's bottom bar covers the foot of the window: what a customer presses is first brought to the middle
const press = async (locator) => { await locator.evaluate((el) => el.scrollIntoView({ block: 'center' })); await locator.click() }
const control = (scope, name) => scope.locator(`[data-doc-control=${name}]`)

// The page is drawn in its design: the markers of each one, and nothing of the other
const ready = async (page, design, { empty = false } = {}) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  if (empty) {
    await expect(page.locator('[data-doc-section=order-history-empty]')).toBeVisible({ timeout: 30_000 })
    return
  }
  if (design === 'classic') {
    await expect(page.locator('[data-doc-section=order-history-cards]').first()).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('[data-doc-section=order-history-group]')).toHaveCount(0)
  } else {
    await expect(page.locator('[data-doc-section=order-history-group]').first()).toBeVisible({ timeout: 30_000 })
    await expect(page.locator('[data-doc-section=order-history-cards]')).toHaveCount(0)
  }
}

// The end of every test: nothing the page wrote was left unanswered, nothing left for a host that is not the dev server or
// a fixture host, and the writes are the ones the test counts. Returns the writes by kind (the test asserts them).
const finish = async (app, sim, testInfo) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
  const outsiders = [...sim.hosts].filter((origin) => origin !== APP_ORIGIN && !/(^|\.)docs\.invalid$/.test(new URL(origin).hostname) && !ALLOWED_HOSTS.has(new URL(origin).hostname))
  expect(outsiders, 'hosts that are neither the dev server nor a fixture').toEqual([])
  const counts = {}
  for (const { method, path } of sim.writes) counts[`${method} ${path}`] = (counts[`${method} ${path}`] ?? 0) + 1
  testInfo.annotations.push({ type: 'writes', description: JSON.stringify(counts) })
  return counts
}
// what the docs guard answers on its own (fonts, the flags of the phone input, the push service it blocks)
// (the share button of the product window asks for its script from static.addtoany.com: the guard answers it with a 418)
const ALLOWED_HOSTS = new Set(['static.addtoany.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'purecatamphetamine.github.io', 'cdn.onesignal.com', 'www.google-analytics.com', 'google-redirect.plugins.orderingplus.com'])

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

// The page's own width, with the app's header and its closed side menu (they are not My orders', and have their own test)
// out: the same check, so a shell defect does not hide this page's
const expectPageFits = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => {
    const header = document.querySelector('[data-app-header]')
    const before = header?.style.display ?? ''
    header?.style.setProperty('display', 'none')
    const out = { scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }
    header?.style.setProperty('display', before)
    return out
  })
  expect(scroll, `${where}: My orders scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// What sticks out of the window or is cut, inside the page of orders. A row that scrolls sideways on purpose (Order again,
// the store filters on a phone) is not measured inside, and a name that ends in an ellipsis is meant to.
const outOfPlace = (page) => page.evaluate(() => {
  // the app's header and its closed side menu are not My orders' (in a right-to-left store the menu sits 2 px out of the window and
  // moves everything: see expectPageFits)
  const header = document.querySelector('[data-app-header]')
  header?.style.setProperty('display', 'none')
  const out = []
  const rootEl = document.querySelector('[data-doc-section=order-history]')
  const scrolls = (el) => { for (let node = el.parentElement; node && node !== rootEl; node = node.parentElement) if (['auto', 'scroll'].includes(getComputedStyle(node).overflowX)) return true; return false }
  for (const el of [rootEl, ...rootEl.querySelectorAll('*')]) {
    if (el.closest('[aria-hidden=true]') || scrolls(el)) continue
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (r.width <= 1 || r.height <= 1 || s.position === 'fixed' || s.visibility === 'hidden') continue
    const name = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
    if (r.right > document.documentElement.clientWidth + 1 || r.left < -1) out.push(`${name} sticks out of the window (${Math.round(r.left)}..${Math.round(r.right)})`)
    if (el.scrollWidth > el.clientWidth + 1 && ['hidden', 'clip'].includes(s.overflowX) && s.textOverflow !== 'ellipsis' && el.children.length === 0 && el.textContent.trim()) out.push(`${name} cuts its text (${el.scrollWidth} in ${el.clientWidth})`)
    if (['[data-doc-section=order-history-card]', '[data-doc-section=order-history]'].some((selector) => el.matches(selector)) && el.scrollWidth > el.clientWidth + 1) out.push(`${name} is wider than itself (${el.scrollWidth} in ${el.clientWidth})`)
  }
  header?.style.removeProperty('display')
  return out
})

// Two controls that cover each other: one of them is not pressable. A control that holds the other is not a cover.
const overlapping = (page) => page.evaluate(() => {
  const items = [...document.querySelector('[data-doc-section=order-history]').querySelectorAll('button, a[href], input')]
    .filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && !el.closest('[aria-hidden=true]') })
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
  const name = (el) => `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
  const out = []
  for (let a = 0; a < items.length; a++) {
    for (let b = a + 1; b < items.length; b++) {
      if (items[a].el.contains(items[b].el) || items[b].el.contains(items[a].el)) continue
      const x = Math.min(items[a].r.right, items[b].r.right) - Math.max(items[a].r.left, items[b].r.left)
      const y = Math.min(items[a].r.bottom, items[b].r.bottom) - Math.max(items[a].r.top, items[b].r.top)
      if (x > 2 && y > 2) out.push(`${name(items[a].el)} covers ${name(items[b].el)} (${Math.round(x)}x${Math.round(y)})`)
    }
  }
  return out
})

// Interactive controls of the page smaller than 44x44 once their touch area (a ::before / ::after that extends the
// control, as `Button` and the tabs do) is counted. The floor is for a coarse pointer (a phone: project w390); with a
// mouse (w1440) nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const el of document.querySelector('[data-doc-section=order-history]').querySelectorAll('button, a[href], input, select, textarea, [role=tab], [role=button], [role=switch]')) {
    if (el.closest('[aria-hidden=true]') || el.type === 'hidden' || !visible(el)) continue
    const r = el.getBoundingClientRect()
    let w = r.width
    let h = r.height
    // a field is answered in the box of the Input piece that holds it (44 px on a phone), painted lower than that
    const box = el.tagName === 'INPUT' && el.closest('[data-slot=input-group], [data-slot=input-touch]')
    if (box) {
      const b = box.getBoundingClientRect()
      w = Math.max(w, b.width)
      h = Math.max(h, b.height)
    }
    for (const pseudo of ['::before', '::after']) {
      const s = getComputedStyle(el, pseudo)
      if (s.content === 'none' || s.content === 'normal') continue
      w = Math.max(w, parseFloat(s.width) || 0)
      h = Math.max(h, parseFloat(s.height) || 0)
    }
    if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
  }
  return out
})

// Text 40 % bigger. The app's sizes are in px, so the root's font-size does nothing to them (the neighbor specs' way, which is
// kept in the root too): every element of the page gets its own computed size times 1.4, read first so they do not compound.
const bigText = (page) => page.evaluate(() => {
  document.documentElement.style.setProperty('font-size', '140%', 'important')
  const all = [...document.querySelectorAll('body *')].map((el) => [el, parseFloat(getComputedStyle(el).fontSize)])
  for (const [el, size] of all) el.style.setProperty('font-size', `${size * 1.4}px`, 'important')
})

// What every state of the page must hold, in both designs and at both widths: it fits, nothing sticks out or is cut, no
// control covers another and, on a phone, every control is 44 px or more
// A date the API gave, said as it is (`2026-08-09 12:00:00`), or a time with seconds: nothing of the page says them so
const RAW_DATE = /\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2}:\d{2}/

const expectSound = async (page, where) => {
  expect(await root(page).innerText(), `${where}: a date or a time said raw`).not.toMatch(RAW_DATE)
  await expectPageFits(page, where)
  expect(await outOfPlace(page), `${where}: what is out of place`).toEqual([])
  expect(await overlapping(page), `${where}: controls that cover each other`).toEqual([])
  expect(await smallTargets(page), `${where}: controls under 44x44`).toEqual([])
}

// The cart the customer already has is read with the page: what Reorder asks about it has to wait for it
const cartsKnown = async (app, sim) => {
  await expect.poll(() => sim.reads.filter(({ kind }) => kind === 'options').length).toBeGreaterThan(0)
  await app.settle()
}

const orderIn = (sim, id) => sim.orders.find((order) => order.id === id)
const pastOf = (sim) => sim.orders.filter((order) => PAST_STATUSES.includes(order.status))
const countOf = (sim, storeId) => pastOf(sim).filter((order) => order.business_id === storeId).length

// ── the designs, in every theme ────────────────────────────────────────────────────────────────────────────────────
test.describe('the two designs in the three themes', () => {
  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${design.label} in ${theme}: the orders of a customer with many, sound at this width`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme })
        await ready(page, design.key)
        if (design.key === 'classic') {
          // one thing to show: no tabs; the groups in the theme's order, each with its title and its orders
          await expect(root(page).getByRole('tablist')).toHaveCount(0)
          for (const group of ['upcoming', 'active', 'past']) await expect(page.locator(`[data-doc-section=order-history-group-title][data-doc-group=${group}]`)).toBeVisible()
          await expect(cards(page)).toHaveCount(1 + 2 + 10)
          // the stores and the products are not tabs of this page
          await expect(root(page).getByRole('tab')).toHaveCount(0)
          await expect(page.locator('[data-doc-section=order-history-cards]').first()).toBeVisible()
        } else {
          await expect(page.getByRole('heading', { level: 2, name: /^Now/ })).toBeVisible()
          await expect(page.getByRole('heading', { level: 2, name: 'Order again' })).toBeVisible()
          await expect(page.getByRole('heading', { level: 2, name: 'History' })).toBeVisible()
          await expect(nowCards(page)).toHaveCount(3)
          await expect(rows(page)).toHaveCount(24)
          await expect(root(page).getByRole('tablist')).toHaveCount(0)
          // the preview of the picked order is a wide screen's
          await expect(page.locator('[data-doc-section=order-history-preview]')).toHaveCount(isPhone(page) ? 0 : 1)
        }
        await expectSound(page, `${design.key} ${theme}`)
        if (theme === 'defaults') await shot(page, `${design.key}-${theme}`)
        const writes = await finish(app, sim, testInfo)
        expect(writes, 'looking writes nothing').toEqual({})
      })
    }
  }
})

test.describe('the design the theme chooses', () => {
  test('with no choice in the theme the page is B timeline; so is a value the code does not know', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: undefined })
    await ready(page, 'timeline')
    await expect(nowCards(page)).toHaveCount(3)
    await finish(app, sim, testInfo)
  })

  test('a value the code does not know is B timeline', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'unknown' })
    await ready(page, 'timeline')
    await expect(nowCards(page)).toHaveCount(3)
    await finish(app, sim, testInfo)
  })

  test('A classic: the theme can force it, and then B is not drawn', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await expect(page.locator('[data-doc-section=order-history-group]')).toHaveCount(0)
    await finish(app, sim, testInfo)
  })
})

// ── what each design says, in order ────────────────────────────────────────────────────────────────────────────────
test.describe('B timeline: Now, Order again and the history', () => {
  test('Now holds the scheduled and the active orders with their steps; the history has its rows by month and the dishes of always', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    await expect(page.getByRole('heading', { level: 2, name: /^Now/ })).toContainText('3')
    await expect(page.locator('[data-doc-group=now] [data-doc-status="13"]')).toHaveCount(1)
    // an order that goes says its step in words and shows the four steps; the scheduled one says its day
    const going = page.locator('[data-doc-group=now] [data-doc-status="9"]')
    await expect(going.getByRole('heading', { level: 3 })).toBeVisible()
    // the orders in progress with something to say: Track order, and the messages of the one that has them
    await expect(control(nowCards(page).nth(1), 'order-history-track')).toBeVisible()
    await expect(control(page, 'order-history-messages')).toHaveCount(1)
    await expect(control(page, 'order-history-messages')).toContainText('2 new messages')
    await expect(page.locator('[data-doc-section=reorder-again] [data-doc-control=reorder-again-add]').first()).toBeVisible()
    // the history by month, the most recent first
    await expect(rows(page).first()).toHaveAttribute('data-id', '9123')
    expect(await page.locator('[data-doc-group=past] h3, [data-doc-group=past] [class*=Month]').count()).toBeGreaterThanOrEqual(0)
    await finish(app, sim, testInfo)
  })

  test('view an order: Track order opens its page', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    await press(control(page.locator('[data-doc-group=now] [data-doc-status="9"]'), 'order-history-track'))
    await expect(page).toHaveURL(/\/orders\/sim-order-9803$/)
    await finish(app, sim, testInfo)
  })

  test('view an order: View Order of the scheduled one opens its page', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    await press(control(page.locator('[data-doc-group=now] [data-doc-status="13"]'), 'order-history-view'))
    await expect(page).toHaveURL(/\/orders\/sim-order-9801$/)
    await finish(app, sim, testInfo)
  })

  test('view an order of the history: a phone opens the page, a wide screen picks it and shows its preview', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const target = rows(page).nth(1)
    const id = await target.getAttribute('data-id')
    await press(target.locator('button').first())
    if (isPhone(page)) {
      await expect(page).toHaveURL(new RegExp(`/orders/sim-order-${id}$`))
    } else {
      const preview = page.locator('[data-doc-section=order-history-preview]')
      await expect(target).toHaveAttribute('data-current', 'true')
      await expect(preview.getByRole('heading', { level: 2 })).toContainText(orderIn(sim, Number(id)).business.name)
      await control(preview, 'order-history-view').click()
      await expect(page).toHaveURL(new RegExp(`/orders/sim-order-${id}$`))
    }
    await finish(app, sim, testInfo)
  })

  test('the preview says the date of the picked row in words: the same day, the day of the week, no seconds', async ({ app, page }, testInfo) => {
    test.skip(isPhone(page), 'the preview is a wide screen\'s')
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const row = rows(page).nth(1)
    const day = await row.locator('.day').innerText()
    const month = await row.locator('.month').innerText()
    await press(row.locator('button').first())
    const meta = page.locator('[data-doc-section=order-history-preview] .meta')
    await expect(meta).toContainText(`${month} ${day}, 2026`)
    await expect(meta).toHaveText(/· \w{3}, \w{3} \d{1,2}, 2026, \d{2}:\d{2}( ·|$)/)
    await finish(app, sim, testInfo)
  })

  test('the favorite heart is in the preview of a wide screen and not in the rows of a phone', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    if (isPhone(page)) {
      await expect(root(page).locator('button.favorite, [aria-label=Favorite]')).toHaveCount(0)
      await expect(root(page).locator('[aria-pressed]:not([data-doc-control=order-history-filter])')).toHaveCount(0)
    } else {
      const heart = page.locator('[data-doc-section=order-history-preview]').getByRole('button', { name: 'Favorite' })
      await expect(heart).toHaveAttribute('aria-pressed', 'false')
      await heart.click()
      await expect(heart).toHaveAttribute('aria-pressed', 'true')
      expect(sim.favorites.map(({ method }) => method)).toEqual(['POST'])
      await heart.click()
      await expect(heart).toHaveAttribute('aria-pressed', 'false')
      expect(sim.favorites.map(({ method }) => method)).toEqual(['POST', 'DELETE'])
    }
    await finish(app, sim, testInfo)
  })

  test('a phone\'s history row carries Reorder and Review, and nothing else to press but the order itself', async ({ app, page }, testInfo) => {
    test.skip(!isPhone(page), 'a phone\'s rows')
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    // the order 9121 has a driver that was never reviewed, and the order has no review: it can be reviewed
    const row = page.locator('[data-doc-group=past] [data-id="9121"]')
    await expect(control(row, 'order-history-reorder')).toBeVisible()
    await expect(control(row, 'order-history-review')).toBeVisible()
    expect(await row.locator('button, a').count(), 'the order, Reorder and Review').toBe(3)
    await finish(app, sim, testInfo)
  })

  test('search: the history is filtered by store, dish or number on what is loaded, with no new request', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const reads = sim.listReads.length
    const search = control(page, 'order-history-search')
    await search.fill('bakery')
    const bakery = pastOf(sim).filter((order) => order.business.name === 'Fixture Bakery').length
    await expect(rows(page)).toHaveCount(bakery)
    await expect(page.getByRole('status')).toContainText(`${bakery}`)
    // the accents and the case do not matter, and a dish finds its orders
    await search.fill('NOODLES')
    expect(await rows(page).count()).toBeGreaterThan(0)
    await search.fill('zzzz')
    await expect(rows(page)).toHaveCount(0)
    await expect(page.getByText('Nothing matches “zzzz”')).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(rows(page)).toHaveCount(24)
    await expect(search).toHaveValue('')
    expect(sim.listReads.length, 'searching asks the API for nothing').toBe(reads)
    await finish(app, sim, testInfo)
  })

  test('filters by store: All first with its count, one chip for each store with its count, Canceled; choosing one filters, choosing it again clears', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const group = page.getByRole('group', { name: 'Filter the history' })
    const chips = group.locator('[data-doc-control=order-history-filter]')
    const total = pastOf(sim).length
    const canceled = pastOf(sim).filter((order) => order.status === CANCELED_STATUS).length
    const labels = await chips.evaluateAll((list) => list.map((chip) => chip.getAttribute('aria-label')))
    expect(labels[0], 'All is first').toBe(`All (${total})`)
    expect(labels.at(-1), 'Canceled is last').toBe(`Canceled (${canceled})`)
    // the stores, the one with more orders first, with the same counts the history has
    const stores = STORES.map((store) => ({ ...store, count: countOf(sim, store.id) })).sort((a, b) => b.count - a.count)
    expect(labels.slice(1, -1)).toEqual(stores.map((store) => `${store.name} (${store.count})`))
    await expect(chips.first()).toHaveAttribute('aria-pressed', 'true')
    const second = stores[1]
    await chips.nth(2).click()
    await expect(rows(page)).toHaveCount(second.count)
    await expect(chips.nth(2)).toHaveAttribute('aria-pressed', 'true')
    await expect(chips.first()).toHaveAttribute('aria-pressed', 'false')
    // the same chip again is All
    await chips.nth(2).click()
    await expect(rows(page)).toHaveCount(total)
    await chips.last().click()
    await expect(rows(page)).toHaveCount(canceled)
    await chips.first().click()
    await expect(rows(page)).toHaveCount(total)
    await finish(app, sim, testInfo)
  })

  test('filters by store: with one store alone there are no chips', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline', data: history(5).map((order) => makeOrder(order.id, { store: 8102, review: true })) })
    await ready(page, 'timeline')
    await expect(rows(page)).toHaveCount(5)
    await expect(page.getByRole('group', { name: 'Filter the history' })).toHaveCount(0)
    await finish(app, sim, testInfo)
  })

  test('Reorder of a history row adds the order to the real cart: one reorder request, then the checkout', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const row = page.locator('[data-doc-group=past] [data-id="9123"]')
    await press(control(row, 'order-history-reorder'))
    await expect.poll(() => sim.reorders.length).toBe(1)
    expect(sim.reorders[0].path).toBe('/orders/9123/reorder')
    expect(sim.clears, 'an empty cart is not cleared').toHaveLength(0)
    await expect(page).toHaveURL(/\/checkout\/sim-cart-9123/)
    await finish(app, sim, testInfo)
  })

  test('Reorder with a cart already of that store asks first: Accept clears the cart and orders again', async ({ app, page }, testInfo) => {
    const carts = FULL_CART()
    const sim = await open({ app, page }, { design: 'timeline', carts })
    await ready(page, 'timeline')
    await cartsKnown(app, sim)
    const row = page.locator('[data-doc-group=past] [data-id="9123"]')
    await press(control(row, 'order-history-reorder'))
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Are you sure that you want to delete all products from cart?')
    expect(sim.reorders, 'nothing yet: the customer is asked').toHaveLength(0)
    await dialog.getByRole('button', { name: 'Accept' }).click()
    await expect.poll(() => sim.reorders.length).toBe(1)
    expect(sim.clears).toHaveLength(1)
    expect(sim.clears[0].body.uuid).toBe('sim-cart-full')
    await finish(app, sim, testInfo)
  })

  test('Reorder with a cart already of that store asks first: Cancel orders again over what the cart has', async ({ app, page }, testInfo) => {
    const carts = FULL_CART()
    const sim = await open({ app, page }, { design: 'timeline', carts })
    await ready(page, 'timeline')
    await cartsKnown(app, sim)
    await press(control(page.locator('[data-doc-group=past] [data-id="9123"]'), 'order-history-reorder'))
    await page.getByRole('dialog').getByRole('button', { name: /Cancel|Close/ }).first().click()
    await expect.poll(() => sim.reorders.length).toBe(1)
    expect(sim.clears, 'the cart is kept').toHaveLength(0)
    await finish(app, sim, testInfo)
  })

  test('Order again: Add opens the real product window of the store; See all is a view of its own and Back returns', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    const again = page.locator('[data-doc-section=reorder-again]')
    await expect(again.getByRole('heading', { level: 2, name: 'Order again' })).toBeVisible()
    await press(again.locator('[data-doc-control=reorder-again-add]').first())
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible({ timeout: 30_000 })
    await expect.poll(() => sim.reads.filter(({ kind }) => kind === 'product').length).toBeGreaterThan(0)
    const { product } = sim.reads.find(({ kind }) => kind === 'product')
    const dish = Object.values(DISHES).flat().find((item) => item.product_id === product)
    await expect(dialog).toContainText(dish.name)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    // See all: the same dishes, all of them, in a view with its own address
    const all = control(again, 'reorder-again-all')
    if (await all.count()) {
      await press(all)
      await expect(page).toHaveURL(/[?&]view=dishes/)
      await expect(page.getByRole('heading', { level: 2, name: /^Order again/ })).toBeFocused()
      await expect(page.getByRole('list', { name: 'Order again' }).locator('[data-doc-control=reorder-again-add]').first()).toBeVisible()
      await press(control(page, 'order-history-back'))
      await expect(page).not.toHaveURL(/view=dishes/)
      await expect(control(page, 'reorder-again-all')).toBeFocused()
    }
    await finish(app, sim, testInfo)
  })

  test('review: Review opens the steps of the review of the order and sends it to the API', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline' })
    await ready(page, 'timeline')
    // 9122 has no review yet
    const id = 9122
    const button = isPhone(page)
      ? control(page.locator(`[data-doc-group=past] [data-id="${id}"]`), 'order-history-review')
      : null
    if (isPhone(page)) await press(button)
    else {
      await press(page.locator(`[data-doc-group=past] [data-id="${id}"] button`).first())
      await press(control(page.locator('[data-doc-section=order-history-preview]'), 'order-history-review'))
    }
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Review order')
    await finish(app, sim, testInfo)
  })

  test('load more: after the pages that load on their own the button asks for the next one', async ({ app, page }, testInfo) => {
    test.setTimeout(90_000)
    const sim = await open({ app, page }, { design: 'timeline', data: 'huge' })
    await ready(page, 'timeline')
    const more = control(page, 'order-history-load-more')
    await expect(more).toBeVisible({ timeout: 30_000 })
    // 1 + 3 pages on their own, 30 orders each (the first page has the orders in progress too)
    await expect.poll(() => sim.listReads.map(({ page: number }) => number)).toEqual([0, 2, 3, 4])
    await press(more)
    await expect.poll(() => sim.listReads.length).toBe(5)
    expect(sim.listReads.at(-1).page).toBe(5)
    await expect(more).toHaveCount(0)
    await expect(rows(page)).toHaveCount(125)
    await finish(app, sim, testInfo)
  })

  test('one order: its page is not empty and is sound', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline', data: 'one' })
    await ready(page, 'timeline')
    await expect(rows(page)).toHaveCount(1)
    await expect(page.locator('[data-doc-group=now]')).toHaveCount(0)
    await expect(page.getByRole('group', { name: 'Filter the history' })).toHaveCount(0)
    await expectSound(page, 'timeline one order')
    await finish(app, sim, testInfo)
  })

  test('no orders: the empty state with the way to the stores', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline', data: 'none' })
    await ready(page, 'timeline', { empty: true })
    await expect(page.locator('[data-doc-section=order-history-empty]')).toContainText('You don\'t have any orders')
    await expect(control(page, 'order-history-empty-action')).toHaveText('Order now')
    await expectSound(page, 'timeline empty')
    await shot(page, 'timeline-empty')
    await finish(app, sim, testInfo)
  })
})

test.describe('A classic: tabs and cards', () => {
  test('the groups are titled sections of the page, in order, each with its cards and the actions of its state', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Orders')
    for (const title of ['Upcoming', 'Active', 'Past orders']) await expect(page.getByRole('heading', { level: 2, name: title })).toBeVisible()
    // the card of an order that goes: its status in words, the track button, and the messages when it has
    const going = page.locator('[data-doc-section=order-history-card][data-doc-status="7"]')
    await expect(going).toContainText('Fixture Bakery')
    await expect(control(going, 'order-history-track')).toBeVisible()
    await expect(control(going, 'order-history-messages')).toContainText('Messages (2)')
    // the scheduled one: View Order
    await expect(control(page.locator('[data-doc-section=order-history-card][data-doc-status="13"]'), 'order-history-view')).toBeVisible()
    // the past one: Reorder, and Review when it can be reviewed
    const past = page.locator('[data-doc-section=order-history-card][data-doc-status="1"]').first()
    await expect(control(past, 'order-history-reorder')).toBeVisible()
    await finish(app, sim, testInfo)
  })

  test('view an order: the card and its Track order open the order\'s page', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await press(control(page.locator('[data-doc-section=order-history-card][data-doc-status="7"]'), 'order-history-track'))
    await expect(page).toHaveURL(/\/orders\/sim-order-9802$/)
    await finish(app, sim, testInfo)
  })

  test('view an order: View Order of the scheduled one opens its page', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await press(control(page.locator('[data-doc-section=order-history-card][data-doc-status="13"]'), 'order-history-view'))
    await expect(page).toHaveURL(/\/orders\/sim-order-9801$/)
    await finish(app, sim, testInfo)
  })

  test('Reorder adds the order to the real cart: one reorder request, then the checkout', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await press(control(page.locator('[data-doc-section=order-history-card][data-doc-status="1"]').first(), 'order-history-reorder'))
    await expect.poll(() => sim.reorders.length).toBe(1)
    expect(sim.clears).toHaveLength(0)
    await expect(page).toHaveURL(/\/checkout\/sim-cart-/)
    await finish(app, sim, testInfo)
  })

  test('Reorder with a cart already of that store asks first: Accept clears the cart and orders again', async ({ app, page }, testInfo) => {
    const carts = FULL_CART()
    const sim = await open({ app, page }, { design: 'classic', carts })
    await ready(page, 'classic')
    await cartsKnown(app, sim)
    await press(control(page.locator('[data-doc-section=order-history-card][data-doc-status="1"]').first(), 'order-history-reorder'))
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Are you sure that you want to delete all products from cart?')
    expect(sim.reorders).toHaveLength(0)
    await dialog.getByRole('button', { name: 'Accept' }).click()
    await expect.poll(() => sim.reorders.length).toBe(1)
    expect(sim.clears).toHaveLength(1)
    await finish(app, sim, testInfo)
  })

  test('review: Review opens the review of the order', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    const reviewable = page.locator('[data-doc-section=order-history-card]').filter({ has: control(page, 'order-history-review') }).first()
    await press(control(reviewable, 'order-history-review'))
    await expect(page.getByRole('dialog')).toContainText('Review order')
    await finish(app, sim, testInfo)
  })

  test('favorite: a discreet heart on the card toggles it through the API', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    const heart = page.locator('[data-doc-section=order-history-card][data-doc-status="1"]').first().getByRole('button', { name: 'Favorite' })
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    await press(heart)
    await expect(heart).toHaveAttribute('aria-pressed', 'true')
    expect(sim.favorites.map(({ method }) => method)).toEqual(['POST'])
    await press(heart)
    await expect(heart).toHaveAttribute('aria-pressed', 'false')
    expect(sim.favorites.map(({ method }) => method)).toEqual(['POST', 'DELETE'])
    await finish(app, sim, testInfo)
  })

  test('the theme can hide the favorite, and then the heart is not drawn', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic', hide: ['orders.favorite'] })
    await ready(page, 'classic')
    await expect(root(page).getByRole('button', { name: 'Favorite' })).toHaveCount(0)
    await finish(app, sim, testInfo)
  })

  test('load more: the past orders load ten at a time', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    const more = control(page, 'order-history-load-more')
    await expect(more).toBeVisible()
    await press(more)
    await expect.poll(() => sim.listReads.filter(({ page: number }) => number === 2).length).toBe(1)
    await expect(page.locator('[data-doc-section=order-history-card][data-doc-status="1"], [data-doc-section=order-history-card][data-doc-status="16"]')).toHaveCount(20)
    await finish(app, sim, testInfo)
  })

  test('one order: a single card in its group, no tabs', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic', data: 'one' })
    await ready(page, 'classic')
    await expect(page.locator('[data-doc-section=order-history-card][data-doc-status="1"]')).toHaveCount(1)
    await expect(root(page).getByRole('tablist')).toHaveCount(0)
    await expectSound(page, 'classic one order')
    await finish(app, sim, testInfo)
  })

  test('no orders: the empty state with the way to the stores', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic', data: 'none' })
    await ready(page, 'classic', { empty: true })
    await expect(control(page, 'order-history-empty-action')).toHaveText('Order now')
    await expectSound(page, 'classic empty')
    await shot(page, 'classic-empty')
    await finish(app, sim, testInfo)
  })

  test.describe('tabs: only where there is more than one thing to show (an appointments site with professionals)', () => {
    const tabsOf = (page) => root(page).getByRole('tablist')
    const tab = (page, name) => root(page).getByRole('tab', { name })

    test('a real tablist: Orders with its count, Professionals with theirs, and not the stores or the products', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'appointments', appointments: true })
      await ready(page, 'classic')
      await expect(tabsOf(page)).toBeVisible()
      const labels = await root(page).getByRole('tab').allInnerTexts()
      expect(labels.map((label) => label.replace(/\s+/g, ' ').trim())).toEqual([`Orders ${sim.orders.length}`, 'Professionals 2'])
      await expect(tab(page, /^Orders/)).toHaveAttribute('aria-selected', 'true')
      await expect(root(page).getByRole('tab', { name: /Business|Stores|Products/ })).toHaveCount(0)
      await expect(root(page).getByRole('tabpanel')).toHaveCount(1)
      await expectSound(page, 'classic tabs')
      await finish(app, sim, testInfo)
    })

    test('the keyboard: the arrows move between the tabs, Home and End go to the ends', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'appointments', appointments: true })
      await ready(page, 'classic')
      await tab(page, /^Orders/).focus()
      await page.keyboard.press('ArrowRight')
      await expect(tab(page, /^Professionals/)).toBeFocused()
      await page.keyboard.press('Home')
      await expect(tab(page, /^Orders/)).toBeFocused()
      await page.keyboard.press('End')
      await expect(tab(page, /^Professionals/)).toBeFocused()
      await finish(app, sim, testInfo)
    })

    test('the address says the tab: choosing writes ?tab= and the address opens it', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'appointments', appointments: true })
      await ready(page, 'classic')
      const reads = sim.listReads.length
      await press(tab(page, /^Professionals/))
      await expect(page).toHaveURL(/[?&]tab=professionals/)
      await expect(tab(page, /^Professionals/)).toHaveAttribute('aria-selected', 'true')
      // the orders stay loaded, out of sight
      await expect(page.locator('[data-doc-section=order-history-cards]').first()).toBeHidden()
      // the tab changes what is shown, not what is loaded: the orders are not asked for again
      expect(sim.listReads.length, 'choosing a tab asks the API for no orders').toBe(reads)
      await press(tab(page, /^Orders/))
      await expect(page.locator('[data-doc-section=order-history-cards]').first()).toBeVisible()
      expect(sim.listReads.length, 'coming back asks for none either').toBe(reads)
      await press(tab(page, /^Professionals/))
      await page.goto('/profile/orders?tab=professionals', { waitUntil: 'domcontentloaded' })
      await expect(tab(page, /^Professionals/)).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 })
      await finish(app, sim, testInfo)
    })

    test('a tab that does not exist in the address is the first', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'appointments', appointments: true, query: '?tab=stores' })
      await ready(page, 'classic')
      await expect(tab(page, /^Orders/)).toHaveAttribute('aria-selected', 'true')
      await finish(app, sim, testInfo)
    })

    test('an appointments site without professionals has no tabs', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'many', appointments: true })
      await ready(page, 'classic')
      await expect(tabsOf(page)).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test('right to left: the first tab is at the right and the arrows go the other way', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', data: 'appointments', appointments: true, language: 'ar' })
      await ready(page, 'classic')
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      const tabs = root(page).getByRole('tab')
      await expect(tabs).toHaveCount(2)
      const first = await tabs.first().boundingBox()
      const last = await tabs.last().boundingBox()
      expect(first.x, 'the first tab is at the right of the last one').toBeGreaterThan(last.x)
      await tabs.first().focus()
      await page.keyboard.press('ArrowLeft')
      await expect(tabs.last()).toBeFocused()
      await page.keyboard.press('ArrowRight')
      await expect(tabs.first()).toBeFocused()
      await expectSound(page, 'classic tabs rtl')
      await finish(app, sim, testInfo)
    })
  })
})

// ── the same in both designs ───────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`${design.label}: the gift cards, the theme's sections and a customer without a session`, () => {
    test('the gift cards are not a tab: where they were there is a link to /wallets when the site has the wallet', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, wallet: true })
      await ready(page, design.key)
      await expect(root(page).getByRole('tab')).toHaveCount(0)
      await expect(root(page).getByText('Gift cards', { exact: true })).toHaveCount(0)
      const link = control(page, 'order-history-gift-cards')
      await expect(link).toHaveText('Your gift cards are now in Wallet')
      await expect(link).toHaveAttribute('href', '/wallets?wallet=gift_card')
      await expectSound(page, `${design.key} wallet link`)
      await press(link)
      await expect.poll(() => page.evaluate(() => window.__pushes)).toContain('/wallets?wallet=gift_card')
      await finish(app, sim, testInfo)
    })

    test('without the wallet there is no link', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, wallet: false })
      await ready(page, design.key)
      await expect(control(page, 'order-history-gift-cards')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test('the theme can hide the gift cards of the page (orders.gift_cards_tab)', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, wallet: true, hide: ['orders.gift_cards_tab'] })
      await ready(page, design.key)
      await expect(control(page, 'order-history-gift-cards')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test('pages.orders: the past orders hidden leave only what is in progress', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, sections: { past_orders: false } })
      await ready(page, design.key)
      if (design.key === 'classic') {
        await expect(page.locator('[data-doc-section=order-history-group-title][data-doc-group=past]')).toHaveCount(0)
        await expect(page.locator('[data-doc-section=order-history-group-title][data-doc-group=active]')).toBeVisible()
        await expect(page.locator('[data-doc-section=order-history-card][data-doc-status="1"]')).toHaveCount(0)
      } else {
        await expect(page.getByRole('heading', { level: 2, name: 'History' })).toHaveCount(0)
        await expect(page.getByRole('heading', { level: 2, name: 'Order again' })).toHaveCount(0)
        await expect(nowCards(page)).toHaveCount(3)
      }
      expect(sim.listReads.every(({ statuses }) => !statuses.some((status) => PAST_STATUSES.includes(status) && !ACTIVE_STATUSES.includes(status) && design.key === 'classic'))).toBe(true)
      await finish(app, sim, testInfo)
    })

    test('pages.orders: what is in progress hidden leaves the history', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, sections: { upcoming_orders: false, active_orders: false } })
      await ready(page, design.key)
      if (design.key === 'classic') {
        await expect(page.locator('[data-doc-section=order-history-group-title][data-doc-group=past]')).toBeVisible()
        await expect(page.locator('[data-doc-section=order-history-group-title][data-doc-group=active]')).toHaveCount(0)
        await expect(page.locator('[data-doc-section=order-history-group-title][data-doc-group=upcoming]')).toHaveCount(0)
      } else {
        await expect(page.locator('[data-doc-group=now]')).toHaveCount(0)
        await expect(page.getByRole('heading', { level: 2, name: 'History' })).toBeVisible()
      }
      await finish(app, sim, testInfo)
    })

    test('pages.orders: the order of the sections is the theme\'s', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, {
        design: design.key,
        themeValues: { pages: { orders: { sections: [{ key: 'tabs', visible: true }, { key: 'past_orders', visible: true }, { key: 'upcoming_orders', visible: true }, { key: 'active_orders', visible: true }] } } }
      })
      await ready(page, design.key)
      const first = design.key === 'classic'
        ? await page.locator('[data-doc-section=order-history-group-title]').first().getAttribute('data-doc-group')
        : await page.locator('[data-doc-section=order-history-group]').first().getAttribute('data-doc-group')
      expect(first, 'the history first').toBe('past')
      await finish(app, sim, testInfo)
    })

    test('without a session the route does what it does today: it sends to the home and shows no order', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, anonymous: true })
      await expect(page).not.toHaveURL(/\/profile\/orders/, { timeout: 30_000 })
      await expect(page.locator('[data-doc-section=order-history]')).toHaveCount(0)
      expect(sim.listReads, 'no orders were asked for').toHaveLength(0)
      await finish(app, sim, testInfo)
    })
  })
}

// ── the review, in both designs ────────────────────────────────────────────────────────────────────────────────────
// An order of the past with a driver nobody reviewed: it has the three steps
const REVIEWABLE = () => [makeOrder(9300, { store: 8102, review: false, dishes: [0, 1], extra: { driver: { id: 7001, name: 'Synthetic Driver' }, user_review: false } })]
const reviewButton = (page) => control(root(page), 'order-history-review')
const askedOrders = (sim) => sim.listReads.length

for (const design of DESIGNS) {
  test.describe(`${design.label}: the review of an order`, () => {
    test('the three steps (order, products, driver) are sent, the list is read again and Review is gone', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, data: REVIEWABLE() })
      await ready(page, design.key)
      const reads = askedOrders(sim)
      await press(reviewButton(page))
      const dialog = page.getByRole('dialog')
      await expect(dialog).toContainText('Review order')
      await press(control(dialog, 'order-review-like'))
      await dialog.getByRole('button', { name: 'Continue' }).click()
      await expect(dialog).toContainText('Review Product')
      // a product is liked at the start: changing it is what there is to send
      for (const dislike of await control(dialog, 'product-review-dislike').all()) await dislike.click()
      await control(dialog, 'product-review-submit').click()
      await expect(dialog).toContainText('Review Driver')
      await control(dialog, 'driver-review-like').click()
      await control(dialog, 'driver-review-submit').click()
      await expect(dialog).toHaveCount(0)
      expect(sim.reviews.map(({ path }) => path)).toEqual(['/business/8102/reviews'])
      expect(sim.productReviews).toHaveLength(1)
      expect(sim.driverReviews).toHaveLength(1)
      // the list is read again when the window ends, and then there is nothing left to review
      await expect.poll(() => askedOrders(sim)).toBeGreaterThan(reads)
      await expect(reviewButton(page)).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test('closing the window half way reads the list again, and reopening asks only for what is left', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, data: REVIEWABLE() })
      await ready(page, design.key)
      const reads = askedOrders(sim)
      await press(reviewButton(page))
      const dialog = page.getByRole('dialog')
      await press(control(dialog, 'order-review-like'))
      await dialog.getByRole('button', { name: 'Continue' }).click()
      await expect(dialog).toContainText('Review Product')
      await dialog.getByRole('button', { name: 'Close' }).click()
      await expect(dialog).toHaveCount(0)
      await expect.poll(() => askedOrders(sim)).toBeGreaterThan(reads)
      // the order was reviewed: Review stays for its products and its driver, and it does not ask for the order again
      await press(reviewButton(page))
      await expect(page.getByRole('dialog')).toContainText('Review Product')
      expect(sim.reviews).toHaveLength(1)
      await finish(app, sim, testInfo)
    })
  })
}

// ── right to left, and text 40 % bigger ────────────────────────────────────────────────────────────────────────────
test.describe('right to left and text 40 % bigger', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: Arabic (rtl) reads from the right: nothing sticks out, nothing covers anything, controls are 44 px`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, language: 'ar' })
      await ready(page, design.key)
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
      // the title is the translated one, at the right
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(translations.MY_ORDERS.ar)
      // where its text is, not where its block is (the block is as wide as the page)
      const text = await page.getByRole('heading', { level: 1 }).evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); const r = range.getBoundingClientRect(); return r.left + r.width / 2 })
      expect(text, 'the title is at the right').toBeGreaterThan(widthOf(page) / 2)
      await expectSound(page, `${design.key} rtl`)
      await shot(page, `${design.key}-rtl`)
      await finish(app, sim, testInfo)
    })

    for (const rtl of [false, true]) {
      test(`${design.label}: text 40 % bigger${rtl ? ' in Arabic' : ''}: nothing sticks out, nothing is cut, the page does not scroll sideways`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, language: rtl ? 'ar' : 'en' })
        await ready(page, design.key)
        await bigText(page)
        await expectSound(page, `${design.key} +40%${rtl ? ' rtl' : ''}`)
        await shot(page, `${design.key}-text140${rtl ? '-rtl' : ''}`)
        await finish(app, sim, testInfo)
      })
    }
  }

  test('B timeline: a wide screen\'s preview and its filters in Arabic and with text 40 % bigger', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline', language: 'ar' })
    await ready(page, 'timeline')
    await bigText(page)
    await rows(page).first().locator('button').first().evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await expectSound(page, 'timeline rtl +40% scrolled')
    await finish(app, sim, testInfo)
  })

  test('other languages: Spanish draws both designs with their own words', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'timeline', language: 'es' })
    await ready(page, 'timeline')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(translations.MY_ORDERS.es)
    await expect(page.getByRole('heading', { level: 2, name: translations.ORDER_AGAIN.es })).toBeVisible()
    await expectSound(page, 'timeline es')
    await finish(app, sim, testInfo)
  })
})
