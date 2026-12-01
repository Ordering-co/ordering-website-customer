import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'
import { expectNoLayoutDefects } from '../lib/layout-audit.js'

// the messages page (/messages) in its two designs, A `classic` (one row for each order, the store and the
// driver chosen inside the chat) and B `context` (the default: one row for each person, the order's state pinned in the
// chat and, on a wide screen, the order in a column), chosen by `components.messages_page.base.template` of the theme, at
// 390 and 1440 (the projects of playwright.web.config.js) and in three themes (`defaults`, `grill`, `cafe`: the design
// system's own test themes).
//
// Safety. The whole API is the docs fixture `messages` behind a small simulated backend (`Sim`, below) that answers
// FIRST: the orders list, each order's messages, the mark as read, the send of a message and the reorder are answered by
// it and counted with their bodies; a write it does not know is aborted and recorded, and every test ends by proving that
// none was left unanswered and that no host but the dev server and the fixture's was reached. The fixture of
// e2e/lib/fixtures.js fails a test on console errors, page errors and raw text. Nothing here writes for real.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const DESIGNS = [
  { key: 'classic', label: 'A classic' },
  { key: 'context', label: 'B context' }
]
const THEMES = ['defaults', 'grill', 'cafe']
const USER_ID = 9301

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
// The site's own English texts of the quick messages: the docs fixture's `edgeXhr.translations` (the page boots with them;
// a language the page loads from the API gets the catalog's)
const QUICK_KEYS = ['CUSTOMER_MESSAGE_1', 'CUSTOMER_MESSAGE_2', 'CUSTOMER_MESSAGE_3', 'CUSTOMER_MESSAGE_4']
const QUICK_EN = ['Where is my order?', 'I am here', 'Please contact me', 'Thank you']
const dictionaryEn = Object.fromEntries(QUICK_KEYS.map((key, index) => [key, QUICK_EN[index]]))

const LANGUAGES = {
  en: { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true },
  es: { id: 2, code: 'es', rtl: false, name: 'Español', enabled: true },
  ar: { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
}

// ── the synthetic account: three orders ───────────────────────────────────────────────────────────────────────────
// 8802 Synthetic Bistro: goes on, store and driver, something unread (the newest: a wide screen opens it by itself)
// 8801 Synthetic Kitchen: goes on, store only, two messages unread
// 8803 Fixture Bakery: delivered (its chat is over), nothing unread, an order that can be ordered again
const stamp = (date) => date.toISOString().slice(0, 19).replace('T', ' ')
const ago = (minutes) => stamp(new Date(Date.now() - minutes * 60_000))
const person = (id, name, level) => ({ id, name, lastname: '', level })

const orderOf = (id, extra) => ({
  id,
  uuid: `docs-message-order-${id}`,
  status: 7,
  delivery_type: 1,
  created_at: ago(60 * 30),
  delivery_datetime: ago(-60),
  delivery_datetime_utc: ago(-60),
  unread_count: 0,
  customer_id: USER_ID,
  customer: { id: USER_ID, name: 'Synthetic Messages', lastname: 'Synthetic Customer' },
  summary: { subtotal: 18, delivery_price: 1, total: 19 },
  ...extra
})

const baseOrders = () => [
  orderOf(8802, {
    last_direct_message_at: ago(5),
    unread_count: 1,
    business_id: 8102,
    business: { id: 8102, name: 'Synthetic Bistro', slug: 'synthetic-bistro', logo: '', address: '1 Synthetic Street' },
    driver_id: 9501,
    driver: { id: 9501, name: 'Synthetic Driver', lastname: 'Courier', photo: '', location: null },
    products: [{ id: 8212, product_id: 8212, name: 'Synthetic Soup', quantity: 2, price: 6, total: 12 }]
  }),
  orderOf(8801, {
    last_direct_message_at: ago(90),
    unread_count: 2,
    business_id: 8101,
    business: { id: 8101, name: 'Synthetic Kitchen', slug: 'synthetic-kitchen', logo: '', address: '100 Synthetic Market Street' },
    products: [{ id: 8201, product_id: 8201, name: 'Synthetic Bowl', quantity: 1, price: 18, total: 18 }]
  }),
  orderOf(8803, {
    status: 1,
    last_direct_message_at: ago(60 * 30),
    business_id: 8103,
    business: { id: 8103, name: 'Fixture Bakery', slug: 'fixture-bakery', logo: '', address: '200 Fixture Bakery Avenue' },
    cart: { id: 7703 },
    products: [{ id: 8202, product_id: 8202, name: 'Fixture Pastry', quantity: 1, price: 8, total: 8 }],
    summary: { subtotal: 8, delivery_price: 0, total: 8 }
  })
]

// what each chat holds: the store's messages are seen by levels 0, 2 and 3; the driver's by 0, 3 and 4
const chatOf = (order) => {
  const base = order.id * 10
  const store = order.business?.name
  const list = [
    { id: base + 1, order_id: order.id, type: 2, can_see: '0,2,3', author_id: USER_ID, author: person(USER_ID, 'Synthetic Customer', 3), comment: `Synthetic question for ${store}.`, created_at: ago(200), read: true },
    { id: base + 2, order_id: order.id, type: 2, can_see: '0,2,3', author_id: 9401, author: person(9401, `${store} Team`, 2), comment: `Synthetic update from ${store}.`, created_at: ago(120), read: order.unread_count === 0 }
  ]
  if (order.driver) {
    list.push(
      { id: base + 3, order_id: order.id, type: 2, can_see: '0,3,4', author_id: USER_ID, author: person(USER_ID, 'Synthetic Customer', 3), comment: 'Synthetic question for the driver.', created_at: ago(100), read: true },
      { id: base + 4, order_id: order.id, type: 2, can_see: '0,3,4', author_id: 9501, author: person(9501, 'Synthetic Driver', 4), comment: 'Synthetic update from the driver.', created_at: ago(90), read: order.unread_count === 0 }
    )
  }
  return list
}

// The simulated backend of one test. `orders` is what the API would answer; `writes` is every write the page made, with
// its body; `unmocked` is every write nobody answered (aborted); `hosts` is every host the page asked.
class Sim {
  constructor ({ orders, languages }) {
    this.orders = orders
    this.languages = languages
    this.chats = Object.fromEntries(orders.map((order) => [order.id, chatOf(order)]))
    this.writes = []
    this.reads = []
    this.listQueries = []
    this.unmocked = []
    this.foreign = []
    this.hosts = new Set()
    this.nextId = 99000
  }

  reply (route, result, status = 200, extra = {}) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: status >= 400, result, ...extra }) })
  }

  get sends () { return this.writes.filter(({ method, path }) => method === 'POST' && /^\/orders\/\d+\/messages$/.test(path)) }
  get reorders () { return this.writes.filter(({ path }) => /\/orders\/\d+\/reorder$/.test(path)) }
}

