import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { disableMotion } from '../docs/lib/capture.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes (Favoritos): the favorites page (/favorite) in its two designs, B `sections` (the default: one page, a
// section for each kind) and A `classic` (real tabs, `?tab=`), forced by the theme (`components.favorites.base.template`),
// and without a session, at 390 and 1440 (the projects of playwright.web.config.js) and in three themes (`defaults` light,
// `grill` dark, `cafe` a strong brand: the design system's own test themes).
//
// Safety. Nothing here writes for real. The whole favorites API is a small simulated backend (`Shelf`, below) answered in
// front of the docs network guard: every read (the favorite lists, the stores and orders they point to) comes from the
// fixture data of this file; every write (remove / save a favorite, reorder, the click tracking) is answered, counted and
// compared with the writes the test expects; any other write is aborted and fails the test, and any host that is not the dev
// server or a fixture host is aborted. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors and
// raw text.
const API = 'https://api.docs.invalid'
const USER = 9301
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const PHOTO = '/e2e/docs/assets/synthetic-business-header.svg'
const THEMES = ['defaults', 'grill', 'cafe']
const KNOWN_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.onesignal.com', 'www.google-analytics.com', 'purecatamphetamine.github.io', 'google-redirect.plugins.orderingplus.com', new URL(APP_ORIGIN).host])

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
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
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const arabicDictionary = () => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts.ar).map(([key, texts]) => [key, texts.ar]))
const hexToRgb = (hex) => (/^#[0-9a-f]{6}$/i.test(hex) ? `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})` : null)

// ── the favorites ───────────────────────────────────────────────────────────────────────────────────────────────────
const NAMES = ['Synthetic Kitchen', 'Fixture Noodle House', 'Sample Taco Corner', 'Docs Pizza Oven', 'Mock Burger Barn', 'Stand-in Sushi Bar', 'Specimen Salad Studio', 'Placeholder Bakery', 'Test Grill Yard', 'Demo Dumpling Den']
// the 4th and the 7th are closed: the page puts the open ones first
const CLOSED = new Set([8104, 8107])
const makeStore = (index) => ({
  id: 8101 + index,
  name: NAMES[index],
  description: 'Synthetic favorite store',
  header: '',
  logo: '',
  location: { lat: 30.27 + index * 0.01, lng: -97.74 },
  address: `${100 + index} Synthetic Market Street`,
  ribbon: index === 1 ? { enabled: true, text: 'New', color: '#1F5C4A', shape: 'capsule_shape' } : { enabled: false },
  timezone: 'America/Chicago',
  schedule: [],
  today: CLOSED.has(8101 + index)
    ? { enabled: true, lapses: [{ open: { hour: 6, minute: 0 }, close: { hour: 6, minute: 30 } }] }
    : { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] },
  open: !CLOSED.has(8101 + index),
  // one is free, one has no price at all, one has no time: nothing is painted as "$0" or "0 min"
  delivery_price: index === 0 ? 0 : index === 2 ? null : 2.5 + index * 0.25,
  delivery_time: index === 3 ? null : index === 0 ? '00:00' : `00:${15 + index}`,
  pickup_time: '00:10',
  reviews: { total: 4.2 + (index % 5) / 10, reviews_count: 20 + index },
  featured: index === 0,
  offers: [],
  food: true,
  types: [{ id: 1, name: 'Synthetic food' }],
  slug: NAMES[index].toLowerCase().replace(/ /g, '-'),
  enabled: true,
  disabled_reason: null,
  available_drivers_count: 2,
  activated_orders: 1
})
const STORES = Array.from({ length: 10 }, (_, index) => makeStore(index))

const DISH_NAMES = ['Synthetic Bowl', 'Fixture Noodle Soup', 'Sample Taco Trio', 'Docs Margherita', 'Mock Smash Burger', 'Stand-in Salmon Roll', 'Specimen Green Salad', 'Placeholder Croissant', 'Test Grilled Corn', 'Demo Pork Dumplings', 'Synthetic Berry Treat', 'Fixture Lemon Tart']
const storeRef = (store) => ({ id: store.id, name: store.name, slug: store.slug, logo: '', open: store.open })
const makeDish = (index) => ({
  id: 8201 + index,
  name: DISH_NAMES[index],
  description: 'Synthetic favorite dish',
  price: 7 + index,
  images: index % 4 === 0 ? PHOTO : '',
  favorite: true,
  inventoried: false,
  quantity: 10,
  category_id: 8300 + index,
  category: { id: 8300 + index },
  // the second is sold in three stores (the page asks which), the third nowhere (it says so)
  businesses: index === 1 ? STORES.slice(0, 3).map(storeRef) : index === 2 ? [] : [storeRef(STORES[index % STORES.length])]
})
const DISHES = Array.from({ length: 12 }, (_, index) => makeDish(index))

