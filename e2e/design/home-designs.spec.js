import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { expectNoOverlap, expectRowAligned } from './geometry.helper.js'

// the home's three designs (components.home_hero.base.template: `hero` the refined banner, the
// schema's default, `nearby` the stores in view, and `explore` the types to explore by craving) in a real Chromium, in three themes (the
// default, light; `grill`, dark; `cafe`, a deep brand green with pill controls), at a phone's and a desktop's width.
// The page (home-designs.fixture.jsx) is the app's real HomePage with the real controllers of ordering-components and
// the real Ordering SDK; every request they make is answered by this spec through the browser context's route (the
// stores of orderingv1's catalog, their types, the last order, the saved addresses, the page's own HTML), so no real
// network is used and nothing is written. What is asserted is the DOM (text, computed style, boxes, requests, focus):
// no horizontal overflow, controls that answer in 44 px, a clean console, "approx." only while the order has no exact
// address, the store's own HTML in the theme's letter and inside the reading measure, the states of the stores in view
// (approximate place, exact address, no place, loading, error), a visitor with and without a session, the right to
// left pass (Arabic, the app's own translations) and every text 40 % longer.
// With `HOME_DESIGNS_CAPTURES=<dir>` the spec also saves the screenshots a person reads (not an assertion).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/home-designs.fixture.jsx')
})

const THEMES = ['defaults', 'grill', 'cafe']
const DESIGNS = ['hero', 'nearby', 'explore']
const WIDTHS = [390, 1440]
const CAPTURES = process.env.HOME_DESIGNS_CAPTURES
const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE']
// the phone's layout ends here (HomeNearby PHONE_MAX, the hero's account row, the explore's login link)
const PHONE = 576
// the reading measure of the store's own HTML (pages/Home/styles.js `max-inline-size: 72ch`)
const MEASURE_CH = 72
// where the Worker says the visit is (Cloudflare's approximate place) and an exact address in the same city
const GEO = { city: 'New York', latitude: 40.758, longitude: -73.9855 }
// a visit from far away : the Worker puts it in Tomball, where the site has no store; the project's default point
// (the fixture's `location_default_*`, New York's) is where its stores are
const GEO_FAR = { city: 'Tomball', region: 'Texas', latitude: 30.1, longitude: -95.62 }
const DEFAULT_POINT = { lat: 40.758, lng: -73.9855 }
const SITE = { siteName: 'Bocado', siteDescription: 'Your neighborhood stores, one tap away.' }
const ADDRESS = { id: 11, address: '350 5th Ave, New York, NY 10118', location: { lat: 40.7484, lng: -73.9857 } }

// KNOWN DEFECTS (implementation notes, reported, not fixed here), their checks marked, not dropped: set to false once fixed.
const KNOWN = {
  // With no place at all the state offers only "Enter your address": its "See pickup stores" button is hidden when
  // `nothingToAsk` (HomeNearby/index.js, `canTryPickup && !nothingToAsk`). The band's Pickup option above is the only
  // way to pickup there, and the contract of the state asks for both exits in the state.
  NO_PLACE_PICKUP_EXIT: false,
  // A pickup order with no store says "Try pickup" while it already is one (the maqueta says «Tampoco hay tiendas
  // para recoger cerca», with the way back to Delivery): HomeNearby/index.js, the empty state does not read the type.
  EMPTY_PICKUP_COPY: false,
  // The nearby design's address field (an `input-trigger` Button, `fullWidth`) took the width of its nowrap text instead
  // of its column's: on a phone a long address (or the app's address with every text 40 % longer) made the page scroll
  // sideways (937 px in a 390 px window). Found by this spec and fixed in a71a4b4c; its checks are strict again.
  NEARBY_ADDRESS_OVERFLOW: false,
  // With every text 40 % longer on a phone the end column of a store row (the time, the fee and "approx.", which do not
  // wrap) takes the width the store's name needs: the name column is left under 60 px and the names break letter by
  // letter («Sandwi / shes», «Chicke / n»). HomeNearby/styles.js `StoreRow` (`.end` is `flex: none`).
  NEARBY_ROW_SQUEEZE: false
}
// A known defect is asserted to be still there (the check says so when it is fixed: set its flag to false) and noted
const stillThere = (flag, note) => test.info().annotations.push({ type: 'known defect', description: `${flag}: ${note}` })

// --- synthetic catalog, with SVG art ---------

const art = (fill, size = 160) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><rect width='${size}' height='${size}' fill='${fill}'/></svg>`)}`
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

// id, name, open, types, delivery fee, delivery minutes, pickup minutes, rating, ribbon, featured, logo color
const STORE_ROWS = [
  [16, 'Crispy Chicken', true, ['Chicken'], 5, 25, 15, 5, null, true, '#d4342a'],
  [9, 'Sandwich Shop', true, ['Sandwishes'], 5, 30, 20, 5, null, true, '#2c8c4a'],
  [4, 'Royal Fried Chicken', true, ['Chicken'], 0, 40, 20, 5, 'Kosher Certified', true, '#b3261e'],
  [6, 'Deli Pizza', true, ['Pizza'], 6, 35, 25, 5, null, true, '#c4552f'],
  [25, 'Orchard House', true, ['Healthy', 'Steak', 'Chicken', 'Burgers'], 0, 45, 20, null, null, false, '#3c8a5a'],
  [7, 'Pizza House', true, ['Pizza'], 0, 30, 15, null, null, false, '#e6a324'],
  [2, 'Fast Bite', true, ['Burgers', 'Grocery Store'], 0.01, 120, 20, 4.95, null, false, '#f0b429'],
  [15, 'Bistro Bread', true, ['Sandwishes', 'Grocery Store'], 0, 30, 15, null, null, false, '#5a8a3c'],
  [30, 'Cream & Berries', true, ['Ice Cream & Dessert'], 0, 30, 15, null, null, false, '#e07aa0'],
  [20, 'Corner Cafe', true, ['Coffee & Smoothies'], 0, 30, 10, null, null, false, '#7a5230'],
  [53, 'The Healthy Bar', true, ['Healthy'], 0, 60, 15, null, null, false, '#7ab648'],
  [52, 'Tacos Texas', true, ['Mexican'], 0, 25, 15, null, null, false, '#d9822b'],
  [34, 'Ice Cream Patio', false, ['Ice Cream & Dessert'], 0, 35, 15, null, null, false, '#9bc4e2'],
  [37, 'Asian Bento', false, ['Asian Delight', 'Healthy', 'Ramen', 'Sushi', 'Chicken'], 0, 26, 15, 5, null, false, '#9b2226'],
  [48, 'Hokkaido Ramen and Sushi Midtown', false, ['Ramen', 'Sushi'], 0, 30, 20, null, null, false, '#8c5a2b']
]
const hm = (minutes) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
const STORES = STORE_ROWS.map(([id, name, open, types, price, delivery, pickup, rating, ribbon, featured, color], index) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
  logo: art(color),
  header: art(color, 400),
  location: { lat: 40.75 + index / 1000, lng: -73.98 },
  schedule: [],
  open,
  enabled: true,
  delivery_price: price,
  distance: 0.4 + index,
  delivery_time: hm(delivery),
  pickup_time: hm(pickup),
  reviews: { total: rating ?? 0 },
  timezone: 'America/New_York',
  today: {},
  types: types.map((name, i) => ({ id: 40 + i, name })),
  // (the API's `city` is an object with its name)
  city: { id: 1 + (index % 3), name: ['New York', 'Brooklyn', 'Queens'][index % 3], country: { id: 1, name: 'United States' } },
  ribbon,
  featured
}))

const TYPE_NAMES = ['Food & Beverages', 'Coffee & Smoothies', 'Ice Cream & Dessert', 'Asian Delight', 'Mexican', 'Healthy', 'Steak', 'Ramen', 'Sushi', 'Chicken', 'Thai', 'Convenience', 'Burgers', 'Sandwishes', 'Pizza']
// the last has no image, as in orderingv1: its two letters stand for it
const TYPES = [
  ...TYPE_NAMES.map((name, index) => ({ id: index + 1, name, enabled: true, image: art(['#e9c27a', '#b98a5c', '#e8a0b5', '#d65a4a', '#e0953b', '#7ab648', '#8c3b2a', '#d9a05b', '#5a9bd4', '#d4342a', '#4a9b8f', '#8a8f9b', '#c9904a', '#d9b27a', '#c4552f'][index], 240) })),
  { id: 166, name: 'Grocery Store', enabled: true, image: null }
]

const LAST_ORDER = { id: 3, business_id: 16, business: { id: 16, name: 'Crispy Chicken', logo: art('#d4342a') }, status: 11, products: [{ id: 1 }, { id: 2 }], summary: { total: 27.48 }, total: 27.48 }
const SAVED = [
  { id: 21, address: '350 5th Ave, New York, NY 10118', tag: 'Casa', address_notes: 'Floor 3, ring twice', location: { lat: 40.7484, lng: -73.9857 }, default: false },
  { id: 22, address: '30 Rockefeller Plaza, New York, NY 10112', tag: 'Trabajo', address_notes: '', location: { lat: 40.7587, lng: -73.9787 }, default: false }
]
const SUGGESTIONS = [
  { mapbox_id: 's1', name: '1 Times Square', full_address: '1 Times Square, New York, New York 10036, United States', context: { address: { address_number: '1' } } },
  { mapbox_id: 's2', name: '1234 Boulevard of the Mountains and the Rivers', full_address: '1234 Boulevard of the Mountains and the Rivers, Springfield, Greater Region, Country with a long name', context: { address: { address_number: '1234' } } }
]