// `options`
//   design        'classic' | 'context' | another text | undefined (no choice in the theme: the default is context)
//   theme         'defaults' | 'grill' | 'cafe'
//   orders        the orders the API answers (default: the three of the account)
//   lang          'en' | 'es' | 'ar'
//   visibility    what is merged over the theme's `visibility`
//   themeValues   what is merged over the theme's values
const open = async ({ app, page }, options = {}) => {
  const { design, theme = 'defaults', orders = baseOrders(), lang = 'en', visibility, themeValues } = options
  const sim = new Sim({ orders, languages: [LANGUAGES[lang]] })

  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below, once the backend is installed.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('messages', '/messages', {
      authenticated: true,
      clock: false,
      mutate: (fixture) => {
        const values = deepMerge(deepMerge(envelopes[theme].values, fixture.firstLoad.theme?.values ?? {}), deepMerge(
          design !== undefined ? { components: { messages_page: { base: { template: design } } } } : {},
          deepMerge(visibility ? { visibility } : {}, themeValues ?? {})
        ))
        fixture.firstLoad.theme = { version: 2, values }
        fixture.firstLoad.configs.default_order_type = { key: 'default_order_type', value: 'pickup' }
      }
    })
  } finally {
    page.goto = navigate
  }
  if (lang !== 'en') {
    const language = LANGUAGES[lang]
    await page.addInitScript((stored) => window.localStorage.setItem('language', JSON.stringify(stored)), { id: language.id, code: language.code, rtl: language.rtl })
  }
  const appHost = new URL(APP_ORIGIN).host
  await page.route('**/*', async (request) => {
    const entry = request.request()
    const url = new URL(entry.url())
    const method = entry.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    sim.hosts.add(url.host)
    if (url.origin === APP_ORIGIN) {
      if (!isWrite) return request.fallback()
      sim.unmocked.push(`${method} ${url.pathname}`)
      return request.abort('blockedbyclient')
    }
    if (url.host !== appHost && !/(^|\.)docs\.invalid$/.test(url.hostname)) {
      if (isWrite) sim.foreign.push(`${method} ${url.host}${url.pathname}`)
      return request.fallback()
    }
    if (url.origin !== API) return request.fallback()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (isWrite) {
      let body = null
      const raw = entry.postData()
      try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
      sim.writes.push({ method, path, body })
      const send = path.match(/^\/orders\/(\d+)\/messages$/)
      if (method === 'POST' && send) {
        const orderId = Number(send[1])
        const message = { id: sim.nextId++, order_id: orderId, type: 2, can_see: body?.can_see ?? '0,2,3', author_id: USER_ID, author: person(USER_ID, 'Synthetic Customer', 3), comment: body?.comment ?? '', created_at: stamp(new Date()), read: true }
        sim.chats[orderId] = [...(sim.chats[orderId] ?? []), message]
        return sim.reply(request, message)
      }
      if (method === 'POST' && /^\/orders\/\d+\/reorder$/.test(path)) {
        // the SDK's reorder answers the cart that was rebuilt
        const order = sim.orders.find(({ id }) => id === Number(path.match(/orders\/(\d+)/)[1]))
        return sim.reply(request, { id: 7703, uuid: 'docs-cart-7703', business_id: order?.business_id, valid: true, products: [] })
      }
      sim.writes.pop()
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (/^\/orders$/.test(path)) {
      const orderBy = url.searchParams.get('orderBy')
      sim.listQueries.push(orderBy)
      const list = [...sim.orders]
      if (orderBy?.replace('-', '') === 'id') list.sort((a, b) => b.id - a.id)
      return sim.reply(request, list, 200, { pagination: { current_page: 1, page_size: 10, total_pages: 1, total: list.length, from: list.length ? 1 : 0, to: list.length } })
    }
    const messages = path.match(/^\/orders\/(\d+)\/messages$/)
    if (messages) return sim.reply(request, sim.chats[Number(messages[1])] ?? [])
    const read = path.match(/^\/orders\/(\d+)\/messages\/(\d+)\/read$/)
    if (read) {
      sim.reads.push({ orderId: Number(read[1]), messageId: Number(read[2]) })
      const order = sim.orders.find(({ id }) => id === Number(read[1]))
      if (order) order.unread_count = 0
      return sim.reply(request, [{ order_message_id: Number(read[2]), user_id: USER_ID }])
    }
    if (/^\/business\/\d+$/.test(path)) {
      const order = sim.orders.find(({ business_id: id }) => id === Number(path.match(/business\/(\d+)/)[1]))
      return sim.reply(request, { id: order?.business_id, slug: order?.business?.slug, name: order?.business?.name })
    }
    if (/^\/languages$/.test(path)) return sim.reply(request, sim.languages)
    if (/^\/translations$/.test(path)) {
      const code = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, code === 'en' ? dictionaryEn : { ...dictionaryEn, ...dictionaryOf(code) })
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto('/messages', { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return sim
}

// ── helpers of the cases ───────────────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator('[data-doc-section=messages-inbox]')
const rowOf = (page, key) => page.locator(`[data-doc-item=messages-order][data-key="${key}"]`)
const rows = (page) => page.locator('[data-doc-item=messages-order]')
const chat = (page) => page.locator('[data-doc-section=messages-chat]')
const chatTitle = (page) => chat(page).locator('header h2')
const chatSubtitle = (page) => chat(page).locator('header p')
const composerInput = (page) => page.locator('#message')
// the page has one pane (the list, then the chat) under 1024 px (Inbox.js: wide from 1024), so a tablet width reads as a phone here
const isPhone = (page) => page.viewportSize().width < 1024
const widthOf = (page) => page.viewportSize().width
// B: the order is a column beside the chat from 87.5em (1400 px, MessagesListing/styles.js PANEL_FROM); under it, a strip over the chat
const orderIsStrip = (page) => widthOf(page) < 1400
// A phone's bottom bar covers the foot of the window: what a customer presses is first brought to the middle
const press = async (locator) => { await locator.evaluate((el) => el.scrollIntoView({ block: 'center' })); await locator.click() }
// the key of a conversation in the list: the order (classic) or the person of the order (context)
const keyOf = (design, orderId, participant = 'business') => (design === 'classic' ? String(orderId) : `${orderId}:${participant}`)

// The page is drawn in its design, and its list has the rows of the account
const ready = async (page, design, { count = 4 } = {}) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-design', design ?? 'context')
  if (count > 0) await expect(rows(page)).toHaveCount(count, { timeout: 30_000 })
}

// How many rows each design has for the three orders: classic one for each order; context one for each person (the
// order with a driver has two)
const ROWS = { classic: 3, context: 4 }

// The end of every test: nothing the page wrote was left unanswered, nothing left for a host that is not the dev server or
// a fixture host. Returns the writes by kind (the test asserts them).
const finish = async (app, sim, testInfo) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
  // the hosts the page asked: the dev server, the fixture's API, and what the docs guard (e2e/docs/lib/network.js) answers or
  // aborts itself (fonts, the flag, the analytics and push scripts): none of them reaches the network
  const allowed = new Set([new URL(APP_ORIGIN).host, new URL(API).host, 'fonts.googleapis.com', 'fonts.gstatic.com', 'purecatamphetamine.github.io', 'cdn.onesignal.com', 'www.google-analytics.com'])
  // (a blob: URL, the page's own memory, has no host)
  expect([...sim.hosts].filter((host) => host && !allowed.has(host) && !/(^|\.)docs\.invalid$/.test(host)), 'hosts the page asked that are not the dev server or a fixture').toEqual([])
  const counts = {}
  for (const { method, path } of sim.writes) counts[`${method} ${path.replace(/\d+/g, ':id')}`] = (counts[`${method} ${path.replace(/\d+/g, ':id')}`] ?? 0) + 1
  testInfo.annotations.push({ type: 'writes', description: JSON.stringify(counts) })
  return counts
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

// What goes past the window's right or left edge in the whole page and nothing clips (to name the culprit of a scroll)
const pastTheWindow = (page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth
  const clips = (el) => ['hidden', 'auto', 'scroll', 'clip'].includes(getComputedStyle(el).overflowX)
  const out = []
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (r.width < 1 || r.height < 1 || s.visibility === 'hidden' || s.display === 'none' || s.position === 'fixed') continue
    if (r.right <= width + 0.5 && r.left >= -0.5) continue
    let clipped = false
    for (let parent = el.parentElement; parent; parent = parent.parentElement) if (clips(parent)) { clipped = true; break }
    if (!clipped) out.push(`${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}[${(el.getAttribute('data-doc-section') || el.getAttribute('data-slot') || String(el.className).slice(0, 30))}] ${Math.round(r.left)}..${Math.round(r.right)}`)
  }
  return out.slice(0, 6)
})

const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }))
  const culprits = scroll > client ? await pastTheWindow(page) : []
  expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window); past the edge: ${culprits.join(' | ')}`).toBeLessThanOrEqual(client)
}

// What the page puts outside the window sideways, that nothing clips (a pane that scrolls or hides its overflow is not a
// defect: its content is reached there)
const stickingOut = (page) => page.evaluate(() => {
  const width = document.documentElement.clientWidth
  const out = []
  const clips = (el) => ['hidden', 'auto', 'scroll', 'clip'].includes(getComputedStyle(el).overflowX)
  for (const el of document.querySelector('[data-doc-section=messages-inbox]').querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (r.width < 1 || r.height < 1 || s.visibility === 'hidden' || s.display === 'none') continue
    if (r.right <= width + 1 && r.left >= -1) continue
    let clipped = false
    for (let parent = el.parentElement; parent && parent.dataset.docSection !== 'messages-inbox'; parent = parent.parentElement) if (clips(parent)) { clipped = true; break }
    if (clipped) continue
    out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)} in ${width}px`)
  }
  return out
})