const makeOrder = (index) => ({
  id: 8401 + index,
  uuid: `docs-order-uuid-${8401 + index}`,
  status: index === 1 ? 1 : 1,
  delivery_type: 1,
  delivery_datetime_utc: '2026-08-01 17:00:00',
  total: 19 + index,
  summary: { total: 19 + index },
  favorite: true,
  products: [{ id: 8201, name: 'Synthetic Bowl' }, { id: 8203, name: 'Sample Taco Trio' }],
  business_id: STORES[index].id,
  business: { id: STORES[index].id, name: STORES[index].name, slug: STORES[index].slug, logo: '' },
  cart: { uuid: `docs-cart-${index}` },
  // the first one was reviewed, the second was not: the page offers Review only to the second
  review: index === 0 ? { id: 1 } : null,
  user_review: null
})
const ORDERS = Array.from({ length: 3 }, (_, index) => makeOrder(index))

const ADDRESS = { address: '100 Synthetic Market Street, Test City, TX 78701', location: { lat: 30.2672, lng: -97.7431 } }

const KIND_OF = { favorite_businesses: 'stores', favorite_products: 'dishes', favorite_orders: 'orders' }

// The simulated API of the favorites. `ids` is what the account saved, `writes` every write the page made, `reads` every
// read of the favorite lists, `failing` how many next reads of a kind answer an error (with a witness text no one may read).
class Shelf {
  constructor ({ stores = STORES.map(({ id }) => id), dishes = DISHES.map(({ id }) => id), orders = ORDERS.map(({ id }) => id), address = null, failing = {} } = {}) {
    this.ids = { stores: [...stores], dishes: [...dishes], orders: [...orders] }
    this.address = address
    this.failing = { ...failing }
    this.writes = []
    this.reads = []
    this.unmocked = []
    this.aborted = []
    this.distances = []
    this.locations = []
  }
}

const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
const parseBody = (request) => {
  try { return JSON.parse(request.postData() || 'null') ?? {} } catch { return {} }
}
const paging = (count) => ({ pagination: { current_page: 1, page_size: 20, total_pages: 1, total: count, from: count ? 1 : 0, to: count } })
const idsOfWhere = (url) => {
  try { return JSON.parse(url.searchParams.get('where')).conditions.find(({ attribute }) => attribute === 'id').value } catch { return null }
}