const OWN_PARAGRAPH = 'Bocado reúne en un solo lugar las tiendas de tu zona: restaurantes, cafeterías, heladerías y tiendas de barrio. Pides desde el teléfono y sigues tu pedido hasta la puerta. Cada tienda pone sus precios, sus horarios y su tiempo de entrega.'
const OWN_SHORT = '<p><span style="font-size: 36px;">SUPPORT CONTACT ¢¢@¢#¢53945834</span></p>'
const OWN_LONG = [
  '<h1 style="font-size: 48px">Sobre Bocado</h1>',
  '<p style="font-size:36px">Tu barrio, a un toque. Este párrafo trae un tamaño propio de 36 px que el tema debe normalizar.</p>',
  `<p>${OWN_PARAGRAPH}</p>`,
  `<p><font size="6">${OWN_PARAGRAPH}</font></p>`,
  '<h3 style="font-size: 30px">Cómo funciona</h3>',
  `<ul><li style="font-size: 28px">${OWN_PARAGRAPH}</li><li>Con una cuenta guardas tus direcciones y repites pedidos anteriores.</li></ul>`,
  '<p><a href="/search?lat=40.7&lng=-73.9" style="font-size:32px">Ver tiendas en Nueva York</a> y <a href="https://example.com/very/long/path/that/never/breaks/in/any/place/for/a/very/long/url/that/should/wrap/or/not/overflow">una dirección larguísima sin cortes ni espacios en ningún sitio</a></p>',
  '<table><tr><td style="font-size:30px">Horario</td><td>Lunes a domingo de 8:00 a 23:00 en todas las tiendas que participan del servicio</td></tr></table>'
].join('')

// --- the network: every request the page makes is answered here -------------------------------------------------------

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) })

// How the API answers in a scene. `businesses`: `ok`, `empty`, `error` or `hold` (no answer until `release()`);
// `types`: `ok`, `empty` or `error`.
const newScenario = (options = {}) => ({
  stores: STORES,
  businesses: 'ok',
  types: 'ok',
  typesList: TYPES,
  orders: [LAST_ORDER],
  addresses: SAVED,
  suggestions: SUGGESTIONS,
  // the language page of the store's own content (null: none, the theme's HTML is what the home shows)
  page: null,
  requests: [],
  held: [],
  writes: [],
  outside: [],
  // what each of the home's two questions is answered. `near`: the stores of any place but the project's
  // default point (null: every store); `project`: the stores of that point (null: every store). `projectAnswer`: `ok`,
  // `error` or `hold` for the question of the default point (when it is not also the visitor's).
  near: null,
  project: null,
  projectAnswer: 'ok',
  ...options
})

const serve = (scenario) => async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  const method = request.method()
  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
  if (url.hostname === 'api.mapbox.com') {
    scenario.outside.push(`${method} ${url.hostname}${url.pathname}`)
    return json(route, /suggest/.test(url.pathname) ? { suggestions: scenario.suggestions } : { features: [] })
  }
  if (url.hostname !== 'api.fixture.test') {
    scenario.outside.push(`${method} ${url.hostname}`)
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: CORS, body: EMPTY_SVG })
  }
  const endpoint = url.pathname.replace(/^\/v400\/[a-z-]+\/fixture/, '')
  const query = Object.fromEntries(url.searchParams.entries())
  scenario.requests.push({ method, endpoint, query })
  if (WRITES.includes(method)) {
    scenario.writes.push({ method, endpoint, body: request.postData() })
    const saved = endpoint.match(/\/users\/\d+\/addresses\/(\d+)/)
    return json(route, { error: false, result: saved ? { ...scenario.addresses.find((address) => String(address.id) === saved[1]), default: true } : {} })
  }
  if (endpoint === '/businesses') {
    const asked = query.location ? JSON.parse(query.location) : null
    const atDefault = !!asked && Math.abs(asked.lat - DEFAULT_POINT.lat) < 1e-6 && Math.abs(asked.lng - DEFAULT_POINT.lng) < 1e-6
    // the question of the project's default point, when the visitor's own place is another
    if (atDefault && scenario.near) {
      if (scenario.projectAnswer === 'hold') await new Promise((resolve) => scenario.held.push(resolve))
      if (scenario.projectAnswer === 'error') return json(route, { error: true, result: ['Internal error'] })
    }
    if (scenario.businesses === 'hold' && !(atDefault && scenario.near)) await new Promise((resolve) => scenario.held.push(resolve))
    if (scenario.businesses === 'error') return json(route, { error: true, result: ['Internal error'] })
    let list = scenario.businesses === 'empty' ? [] : (atDefault ? (scenario.project ?? scenario.stores) : (scenario.near ?? scenario.stores))
    const where = query.where ? JSON.parse(query.where) : null
    if (where?.conditions?.some((condition) => condition.attribute === 'featured')) list = list.filter((store) => store.featured)
    return json(route, { error: false, result: list, pagination: { current_page: 1, total_pages: 1, page_size: 25, total: list.length } })
  }
  if (endpoint === '/business_types') {
    if (scenario.types === 'error') return json(route, { error: true, result: ['Internal error'] })
    return json(route, { error: false, result: scenario.types === 'empty' ? [] : scenario.typesList })
  }
  if (/^\/business\/\d+\/products$/.test(endpoint)) {
    const id = Number(endpoint.split('/')[2])
    return json(route, { error: false, result: [0, 1, 2].map((n) => ({ id: id * 10 + n, category_id: 1, name: `Dish ${n + 1} of ${id}`, price: 7.5 + n, images: art(['#c9904a', '#a8703a', '#d9b27a'][n], 200) })) })
  }
  if (endpoint === '/orders') return json(route, { error: false, result: scenario.orders, pagination: { current_page: 1, total_pages: 1, page_size: 1, total: scenario.orders.length } })
  if (/^\/users\/\d+\/addresses$/.test(endpoint)) return json(route, { error: false, result: scenario.addresses })
  if (/^\/pages\//.test(endpoint)) {
    return scenario.page ? json(route, { error: false, result: { body: scenario.page, enabled: true } }) : json(route, { error: true, result: ['Page not found'] })
  }
  return json(route, { error: false, result: [] })
}

// --- the scene -----------------------------------------------------------------------------------------------------------

// A page with the home mounted. `coarse` makes the pointer a finger's (the 44 px touch floor is a coarse pointer's).
const open = async (browser, themeId, { width = 390, height = 900, coarse = width < PHONE, scenario = newScenario(), ...home }) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  await ctx.route(/^https?:/, serve(scenario))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountHome(id, options), [themeId, home])
  await page.locator(home.landing ? '[data-doc-control=website-location-open]' : '[data-doc-section=website-home]').waitFor()
  return { page, ctx, errors, scenario, width, themeId, home }
}

// The page has what it asks for: every request answered and nothing is busy (a skeleton or a spinner)
const settle = async (scene) => {
  await scene.page.waitForLoadState('networkidle')
  await scene.page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
  await scene.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return scene
}
const mount = async (browser, themeId, options) => settle(await open(browser, themeId, options))

const close = async ({ ctx, errors, scenario }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(scenario.writes.filter((write) => /\/orders\b/.test(write.endpoint)), 'no order was created').toEqual([])
  expect(scenario.outside.filter((request) => !/api\.mapbox\.com/.test(request)), 'the page asked nothing of a host that is not the API (or the address search)').toEqual([])
  await ctx.close()
}

const capture = async ({ page }, name) => {
  if (!CAPTURES) return
  fs.mkdirSync(CAPTURES, { recursive: true })
  // (the touch measure scrolls each control into view: the picture starts from the top, with the rows of chips at their start)
  await page.evaluate(() => {
    document.querySelectorAll('*').forEach((element) => { if (element.scrollLeft) element.scrollLeft = 0 })
    window.scrollTo(0, 0)
  })
  await page.screenshot({ path: path.join(CAPTURES, `${name}.png`), fullPage: true })
}

// --- measures ------------------------------------------------------------------------------------------------------------

const noOverflow = async (page, what) => {
  const { scroll, client, body, home } = await page.evaluate(() => {
    const root = document.querySelector('[data-doc-section=website-home]')
    return { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, body: document.body.scrollWidth, home: root.scrollWidth - root.clientWidth }
  })
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
  expect(body, `${what}: the body is not wider than the window (${body} > ${client})`).toBeLessThanOrEqual(client)
  expect(home, `${what}: the home's own box does not scroll sideways (${home}px)`).toBeLessThanOrEqual(0)
}

// the page is wider than the window (the known defect's own measure)
const overflows = (page) => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

// Every element of the home is inside the window's width where it is seen (an element inside a box that clips or
// scrolls sideways, like a row of chips, is judged by the part that box shows)
const nothingCut = async (page, what) => {
  const cut = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const clips = (element) => {
      const style = getComputedStyle(element)
      return ['hidden', 'clip', 'auto', 'scroll'].includes(style.overflowX)
    }
    const shown = (element) => {
      const box = element.getBoundingClientRect()
      let left = box.left
      let right = box.right
      for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (!clips(parent)) continue
        const area = parent.getBoundingClientRect()
        left = Math.max(left, area.left)
        right = Math.min(right, area.right)
      }
      return { left, right, box }
    }
    return [...document.querySelectorAll('[data-doc-section=website-home] *')]
      .filter((element) => {
        const { box } = shown(element)
        if (!(box.width > 0 && box.height > 0)) return false
        const style = getComputedStyle(element)
        if (style.visibility === 'hidden' || style.position === 'fixed') return false
        const { left, right } = shown(element)
        return right > width + 1 || left < -1
      })
      .slice(0, 5)
      .map((element) => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 40)} ${Math.round(element.getBoundingClientRect().left)}..${Math.round(element.getBoundingClientRect().right)}`)
  })
  expect(cut, `${what}: no element goes past the window's edges`).toEqual([])
}

// The area that answers for an element: from its painted center, how far (px) the element, or what is in it (a
// pseudo-element), is the one under the pointer, left and right, up and down.
const REACH_FROM = `
  const reach = (el) => {
    el.scrollIntoView({ block: 'center', inline: 'center' })
    const box = el.getBoundingClientRect()
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    const mine = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && el.contains(found) }
    const run = (dx, dy) => { let n = 0; while (n < 80 && mine(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
    return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1), box: { width: Math.round(box.width), height: Math.round(box.height) } }
  }`
// The controls of the home a person taps (not the store's own HTML: its links are the store's), with their reach
const controlsReach = (page) => page.evaluate(`(() => {
  ${REACH_FROM}
  const root = document.querySelector('[data-doc-section=website-home]')
  const own = document.querySelector('[data-doc-section=website-home-content]')
  const controls = [...root.querySelectorAll('button, a[href], [role=tab], [role=radio], [role=combobox], input:not([type=hidden])')]
    .filter((el) => !(own && own.contains(el)))
    .filter((el) => { const box = el.getBoundingClientRect(); const style = getComputedStyle(el); return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && !el.closest('[aria-hidden=true]') })
  return controls.map((el) => ({ name: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40), tag: el.tagName.toLowerCase(), ...reach(el) }))
})()`)