// Boxes that overlap by more than a sliver: the elements of `selector` inside the page (visible ones), two by two
const overlaps = (page, selector) => page.evaluate((query) => {
  const els = [...document.querySelector('[data-doc-section=messages-inbox]').querySelectorAll(query)].filter((el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'
  })
  const describe = (el) => (el.getAttribute('aria-label') || el.getAttribute('data-doc-section') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
  const found = []
  for (let a = 0; a < els.length; a += 1) {
    for (let b = a + 1; b < els.length; b += 1) {
      if (els[a].contains(els[b]) || els[b].contains(els[a])) continue
      const x = els[a].getBoundingClientRect()
      const y = els[b].getBoundingClientRect()
      const w = Math.min(x.right, y.right) - Math.max(x.left, y.left)
      const h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top)
      if (w > 1.5 && h > 1.5) found.push(`"${describe(els[a])}" over "${describe(els[b])}" (${Math.round(w)}x${Math.round(h)})`)
    }
  }
  return found
}, selector)

// The pieces of a row of the list (its leaves of text and its unread mark) and the pieces of the chat (the blocks of its
// column, the header's elements and the composer's) never overlap
const ROW_PIECES = '[data-doc-item=messages-order] span:not(:has(*)), [data-doc-item=messages-order] [data-doc-section=messages-unread-count], [data-doc-item=messages-order] [role=img]'
const CHAT_BLOCKS = '[data-doc-section=messages-chat] > header, [data-doc-section=messages-chat] > [data-doc-section=messages-order-status], [data-doc-section=messages-chat] > [data-doc-section=order-messages], [data-doc-section=messages-order-panel]'
const HEADER_PIECES = '[data-doc-section=messages-chat] > header > *'
// (the field's own buttons sit inside the field, by design: its wrapper and the send button are what is compared)
const COMPOSER_PIECES = '[data-doc-section=messages-composer] form > *, [data-doc-section=messages-composer] button:not(form *)'
const expectNoOverlap = async (page, where, ...selectors) => {
  for (const selector of selectors) expect(await overlaps(page, selector), `${where}: overlapping boxes of ${selector}`).toEqual([])
}

// Interactive controls smaller than 44x44 once their touch area (a ::before / ::after that extends the control) is
// counted. The floor is for a coarse pointer (a phone: project w390); with a mouse (w1440) nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const el of document.querySelector('[data-doc-section=messages-inbox]').querySelectorAll('button, a[href], input, select, textarea, [role=tab], [role=button], [role=combobox]')) {
    if (el.closest('[aria-hidden=true]') || el.type === 'hidden' || el.type === 'file' || !visible(el)) continue
    // a field answers in the box that wraps it (the design system's touch box), not in its own painted height
    const r = (el.closest('[data-slot=input-group], [data-slot=input-touch]') ?? el).getBoundingClientRect()
    let w = r.width
    let h = r.height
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

// The page's own sideways scroll, with the app's header taken out: in rtl the shell's closed side menu sits a few px out of the
// window at the right (see the profile's spec), which is not this page's. What is left is what the messages page does.
const scrollWithoutShell = (page) => page.evaluate(() => {
  const header = document.querySelector('[data-app-header]')
  const before = header?.style.display
  if (header) header.style.display = 'none'
  const out = { scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }
  if (header) header.style.display = before ?? ''
  return out
})