// Opens `/favorite` over the docs `favorites` fixture.
//   shelf    the simulated account
//   themeId  'defaults' | 'grill' | 'cafe'
//   template 'classic' | 'sections' | undefined (the store never chose: the default)
//   hidden   keys of `visibility` the theme turns off
//   guest    no session
//   rtl      Arabic
//   witness  a text no one may read (the raw failure of the API)
const open = async ({ app, page }, route, { shelf = new Shelf(), themeId = 'defaults', template, hidden = [], guest = false, rtl = false, witness } = {}) => {
  const net = { shelf }
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('favorites', route, {
      authenticated: !guest,
      clock: false,
      mutate: (loaded) => {
        const values = structuredClone(envelopes[themeId].values)
        values.components ||= {}
        values.components.favorites = { base: { ...(values.components.favorites?.base ?? {}) } }
        if (template) values.components.favorites.base.template = template
        // a store that never chose a design has no key: the page takes the default
        else delete values.components.favorites.base.template
        const merged = deepMerge(deepMerge(values, loaded.firstLoad.theme?.values ?? {}), { visibility: { 'orders.review_order_button': true, 'orders.reorder_button': true, ...Object.fromEntries(hidden.map((key) => [key, false])) } })
        if (template) merged.components.favorites.base.template = template
        loaded.firstLoad.theme = { version: 2, values: merged }
        net.theme = merged
        // the customer orders for delivery (fees and times show), and the order may carry an address
        loaded.firstLoad.configs.default_order_type = { key: 'default_order_type', value: 'delivery' }
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))
  if (witness) await page.addInitScript((text) => { window.__TEXT_WATCH__.witnesses.push(text) }, witness)

  await page.route('**/*', async (pageRoute) => {
    const request = pageRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    if (url.origin !== API) {
      // a blob: URL is the page's own memory (WebKit lists it as a request), never a host
      if (url.protocol !== 'blob:' && !KNOWN_HOSTS.has(url.host)) {
        shelf.aborted.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      if (isWrite && url.origin !== APP_ORIGIN) {
        shelf.unmocked.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      return pageRoute.fallback()
    }
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && method === 'GET' && /\/languages$/.test(path)) return reply(pageRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && method === 'GET' && /\/translations$/.test(path)) return reply(pageRoute, arabicDictionary())

    const own = path.match(new RegExp(`^/users/${USER}/(favorite_businesses|favorite_products|favorite_orders)(?:/(\\d+))?$`))
    if (own) {
      const kind = KIND_OF[own[1]]
      const id = own[2] && Number(own[2])
      if (method === 'GET') {
        shelf.reads.push(own[1])
        if (shelf.failing[kind] > 0) {
          shelf.failing[kind] -= 1
          return pageRoute.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: [witness || 'SQLSTATE[HY000] connection refused'] }) })
        }
        const ids = shelf.ids[kind]
        const rows = kind === 'dishes' ? ids.map((dishId) => ({ product: DISHES.find(({ id: known }) => known === dishId) })) : ids.map((objectId) => ({ id: objectId + 1500, object_id: objectId }))
        return reply(pageRoute, rows, paging(ids.length))
      }
      const body = parseBody(request)
      shelf.writes.push({ method, path, body })
      if (method === 'DELETE' && id) {
        shelf.ids[kind] = shelf.ids[kind].filter((known) => known !== id)
        return reply(pageRoute, { id })
      }
      if (method === 'POST' && body.object_id) {
        if (!shelf.ids[kind].includes(body.object_id)) shelf.ids[kind].push(body.object_id)
        return reply(pageRoute, { id: body.object_id })
      }
      shelf.writes.pop()
      shelf.unmocked.push(`${method} ${path}`)
      return pageRoute.abort('blockedbyclient')
    }
    // the stores and the orders the favorites point to
    if (method === 'GET' && path === '/businesses' && idsOfWhere(url)) {
      const point = JSON.parse(url.searchParams.get('location') || '{"lat":0,"lng":0}')
      const real = point.lat !== 0 || point.lng !== 0
      shelf.distances.push(real)
      shelf.locations.push(url.searchParams.get('location'))
      // 0,0 is no place: the API still measures from it, and what it answers means nothing
      const rows = idsOfWhere(url).map((id) => STORES.find((store) => store.id === id)).filter(Boolean).map((store, index) => ({ ...store, favorite: true, distance: real ? 1.2 + index * 0.8 : 9876.5 }))
      return reply(pageRoute, rows)
    }
    if (method === 'GET' && path === '/orders' && idsOfWhere(url)) {
      return reply(pageRoute, idsOfWhere(url).map((id) => ORDERS.find((known) => known.id === id)).filter(Boolean).map((known) => ({ ...known, favorite: true })))
    }
    if (method === 'GET' && path === '/order_options') {
      return reply(pageRoute, { user_id: USER, type: 1, address_id: shelf.address ? 9701 : null, address: shelf.address ?? {}, carts: [] })
    }
    if (isWrite) {
      const body = parseBody(request)
      if (method === 'POST' && /^\/tracking_events$/.test(path)) {
        shelf.writes.push({ method, path, body })
        return reply(pageRoute, true)
      }
      const reorder = path.match(/^\/orders\/(\d+)\/reorder$/)
      if (method === 'POST' && reorder) {
        shelf.writes.push({ method, path, body })
        const order = ORDERS.find(({ id }) => id === Number(reorder[1]))
        // a real cart line has its code (the cart keys its lines by it)
        return reply(pageRoute, { uuid: `docs-cart-uuid-${order.id}`, business_id: order.business_id, business: { slug: order.business.slug }, products: order.products.map((product) => ({ ...product, code: `docs-line-${product.id}`, valid: true })) })
      }
      shelf.unmocked.push(`${method} ${path}`)
      return pageRoute.abort('blockedbyclient')
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return pageRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator("[data-doc-section='favorites']")
const sectionOf = (page, kind) => page.locator(`[data-doc-section='favorites-list'][data-doc-kind='${kind}']`)
const tabsOf = (page) => page.getByRole('tablist', { name: 'Kinds of favorites' })
const tabOf = (page, kind) => page.locator(`[data-doc-control='favorites-tab'][data-doc-tab='${kind}']`)
// (found by its heading, not by its link: a row that was taken off is out of the accessibility tree, and its Undo is not)
const storeItem = (page, name) => sectionOf(page, 'stores').locator('li').filter({ has: page.locator('h3', { hasText: name }) })
const dishItem = (page, name) => page.locator('li').filter({ has: page.locator("[data-doc-section='favorite-dish-card']", { hasText: name }) })
const orderItem = (page, id) => page.locator('li').filter({ has: page.locator(`[data-doc-section='favorite-order-card'][data-doc-order-id='${id}']`) })
// the page's sections (stores and dishes) hold fewer cards and its index folds below 900 px (SectionsFavorites WIDE)
const isPhone = (page) => page.viewportSize().width < 900
const widthOf = (page) => page.viewportSize().width

// The page is drawn: its template, and either what it holds or its state
const ready = async (page, design, { state } = {}) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design)
  if (state) await expect(page.locator(`[data-doc-state='${state}']`).last()).toBeVisible({ timeout: 30_000 })
  else await expect(page.locator('[data-doc-section=favorites-list]:visible').first()).toBeVisible({ timeout: 30_000 })
  await expect(page.locator("[data-doc-state='loading']")).toHaveCount(0)
}

const writesOf = (net) => net.shelf.writes.map(({ method, path }) => `${method} ${path.replace(`/users/${USER}`, '/users/:id')}`)
const expectOnlySimulatedWrites = (app, net, expected) => {
  expect(net.shelf.unmocked, 'a write the spec does not simulate').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write with no mock').toEqual([])
  expect(net.shelf.aborted, 'a request to a host that is not the dev server or a fixture').toEqual([])
  if (expected) expect(writesOf(net), 'the writes the page made').toEqual(expected)
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
const expectNoHorizontalScroll = async (page, where) => {
  // the page's own overflow; the app header is another zone (in RTL on a phone its `#left-side` ends 2 px outside, a known bug of the header)
  const { scroll, client } = await page.evaluate(() => {
    const header = document.querySelector('[data-app-header]')
    if (header) header.style.display = 'none'
    const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
    if (header) header.style.display = ''
    return { scroll, client: document.documentElement.clientWidth }
  })
  expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// Controls under 44x44 once their touch area (a ::before / ::after that extends the control) is counted; the floor is for a
// coarse pointer (the phone, project w390), with a mouse nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('aria-label') || el.getAttribute('data-doc-control') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const root of document.querySelectorAll("[data-doc-section='favorites']")) {
    for (const el of root.querySelectorAll('button, a[href], input, select, textarea, [role=tab], [role=button]')) {
      if (el.getAttribute('aria-hidden') === 'true' || el.closest('[inert]') || !visible(el)) continue
      const r = el.getBoundingClientRect()
      let w = r.width
      let h = r.height
      for (const pseudo of ['::before', '::after']) {
        const st = getComputedStyle(el, pseudo)
        if (st.content === 'none' || st.content === 'normal') continue
        w = Math.max(w, parseFloat(st.width) || 0)
        h = Math.max(h, parseFloat(st.height) || 0)
      }
      if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
    }
  }
  return out
})