const assertTouch = async (page, what) => {
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), `${what}: the pointer is coarse`).toBe(true)
  const controls = await controlsReach(page)
  expect(controls.length, `${what}: the home has controls`).toBeGreaterThan(2)
  for (const control of controls) {
    expect.soft(control.height, `${what}: «${control.name}» (${control.tag}, box ${control.box.width}x${control.box.height}) answers in 44 px of height`).toBeGreaterThanOrEqual(44)
    expect.soft(control.width, `${what}: «${control.name}» (${control.tag}, box ${control.box.width}x${control.box.height}) answers in 44 px of width`).toBeGreaterThanOrEqual(44)
  }
}

const dialogTitle = (page, title) => expect(page.getByRole('dialog').getByText(title)).toBeVisible()
const home = (page) => page.locator('[data-doc-section=website-home]')
const section = (page, name) => page.locator(`[data-doc-section=${name}]`)
const aprox = (page) => section(page, 'website-home-nearby').getByText(/approx\./i)
const businessRequests = (scenario) => scenario.requests.filter((request) => request.endpoint === '/businesses' && !request.query.where?.includes('featured'))
const askedFor = (request) => JSON.parse(request.query.location)

// the nearby design's rows: their names, in order
const rowNames = (page) => page.locator('[data-doc-section=website-home-store] h3').allInnerTexts()

// A store of the list is a card (implementation notes, B1): a border, one link whose cover is the whole card (a point on the
// card's end, over the arrow, and one on its padding both land on that link), the arrow at its end and 44 px of height
const assertStoreCard = async (row, what) => {
  await row.scrollIntoViewIfNeeded()
  const card = await row.evaluate((element) => {
    element.scrollIntoView({ block: 'center' })
    const style = getComputedStyle(element)
    const links = [...element.querySelectorAll('a[href], button')]
    const box = element.getBoundingClientRect()
    const hit = (x, y) => document.elementFromPoint(x, y)?.closest('a[href]') === links[0]
    return {
      border: parseFloat(style.borderTopWidth),
      borderStyle: style.borderTopStyle,
      links: links.length,
      height: box.height,
      arrow: !!element.lastElementChild.querySelector('svg'),
      coversEnd: hit(box.right - 2, box.top + box.height / 2),
      coversEdge: hit(box.left + box.width / 2, box.bottom - 3)
    }
  })
  expect(card.border, `${what}: the row has a border`).toBeGreaterThan(0)
  expect(card.borderStyle, `${what}: the border is drawn`).not.toBe('none')
  expect(card.links, `${what}: the row is one link`).toBe(1)
  expect(card.height, `${what}: the card is 44 px or more`).toBeGreaterThanOrEqual(44)
  expect(card.arrow, `${what}: the arrow is at its end`).toBe(true)
  expect(card.coversEnd, `${what}: a click on the card's end opens the store`).toBe(true)
  expect(card.coversEdge, `${what}: a click on the card's bottom edge opens the store`).toBe(true)
}

// --- the three designs in three themes at two widths ---------------------------------------------------------------------

for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of WIDTHS) {
      test(`${design}: the home at ${width}px has no overflow, answers in 44 px and keeps the theme (${themeId})`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: design, geo: GEO })
        const { page } = scene
        const what = `${design} ${themeId} ${width}`
        await expect(section(page, `website-home-${design === 'hero' ? 'hero' : design}`), `${what}: the design is drawn`).toBeVisible()
        // the page is the theme's: its background and its letter are the ones the helpers say
        const expected = await page.evaluate(() => window.expected())
        const paint = await home(page).evaluate((element) => ({ background: getComputedStyle(element).backgroundColor, color: getComputedStyle(document.querySelector('h1,h2')).color }))
        expect(paint.background, `${what}: the home's background is the theme's`).toBe(expected.background)
        await expect(page.locator('h1'), `${what}: one h1 (the page's title, even when hidden)`).toHaveCount(1)
        await noOverflow(page, what)
        await nothingCut(page, what)
        // (the 44 px floor is a coarse pointer's: a phone's here, a tablet's in the test at the end)
        if (width < PHONE) await assertTouch(page, what)
        await capture(scene, `${design}-${themeId}-${width}`)
        await close(scene)
      })
    }
  }
}

// --- A: the refined banner ---------------------------------------------------------------------------------------------

for (const width of WIDTHS) {
  test(`hero: the field opens the address sheet, See stores asks for the address first and the types lead to the listing (${width}px)`, async ({ browser }) => {
    const scene = await mount(browser, 'defaults', { width, template: 'hero', geo: GEO })
    const { page } = scene
    const hero = section(page, 'website-home-hero')
    await expect(hero.getByRole('heading', { level: 1 })).toContainText('Shop easily, quickly, and securely.')
    // the types section is the home's: its title and the tiles, "Grocery Store" without an image says GS
    const types = section(page, 'website-home-business-types')
    await expect(types.getByRole('heading', { name: 'What are you in the mood for?' })).toBeVisible()
    await expect(types.getByRole('button', { name: /Pizza/ }).first()).toBeAttached()
    await expect(types.getByText('GS', { exact: true }), 'a type without an image says its two initials').toBeAttached()
    // without an address, See stores does not go on: the sheet asks for one
    await page.locator('[data-doc-control=website-find-businesses]').click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(scene.scenario.requests.some((request) => request.endpoint === '/businesses'), 'the hero does not list stores').toBe(false)
    await noOverflow(page, `hero sheet ${width}`)
    await close(scene)
  })
}

test('hero: with an address See stores goes to the listing at that place, and a guest on a phone sees the account row', async ({ browser }) => {
  const scene = await mount(browser, 'defaults', { width: 390, template: 'hero', geo: GEO, address: ADDRESS })
  const { page } = scene
  await expect(section(page, 'website-home-account'), 'a guest on a phone: the row that invites to log in').toBeVisible()
  await expect(section(page, 'website-home-account').getByRole('button', { name: /log in/i })).toBeVisible()
  await expect(page.locator('[data-doc-control=website-location-open]')).toContainText(ADDRESS.address)
  await page.locator('[data-doc-control=website-find-businesses]').click()
  // (the order's address is the place: the listing reads it from the order, so the path carries no point)
  await expect.poll(() => page.evaluate(() => window.__history.map((entry) => entry.path))).toContain('/search')
  expect(await page.evaluate(() => window.__calls.length), 'nothing was asked of the order').toBe(0)
  await close(scene)
})

// from 768 px the field and "See stores" are one bar: the same height on the same line, one card (the
// bar's) around both, and the field paints no card of its own (it was a second border, 10 px taller than the button).
for (const themeId of THEMES) {
  for (const width of [768, 1440]) {
    for (const withAddress of [false, true]) {
      test(`hero: the address bar and See stores are aligned in one surface (${themeId}, ${width}px, ${withAddress ? 'with' : 'without'} an address)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: 'hero', geo: GEO, ...(withAddress ? { address: ADDRESS } : {}) })
        const { page } = scene
        const what = `hero ${themeId} ${width} ${withAddress ? 'address' : 'no address'}`
        const field = page.locator('[data-doc-control=website-location-open]')
        const button = page.locator('[data-doc-control=website-find-businesses]')
        const bar = field.locator('xpath=../..')
        await expectRowAligned({ field, button }, { what })
        await expectNoOverlap({ field, button }, { what })
        // the bar is the card: it surrounds both with the same room above and below, and the field adds no border or shadow
        const [barBox, fieldBox] = [await bar.boundingBox(), await field.boundingBox()]
        expect(fieldBox.y - barBox.y, `${what}: the same room above and below the controls`).toBeCloseTo(barBox.y + barBox.height - fieldBox.y - fieldBox.height, 0)
        const own = await field.evaluate((element) => { const css = getComputedStyle(element); return { border: css.borderTopWidth, shadow: css.boxShadow, background: css.backgroundColor } })
        expect(own, `${what}: the field paints no card of its own`).toEqual({ border: '0px', shadow: 'none', background: 'rgba(0, 0, 0, 0)' })
        await close(scene)
      })
    }
  }
}

// The same row on the marketing page's hero (MarketplaceHero), in each of the home's designs: the address field and
// "See stores" are as tall as each other and sit on the same lines (from 768 px they are a row).
for (const template of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of [768, 1440]) {
      test(`landing ${template}: the address field and See stores are aligned (${themeId}, ${width}px)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template, landing: true, geo: GEO, address: ADDRESS })
        const { page } = scene
        const what = `landing ${template} ${themeId} ${width}`
        const field = page.locator('[data-doc-control=website-location-open]')
        const button = page.locator('[data-doc-control=website-find-businesses]')
        await expectRowAligned({ field, button }, { what })
        await expectNoOverlap({ field, button }, { what })
        await close(scene)
      })
    }
  }
}

// --- B: the stores in view ---------------------------------------------------------------------------------------------

// each state of the design: the order's place, the answers of the API and what is seen
const STATES = {
  approximate: { options: { geo: GEO }, scenario: {} },
  exact: { options: { geo: GEO, address: ADDRESS }, scenario: {} },
  // no place at all: no Cloudflare data (a local run, a blocked header), no address and no URL point
  nowhere: { options: {}, scenario: {} },
  // a place with no store that serves it
  none: { options: { geo: GEO }, scenario: { businesses: 'empty' } },
  failed: { options: { geo: GEO }, scenario: { businesses: 'error' } }
}