// A page that fits: no sideways scroll, nothing out of the window, no overlapping pieces, controls of 44 px. `shell: false`
// measures the sideways scroll without the app's header (rtl).
const expectFits = async (page, where, { shell = true } = {}) => {
  if (shell) await expectNoHorizontalScroll(page, where)
  else {
    const { scroll, client } = await scrollWithoutShell(page)
    expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window) with the header out`).toBeLessThanOrEqual(client)
  }
  expect(await stickingOut(page), `${where}: elements out of the window`).toEqual([])
  await expectNoOverlap(page, where, ROW_PIECES, CHAT_BLOCKS, HEADER_PIECES, COMPOSER_PIECES)
  expect(await smallTargets(page), `${where}: controls under 44 px (a phone)`).toEqual([])
}

// A conversation is chosen from the list: on a phone the chat replaces the list full screen
const choose = async (page, key) => {
  await press(rowOf(page, key))
  await expect(chat(page)).toBeVisible()
  if (isPhone(page)) await expect(root(page)).toHaveAttribute('data-view', 'chat')
}

// ── the cases ──────────────────────────────────────────────────────────────────────────────────────────────────────
test.describe('the page in its design', () => {
  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${design.label} · ${theme}: the list (in progress, finished, unread), what opens by itself, no overflow, touch floor`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme })
        await ready(page, design.key, { count: ROWS[design.key] })
        const at = `[list ${design.key} ${theme} @ ${widthOf(page)}px]`
        const k = (orderId, participant) => keyOf(design.key, orderId, participant)

        await test.step('the title and the two sections', async () => {
          await expect(root(page).getByRole('heading', { level: 1, name: 'Messages' })).toBeVisible()
          const active = root(page).getByRole('region', { name: /In Progress/ })
          await expect(active.getByRole('heading', { level: 2 })).toContainText('In Progress')
          await expect(active.getByRole('heading', { level: 2 })).toContainText(design.key === 'classic' ? '2' : '3')
          const finished = root(page).getByRole('region', { name: /Finished/ })
          await expect(finished.getByRole('heading', { level: 2 })).toContainText('Finished')
          await expect(finished.getByRole('heading', { level: 2 })).toContainText('1')
          // the newest conversation is the first one
          const keys = await active.locator('[data-doc-item=messages-order]').evaluateAll((els) => els.map((el) => el.dataset.key))
          expect(keys, 'the conversations that go on, newest first').toEqual(design.key === 'classic' ? ['8802', '8801'] : ['8802:driver', '8802:business', '8801:business'])
        })

        await test.step('the rows say who it is for', async () => {
          if (design.key === 'classic') {
            await expect(rowOf(page, k(8802))).toContainText('Synthetic Bistro')
            await expect(rowOf(page, k(8802))).toContainText('No. 8802')
            await expect(rowOf(page, k(8801))).toContainText('Synthetic Kitchen')
          } else {
            // the driver's row first, as the order's news is, then the store's; each says who the person is for the order
            await expect(rowOf(page, k(8802, 'driver'))).toContainText('Synthetic Driver Courier')
            await expect(rowOf(page, k(8802, 'driver'))).toContainText('Driver · Synthetic Bistro')
            await expect(rowOf(page, k(8802, 'business'))).toContainText('Synthetic Bistro')
            await expect(rowOf(page, k(8802, 'business'))).toContainText('Store')
            await expect(rowOf(page, k(8801, 'business'))).toContainText('Synthetic Kitchen')
            // the order of 8801 has no driver: no row for one
            await expect(rowOf(page, k(8801, 'driver'))).toHaveCount(0)
          }
          // when the last message was written: a time today, a date before
          await expect(rowOf(page, k(8802, 'business'))).toContainText(/\d{1,2}:\d{2}/)
          await expect(rowOf(page, k(8803))).toContainText(/[A-Z][a-z]{2} \d{1,2}/)
        })

        await test.step('what is unread', async () => {
          // 8801 (store only): the number of messages; 8802 (store and driver): a mark with no number, on both people of the order
          // (the SDK says how many messages the order has unread, not who wrote them). On a wide screen 8802 was opened by itself.
          const counter = (key) => rowOf(page, key).locator('[data-doc-section=messages-unread-count]')
          await expect(counter(k(8801))).toHaveText(/^2/)
          await expect(counter(k(8803))).toHaveCount(0)
          if (isPhone(page)) {
            if (design.key === 'classic') await expect(counter(k(8802))).toHaveText(/^1/)
            else {
              for (const participant of ['driver', 'business']) {
                await expect(counter(k(8802, participant))).toHaveCount(1)
                await expect(counter(k(8802, participant))).not.toHaveText(/\d/)
                await expect(counter(k(8802, participant))).toContainText('New messages in this order')
              }
            }
          } else {
            await expect(counter(k(8802, 'business'))).toHaveCount(0)
          }
        })

        await test.step('a wide screen opens the newest conversation with something unread; a phone opens none', async () => {
          if (isPhone(page)) {
            await expect(root(page)).toHaveAttribute('data-view', 'list')
            await expect(chat(page)).toHaveCount(0)
            await expect(root(page).locator('[data-pane=chat]')).toBeHidden()
            await expect(root(page).locator('[data-doc-state=selected]')).toHaveCount(0)
            expect(sim.reads, 'nothing was read: nothing was opened').toEqual([])
          } else {
            await expect(root(page).locator('[data-doc-state=selected]')).toHaveCount(1)
            await expect(rowOf(page, k(8802, 'driver'))).toHaveAttribute('data-doc-state', 'selected')
            await expect(chat(page)).toBeVisible()
            await expect(chatTitle(page)).toHaveText(design.key === 'classic' ? 'Synthetic Bistro' : 'Synthetic Driver Courier')
            await expect(root(page).locator('[data-doc-section=order-messages]')).toHaveAttribute('data-doc-participant', design.key === 'classic' ? 'business' : 'driver')
            await expect.poll(() => sim.reads.length, 'opening marks the conversation read').toBeGreaterThan(0)
            expect(new Set(sim.reads.map(({ orderId }) => orderId))).toEqual(new Set([8802]))
          }
        })

        await test.step('it fits', async () => { await expectFits(page, at) })
        await shot(page, `list-${design.key}-${theme}`)
        await finish(app, sim, testInfo)
      })
    }
  }
})