// A control whose text does not fit it (clipped, or spilling out of its box)
const clippedControls = (page) => page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll("[data-doc-section='favorites'] button, [data-doc-section='favorites'] [role=tab]")) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0 || !el.textContent.trim() || el.closest('[inert]')) continue
    if (el.scrollWidth > el.clientWidth + 1) out.push(`${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40)}: ${el.scrollWidth} > ${el.clientWidth}`)
  }
  return out
})

const expectFits = async (page, where) => {
  await expectNoHorizontalScroll(page, where)
  expect(await clippedControls(page), `${where}: controls that clip their text`).toEqual([])
  expect(await smallTargets(page), `${where}: controls under 44x44`).toEqual([])
}

// never "$0" as a fee nor "0 min" as a time (a figure the store has not is not painted; a fee of 0 says "Free delivery")
const expectNoZeroFigures = async (page) => {
  const text = await root(page).innerText()
  expect(text, 'a fee of "$0" is painted').not.toMatch(/\$\s?0(\.00)?(?![\d.])/)
  expect(text, 'a time of "0 min" is painted').not.toMatch(/(^|[^\d])0\s?min/)
}

const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

const ROUTES = [
  { name: 'sections', path: '/favorite', template: 'sections' },
  { name: 'classic', path: '/favorite?tab=dishes', template: 'classic' },
  { name: 'guest', path: '/favorite', template: 'sections', guest: true }
]

// ── 1. each route in each theme ────────────────────────────────────────────────────────────────────────────────────
test.describe('routes × themes', () => {
  for (const route of ROUTES) {
    for (const themeId of THEMES) {
      test(`/favorite ${route.name} · ${themeId}`, async ({ app, page }) => {
        const net = await open({ app, page }, route.path, { themeId, template: route.template, guest: route.guest })
        if (route.guest) {
          await ready(page, route.template, { state: 'guest' })
          await expect(page.getByRole('heading', { level: 2, name: 'Log in to see your favorites' })).toBeVisible()
          await expect(page.getByText('Save stores, dishes and orders to come back to them in one tap.')).toBeVisible()
          // no session: the page asks the API for no favorite
          expect(net.shelf.reads).toEqual([])
        } else {
          await ready(page, route.template)
          const primary = hexToRgb(net.theme.tokens?.color?.primary)
          if (route.template === 'sections') {
            await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Orders to repeat', 'Stores', 'Dishes'])
            await expect(page.locator("[data-doc-section='favorite-order-card']")).toHaveCount(3)
            // an order whose store has no logo has its initials, as the store rows do; on a phone the heart shares the total's line and the buttons have the next one (it is never alone)
            await expect(orderItem(page, 8401)).toContainText('SK')
            // (the order row is a phone's under 600 px, favoritesStyles OrderActions)
            if (page.viewportSize().width < 600) {
              const item = orderItem(page, 8402)
              const heart = await item.locator("[data-doc-control='favorite-heart']").boundingBox()
              const again = await item.getByRole('button', { name: /^Order again/ }).boundingBox()
              // (the heart's box reaches out past its icon, so its middle is what is compared)
              expect(heart.y + heart.height / 2, 'the heart is over the buttons, not under them').toBeLessThan(again.y)
            }
            // the theme's own primary on the button that repeats an order
            if (primary) expect(await page.getByRole('button', { name: /^Order again/ }).first().evaluate((el) => getComputedStyle(el).backgroundColor), `${themeId}: Order again wears the theme's primary`).toBe(primary)
          } else {
            // the tab the address asks for is the one open, with its number
            await expect(tabsOf(page)).toBeVisible()
            await expect(tabOf(page, 'dishes')).toHaveAttribute('aria-selected', 'true')
            await expect(tabOf(page, 'stores')).toContainText('10')
            await expect(tabOf(page, 'dishes')).toContainText('12')
            await expect(tabOf(page, 'orders')).toContainText('3')
            await expect(page.locator("[data-doc-section='favorite-dish-card']")).toHaveCount(12)
            expect(new URL(page.url()).searchParams.get('tab')).toBe('dishes')
            // room between the bar of tabs and the first row of the list
            const gap = await page.evaluate(() => document.querySelector("[role='tabpanel']:not([hidden]) li").getBoundingClientRect().top - document.querySelector("[role='tablist']").getBoundingClientRect().bottom)
            expect(gap, 'the list touches the tabs').toBeGreaterThanOrEqual(8)
          }
        }
        await expect(page.locator('[data-doc-section=favorites]')).toHaveAttribute('data-doc-template', route.template)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('My Favorites')
        await expectFits(page, `${route.name} · ${themeId}`)
        await app.check(`${route.name} · ${themeId}`, { header: false, autocomplete: false })
        await shot(page, `${route.name}-${themeId}`)
        expectOnlySimulatedWrites(app, net, [])
      })
    }
  }
})