for (const themeId of THEMES) {
  for (const width of WIDTHS) {
    test(`nearby, an approximate place: the stores say "approx." and the band says why (${themeId}, ${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, themeId, { width, template: 'nearby', geo: GEO, scenario: newScenario() })
      const { page, scenario } = scene
      const what = `approx ${themeId} ${width}`
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near New York')
      await expect(page.getByText(/Approximate location/), `${what}: the band says it is approximate`).toBeVisible()
      // the stores are the ones the list asked for the visit's place (never saved as the order's address)
      const [request] = businessRequests(scenario)
      expect(askedFor(request), `${what}: asked for the Worker's place`).toEqual({ lat: GEO.latitude, lng: GEO.longitude })
      expect(scenario.writes, `${what}: the place is not written anywhere`).toEqual([])
      // open stores first: 8 on a phone, 12 from 1024 px, two columns on the wide screen
      const names = await rowNames(page)
      expect(names.length, `${what}: the rows of the open stores`).toBe(width >= 1024 ? 12 : 8)
      expect(names.slice(0, 3)).toEqual(['Crispy Chicken', 'Sandwich Shop', 'Royal Fried Chicken'])
      expect(names, `${what}: a closed store is not among the open ones`).not.toContain('Ice Cream Patio')
      // every open row that has a fee or a time says "approx."
      expect(await aprox(page).count(), `${what}: the rows say "approx."`).toBeGreaterThanOrEqual(8)
      const rows = section(page, 'website-home-store')
      const lefts = await rows.evaluateAll((list) => [...new Set(list.map((row) => Math.round(row.getBoundingClientRect().left)))])
      expect(lefts.length, `${what}: columns of rows (${lefts})`).toBe(width >= 1024 ? 2 : 1)
      // the row's facts: rating, types, time, fee
      const first = rows.first()
      await expect(first).toContainText('5.0')
      await expect(first).toContainText('Chicken')
      await expect(first).toContainText('25 min')
      await expect(first).toContainText('$5.00 delivery')
      await expect(rows.nth(2)).toContainText('Free delivery')
      // the way to the whole list and the closed stores folded
      await expect(page.getByRole('button', { name: 'See all 15 stores' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Closed now \(3\)/ })).toHaveAttribute('aria-expanded', 'false')
      await noOverflow(page, what)
      await nothingCut(page, what)
      await capture(scene, `nearby-approximate-${themeId}-${width}`)
      await close(scene)
    })

    test(`nearby, an exact address: nothing says "approx." and the title names the street (${themeId}, ${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, themeId, { width, template: 'nearby', geo: GEO, address: ADDRESS })
      const { page, scenario } = scene
      const what = `exact ${themeId} ${width}`
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near 350 5th Ave')
      await expect(aprox(page), `${what}: no "approx." anywhere`).toHaveCount(0)
      await expect(page.getByText(/Approximate location/)).toHaveCount(0)
      await expect(page.locator('[data-doc-control=website-location-open]')).toContainText('Change')
      const [request] = businessRequests(scenario)
      expect(askedFor(request), `${what}: asked for the order's address`).toEqual(ADDRESS.location)
      await expect(section(page, 'website-home-store').first()).toContainText('$5.00 delivery')
      await noOverflow(page, what)
      await nothingCut(page, what)
      await capture(scene, `nearby-exact-${themeId}-${width}`)
      await close(scene)
    })

    test(`nearby, no place: the empty state leads to an address and has no "approx." (${themeId}, ${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, themeId, { width, template: 'nearby', scenario: newScenario({ businesses: 'empty' }) })
      const { page, scenario } = scene
      const what = `nowhere ${themeId} ${width}`
      await expect(page.getByRole('heading', { name: 'No stores in your area yet' })).toBeVisible()
      await expect(page.getByText('Enter your address to see the stores that serve you.')).toBeVisible()
      // the visitor's own place has nothing to ask for; the only question is the project's default point
      expect(businessRequests(scenario).map((request) => askedFor(request)), `${what}: with no place only the project's default point is asked`).toEqual([DEFAULT_POINT])
      await expect(aprox(page)).toHaveCount(0)
      await expect(page.getByText(/Approximate location/)).toHaveCount(0)
      // the way out: give an address (a button that opens the sheet) and the order type's tabs in the band above
      await expect(page.getByRole('button', { name: 'Enter your address' })).toBeVisible()
      // and the way to pickup, which the contract of the state asks for
      if (KNOWN.NO_PLACE_PICKUP_EXIT) {
        await expect(page.getByRole('button', { name: 'See pickup stores' }), `${what}: the known defect is gone (set KNOWN.NO_PLACE_PICKUP_EXIT to false)`).toHaveCount(0)
        stillThere('NO_PLACE_PICKUP_EXIT', `${themeId} ${width}: with no place the state has no "See pickup stores" exit`)
      } else {
        await expect(page.getByRole('button', { name: 'See pickup stores' }), `${what}: an exit to pickup`).toBeVisible()
      }
      // the band's own Pickup option works with no place: the title follows and the state stays
      await page.getByRole('radio', { name: 'Pickup' }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pick up near you')
      expect(await page.evaluate(() => window.__calls.map((call) => `${call.name}:${call.arg}`))).toEqual(['changeType:2'])
      await expect(page.getByRole('heading', { name: 'No stores in your area yet' })).toBeVisible()
      await page.getByRole('button', { name: 'Enter your address' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await dialogTitle(page, 'Where are you picking up from?')
      await noOverflow(page, what)
      await nothingCut(page, what)
      await capture(scene, `nearby-nowhere-${themeId}-${width}`)
      await close(scene)
    })

    test(`nearby, a place with no store: pickup and the address are the ways out (${themeId}, ${width}px)`, async ({ browser }) => {
      const scenario = newScenario({ businesses: 'empty' })
      const scene = await mount(browser, themeId, { width, template: 'nearby', geo: GEO, scenario })
      const { page } = scene
      const what = `none ${themeId} ${width}`
      // the visitor's place is the Worker's guess: the notice names it and says it may be wrong
      await expect(page.getByRole('heading', { name: 'No stores deliver near New York yet' })).toBeVisible()
      await expect(page.getByText('We placed you near New York from your internet connection. Enter your address to check yours.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Enter your address' })).toBeVisible()
      await noOverflow(page, what)
      // pickup: the order type changes, the title and the list follow it
      scenario.businesses = 'ok'
      await page.getByRole('button', { name: 'See pickup stores' }).click()
      await expect.poll(() => page.evaluate(() => window.__calls.map((call) => `${call.name}:${call.arg}`))).toContain('changeType:2')
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pick up near you')
      await expect(section(page, 'website-home-store').first()).toBeVisible()
      expect(businessRequests(scenario).at(-1).query.order_type_id, `${what}: the list asks for pickup`).toBe('2')
      // pickup shows the stores' pickup time, not a delivery fee
      await expect(section(page, 'website-home-store').first()).toContainText('15 min')
      await expect(section(page, 'website-home-store').first()).not.toContainText('delivery')
      await capture(scene, `nearby-none-${themeId}-${width}`)
      await close(scene)
    })

    test(`nearby, loading and failing: a skeleton in the final layout, then an error that retries in place (${themeId}, ${width}px)`, async ({ browser }) => {
      const scenario = newScenario({ businesses: 'hold' })
      const scene = await open(browser, themeId, { width, template: 'nearby', geo: GEO, scenario })
      const { page } = scene
      const what = `loading ${themeId} ${width}`
      // loading: the band is there at once and the list is a skeleton with a name for assistive technology
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near New York')
      await expect(page.getByRole('status')).toHaveText('Loading stores')
      await expect(page.locator('[aria-busy=true]').first()).toBeVisible()
      const skeleton = await page.locator('[aria-busy=true]').first().boundingBox()
      expect(skeleton.height, `${what}: the skeleton has the room of the rows`).toBeGreaterThan(200)
      await expect(section(page, 'website-home-store')).toHaveCount(0)
      await noOverflow(page, what)
      await capture(scene, `nearby-loading-${themeId}-${width}`)
      // the answer is an error: a message and the button that asks again, in the list's own place
      scenario.businesses = 'error'
      scenario.held.splice(0).forEach((release) => release())
      const alert = page.getByRole('alert')
      await expect(alert).toContainText('We couldn’t load the stores')
      await expect(alert).toContainText('Check your connection and try again.')
      await expect(page.getByRole('heading', { level: 1 }), `${what}: the band stays`).toBeVisible()
      await noOverflow(page, what)
      await capture(scene, `nearby-error-${themeId}-${width}`)
      // retry: the same list is asked again and, answered, replaces the message
      scenario.businesses = 'ok'
      const before = businessRequests(scenario).length
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(section(page, 'website-home-store').first()).toBeVisible()
      expect(businessRequests(scenario).length, `${what}: it asked again`).toBe(before + 1)
      await expect(page.getByRole('alert')).toHaveCount(0)
      await close(scene)
    })
  }
}

test('nearby, a pickup order with no store does not say "try pickup" and has a way back to delivery', async ({ browser }) => {
  for (const width of WIDTHS) {
    const scene = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO, type: 2, scenario: newScenario({ businesses: 'empty' }) })
    const { page } = scene
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pick up near you')
    await expect(page.getByRole('heading', { name: /No (pickup )?stores/ })).toBeVisible()
    const state = await page.getByRole('heading', { name: /No (pickup )?stores/ }).locator('xpath=..').innerText()
    if (KNOWN.EMPTY_PICKUP_COPY) {
      expect(state, `${width}: the known defect is gone (set KNOWN.EMPTY_PICKUP_COPY to false)`).toMatch(/try pickup/i)
      stillThere('EMPTY_PICKUP_COPY', `${width}: a pickup order with no store reads «${state.replace(/\n+/g, ' / ')}»`)
    } else expect(state, `${width}: a pickup order is not told to try pickup`).not.toMatch(/try pickup/i)
    // the way back to delivery is the band's order type, and it works
    await page.getByRole('radio', { name: 'Delivery' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near New York')
    await noOverflow(page, `pickup none ${width}`)
    await close(scene)
  }
})