test.describe('open a conversation, quick messages, send', () => {
  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${design.label} · ${theme}: choose a conversation, the quick messages fill the field, the message is sent and shows in the chat, back to the list`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme })
        await ready(page, design.key, { count: ROWS[design.key] })
        const at = `[conversation ${design.key} ${theme} @ ${widthOf(page)}px]`
        const key = keyOf(design.key, 8801)

        await test.step('choose the store of 8801', async () => {
          await choose(page, key)
          await expect(rowOf(page, key)).toHaveAttribute('data-doc-state', 'selected')
          await expect(chatTitle(page)).toHaveText('Synthetic Kitchen')
          await expect(chatSubtitle(page)).toContainText(design.key === 'classic' ? 'Order No. 8801' : 'Store · Order No. 8801')
          const messages = root(page).locator('[data-doc-section=order-messages]')
          await expect(messages).toHaveAttribute('data-doc-participant', 'business')
          await expect(messages).toContainText('Synthetic question for Synthetic Kitchen.')
          await expect(messages).toContainText('Synthetic update from Synthetic Kitchen.')
          // the driver's messages are not the store's chat
          await expect(messages).not.toContainText('Synthetic update from the driver.')
          await expect.poll(() => sim.reads.some(({ orderId }) => orderId === 8801), 'opening marks it read').toBe(true)
          if (isPhone(page)) {
            // the chat is the page: the list is gone and the way back is there
            await expect(root(page).locator('[data-pane=list]')).toBeHidden()
            await expect(chat(page).getByRole('button', { name: 'Back' })).toBeVisible()
          } else {
            await expect(root(page).locator('[data-pane=list]')).toBeVisible()
          }
          await expectFits(page, `${at} chat`)
        })

        await test.step('the quick messages are there and fill the field', async () => {
          const composer = root(page).locator('[data-doc-section=messages-composer]')
          for (const text of QUICK_EN) await expect(composer.getByRole('button', { name: text })).toBeVisible()
          await composer.getByRole('button', { name: QUICK_EN[0] }).click()
          await expect(composerInput(page)).toHaveValue(new RegExp(`^\\s*${QUICK_EN[0].replace(/[?]/g, '\\?')}$`))
          // touching one only fills the field: nothing was sent
          expect(sim.sends).toEqual([])
        })

        await test.step('send', async () => {
          await composerInput(page).fill('Hello from the page test')
          await chat(page).getByRole('button', { name: 'Send message' }).click()
          await expect.poll(() => sim.sends.length, 'the send reached the simulated backend').toBe(1)
          expect(sim.sends[0].path).toBe('/orders/8801/messages')
          expect(sim.sends[0].body.comment).toBe('Hello from the page test')
          await expect(root(page).locator('[data-doc-section=order-messages]')).toContainText('Hello from the page test')
          await expect(composerInput(page)).toHaveValue('')
        })

        await test.step('back to the list', async () => {
          if (isPhone(page)) {
            await chat(page).getByRole('button', { name: 'Back' }).click()
            await expect(root(page)).toHaveAttribute('data-view', 'list')
            await expect(chat(page)).toHaveCount(0)
            // the list comes back where the customer was
            await expect(rowOf(page, key)).toBeFocused()
            await expectFits(page, `${at} list`)
          } else {
            // side by side: another conversation replaces this one (B folds the finished ones)
            if (design.key === 'context') await root(page).getByRole('button', { name: /Finished/ }).click()
            await rowOf(page, keyOf(design.key, 8803)).click()
            await expect(chatTitle(page)).toHaveText('Fixture Bakery')
          }
        })
        await shot(page, `conversation-${design.key}-${theme}`)
        expect((await finish(app, sim, testInfo))['POST /orders/:id/messages']).toBe(1)
      })
    }
  }
})

// What a phone gives the messages: the chat starts at the app's header, the state is a folded line, the quick messages one row
// that scrolls sideways, and the messages are at least half of the window (390 x 844)
const quickRow = (page) => page.evaluate(() => {
  const composer = document.querySelector('[data-doc-section=messages-composer]')
  const chips = [...composer.querySelectorAll('button')].filter((button) => !button.closest('form'))
  const wrapper = chips[0].parentElement
  const box = wrapper.getBoundingClientRect()
  return {
    tops: chips.map((chip) => Math.round(chip.getBoundingClientRect().top)),
    scrolls: wrapper.scrollWidth > wrapper.clientWidth,
    overflowX: getComputedStyle(wrapper).overflowX,
    first: chips[0].getBoundingClientRect(),
    last: chips.at(-1).getBoundingClientRect(),
    box,
    room: { above: chips[0].getBoundingClientRect().top - box.top, below: box.bottom - chips[0].getBoundingClientRect().bottom }
  }
})

test.describe('a phone gives the room to the messages', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: the chat starts at the header, the state is one folded line, the quick messages are one row, the messages are half of the window`, async ({ app, page }, testInfo) => {
      test.skip(widthOf(page) > 430, 'the phone layout')
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key, { count: ROWS[design.key] })
      await choose(page, keyOf(design.key, 8802, 'business'))
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(chatTitle(page)).toHaveText('Synthetic Bistro')

      await test.step('the chat is full screen and starts under the header, with no blank between', async () => {
        const { headerBottom, chatTop } = await page.evaluate(() => ({
          headerBottom: document.querySelector('[data-app-header]').getBoundingClientRect().bottom,
          chatTop: document.querySelector('[data-doc-section=messages-chat]').getBoundingClientRect().top
        }))
        expect(Math.abs(chatTop - headerBottom), `the chat starts ${Math.round(chatTop - headerBottom)}px under the header`).toBeLessThanOrEqual(1)
      })

      if (design.key === 'context') {
        await test.step('the state starts folded, in one line: state, time, the order, the fold', async () => {
          const strip = root(page).locator('[data-doc-section=messages-order-status]')
          const fold = strip.getByRole('button', { name: 'Show status' })
          await expect(fold).toHaveAttribute('aria-expanded', 'false')
          await expect(strip.getByRole('button', { name: 'View Order' })).toBeVisible()
          await expect(strip).toContainText(/\d{1,2}:\d{2}/)
          const { height, lines } = await strip.evaluate((el) => ({ height: el.getBoundingClientRect().height, lines: [...el.querySelectorAll('p, button')].map((child) => Math.round(child.getBoundingClientRect().top)) }))
          expect(height, 'a folded strip is one line').toBeLessThanOrEqual(56)
          expect(Math.max(...lines) - Math.min(...lines), 'the title and the buttons are on one line').toBeLessThanOrEqual(12)
          // it opens with its steps
          await fold.click()
          await expect(strip.getByRole('button', { name: 'Hide status' })).toHaveAttribute('aria-expanded', 'true')
          await strip.getByRole('button', { name: 'Hide status' }).click()
        })
      }

      await test.step('the quick messages are one row that scrolls sideways, with room for their focus ring', async () => {
        const row = await quickRow(page)
        expect(new Set(row.tops).size, `the chips are on ${new Set(row.tops).size} rows`).toBe(1)
        expect(row.overflowX).toBe('auto')
        expect(row.scrolls, 'the row is wider than the screen: it scrolls').toBe(true)
        expect(row.room.above, 'room over the chip for its focus ring').toBeGreaterThanOrEqual(2)
        expect(row.room.below, 'room under the chip for its focus ring').toBeGreaterThanOrEqual(2)
        // a chip that is out of the screen comes into view when it is focused with the keyboard, whole
        const last = root(page).locator('[data-doc-section=messages-composer]').getByRole('button', { name: QUICK_EN.at(-1) })
        await last.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(last).toBeFocused()
        expect(await last.evaluate((el) => getComputedStyle(el).outlineStyle), 'the focus ring is drawn').not.toBe('none')
        const { right, width } = await last.evaluate((el) => ({ right: el.getBoundingClientRect().right, width: window.innerWidth }))
        expect(right, 'the last chip is whole in the window once focused').toBeLessThanOrEqual(width)
      })

      await test.step('the messages are at least half of the window', async () => {
        const { messages, window: height } = await page.evaluate(() => ({ messages: document.getElementById('chat').getBoundingClientRect().height, window: window.innerHeight }))
        expect(messages / height, `the messages are ${Math.round(messages)}px of a ${height}px window`).toBeGreaterThanOrEqual(0.5)
      })
      await expectFits(page, `[phone room ${design.key}]`)
      await shot(page, `phone-chat-${design.key}`)
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('store and driver', () => {
  for (const theme of THEMES) {
    test(`A classic · ${theme}: the store/driver choice is in the chat only with messages.participants on`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', theme })
      await ready(page, 'classic', { count: 3 })
      await choose(page, '8802')
      await expect(chatTitle(page)).toHaveText('Synthetic Bistro')
      // the theme does not offer the choice: no segmented control, a driver nobody writes to
      await expect(chat(page).getByRole('tablist')).toHaveCount(0)
      await expectFits(page, `[A without participants ${theme} @ ${widthOf(page)}px]`)
      await finish(app, sim, testInfo)
    })

    test(`A classic · ${theme}: with participants on, the segmented control is there only for an order with a driver and switches the person`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'classic', theme, visibility: { 'messages.participants': true } })
      await ready(page, 'classic', { count: 3 })
      const at = `[A with participants ${theme} @ ${widthOf(page)}px]`

      // an order with no driver: no choice
      await choose(page, '8801')
      await expect(chatTitle(page)).toHaveText('Synthetic Kitchen')
      await expect(chat(page).getByRole('tablist')).toHaveCount(0)
      if (isPhone(page)) {
        await chat(page).getByRole('button', { name: 'Back' }).click()
        await expect(root(page)).toHaveAttribute('data-view', 'list')
      }

      await choose(page, '8802')
      const tabs = chat(page).getByRole('tablist', { name: 'Chat with' })
      await expect(tabs).toBeVisible()
      await expect(tabs.getByRole('tab')).toHaveCount(2)
      await expect(tabs.getByRole('tab', { name: 'Store' })).toHaveAttribute('aria-selected', 'true')
      await expect(root(page).locator('[data-doc-section=order-messages]')).toHaveAttribute('data-doc-participant', 'business')
      await expectFits(page, `${at} store`)

      await tabs.getByRole('tab', { name: /Synthetic Driver · Driver/ }).click()
      await expect(root(page).locator('[data-doc-section=order-messages]')).toHaveAttribute('data-doc-participant', 'driver')
      await expect(chatTitle(page)).toHaveText('Synthetic Driver Courier')
      await expect(root(page).locator('[data-doc-section=order-messages]')).toContainText('Synthetic update from the driver.')
      await expect(root(page).locator('[data-doc-section=order-messages]')).not.toContainText('Synthetic update from Synthetic Bistro.')
      await expectFits(page, `${at} driver`)
      await shot(page, `participants-classic-${theme}`)
      await finish(app, sim, testInfo)
    })
  }

  for (const theme of THEMES) {
    test(`B context · ${theme}: a row for each person; "Also in this order" goes to the other one`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'context', theme })
      await ready(page, 'context', { count: 4 })
      const at = `[B people ${theme} @ ${widthOf(page)}px]`

      // messages.participants is off (its default) and the order has a store and a driver: the driver has a row anyway
      await expect(rowOf(page, '8802:driver')).toBeVisible()
      await expect(rowOf(page, '8802:business')).toBeVisible()
      await expect(rowOf(page, '8801:business')).toBeVisible()
      await expect(rowOf(page, '8801:driver')).toHaveCount(0)

      await choose(page, '8802:business')
      await expect(chatTitle(page)).toHaveText('Synthetic Bistro')
      const also = chat(page).getByRole('button', { name: /Also in this order/ })
      await expect(also).toContainText('Also in this order')
      await expect(also).toContainText('Driver')
      // the segmented control is the classic design's
      await expect(chat(page).getByRole('tablist')).toHaveCount(0)
      await expectFits(page, `${at} store`)

      await also.click()
      await expect(chatTitle(page)).toHaveText('Synthetic Driver Courier')
      await expect(chatSubtitle(page)).toContainText('Driver · Synthetic Bistro')
      await expect(root(page).locator('[data-doc-section=order-messages]')).toHaveAttribute('data-doc-participant', 'driver')
      await expect(rowOf(page, '8802:driver')).toHaveAttribute('data-doc-state', 'selected')
      await expect(chat(page).getByRole('button', { name: /Also in this order/ })).toContainText('Store')
      await expect(root(page).locator('[data-doc-section=order-messages]')).toContainText('Synthetic update from the driver.')
      await expectFits(page, `${at} driver`)
      await shot(page, `people-context-${theme}`)

      // an order without a driver has no other person
      if (isPhone(page)) {
        await chat(page).getByRole('button', { name: 'Back' }).click()
        await expect(root(page)).toHaveAttribute('data-view', 'list')
      }
      await choose(page, '8801:business')
      await expect(chat(page).getByRole('button', { name: /Also in this order/ })).toHaveCount(0)
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('the theme chooses the design', () => {
  const CASES = [
    { label: 'classic', design: 'classic', expected: 'classic' },
    { label: 'context', design: 'context', expected: 'context' },
    { label: 'no choice in the theme', design: undefined, expected: 'context' },
    { label: 'a value the code does not know', design: 'timeline', expected: 'context' }
  ]
  for (const theme of THEMES) {
    for (const { label, design, expected } of CASES) {
      test(`${theme}: ${label} is drawn as ${expected}`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design, theme })
        await ready(page, expected, { count: ROWS[expected] })
        await expect(root(page)).toHaveAttribute('data-design', expected)
        if (!isPhone(page)) {
          // what only B has: the order beside the chat (wide) and the state over it (narrow); A has neither
          await expect(chat(page)).toBeVisible()
          if (expected === 'classic') {
            await expect(root(page).locator('[data-doc-section=messages-order-status], [data-doc-section=messages-order-panel]')).toHaveCount(0)
            await expect(chat(page).getByRole('button', { name: 'View Order' })).toBeVisible()
          } else if (orderIsStrip(page)) {
            await expect(root(page).locator('[data-doc-section=messages-order-panel]')).toBeHidden()
            await expect(root(page).locator('[data-doc-section=messages-order-status]')).toBeVisible()
          } else {
            await expect(root(page).locator('[data-doc-section=messages-order-panel]')).toBeVisible()
            await expect(root(page).locator('[data-doc-section=messages-order-status]')).toBeHidden()
          }
        }
        await finish(app, sim, testInfo)
      })
    }
  }
})