// ── 2. the cases ───────────────────────────────────────────────────────────────────────────────────────────────────
test.describe('B sections (the default)', () => {
  test('the store never chose a design: sections, the orders first, stores open first, "See all" for the rest', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { shelf: new Shelf({ address: ADDRESS }) })
    await ready(page, 'sections')
    const headings = page.getByRole('heading', { level: 2 })
    await expect(headings).toHaveText(['Orders to repeat', 'Stores', 'Dishes'])
    // a number next to each heading
    await expect(sectionOf(page, 'stores').locator('h2 + span')).toHaveText('10')
    await expect(sectionOf(page, 'dishes').locator('h2 + span')).toHaveText('12')
    // the stores: the open ones first (the closed 4th and 7th go after the open ones)
    const limit = isPhone(page) ? 4 : 8
    const shown = sectionOf(page, 'stores').locator('li h3')
    await expect(shown).toHaveCount(limit)
    const names = await shown.allInnerTexts()
    expect(names.slice(0, 3), 'the open stores come first').toEqual(['Synthetic Kitchen', 'Fixture Noodle House', 'Sample Taco Corner'])
    await expectNoZeroFigures(page)
    await expect(sectionOf(page, 'stores').getByText('Free delivery')).toHaveCount(1)
    // dishes: a grid with a card for each, the store of each, and the one nobody sells says so
    await expect(page.locator("[data-doc-section='favorite-dish-card']")).toHaveCount(isPhone(page) ? 4 : 10)
    await expect(sectionOf(page, 'dishes').getByText('In 3 stores')).toBeVisible()
    // "See all N" opens the rest where it is, and no more requests
    const reads = net.shelf.reads.length
    await sectionOf(page, 'stores').getByRole('button', { name: 'See all 10 stores' }).click()
    await expect(sectionOf(page, 'stores').locator('li h3')).toHaveCount(10)
    await expect(sectionOf(page, 'stores').getByRole('button', { name: /See all/ })).toHaveCount(0)
    await sectionOf(page, 'dishes').getByRole('button', { name: 'See all 12 dishes' }).click()
    await expect(page.locator("[data-doc-section='favorite-dish-card']")).toHaveCount(12)
    await expect(sectionOf(page, 'dishes').getByText('Business is not available for this product')).toBeVisible()
    expect(net.shelf.reads.length, '"See all" asks for nothing').toBe(reads)
    await expectFits(page, 'sections expanded')
    await app.check('sections expanded', { header: false, autocomplete: false })
    expectOnlySimulatedWrites(app, net, [])
  })

  test('the index: a row of links over the page on a phone, a column beside it on a desktop; a link goes to its section', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'sections' })
    await ready(page, 'sections')
    const nav = page.getByRole('navigation', { name: isPhone(page) ? 'Go to a section' : 'On this page' })
    await expect(nav).toBeVisible()
    await expect(nav.getByRole('link')).toHaveText([/Orders\s*3/, /Stores\s*10/, /Dishes\s*12/])
    await nav.getByRole('link', { name: /Dishes/ }).click()
    // the heading of the section takes the focus
    await expect(sectionOf(page, 'dishes').locator('h2')).toBeFocused()
    expectOnlySimulatedWrites(app, net, [])
  })

  test('remove a store, a dish and an order: "Removed · Undo" in the same place, no dialog; Undo saves it again; one write each', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'sections' })
    await ready(page, 'sections')
    const name = 'Synthetic Kitchen'
    const store = storeItem(page, name)
    await store.getByRole('button', { name: 'Favorite' }).click()
    await expect(store).toHaveAttribute('data-doc-state', 'removed')
    await expect(store.getByRole('status')).toContainText('Removed')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // the row stays where it was, dimmed and out of reach, and the stores' number goes down
    await expect(store.locator('[inert]')).toHaveCount(1)
    await expect(sectionOf(page, 'stores').locator('h2 + span')).toHaveText('9')
    const undo = store.getByRole('button', { name: `Undo: save ${name} again` })
    await expect(undo).toBeVisible()
    // the focus went to Undo, and the removal is announced by the region the row already had
    await expect(undo).toBeFocused()
    await undo.click()
    await expect(store).not.toHaveAttribute('data-doc-state', 'removed')
    // the heart is on again (not the empty one the removal left) and has the focus back
    await expect(store.getByRole('button', { name: 'Favorite' })).toHaveAttribute('aria-pressed', 'true')
    await expect(store.getByRole('button', { name: 'Favorite' })).toBeFocused()
    await expect(sectionOf(page, 'stores').locator('h2 + span')).toHaveText('10')

    const dish = dishItem(page, 'Synthetic Bowl')
    await dish.getByRole('button', { name: 'Remove Synthetic Bowl from your favorites' }).click()
    await expect(dish).toHaveAttribute('data-doc-state', 'removed')
    await expect(dish.getByRole('status')).toContainText('Removed')
    await dish.getByRole('button', { name: 'Undo: save Synthetic Bowl again' }).click()
    await expect(dish).not.toHaveAttribute('data-doc-state', 'removed')

    const order = orderItem(page, 8402)
    await order.getByRole('button', { name: /^Remove .* from your favorites$/ }).click()
    await expect(order).toHaveAttribute('data-doc-state', 'removed')
    await expect(order.getByRole('status')).toContainText('Removed')
    await order.getByRole('button', { name: /^Undo: save .* again$/ }).click()
    await expect(order).not.toHaveAttribute('data-doc-state', 'removed')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expectFits(page, 'after undo')
    expectOnlySimulatedWrites(app, net, [
      'DELETE /users/:id/favorite_businesses/8101',
      'POST /users/:id/favorite_businesses',
      'DELETE /users/:id/favorite_products/8201',
      'POST /users/:id/favorite_products',
      'DELETE /users/:id/favorite_orders/8402',
      'POST /users/:id/favorite_orders'
    ])
    expect(net.shelf.writes.filter(({ method }) => method === 'POST').map(({ body }) => body.object_id)).toEqual([8101, 8201, 8402])
    // what the account keeps is what it had
    expect(net.shelf.ids.stores).toHaveLength(10)
    expect(net.shelf.ids.dishes).toHaveLength(12)
    expect(net.shelf.ids.orders).toHaveLength(3)
  })

  test('a removed favorite stays removed on the page (nothing jumps) and its section keeps Undo when it was the last', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'sections', shelf: new Shelf({ stores: [8101], dishes: [], orders: [] }) })
    await ready(page, 'sections')
    // one kind only: no index, a heading and its list
    await expect(page.getByRole('navigation')).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Stores'])
    await storeItem(page, 'Synthetic Kitchen').getByRole('button', { name: 'Favorite' }).click()
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Stores'])
    await expect(sectionOf(page, 'stores').locator('h2 + span')).toHaveText('0')
    await expect(storeItem(page, 'Synthetic Kitchen').getByRole('button', { name: 'Undo: save Synthetic Kitchen again' })).toBeVisible()
    expectOnlySimulatedWrites(app, net, ['DELETE /users/:id/favorite_businesses/8101'])
  })

  test('Order again: one POST to repeat that order, and the page leaves for its checkout or its store', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'sections' })
    await ready(page, 'sections')
    const again = orderItem(page, 8401).getByRole('button', { name: /^Order again/ })
    await again.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await again.click()
    await expect.poll(() => writesOf(net)).toContain('POST /orders/8401/reorder')
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toBe('/favorite')
    expect(writesOf(net).filter((entry) => entry.includes('reorder'))).toEqual(['POST /orders/8401/reorder'])
    expectOnlySimulatedWrites(app, net)
  })

  test('the past order offers Review only when it was not reviewed', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'sections' })
    await ready(page, 'sections')
    await expect(orderItem(page, 8401).getByRole('button', { name: /^Review/ })).toHaveCount(0)
    await expect(orderItem(page, 8402).getByRole('button', { name: /^Review/ })).toHaveCount(1)
    expectOnlySimulatedWrites(app, net, [])
  })
})