test('nearby: a store without an exact address asks for it in the sheet; with one it opens at once', async ({ browser }) => {
  const approximate = await mount(browser, 'defaults', { width: 390, template: 'nearby', geo: GEO })
  await approximate.page.getByRole('link', { name: 'Sandwich Shop' }).click()
  await expect(approximate.page.getByRole('dialog')).toBeVisible()
  const events = await approximate.page.evaluate(() => window.__events)
  expect(events.filter((event) => event.name === 'go_to_page'), 'the store waits for the address').toEqual([])
  // the entry of the home is marked as one that stays before the sheet opens (the address would send `/` to the listing)
  const replaced = await approximate.page.evaluate(() => window.__history.filter((entry) => entry.action === 'REPLACE'))
  expect(replaced.length, 'the home entry is marked').toBe(1)
  expect(JSON.stringify(replaced[0].state), 'with the home state').toMatch(/home/i)
  await close(approximate)

  const exact = await mount(browser, 'defaults', { width: 390, template: 'nearby', geo: GEO, address: ADDRESS })
  await exact.page.getByRole('link', { name: 'Sandwich Shop' }).click()
  await expect.poll(() => exact.page.evaluate(() => window.__events.filter((event) => event.name === 'go_to_page'))).toEqual([{ name: 'go_to_page', data: { page: 'business', params: { business_slug: 'sandwichshop' } } }])
  await expect(exact.page.getByRole('dialog')).toHaveCount(0)
  await close(exact)
})

test('nearby: the closed stores unfold and a long name and many types do not break their row', async ({ browser }) => {
  for (const width of WIDTHS) {
    const scene = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO, address: ADDRESS })
    const { page } = scene
    const button = page.getByRole('button', { name: /Closed now \(3\)/ })
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    const long = section(page, 'website-home-store').filter({ hasText: 'Hokkaido Ramen and Sushi Midtown' })
    await expect(long).toBeVisible()
    await expect(long).toContainText('Closed')
    const fits = await long.evaluate((row) => [...row.querySelectorAll('*')].every((element) => element.getBoundingClientRect().right <= row.getBoundingClientRect().right + 1))
    expect(fits, `${width}: nothing of the row goes past its end`).toBe(true)
    await expect(section(page, 'website-home-store').filter({ hasText: 'Orchard House' })).toContainText('Healthy, Steak, Chicken')
    await noOverflow(page, `closed ${width}`)
    await close(scene)
  }
})

// --- few stores near the visitor ------------------------------------------------------------------------------

// The site's stores are in New York (the project's default point); the visitor is put in Tomball by the connection. Six
// stores of the project across three cities; `near` is what the visitor's own place reaches.
const PROJECT = STORES.slice(0, 6)
const NONE_NEAR = { near: [], project: PROJECT }
const ONE_NEAR = { near: [STORES[0]], project: PROJECT }
const FAR_ADDRESS = { id: 12, address: '100 Main St, Houston, TX 77002', location: { lat: 29.76, lng: -95.37 } }
const outsideRows = (page) => section(page, 'website-home-outside-store')
const brand = (page) => section(page, 'website-home-nearby-brand')
// the questions of the home, in the order they were asked: the visitor's place, then the project's default point
const asked = (scenario) => businessRequests(scenario).map((request) => ({ ...askedFor(request), params: request.query.params }))

for (const themeId of THEMES) {
  for (const width of WIDTHS) {
    test(`nearby, no store near the visitor: the site's face, why, and the project's stores by city (${themeId}, ${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, themeId, { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario(NONE_NEAR) })
      const { page, scenario } = scene
      const what = `sparse none ${themeId} ${width}`
      const expected = await page.evaluate(() => window.expected())
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near Tomball')
      // the site's face: its photo, its name and its description, in the banner's own title color
      const strip = brand(page)
      await expect(strip.getByRole('heading', { level: 2 })).toHaveText('Bocado')
      await expect(strip).toContainText(SITE.siteDescription)
      const paint = await strip.evaluate((element) => ({ image: getComputedStyle(element).backgroundImage, name: getComputedStyle(element.querySelector('h2')).color, text: getComputedStyle(element.querySelector('p')).color, width: element.getBoundingClientRect().width }))
      expect(paint.image, `${what}: the banner's photo is the strip's background`).toContain('url(')
      expect(paint.name, `${what}: the name is the banner's title color`).toBe(expected.heroTitleColor)
      expect(paint.text, `${what}: so is the description`).toBe(expected.heroTitleColor)
      // why there are no stores, in the visitor's place, and the way on
      await expect(page.getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeVisible()
      await expect(page.getByText('We placed you near Tomball, Texas from your internet connection. Enter your address to check yours.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Enter your address' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'See pickup stores' }), `${what}: the site offers pickup, the option stays`).toBeVisible()
      // the project's stores, grouped by city in the order each shows, each marked and with no time nor fee
      await expect(page.getByRole('heading', { level: 2, name: 'Stores on Bocado' })).toBeVisible()
      await expect(section(page, 'website-home-nearby-outside').locator('h3')).toHaveText(['New York', 'Brooklyn', 'Queens'])
      await expect(outsideRows(page)).toHaveCount(6)
      await expect(outsideRows(page).getByText('Outside your area')).toHaveCount(6)
      await expect(outsideRows(page).locator('.time, .fee')).toHaveCount(0)
      await expect(outsideRows(page).first()).toContainText('Crispy Chicken')
      await expect(section(page, 'website-home-store'), `${what}: no store reaches the visitor`).toHaveCount(0)
      await expect(page.getByText('Store types'), `${what}: no types filter for stores that are not near`).toHaveCount(0)
      // the two questions: the visitor's place, then the project's default point, both asking for the stores' city
      const questions = asked(scenario)
      expect(questions.map(({ lat, lng }) => ({ lat, lng })), `${what}: the visitor's place, then the default point`).toEqual([{ lat: GEO_FAR.latitude, lng: GEO_FAR.longitude }, DEFAULT_POINT])
      for (const question of questions) expect(question.params.split(','), `${what}: the city is asked for`).toContain('city')
      expect(scenario.writes, `${what}: nothing is written`).toEqual([])
      await assertStoreCard(outsideRows(page).first(), `${what} outside`)
      // the tag reads on its box and the rows are the theme's
      const tag = await outsideRows(page).first().locator('.out').evaluate((node) => ({ color: getComputedStyle(node).color, background: getComputedStyle(node).backgroundColor, height: node.getBoundingClientRect().height }))
      test.info().annotations.push({ type: 'tag colors', description: `${themeId} ${width}: ${tag.color} on ${tag.background}` })
      await noOverflow(page, what)
      await nothingCut(page, what)
      if (width < PHONE) await assertTouch(page, what)
      await capture(scene, `sparse-none-${themeId}-${width}`)
      await close(scene)
    })

    test(`nearby, one store near the visitor: it comes first and the others follow outside the area (${themeId}, ${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, themeId, { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario(ONE_NEAR) })
      const { page } = scene
      const what = `sparse one ${themeId} ${width}`
      await expect(brand(page)).toBeVisible()
      await expect(page.getByRole('heading', { level: 2, name: 'Open now' })).toBeVisible()
      await expect(section(page, 'website-home-store')).toHaveCount(1)
      await expect(section(page, 'website-home-store').first()).toContainText('Crispy Chicken')
      await expect(section(page, 'website-home-store').first()).toContainText('approx.')
      await expect(page.getByRole('heading', { level: 2, name: 'More from Bocado' })).toBeVisible()
      // (the near store is not repeated outside)
      await expect(outsideRows(page)).toHaveCount(5)
      await expect(outsideRows(page).filter({ hasText: 'Crispy Chicken' })).toHaveCount(0)
      await expect(page.getByText('Store types')).toHaveCount(0)
      const [near, far] = await Promise.all([section(page, 'website-home-store').first().boundingBox(), outsideRows(page).first().boundingBox()])
      expect(near.y, `${what}: the near store is above the others`).toBeLessThan(far.y)
      await assertStoreCard(section(page, 'website-home-store').first(), `${what} near`)
      // the face is above both
      const strip = await brand(page).boundingBox()
      expect(strip.y, `${what}: the face opens the list`).toBeLessThan(near.y)
      await noOverflow(page, what)
      await nothingCut(page, what)
      if (width < PHONE) await assertTouch(page, what)
      await capture(scene, `sparse-one-${themeId}-${width}`)
      await close(scene)
    })
  }
}

test('nearby, many stores near the visitor are as ever: no face, no other stores, one question, the types filter', async ({ browser }) => {
  for (const width of WIDTHS) {
    const scene = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario({ near: STORES.slice(0, 4), project: PROJECT }) })
    const { page, scenario } = scene
    await expect(brand(page), `${width}: no face`).toHaveCount(0)
    await expect(section(page, 'website-home-nearby-outside'), `${width}: no other stores`).toHaveCount(0)
    await expect(section(page, 'website-home-store')).toHaveCount(4)
    expect(asked(scenario), `${width}: only the visitor's place was asked`).toHaveLength(1)
    // (the types of the stores: a column from 1024 px, a row of pills under that)
    await expect(page.getByText('Coffee & Smoothies').first(), `${width}: the types filter`).toBeAttached()
    await noOverflow(page, `many ${width}`)
    await close(scene)
  }
})

test('nearby, a store outside the area opens a window: its menu with no address, or the address first (keyboard, focus and Esc)', async ({ browser }) => {
  for (const width of WIDTHS) {
    const scene = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario(NONE_NEAR) })
    const { page } = scene
    const what = `outside window ${width}`
    const link = page.getByRole('link', { name: 'Sandwich Shop' })
    // by keyboard: the name is a link, Enter opens the window and the focus goes in
    await link.focus()
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Sandwich Shop' })
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('This store is outside your area.')
    const buttons = dialog.getByRole('button', { name: /Enter your address|See the menu/ })
    await expect(buttons).toHaveCount(2)
    // 44 px of height for both ways on, and the window is a bottom sheet on a phone and a dialog on a wide screen
    for (const button of await buttons.all()) expect((await button.boundingBox()).height, `${what}: a way on answers in 44 px`).toBeGreaterThanOrEqual(44)
    const box = await dialog.boundingBox()
    expect(box.x, `${what}: inside the window`).toBeGreaterThanOrEqual(-1)
    expect(box.x + box.width, `${what}: inside the window`).toBeLessThanOrEqual(width + 1)
    if (width < 768) expect(box.y + box.height, `${what}: a bottom sheet on a phone`).toBeGreaterThan(800)
    else expect(Math.abs(box.x + box.width / 2 - width / 2), `${what}: a dialog in the middle`).toBeLessThan(2)
    await capture(scene, `sparse-window-${width}`)
    // Esc closes only it, and the focus returns to the store
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(link, `${what}: the focus returns to the store`).toBeFocused()

    // the menu: it is entered at once, with no address asked of the order
    await link.click()
    await page.getByRole('dialog', { name: 'Sandwich Shop' }).getByRole('button', { name: 'See the menu' }).click()
    await expect.poll(() => page.evaluate(() => window.__events.filter((event) => event.name === 'go_to_page'))).toEqual([{ name: 'go_to_page', data: { page: 'business', params: { business_slug: 'sandwichshop' } } }])
    expect(await page.evaluate(() => window.__calls.filter((call) => call.name === 'changeAddress')), `${what}: no address was set`).toEqual([])
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // the address: the window leaves, the address sheet asks, and the store waits for it
    await link.click()
    await page.getByRole('dialog', { name: 'Sandwich Shop' }).getByRole('button', { name: 'Enter your address' }).click()
    await expect(page.getByRole('dialog', { name: 'Sandwich Shop' })).toHaveCount(0)
    await expect(page.getByRole('dialog').getByText('Where do you get your order?')).toBeVisible()
    expect((await page.evaluate(() => window.__events.filter((event) => event.name === 'go_to_page'))).length, `${what}: the store waits for the address`).toBe(1)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await noOverflow(page, what)
    await close(scene)
  }
})