test.describe('finished orders', () => {
  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${design.label} · ${theme}: the finished order says it ended, "View Order" and "Get help" lead on, there is no composer`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme })
        await ready(page, design.key, { count: ROWS[design.key] })
        const at = `[ended ${design.key} ${theme} @ ${widthOf(page)}px]`
        const key = keyOf(design.key, 8803)

        if (design.key === 'context') {
          // B folds the finished conversations; the fold opens with its heading
          const fold = root(page).getByRole('button', { name: /Finished/ })
          await expect(fold).toHaveAttribute('aria-expanded', 'false')
          await expect(rowOf(page, key)).toBeHidden()
          await fold.click()
          await expect(fold).toHaveAttribute('aria-expanded', 'true')
        }
        await choose(page, key)
        await expect(chatTitle(page)).toHaveText('Fixture Bakery')
        const notice = root(page).locator('[data-doc-section=messages-ended-notice]')
        await expect(notice).toBeVisible()
        await expect(notice).toContainText("You can't send messages because the order has ended")
        await expect(root(page).locator('[data-doc-section=messages-composer]')).toHaveCount(0)
        await expect(notice.getByRole('button', { name: 'View Order' })).toBeVisible()
        await expect(notice.getByRole('button', { name: 'Get help' })).toBeVisible()
        // an ended order has no "Also in this order" and no state to follow
        await expect(chat(page).getByRole('button', { name: /Also in this order/ })).toHaveCount(0)
        await expectFits(page, at)
        await shot(page, `ended-${design.key}-${theme}`)

        // "View Order" opens the order's page
        await notice.getByRole('button', { name: 'View Order' }).click()
        await expect(page).toHaveURL(/\/orders\/docs-message-order-8803/)
        await finish(app, sim, testInfo)
      })
    }
  }

  test('A classic: "Get help" opens the help page', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic', { count: 3 })
    await choose(page, '8803')
    await root(page).locator('[data-doc-section=messages-ended-notice]').getByRole('button', { name: 'Get help' }).click()
    await expect(page).toHaveURL(/\/help/)
    await finish(app, sim, testInfo)
  })
})

test.describe('the order beside the chat (B)', () => {
  for (const theme of THEMES) {
    test(`B context · ${theme}: wide, the order is a column ("Reorder" for a finished one calls the reorder); narrow, it is a strip`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'context', theme })
      await ready(page, 'context', { count: 4 })
      const at = `[order ${theme} @ ${widthOf(page)}px]`
      const panel = root(page).locator('[data-doc-section=messages-order-panel]')
      const strip = root(page).locator('[data-doc-section=messages-order-status]')

      // an order that goes on: the way to follow it is the main action, ordering again the second
      await choose(page, '8801:business')
      if (orderIsStrip(page)) {
        await expect(panel).toBeHidden()
        await expect(strip).toBeVisible()
        await expect(strip.getByRole('button', { name: 'View Order' })).toBeVisible()
        if (isPhone(page)) {
          // a phone starts with the state folded; the button opens the steps and folds them again
          const fold = strip.getByRole('button', { name: 'Show status' })
          await expect(fold).toHaveAttribute('aria-expanded', 'false')
          await fold.click()
          await expect(strip.getByRole('button', { name: 'Hide status' })).toHaveAttribute('aria-expanded', 'true')
          await strip.getByRole('button', { name: 'Hide status' }).click()
          await expect(strip.getByRole('button', { name: 'Show status' })).toHaveAttribute('aria-expanded', 'false')
        } else {
          // a wide screen under 1400 px keeps the strip open, with its steps
          await expect(strip.locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true')
        }
        await expectFits(page, `${at} strip`)
      } else {
        await expect(strip).toBeHidden()
        await expect(panel).toBeVisible()
        await expect(panel.getByRole('heading', { level: 2 })).toHaveText('Synthetic Kitchen')
        await expect(panel).toContainText('Order No. 8801')
        await expect(panel).toContainText('1 × Synthetic Bowl')
        await expect(panel.getByText('Total', { exact: true })).toBeVisible()
        await expect(panel.getByRole('button', { name: 'View Order' })).toBeVisible()
        // 8801 has no cart to rebuild: only the way to follow it
        await expect(panel.getByRole('button', { name: 'Reorder' })).toHaveCount(0)
        await expectFits(page, `${at} panel`)
        await shot(page, `order-panel-context-${theme}`)

        // a finished order: ordering again is the main action; it asks the API to reorder (answered by the simulation)
        await root(page).getByRole('button', { name: /Finished/ }).click()
        await choose(page, '8803:business')
        await expect(panel.getByRole('heading', { level: 2 })).toHaveText('Fixture Bakery')
        expect(sim.reorders).toEqual([])
        await panel.getByRole('button', { name: 'Reorder' }).click()
        await expect.poll(() => sim.reorders.length, 'the reorder reached the simulated backend').toBe(1)
        expect(sim.reorders[0].method).toBe('POST')
        expect(sim.reorders[0].path).toBe('/orders/8803/reorder')
      }
      const counts = await finish(app, sim, testInfo)
      if (!orderIsStrip(page)) expect(counts['POST /orders/:id/reorder']).toBe(1)
    })
  }

  test('A classic: the order is not beside the chat and nothing offers "Reorder"', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic', { count: 3 })
    await choose(page, '8803')
    await expect(root(page).locator('[data-doc-section=messages-order-panel]')).toHaveCount(0)
    await expect(root(page).getByRole('button', { name: 'Reorder' })).toHaveCount(0)
    expect(sim.reorders).toEqual([])
    await finish(app, sim, testInfo)
  })
})

test.describe('the sort menu', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: there is no menu unless messages.sort_tabs is on; then it sorts by order number`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key, { count: ROWS[design.key] })
      await expect(root(page).getByLabel('Sort By')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test(`${design.label}: messages.sort_tabs on gives the menu and "Order number" asks the list by order number`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, visibility: { 'messages.sort_tabs': true } })
      await ready(page, design.key, { count: ROWS[design.key] })
      const menu = root(page).getByLabel('Sort By')
      await expect(menu).toBeVisible()
      expect(sim.listQueries.at(-1)).toBe('last_direct_message_at')
      await menu.click()
      await page.getByRole('option', { name: 'Order number' }).click()
      // the SDK asks the order number from the biggest (`-id`)
      await expect.poll(() => sim.listQueries.at(-1), 'the list was asked again, by order number').toBe('-id')
      await ready(page, design.key, { count: ROWS[design.key] })
      await expectFits(page, `[sort ${design.key} @ ${widthOf(page)}px]`)
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('no conversations', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: an account with no orders sees the empty state and a way home`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, orders: [] })
      await ready(page, design.key, { count: 0 })
      const empty = root(page).locator('[data-doc-section=messages-empty]')
      await expect(empty).toBeVisible()
      await expect(empty).toContainText('No conversations yet')
      await expect(empty).toContainText('Messages about your orders will appear here.')
      await expect(empty.getByRole('button', { name: 'Go to home' })).toBeVisible()
      await expect(rows(page)).toHaveCount(0)
      await expect(chat(page)).toHaveCount(0)
      await expectFits(page, `[empty ${design.key} @ ${widthOf(page)}px]`)
      await shot(page, `empty-${design.key}`)
      // the layout audit: nothing in the empty state sticks out, crosses or is cut
      await expectNoLayoutDefects(page, `[empty ${design.key} @ ${widthOf(page)}px]`, { within: '[data-doc-section=messages-empty]' })
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('Spanish', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: the texts are the site's Spanish`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, lang: 'es' })
      await ready(page, design.key, { count: ROWS[design.key] })
      await expect(root(page).getByRole('heading', { level: 1, name: 'Mensajes' })).toBeVisible()
      await expect(root(page).getByRole('heading', { level: 2, name: /En progreso/ })).toBeVisible()
      if (design.key === 'context') {
        await expect(rowOf(page, '8802:business')).toContainText('Tienda')
        await expect(root(page).getByRole('button', { name: /Terminados/ })).toBeVisible()
        await root(page).getByRole('button', { name: /Terminados/ }).click()
      } else {
        await expect(root(page).getByRole('heading', { level: 2, name: /Terminados/ })).toBeVisible()
      }
      await choose(page, keyOf(design.key, 8803))
      await expect(root(page).locator('[data-doc-section=messages-ended-notice]').getByRole('button', { name: 'Pedir ayuda' })).toBeVisible()
      await expect(root(page).locator('[data-doc-section=messages-ended-notice]').getByRole('button', { name: 'Ver pedido' })).toBeVisible()
      if (design.key === 'context' && !orderIsStrip(page)) {
        await expect(root(page).locator('[data-doc-section=messages-order-panel]').getByRole('button', { name: 'Volver a pedir' })).toBeVisible()
      }
      if (isPhone(page)) await chat(page).getByRole('button', { name: 'Atrás' }).click()
      if (design.key === 'context') {
        await choose(page, '8802:business')
        await expect(chat(page).getByRole('button', { name: /También en este pedido/ })).toBeVisible()
      }
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('right to left and bigger text', () => {
  const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${design.label} · ${theme}: Arabic (rtl) reads from the right: list and chat, no overflow, no overlap, touch floor`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme, lang: 'ar' })
        await ready(page, design.key, { count: ROWS[design.key] })
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        const at = `[rtl ${design.key} ${theme} @ ${widthOf(page)}px]`
        await expect(root(page).getByRole('heading', { level: 1 })).toHaveText('الرسائل')
        await expectFits(page, `${at} list`, { shell: false })
        // the row starts at the right: its logo (a theme may hide it) is right of the text, else the text touches the right edge
        const start = await rows(page).first().evaluate((el) => {
          const name = [...el.querySelectorAll('span:not(:has(*))')].find((leaf) => leaf.textContent.trim().length > 3)
          const contents = name.closest('[data-doc-item]').firstElementChild
          const first = contents.firstElementChild
          const body = first.contains(name) ? first : null
          const box = el.getBoundingClientRect()
          const text = name.getBoundingClientRect()
          return { hasLogo: !body, logoLeft: first.getBoundingClientRect().left, textRight: text.right, rowRight: box.right, rowLeft: box.left, textLeft: text.left }
        })
        if (start.hasLogo) expect(start.logoLeft, 'the logo is at the start (right) of the row, past the text').toBeGreaterThanOrEqual(start.textRight - 1)
        else expect(start.rowRight - start.textRight, 'the name is at the start (right) of the row').toBeLessThan(start.textLeft - start.rowLeft + 20)
        await shot(page, `rtl-list-${design.key}-${theme}`)

        await choose(page, keyOf(design.key, 8801))
        await expect(root(page).locator('[data-doc-section=order-messages]')).toBeVisible()
        await expectFits(page, `${at} chat`, { shell: false })
        if (isPhone(page)) {
          await expect(chat(page).getByRole('button', { name: 'رجوع' })).toBeVisible()
          // the quick messages start at the right, where the text starts
          const row = await quickRow(page)
          expect(row.box.right - row.first.right, 'the first chip is at the start (right) of the row').toBeLessThanOrEqual(8)
        }
        await shot(page, `rtl-chat-${design.key}-${theme}`)
        await finish(app, sim, testInfo)
      })
    }
  }

  for (const design of DESIGNS) {
    test(`${design.label}: Arabic (rtl): the page itself does not scroll sideways`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, lang: 'ar' })
      await ready(page, design.key, { count: ROWS[design.key] })
      await expectNoHorizontalScroll(page, `[rtl ${design.key} @ ${widthOf(page)}px]`)
      await finish(app, sim, testInfo)
    })
  }

  for (const design of DESIGNS) {
    for (const lang of ['en', 'ar']) {
      test(`${design.label}: text 40 % bigger${lang === 'ar' ? ' in Arabic' : ''}: nothing sticks out, nothing overlaps${design.key === 'context' ? ', the order is a strip when the column has no room' : ''}`, async ({ app, page }, testInfo) => {
        const theme = lang === 'ar' ? 'cafe' : 'grill'
        const sim = await open({ app, page }, { design: design.key, theme, lang })
        await ready(page, design.key, { count: ROWS[design.key] })
        await bigText(page)
        const at = `[+40% ${design.key} ${lang} @ ${widthOf(page)}px]`
        await expectFits(page, `${at} list`)
        await shot(page, `text140-list-${design.key}-${lang}`)

        await choose(page, keyOf(design.key, 8802, 'business'))
        await expect(root(page).locator('[data-doc-section=order-messages]')).toBeVisible()
        await expectFits(page, `${at} chat`)

        if (design.key === 'context') {
          const panel = root(page).locator('[data-doc-section=messages-order-panel]')
          const strip = root(page).locator('[data-doc-section=messages-order-status]')
          if (!orderIsStrip(page)) {
            // the panel's room is measured in ems of the browser's text size (87.5 em = 1400 px at 16 px): a 40 % bigger text,
            // which a browser zooms by, takes the window to 1440 / 1.4 CSS px, and the order goes from a column to a strip
            await expect(panel).toBeVisible()
            await page.setViewportSize({ width: Math.round(1440 / 1.4), height: 900 })
            await expect(panel).toBeHidden()
            await expect(strip).toBeVisible()
            // a wide screen keeps the strip open, with its steps
            await expect(strip.locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true')
            await expectFits(page, `${at} chat at the zoomed window`)
          } else {
            await expect(panel).toBeHidden()
            await expect(strip).toBeVisible()
          }
          await shot(page, `text140-chat-${design.key}-${lang}`)
        }
        await finish(app, sim, testInfo)
      })
    }
  }
})