test.describe('A classic', () => {
  test('real tabs: the arrow keys, Home and End move between them, the address says which one is open', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'classic' })
    await ready(page, 'classic')
    // without ?tab= the first kind with something to show is open
    await expect(tabsOf(page).getByRole('tab')).toHaveText([/Stores\s*10/, /Dishes\s*12/, /Orders\s*3/])
    await expect(tabOf(page, 'stores')).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator("[data-doc-section='favorites-list']:visible")).toHaveCount(1)
    await tabOf(page, 'stores').focus()
    await page.keyboard.press('ArrowRight')
    await expect(tabOf(page, 'dishes')).toBeFocused()
    await expect(tabOf(page, 'dishes')).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe('dishes')
    await page.keyboard.press('End')
    await expect(tabOf(page, 'orders')).toHaveAttribute('aria-selected', 'true')
    await expect(page.locator("[data-doc-section='favorite-order-card']")).toHaveCount(3)
    await page.keyboard.press('Home')
    await expect(tabOf(page, 'stores')).toHaveAttribute('aria-selected', 'true')
    await expect.poll(() => new URL(page.url()).searchParams.get('tab')).toBe('stores')
    expectOnlySimulatedWrites(app, net, [])
  })

  test('?tab= of a kind that does not exist opens the first one; with one kind there are no tabs', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite?tab=professionals', { template: 'classic', shelf: new Shelf({ dishes: [], orders: [] }) })
    await ready(page, 'classic')
    await expect(tabsOf(page)).toHaveCount(0)
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Stores'])
    await expect(sectionOf(page, 'stores').locator('h2 + span')).toHaveText('10')
    expectOnlySimulatedWrites(app, net, [])
  })

  test('a kind with nothing saved has no tab', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite', { template: 'classic', shelf: new Shelf({ dishes: [] }) })
    await ready(page, 'classic')
    await expect(tabsOf(page).getByRole('tab')).toHaveText([/Stores\s*10/, /Orders\s*3/])
    await expect(tabOf(page, 'dishes')).toHaveCount(0)
    expectOnlySimulatedWrites(app, net, [])
  })

  test('remove and Undo in the open tab: the tab counts the change; the stores are all there (no "See all")', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite?tab=stores', { template: 'classic' })
    await ready(page, 'classic')
    await expect(page.locator('li h3')).toHaveCount(10)
    await expect(page.getByRole('button', { name: /See all/ })).toHaveCount(0)
    const store = storeItem(page, 'Fixture Noodle House')
    await store.getByRole('button', { name: 'Favorite' }).click()
    await expect(store).toHaveAttribute('data-doc-state', 'removed')
    await expect(tabOf(page, 'stores')).toContainText('9')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await store.getByRole('button', { name: 'Undo: save Fixture Noodle House again' }).click()
    await expect(tabOf(page, 'stores')).toContainText('10')
    expectOnlySimulatedWrites(app, net, ['DELETE /users/:id/favorite_businesses/8102', 'POST /users/:id/favorite_businesses'])
    expect(net.shelf.writes[1].body).toEqual({ object_id: 8102 })
  })

  test('Order again from its tab', async ({ app, page }) => {
    const net = await open({ app, page }, '/favorite?tab=orders', { template: 'classic' })
    await ready(page, 'classic')
    const again = orderItem(page, 8402).getByRole('button', { name: /^Order again/ })
    await again.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await again.click()
    await expect.poll(() => writesOf(net)).toEqual(['POST /orders/8402/reorder'])
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toBe('/favorite')
    expectOnlySimulatedWrites(app, net)
  })
})