test('nearby, the other stores: they load in the final layout, a failure retries in place and no other stores leaves the notice alone', async ({ browser }) => {
  for (const width of WIDTHS) {
    // the project's stores take a moment: the face and the notice are there, the stores are a skeleton
    const loading = newScenario({ ...NONE_NEAR, projectAnswer: 'hold' })
    const scene = await open(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: loading })
    const { page } = scene
    await expect(page.getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeVisible()
    await expect(brand(page)).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('Loading stores')
    await expect(outsideRows(page)).toHaveCount(0)
    await noOverflow(page, `other stores loading ${width}`)
    // a failure: a message and the button that asks again, in the catalog's place; the notice stays
    loading.projectAnswer = 'error'
    loading.held.splice(0).forEach((release) => release())
    await expect(page.getByRole('alert')).toContainText('We couldn’t load the stores')
    await expect(page.getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeVisible()
    loading.projectAnswer = 'ok'
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(outsideRows(page)).toHaveCount(6)
    await expect(page.getByRole('alert')).toHaveCount(0)
    await noOverflow(page, `other stores retried ${width}`)
    await close(scene)

    // the project has no store at its default point: nothing to show, the notice and its way out stay
    const none = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario({ near: [], project: [] }) })
    await expect(section(none.page, 'website-home-nearby-outside')).toHaveCount(0)
    await expect(none.page.getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeVisible()
    await expect(none.page.getByRole('button', { name: 'Enter your address' })).toBeVisible()
    await noOverflow(none.page, `no other stores ${width}`)
    await close(none)

    // the visitor's own question fails: the error of today, with no face and no other stores
    const failed = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, ...SITE, scenario: newScenario({ ...NONE_NEAR, businesses: 'error' }) })
    await expect(failed.page.getByRole('alert')).toContainText('We couldn’t load the stores')
    await expect(brand(failed.page)).toHaveCount(0)
    await expect(section(failed.page, 'website-home-nearby-outside')).toHaveCount(0)
    await close(failed)
  }
})

test('nearby, a customer with a session and a saved address far from the stores: Order again, the face and the other stores', async ({ browser }) => {
  for (const width of WIDTHS) {
    const scene = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO_FAR, address: FAR_ADDRESS, auth: true, ...SITE, scenario: newScenario(NONE_NEAR) })
    const { page, scenario } = scene
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stores near 100 Main St')
    // an exact address: the notice names the street, not a guess of the connection
    await expect(page.getByRole('heading', { name: 'No stores deliver near 100 Main St yet' })).toBeVisible()
    await expect(page.getByText(/from your internet connection/)).toHaveCount(0)
    await expect(section(page, 'website-home-nearby-reorder')).toBeVisible()
    await expect(brand(page)).toBeVisible()
    await expect(outsideRows(page)).toHaveCount(6)
    expect(asked(scenario).map(({ lat, lng }) => ({ lat, lng })), `${width}: the order's address, then the default point`).toEqual([FAR_ADDRESS.location, DEFAULT_POINT])
    await noOverflow(page, `session ${width}`)
    await nothingCut(page, `session ${width}`)
    await capture(scene, `sparse-session-${width}`)
    await close(scene)
  }
})

test('nearby, a pickup order and a site with no pickup: pickup is not promised where there is none', async ({ browser }) => {
  const pickup = await mount(browser, 'defaults', { width: 390, template: 'nearby', geo: GEO_FAR, type: 2, ...SITE, scenario: newScenario(NONE_NEAR) })
  await expect(pickup.page.getByRole('heading', { name: 'No pickup stores near Tomball either' })).toBeVisible()
  await expect(pickup.page.getByRole('button', { name: 'Back to delivery' })).toBeVisible()
  await expect(outsideRows(pickup.page)).toHaveCount(6)
  expect(businessRequests(pickup.scenario).every((request) => request.query.order_type_id === '2'), 'both questions are about pickup').toBe(true)
  await close(pickup)
})

for (const width of WIDTHS) {
  test(`nearby, no store near the visitor in Arabic (right to left) and with every text 40 % longer (${width}px)`, async ({ browser }) => {
    for (const options of [{ language: 'ar', rtl: true }, { grow: true }]) {
      const scene = await mount(browser, 'cafe', { width, template: 'nearby', geo: GEO_FAR, ...SITE, ...options, scenario: newScenario(NONE_NEAR) })
      const { page } = scene
      const what = `sparse ${options.rtl ? 'rtl' : 'grow'} ${width}`
      await expect(brand(page)).toBeVisible()
      await expect(outsideRows(page)).toHaveCount(6)
      if (options.rtl) {
        // the strip's veil is darkest where the text starts: the right
        expect(await brand(page).evaluate((node) => getComputedStyle(node, '::after').backgroundImage), `${what}: the veil follows the direction`).toContain('to left')
        const parts = await outsideRows(page).first().evaluate((element) => ({ logo: element.querySelector('.logo').getBoundingClientRect().left, name: element.querySelector('.name').getBoundingClientRect().left, tag: element.querySelector('.out').getBoundingClientRect().left }))
        expect(parts.logo, `${what}: the logo is right of the name`).toBeGreaterThan(parts.name)
        expect(parts.tag, `${what}: the tag is at the end (left)`).toBeLessThan(parts.name)
      }
      await noOverflow(page, what)
      await nothingCut(page, what)
      // the tag wraps inside its end column, the name keeps its room
      if (options.grow && width < PHONE) {
        const room = await page.evaluate(() => Math.round(Math.min(...[...document.querySelectorAll('[data-doc-section=website-home-outside-store] .mid')].map((column) => column.getBoundingClientRect().width))))
        expect(room, `${what}: the name column keeps its room (${room}px)`).toBeGreaterThanOrEqual(120)
      }
      await capture(scene, `sparse-${options.rtl ? 'rtl' : 'grow'}-${width}`)
      await close(scene)
    }
  })
}

test('nearby, the sparse home on a tablet\'s pointer: every control answers in 44 px', async ({ browser }) => {
  const scene = await mount(browser, 'defaults', { width: 1440, template: 'nearby', geo: GEO_FAR, coarse: true, ...SITE, scenario: newScenario(NONE_NEAR) })
  await assertTouch(scene.page, 'sparse coarse 1440')
  await close(scene)
})

// --- with and without a session ---------------------------------------------------------------------------------------

for (const width of WIDTHS) {
  test(`nearby, a customer with a session sees Order again and no account row; a guest on a phone sees the row (${width}px)`, async ({ browser }) => {
    const customer = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO, auth: true })
    const reorder = section(customer.page, 'website-home-nearby-reorder')
    await expect(reorder).toBeVisible()
    await expect(reorder).toContainText('Order again')
    await expect(reorder).toContainText('Crispy Chicken')
    await expect(reorder).toContainText('2 items · $27.48')
    await expect(customer.page.getByText('Already have an account?')).toHaveCount(0)
    expect(customer.scenario.requests.find((request) => request.endpoint === '/orders'), 'the last order is asked for once').toBeTruthy()
    const where = JSON.parse(customer.scenario.requests.find((request) => request.endpoint === '/orders').query.where)
    expect(JSON.stringify(where), 'finished orders only').toContain('"value":[1,11,15]')
    await noOverflow(customer.page, `customer ${width}`)
    await nothingCut(customer.page, `customer ${width}`)
    await capture(customer, `nearby-customer-${width}`)
    // Repeat rebuilds the cart: the order is asked of the cart, once
    await customer.page.getByRole('button', { name: 'Repeat' }).click()
    await expect.poll(() => customer.page.evaluate(() => window.__calls.filter((call) => call.name === 'reorder').map((call) => call.arg))).toEqual([3])
    await close(customer)

    const guest = await mount(browser, 'defaults', { width, template: 'nearby', geo: GEO })
    await expect(section(guest.page, 'website-home-nearby-reorder')).toHaveCount(0)
    expect(guest.scenario.requests.some((request) => request.endpoint === '/orders'), 'a guest has no order to ask for').toBe(false)
    if (width < PHONE) {
      await expect(guest.page.getByText('Already have an account?')).toBeVisible()
      await guest.page.getByRole('button', { name: 'Log in' }).click()
      // the theme's default sign-in is the access page : Log in goes there and comes back to the home
      await expect.poll(() => guest.page.evaluate(() => window.__history.map((entry) => entry.path))).toContain('/acceso?volver=%2F')
    } else {
      await expect(guest.page.getByText('Already have an account?')).toHaveCount(0)
    }
    await close(guest)
  })

  test(`hero and explore, a customer sees saved addresses and Order again (explore); a guest sees the way to log in (${width}px)`, async ({ browser }) => {
    for (const design of ['hero', 'explore']) {
      const customer = await mount(browser, 'defaults', { width, template: design, geo: GEO, address: ADDRESS, auth: true })
      const { page } = customer
      const saved = section(page, 'website-home-saved-addresses')
      await expect(saved, `${design}: the saved addresses`).toBeVisible()
      await expect(saved.getByRole('button', { name: /Casa/ })).toBeVisible()
      await expect(saved.getByRole('button', { name: /Trabajo/ })).toBeVisible()
      await expect(page.getByText(/^Do you have an account\?$/)).toHaveCount(0)
      if (design === 'explore') {
        const reorder = section(page, 'website-home-explore-reorder')
        await expect(reorder).toContainText('Order again')
        await expect(reorder).toContainText('Crispy Chicken')
        await expect(reorder).toContainText('2 items · $27.48')
        await page.getByRole('button', { name: 'Repeat' }).click()
        await expect.poll(() => page.evaluate(() => window.__calls.filter((call) => call.name === 'reorder').map((call) => call.arg))).toEqual([3])
      } else {
        await expect(section(page, 'website-home-nearby-reorder')).toHaveCount(0)
      }
      await noOverflow(page, `${design} customer ${width}`)
      await nothingCut(page, `${design} customer ${width}`)
      await close(customer)

      const guest = await mount(browser, 'defaults', { width, template: design, geo: GEO })
      await expect(section(guest.page, 'website-home-saved-addresses')).toHaveCount(0)
      expect(guest.scenario.requests.some((request) => /addresses|orders/.test(request.endpoint)), `${design}: a guest asks for no address or order`).toBe(false)
      const login = design === 'hero' ? guest.page.getByRole('button', { name: /log in/i }) : guest.page.getByRole('button', { name: /log in/i })
      if (width < PHONE) await expect(login.first()).toBeVisible()
      else await expect(login).toHaveCount(0)
      await close(guest)
    }
  })
}