// ── 3. both designs ────────────────────────────────────────────────────────────────────────────────────────────────
for (const design of ['sections', 'classic']) {
  test.describe(`${design}: states and the theme`, () => {
    test('nothing saved: the empty page says so and "Explore stores" goes to the stores', async ({ app, page }) => {
      const net = await open({ app, page }, '/favorite', { template: design, shelf: new Shelf({ stores: [], dishes: [], orders: [] }) })
      await ready(page, design, { state: 'empty' })
      await expect(page.getByRole('heading', { level: 2, name: 'You have no favorites yet' })).toBeVisible()
      await expect(page.getByText('Tap the heart on a store or a dish to save it here.')).toBeVisible()
      await expectFits(page, `${design} empty`)
      await shot(page, `${design}-empty`)
      await page.getByRole('button', { name: 'Explore stores' }).click()
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).not.toBe('/favorite')
      expectOnlySimulatedWrites(app, net, [])
    })

    test('the lists failed: "We couldn’t load your favorites" and Retry, never the technical text; Retry loads them', async ({ app, page }) => {
      const witness = 'SQLSTATE[HY000] connection refused'
      const shelf = new Shelf({ failing: { stores: 1, dishes: 1, orders: 1 } })
      const net = await open({ app, page }, '/favorite', { template: design, shelf, witness })
      await ready(page, design, { state: 'error' })
      await expect(page.getByRole('heading', { level: 2, name: 'We couldn’t load your favorites' })).toBeVisible()
      await expect(page.getByText(witness)).toHaveCount(0)
      await expect(page.getByText(/SQLSTATE|connection refused/i)).toHaveCount(0)
      await expectFits(page, `${design} error`)
      await shot(page, `${design}-error`)
      const before = net.shelf.reads.length
      await page.getByRole('button', { name: 'Retry' }).click()
      await expect(page.locator("[data-doc-state='error']")).toHaveCount(0)
      await expect(page.locator('[data-doc-section=favorites-list]:visible').first()).toBeVisible()
      expect(net.shelf.reads.length, 'Retry asks again').toBeGreaterThan(before)
      expectOnlySimulatedWrites(app, net, [])
    })

    test('one kind failed while the others loaded: a notice with Retry, the rest of the page stays; Retry brings the kind back', async ({ app, page }) => {
      const witness = 'SQLSTATE[HY000] connection refused'
      const net = await open({ app, page }, '/favorite', { template: design, shelf: new Shelf({ failing: { dishes: 1 } }), witness })
      await ready(page, design)
      const notice = page.locator("[data-doc-state='partial-error']")
      await expect(notice).toBeVisible()
      await expect(notice).toContainText('We couldn’t load your favorites')
      await expect(page.getByText(/SQLSTATE|connection refused/i)).toHaveCount(0)
      await expect(sectionOf(page, 'dishes')).toHaveCount(0)
      await expect(storeItem(page, 'Synthetic Kitchen')).toBeVisible()
      await expectFits(page, `${design} partial error`)
      await shot(page, `${design}-partial-error`)
      await notice.getByRole('button', { name: 'Retry' }).click()
      await expect(notice).toHaveCount(0)
      await expect(design === 'classic' ? tabOf(page, 'dishes') : sectionOf(page, 'dishes')).toBeVisible()
      expect(net.shelf.reads.filter((read) => read === 'favorite_businesses'), 'the stores were asked for once').toHaveLength(1)
      expectOnlySimulatedWrites(app, net, [])
    })

    test('the theme hides every heart: no "tap the heart", the stores are offered, nothing is asked of the API', async ({ app, page }) => {
      const net = await open({ app, page }, '/favorite', { template: design, hidden: ['business_card.favorite', 'product.favorite', 'orders.favorite'] })
      await ready(page, design, { state: 'empty' })
      await expect(page.getByRole('heading', { level: 2, name: 'You have no favorites yet' })).toBeVisible()
      await expect(page.getByText(/Tap the heart/)).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Explore stores' })).toBeVisible()
      expect(net.shelf.reads).toEqual([])
      expectOnlySimulatedWrites(app, net, [])
    })

    test('without an address: no distances, the notice says why; with it: the distances and no notice', async ({ app, page }) => {
      const without = await open({ app, page }, '/favorite?tab=stores', { template: design })
      await ready(page, design)
      await expect(page.locator("[data-doc-section='favorites-address-notice']"), `the stores were asked from ${without.shelf.locations}`).toBeVisible()
      await expect(page.getByText('Add your address to see how far each store is')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add address' })).toBeVisible()
      // the API measured from the project's default point: none of it is on the page
      expect(await root(page).innerText()).not.toMatch(/\d\s?(km|mi)\b/)
      await expectNoZeroFigures(page)
      await expectFits(page, `${design} without address`)
      await shot(page, `${design}-no-address`)
      // the API is still asked from a point (the project's default one): the page just does not show a distance that is not the customer's
      expect(without.shelf.locations.length, 'the stores were asked').toBeGreaterThan(0)
      expectOnlySimulatedWrites(app, without, [])
    })

    test('with an address: the distances show', async ({ app, page }) => {
      const net = await open({ app, page }, '/favorite?tab=stores', { template: design, shelf: new Shelf({ address: ADDRESS }) })
      await ready(page, design)
      await expect(page.locator("[data-doc-section='favorites-address-notice']")).toHaveCount(0)
      await expect(root(page)).toContainText(/1[.,]20?\s?(km|mi)/)
      await expect.poll(() => net.shelf.distances.includes(true)).toBe(true)
      await expectNoZeroFigures(page)
      expectOnlySimulatedWrites(app, net, [])
    })

    test('the theme hides the hearts of a kind: its section / tab is not there', async ({ app, page }) => {
      const net = await open({ app, page }, '/favorite', { template: design, hidden: ['product.favorite'] })
      await ready(page, design)
      await expect(sectionOf(page, 'dishes')).toHaveCount(0)
      if (design === 'classic') await expect(tabOf(page, 'dishes')).toHaveCount(0)
      else await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Orders to repeat', 'Stores'])
      expect(net.shelf.reads, 'the hidden kind is not even asked for').not.toContain('favorite_products')
      expectOnlySimulatedWrites(app, net, [])
    })

    test('the theme hides the hearts of the stores and of the orders: only dishes are left, with no tabs and no index', async ({ app, page }) => {
      const net = await open({ app, page }, '/favorite', { template: design, hidden: ['business_card.favorite', 'business.header.favorite', 'orders.favorite'] })
      await ready(page, design)
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Dishes'])
      await expect(tabsOf(page)).toHaveCount(0)
      await expect(tabOf(page, 'stores')).toHaveCount(0)
      expect(net.shelf.reads).toEqual(['favorite_products'])
      expectOnlySimulatedWrites(app, net, [])
    })

    test('without a session: the login window opens from the page and nothing is asked of the API', async ({ app, page }) => {
      // `auth_template=classic` (development override): the window; the theme's default sign in is the /acceso page
      const net = await open({ app, page }, '/favorite?auth_template=classic', { template: design, guest: true })
      await ready(page, design, { state: 'guest' })
      await page.locator("[data-doc-state='guest']").last().getByRole('button', { name: 'Login' }).click()
      await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 })
      await app.check(`${design} guest login`, { header: false, autocomplete: false })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      expect(net.shelf.reads).toEqual([])
      expectOnlySimulatedWrites(app, net, [])
    })
  })
}

// ── 4. Arabic (right to left) and text 40 % bigger ──────────────────────────────────────────────────────────────────
test.describe('Arabic and bigger text', () => {
  for (const route of ROUTES) {
    test(`/favorite ${route.name}: Arabic reads from the right, no overflow, touch floor`, async ({ app, page }) => {
      const net = await open({ app, page }, route.path, { template: route.template, guest: route.guest, rtl: true, themeId: 'cafe' })
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      if (route.guest) await ready(page, route.template, { state: 'guest' })
      else await ready(page, route.template)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(arabicDictionary().MY_FAVORITES)
      await expectFits(page, `${route.name} rtl`)
      await shot(page, `${route.name}-rtl`)
      expectOnlySimulatedWrites(app, net, [])
    })

    for (const rtl of route.guest ? [false] : [false, true]) {
      test(`/favorite ${route.name}: text 40 % bigger${rtl ? ' in Arabic' : ''}: nothing sticks out, nothing is cut`, async ({ app, page }) => {
        const net = await open({ app, page }, route.path, { template: route.template, guest: route.guest, rtl })
        await (route.guest ? ready(page, route.template, { state: 'guest' }) : ready(page, route.template))
        await bigText(page)
        await expectFits(page, `${route.name} text +40%${rtl ? ' rtl' : ''}`)
        await shot(page, `${route.name}-text140${rtl ? '-rtl' : ''}`)
        expectOnlySimulatedWrites(app, net, [])
      })
    }
  }
})