// --- the explore design -------------------------------------------------------------------------------------------------

for (const width of WIDTHS) {
  test(`explore: the types are a mosaic, the type without an image says GS, the dishes need an address (${width}px)`, async ({ browser }) => {
    const guest = await mount(browser, 'defaults', { width, template: 'explore', geo: GEO })
    const { page } = guest
    const mosaic = section(page, 'website-home-explore-types')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('What are we ordering today?')
    const tiles = mosaic.locator('li button')
    if (width < PHONE) {
      await expect(tiles, 'a phone shows six types').toHaveCount(6)
      await page.getByRole('button', { name: 'See all 16 types' }).click()
      await expect(tiles).toHaveCount(16)
      await expect(page.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true')
    } else {
      await expect(tiles, 'a wide screen shows every type').toHaveCount(16)
    }
    await expect(mosaic.getByText('GS', { exact: true }), 'the type without an image').toBeAttached()
    await expect(section(page, 'website-home-explore-dishes'), 'no address: no dishes').toHaveCount(0)
    // a type without an address asks for it first
    await tiles.first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await noOverflow(page, `explore ${width}`)
    await close(guest)

    const located = await mount(browser, 'defaults', { width, template: 'explore', geo: GEO, address: ADDRESS })
    const dishes = section(located.page, 'website-home-explore-dishes')
    await expect(dishes).toBeVisible()
    await expect(dishes.getByRole('heading', { level: 2 })).toHaveText('Dishes from featured stores')
    await expect(dishes.locator('h3')).toHaveCount(width < PHONE ? 3 : 4)
    await expect(dishes).toContainText('Crispy Chicken')
    await expect(dishes).toContainText('$7.50')
    await noOverflow(located.page, `explore dishes ${width}`)
    await nothingCut(located.page, `explore dishes ${width}`)
    await capture(located, `explore-dishes-${width}`)
    // a type with the address goes straight to the listing, filtered
    await located.page.locator('[data-doc-section=website-home-explore-types] button').first().click()
    await expect.poll(() => located.page.evaluate(() => window.__history.map((entry) => entry.path))).toContain('/search?business_type=1')
    await close(located)
  })

  test(`explore, the types fail or are none: the mosaic draws nothing and the address stays (${width}px)`, async ({ browser }) => {
    for (const types of ['error', 'empty']) {
      const scene = await mount(browser, 'defaults', { width, template: 'explore', geo: GEO, scenario: newScenario({ types }) })
      await expect(section(scene.page, 'website-home-explore-types'), `${types}: no mosaic`).toHaveCount(0)
      await expect(scene.page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(scene.page.locator('[data-doc-control=website-location-open]')).toBeVisible()
      await noOverflow(scene.page, `explore ${types} ${width}`)
      await close(scene)
    }
  })
}

// --- the types in the hero and nearby ---------------------------------------------------------------------------------

test('the hero\'s types: a type without an image says GS; no type, no title over an empty row', async ({ browser }) => {
  // (the row under the nearby design's band is the listing's chips: names only, no picture to stand in for)
  const scene = await mount(browser, 'defaults', { width: 390, template: 'hero', geo: GEO })
  await expect(section(scene.page, 'website-home-business-types').getByText('GS', { exact: true }), 'a type without an image').toBeAttached()
  await close(scene)
  const none = await mount(browser, 'defaults', { width: 390, template: 'hero', geo: GEO, scenario: newScenario({ types: 'empty' }) })
  await expect(section(none.page, 'website-home-business-types')).toHaveCount(0)
  await close(none)
})

// --- the store's own HTML ---------------------------------------------------------------------------------------------

for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of WIDTHS) {
      test(`${design}: the store's long own HTML takes the theme's letter and the reading measure (${themeId}, ${width}px)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: design, geo: GEO, ownHtml: OWN_LONG, ownTitle: 'Sobre nosotros' })
        const { page } = scene
        const what = `own ${design} ${themeId} ${width}`
        const box = section(page, 'website-home-content')
        await expect(box).toBeVisible()
        await expect(box.getByRole('heading', { level: 2, name: 'Sobre nosotros' })).toBeVisible()
        const expected = await page.evaluate(() => window.expected())
        const read = await box.evaluate((element, measure) => {
          const body = element.querySelector('.home-content-body')
          const probe = document.createElement('div')
          probe.style.cssText = `position:absolute;visibility:hidden;width:${measure}ch`
          body.append(probe)
          const limit = probe.getBoundingClientRect().width
          probe.remove()
          const sizes = (selector) => [...body.querySelectorAll(selector)].map((node) => getComputedStyle(node).fontSize)
          return {
            limit,
            width: body.getBoundingClientRect().width,
            bodySize: getComputedStyle(body).fontSize,
            paragraphs: sizes('p'),
            spans: sizes('font, li, td, a'),
            h1: sizes('h1'),
            h3: sizes('h3'),
            title: getComputedStyle(element.querySelector('.home-content-title')).fontSize,
            images: [...body.querySelectorAll('*')].every((node) => node.getBoundingClientRect().right <= body.getBoundingClientRect().right + 1)
          }
        }, MEASURE_CH)
        // the 36 px of the HTML is not the page's: every paragraph is the theme's body size
        expect(read.paragraphs.length, `${what}: the HTML has paragraphs`).toBeGreaterThan(2)
        for (const size of [...read.paragraphs, ...read.spans]) expect(size, `${what}: a text of the HTML is the theme's body size`).toBe(expected.body.size)
        expect(read.h1, `${what}: its h1 is the theme's h2`).toEqual([expected.h2.size])
        expect(read.title, `${what}: its title is the theme's h2`).toBe(expected.h2.size)
        expect(read.h3[0], `${what}: its h3 is not its 30 px`).not.toBe('30px')
        expect(read.width, `${what}: the text is at most ${MEASURE_CH}ch wide (${read.limit}px)`).toBeLessThanOrEqual(read.limit + 1)
        expect(read.images, `${what}: nothing of the HTML goes past its box (a long link wraps)`).toBe(true)
        await noOverflow(page, what)
        await nothingCut(page, what)
        await capture(scene, `own-${design}-${themeId}-${width}`)
        await close(scene)
      })
    }
  }
}

test('the store\'s own HTML: the short one of the catalog, the page of the language, and none', async ({ browser }) => {
  for (const design of DESIGNS) {
    // the catalog's own content: a span of 36 px inside a paragraph
    const short = await mount(browser, 'defaults', { width: 390, template: design, geo: GEO, ownHtml: OWN_SHORT })
    const expected = await short.page.evaluate(() => window.expected())
    await expect(section(short.page, 'website-home-content')).toContainText('SUPPORT CONTACT')
    const size = await section(short.page, 'website-home-content').locator('span').evaluate((node) => getComputedStyle(node).fontSize)
    expect(size, `${design}: the span of 36 px is the theme's body size`).toBe(expected.body.size)
    await expect(section(short.page, 'website-home-content').locator('.home-content-title'), `${design}: no title, no heading`).toHaveCount(0)
    await close(short)

    // a page of the language the store wrote wins over the theme's HTML
    const page = await mount(browser, 'defaults', { width: 390, template: design, geo: GEO, ownHtml: OWN_SHORT, scenario: newScenario({ page: '<p>La página del idioma</p>' }) })
    await expect(section(page.page, 'website-home-content')).toContainText('La página del idioma')
    await expect(section(page.page, 'website-home-content')).not.toContainText('SUPPORT CONTACT')
    await close(page)

    // none: nothing of it is drawn, no skeleton stays and the page is whole
    const empty = await mount(browser, 'defaults', { width: 390, template: design, geo: GEO })
    await expect(section(empty.page, 'website-home-content')).toHaveCount(0)
    await expect(empty.page.locator('.react-loading-skeleton')).toHaveCount(0)
    await noOverflow(empty.page, `${design} no content`)
    await close(empty)
  }
})

// --- the address sheet -----------------------------------------------------------------------------------------------

const OPENERS = {
  hero: '[data-doc-control=website-location-open]',
  nearby: '[data-doc-control=website-location-open]',
  explore: '[data-doc-control=website-location-open] button'
}

for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of WIDTHS) {
      test(`${design}: the address sheet opens as a ${width < 768 ? 'bottom sheet' : 'dialog'}, takes the focus, searches and closes with Esc (${themeId}, ${width}px)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: design, geo: GEO })
        const { page } = scene
        const what = `sheet ${design} ${themeId} ${width}`
        const opener = page.locator(OPENERS[design]).first()
        await opener.click()
        const dialog = page.getByRole('dialog')
        await expect(dialog).toBeVisible()
        await expect(dialog.getByText('Where do you get your order?')).toBeVisible()
        const field = dialog.getByRole('textbox', { name: 'Type your address' })
        await expect(field, `${what}: the focus goes to the search`).toBeFocused()
        const fieldBox = await field.evaluate((node) => ({ size: parseFloat(getComputedStyle(node).fontSize), height: node.getBoundingClientRect().height }))
        if (width < 768) expect(fieldBox.size, `${what}: the field's text is 16 px or more on a phone`).toBeGreaterThanOrEqual(16)
        await expect(dialog.getByRole('button', { name: 'Use my current location' }), `${what}: the device's location`).toBeVisible()
        // the suggestions of Mapbox, one of them a very long address
        await field.fill('1234 Bou')
        const suggestion = dialog.getByRole('button', { name: /1234 Boulevard of the Mountains/ })
        await expect(suggestion).toBeVisible()
        const box = await dialog.boundingBox()
        const row = await suggestion.boundingBox()
        expect(row.x + row.width, `${what}: a long suggestion stays in the sheet`).toBeLessThanOrEqual(box.x + box.width + 1)
        expect(box.x, `${what}: the sheet is in the window`).toBeGreaterThanOrEqual(-1)
        expect(box.x + box.width, `${what}: the sheet is in the window`).toBeLessThanOrEqual(width + 1)
        if (width < 768) expect(box.y + box.height, `${what}: the sheet is on the bottom edge`).toBeGreaterThan(800)
        else expect(Math.abs(box.x + box.width / 2 - width / 2), `${what}: the dialog is in the middle`).toBeLessThan(2)
        await capture(scene, `sheet-${design}-${themeId}-${width}`)
        // Esc closes the sheet and the focus returns to what opened it
        await page.keyboard.press('Escape')
        await expect(dialog).toHaveCount(0)
        await expect(opener, `${what}: the focus returns to the opener`).toBeFocused()
        await noOverflow(page, what)
        await close(scene)
      })
    }
  }
}

test('the address sheet of a customer lists the saved addresses and picking one sets the order\'s address', async ({ browser }) => {
  for (const design of DESIGNS) {
    for (const width of WIDTHS) {
      const scene = await mount(browser, 'defaults', { width, template: design, geo: GEO, auth: true })
      const { page } = scene
      await page.evaluate((addresses) => { window.__addresses = addresses }, SAVED)
      await page.locator(OPENERS[design]).first().click()
      const dialog = page.getByRole('dialog')
      const saved = dialog.locator('[data-doc-section=address-sheet-saved]')
      await expect(saved, `${design} ${width}: the saved addresses`).toBeVisible()
      await expect(saved).toContainText('350 5th Ave')
      await expect(saved).toContainText('Floor 3, ring twice')
      await noOverflow(page, `${design} sheet customer ${width}`)
      await saved.getByRole('button', { name: /30 Rockefeller Plaza/ }).click()
      // the address is saved as the default and made the order's
      await expect.poll(() => scene.scenario.writes.map((write) => `${write.method} ${write.endpoint}`), `${design} ${width}: the address is chosen`).toContain('PUT /users/7/addresses/22')
      await expect.poll(() => page.evaluate(() => window.__calls.filter((call) => call.name === 'changeAddress').length)).toBe(1)
      await expect(dialog, `${design} ${width}: the sheet closes`).toHaveCount(0)
      await close(scene)
    }
  }
})

// --- the right to left pass (Arabic, the app's own translations) ------------------------------------------------------

for (const design of DESIGNS) {
  for (const width of WIDTHS) {
    test(`${design}: right to left in Arabic has no overflow and the rows mirror (${width}px)`, async ({ browser }) => {
      const scene = await mount(browser, 'defaults', { width, template: design, geo: GEO, address: design === 'nearby' ? undefined : ADDRESS, language: 'ar', rtl: true, auth: width > PHONE })
      const { page } = scene
      const what = `rtl ${design} ${width}`
      expect(await page.evaluate(() => document.documentElement.getAttribute('dir')), `${what}: dir=rtl`).toBe('rtl')
      expect(await page.evaluate(() => window.__theme.rtl)).toBe(true)
      if (design === 'nearby') {
        // the logo is at the start (the right) of its row, the time and the fee at the end (the left)
        const row = section(page, 'website-home-store').first()
        await expect(row).toBeVisible()
        const parts = await row.evaluate((element) => {
          const logo = element.querySelector('.logo').getBoundingClientRect()
          const name = element.querySelector('.name').getBoundingClientRect()
          const end = element.querySelector('.end').getBoundingClientRect()
          return { logo: logo.left, name: name.left, end: end.left }
        })
        expect(parts.logo, `${what}: the logo is right of the name`).toBeGreaterThan(parts.name)
        expect(parts.end, `${what}: the time and the fee are left of the name`).toBeLessThan(parts.name)
      }
      await noOverflow(page, what)
      await nothingCut(page, what)
      await capture(scene, `rtl-${design}-${width}`)
      await close(scene)
    })
  }
}

// --- an address that is long ------------------------------------------------------------------------------------------

const LONG_ADDRESS = { id: 13, address: 'Apartment 4B, 1234 Boulevard of the Mountains and the Rivers, Springfield, Greater Region, Country with a long name', location: { lat: 40.7484, lng: -73.9857 } }
for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of WIDTHS) {
      test(`${design}: a long exact address is cut in its field and does not widen the page (${themeId}, ${width}px)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: design, geo: GEO, address: LONG_ADDRESS })
        const what = `long address ${design} ${themeId} ${width}`
        if (KNOWN.NEARBY_ADDRESS_OVERFLOW && design === 'nearby' && width < PHONE) {
          expect(await overflows(scene.page), `${what}: the known defect is gone (set KNOWN.NEARBY_ADDRESS_OVERFLOW to false)`).toBe(true)
          stillThere('NEARBY_ADDRESS_OVERFLOW', `${themeId}: a long address makes the nearby page ${await scene.page.evaluate(() => document.documentElement.scrollWidth)}px wide in a ${width}px window`)
        } else {
          await noOverflow(scene.page, what)
          await nothingCut(scene.page, what)
          // the field keeps the address (its start, whole in its title or its name) and stays inside the window
          const field = scene.page.locator(OPENERS[design]).first()
          const box = await field.boundingBox()
          expect(box.x + box.width, `${what}: the field ends inside the window`).toBeLessThanOrEqual(width + 1)
        }
        await capture(scene, `long-address-${design}-${themeId}-${width}`)
        await close(scene)
      })
    }
  }
}

// --- every text 40 % longer -------------------------------------------------------------------------------------------

for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    for (const width of WIDTHS) {
      test(`${design}: every text 40 % longer keeps the layout (${themeId}, ${width}px)`, async ({ browser }) => {
        const scene = await mount(browser, themeId, { width, template: design, geo: GEO, auth: true, grow: true })
        const { page } = scene
        const what = `grow ${design} ${themeId} ${width}`
        await expect(page.locator('h1')).toBeVisible()
        await noOverflow(page, what)
        await nothingCut(page, what)
        // the stores' rows keep room for their names: the name column is at least 120 px wide (the end column wraps)
        if (design === 'nearby' && width < PHONE) {
          const widest = await page.evaluate(() => Math.round(Math.min(...[...document.querySelectorAll('[data-doc-section=website-home-store] .mid')].map((column) => column.getBoundingClientRect().width))))
          if (KNOWN.NEARBY_ROW_SQUEEZE) {
            expect(widest, `${what}: the known defect is gone (set KNOWN.NEARBY_ROW_SQUEEZE to false)`).toBeLessThan(60)
            stillThere('NEARBY_ROW_SQUEEZE', `${themeId}: with every text 40 % longer the name column of a store row is ${widest}px wide in a ${width}px window`)
          } else {
            expect(widest, `${what}: the name column of a row keeps its room (${widest}px)`).toBeGreaterThanOrEqual(120)
          }
        }
        // a button's label wraps or is whole: it never goes past its own box
        const spill = await page.evaluate(() => [...document.querySelectorAll('[data-doc-section=website-home] button')]
          .filter((button) => button.getBoundingClientRect().width > 0 && (button.innerText || '').trim())
          .filter((button) => button.scrollWidth > button.clientWidth + 1 && getComputedStyle(button).overflow === 'visible')
          .map((button) => (button.innerText || '').trim().slice(0, 40)))
        expect(spill, `${what}: no button's label goes past its box`).toEqual([])
        await capture(scene, `grow-${design}-${themeId}-${width}`)
        await close(scene)
      })
    }
  }
}

test('nearby: every text 40 % longer with the stores and the states', async ({ browser }) => {
  for (const state of ['approximate', 'exact', 'nowhere', 'none', 'failed']) {
    for (const width of WIDTHS) {
      const { options, scenario } = STATES[state]
      const scene = await mount(browser, 'defaults', { width, template: 'nearby', grow: true, ...options, scenario: newScenario(scenario) })
      if (KNOWN.NEARBY_ADDRESS_OVERFLOW && state === 'exact' && width < PHONE) {
        expect(await overflows(scene.page), `grow ${state} ${width}: the known defect is gone (set KNOWN.NEARBY_ADDRESS_OVERFLOW to false)`).toBe(true)
        stillThere('NEARBY_ADDRESS_OVERFLOW', `with every text 40 % longer the exact address makes the nearby page ${await scene.page.evaluate(() => document.documentElement.scrollWidth)}px wide in a ${width}px window`)
      } else {
        await noOverflow(scene.page, `grow ${state} ${width}`)
        await nothingCut(scene.page, `grow ${state} ${width}`)
      }
      await close(scene)
    }
  }
})

// --- the touch floor on a wide coarse screen (a tablet or a kiosk) ---------------------------------------------------------

for (const design of DESIGNS) {
  test(`${design}: a tablet's pointer finds every control in 44 px at 1440px`, async ({ browser }) => {
    const scene = await mount(browser, 'defaults', { width: 1440, template: design, geo: GEO, coarse: true })
    await assertTouch(scene.page, `${design} coarse 1440`)
    await close(scene)
  })
}
