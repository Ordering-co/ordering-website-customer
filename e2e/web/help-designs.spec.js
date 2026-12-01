import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { expectNoLayoutDefects } from '../lib/layout-audit.js'
import { disableMotion } from '../docs/lib/capture.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes (Ayuda): the help page (/help) in its two designs, B `center` (the default: a search, the last order first, the
// topics as an accordion, the contact) and A `topics` (a list of rows; a topic opens on its own page, /help/:topic), forced by
// the theme (`components.help.base.template`), with and without a session, at 390 and 1440 (the projects of
// playwright.web.config.js) and in three themes (`defaults` light, `grill` dark, `cafe` a strong brand: the design system's
// own test themes).
//
// Safety. Nothing here writes for real. The help API is a small simulated backend (`Desk`, below) answered in front of the docs
// network guard: the three topic pages of the CMS and the customer's last order come from the fixture data of this file (all of
// it synthetic); every write is aborted and counted, and the test fails on any; any host that is not the dev server or a fixture
// host is aborted. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors and raw text.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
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

// ── the help ────────────────────────────────────────────────────────────────────────────────────────────────────────
const CONTACT = { phone: '+1 555 010 0199', email: 'help@example.invalid', hours: 'Mon–Fri, 9:00–18:00' }
const NO_CONTACT = { phone: '', email: '', hours: '' }
const SLUGS = { helpOrder: 'order', helpAccountAndPayment: 'account', helpOrderingGuide: 'guide' }
// the three topics of the CMS: synthetic text; "refund" is only in the first, "address" in the second and the third
const BODIES = {
  order: '<h2>Late or missing orders</h2><p>If your order is late, check its status first. To get a refund for a missing item, message the store.</p><ul><li><strong>Check the order status.</strong></li><li>Use the contact below.</li></ul>',
  account: '<p>Manage your saved cards and payment methods from your profile. Update your delivery address before you check out.</p>',
  guide: '<h3>Placing an order</h3><p>Start by adding your delivery address, choose a store, select your products and place your order.</p>'
}
const ORDER = {
  id: 8901,
  uuid: 'docs-help-order',
  status: 1,
  delivery_type: 2,
  delivery_datetime: '2026-08-10 12:00:00',
  delivery_datetime_utc: '2026-08-10 17:00:00',
  business_id: 8101,
  business: { id: 8101, name: 'Synthetic Help Kitchen', slug: 'synthetic-help-kitchen', logo: '' },
  products: [{ id: 8201, product_id: 8201, type: 'item', name: 'Synthetic Help Item', quantity: 1 }],
  summary: { total: 12 }
}
const FULL_SECTIONS = (overrides = {}) => ['help_topics', 'last_order', 'contact'].map((key) => ({ key, visible: overrides[key] ?? true }))

// The simulated API of the help page. `order` is the customer's last order (or null), `failing` how many next reads of a topic
// answer an error (with a witness text no one may read), `missing` the topics the CMS does not have (a 404).
class Desk {
  constructor ({ order = ORDER, failing = {}, missing = [], bodies = {} } = {}) {
    this.order = order
    this.failing = { ...failing }
    this.missing = new Set(missing)
    this.bodies = { ...BODIES, ...bodies }
    this.pageReads = []
    this.orderReads = 0
    this.writes = []
    this.aborted = []
  }
}

const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
const fail = (route, status, result) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result }) })

// Opens `route` over the docs `help-content-pages` fixture.
//   desk     the simulated CMS and account
//   themeId  'defaults' | 'grill' | 'cafe'
//   template 'topics' | 'center' | undefined (the store never chose: the default)
//   contact  what the theme has as the site's contact
//   sections `pages.help.sections` the theme saves (undefined: it saved none)
//   hidden   keys of `visibility` the theme turns off
//   guest    no session
//   rtl      Arabic
//   witness  a text no one may read (the raw failure of the API)
const open = async ({ app, page }, route, { desk = new Desk(), themeId = 'defaults', template, contact = CONTACT, sections, hidden = [], guest = false, rtl = false, witness } = {}) => {
  const net = { desk }
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('help-content-pages', route, {
      authenticated: !guest,
      clock: false,
      mutate: (loaded) => {
        const values = structuredClone(envelopes[themeId].values)
        values.components ||= {}
        // a store that never chose a design has no key: the page takes the default
        const base = { ...(values.components.help?.base ?? {}), contact_phone: contact.phone, contact_email: contact.email, contact_hours: contact.hours }
        if (template) base.template = template
        else delete base.template
        values.components.help = { base }
        if (sections) values.pages = { ...(values.pages ?? {}), help: { sections } }
        const merged = deepMerge(deepMerge(values, loaded.firstLoad.theme?.values ?? {}), { visibility: Object.fromEntries(hidden.map((key) => [key, false])) })
        if (template) merged.components.help.base.template = template
        else delete merged.components.help.base.template
        loaded.firstLoad.theme = { version: 2, values: merged }
        net.theme = merged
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
        desk.aborted.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      if (isWrite && url.origin !== APP_ORIGIN) {
        desk.writes.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      return pageRoute.fallback()
    }
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (isWrite) {
      desk.writes.push(`${method} ${path}`)
      return pageRoute.abort('blockedbyclient')
    }
    if (rtl && /\/languages$/.test(path)) return reply(pageRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && /\/translations$/.test(path)) return reply(pageRoute, arabicDictionary())

    const topic = SLUGS[path.match(/^\/pages\/([A-Za-z]+)$/)?.[1]]
    if (topic) {
      desk.pageReads.push(topic)
      if (desk.failing[topic] > 0) {
        desk.failing[topic] -= 1
        return fail(pageRoute, 500, [witness || 'SQLSTATE[HY000] connection refused'])
      }
      if (desk.missing.has(topic)) return fail(pageRoute, 404, ['Page not found'])
      return reply(pageRoute, { name: `Synthetic ${topic}`, slug: `help-${topic}`, enabled: true, public: false, body: desk.bodies[topic], updated_at: '2026-08-01 12:00:00' })
    }
    // the customer's last order (the page asks for one, newest first)
    if (path === '/orders' && url.searchParams.get('page_size') === '1' && url.searchParams.get('orderBy') === '-id') {
      desk.orderReads += 1
      const rows = desk.order ? [desk.order] : []
      return reply(pageRoute, rows, { pagination: { current_page: 1, page_size: 1, total_pages: 1, total: rows.length, from: rows.length ? 1 : 0, to: rows.length } })
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return pageRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator("[data-doc-section='help']")
const lastOrder = (page) => page.locator("[data-doc-section='help-last-order']")
const contactOf = (page) => page.locator("[data-doc-section='help-contact']")
const topicButton = (page, n) => page.locator(`[data-doc-control='help-topic-${n}']`)
const searchBox = (page) => page.getByRole('searchbox', { name: 'Search help' })
const indexOf = (page) => page.getByRole('navigation', { name: 'On this page' })
// the center's index is folded and its topics stack below 900 px (CenterHelp WIDE)
const isPhone = (page) => page.viewportSize().width < 900
const widthOf = (page) => page.viewportSize().width
const NAMES = ['Help with an order', 'Account and Payment Options', 'Guide to Ordering']

// The page is drawn: its template, its title, no skeleton of the design loading; `order` says whether the last order shows
const ready = async (page, design, net, { order = false } = {}) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator("[data-doc-state='loading']")).toHaveCount(0)
  if (order) await expect(lastOrder(page)).toBeVisible({ timeout: 30_000 })
  else if (net.desk.order && !net.guest) await expect.poll(() => net.desk.orderReads, { timeout: 30_000 }).toBeGreaterThan(0)
}

// Another session without orders: the page asked and there was none
const readyNoOrder = async (page, design, net) => {
  await ready(page, design, net)
  await expect.poll(() => net.desk.orderReads, { timeout: 30_000 }).toBeGreaterThan(0)
  await expect(page.locator("[data-doc-state='loading']")).toHaveCount(0)
}

const expectOnlySimulatedWrites = (app, net) => {
  expect(net.desk.writes, 'a write the page made').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write with no mock').toEqual([])
  expect(net.desk.aborted, 'a request to a host that is not the dev server or a fixture').toEqual([])
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name.replace('<w>', widthOf(page))}.png`, fullPage: true })

// the first of two elements comes before the second in the document
const comesBefore = (page, first, second) => page.evaluate(([a, b]) => !!(document.querySelector(a).compareDocumentPosition(document.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING), [first, second])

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
  for (const area of document.querySelectorAll("[data-doc-section='help']")) {
    // (a link inside the text of a topic is a word in a sentence: it has no touch area of its own)
    for (const el of area.querySelectorAll('button, a[href], input, select, textarea, [role=tab], [role=button]')) {
      if (el.getAttribute('aria-hidden') === 'true' || el.closest('[inert], [data-doc-section=help-topic-body]') || !visible(el)) continue
      const r = el.getBoundingClientRect()
      let w = r.width
      let h = r.height
      // a field of the design system answers in 44 px with the box that wraps it (its touch box), the field centered in it
      if (el.tagName === 'INPUT') h = Math.max(h, el.parentElement.getBoundingClientRect().height)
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

// A control whose text spills out of its box (the text's own rectangle against the control's: the touch area a link
// extends with an absolutely placed ::after is not text and does not count)
const clippedControls = (page) => page.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll("[data-doc-section='help'] button, [data-doc-section='help'] [role=tab]")) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0 || !el.textContent.trim() || el.closest('[inert]')) continue
    const range = document.createRange()
    range.selectNodeContents(el)
    const text = range.getBoundingClientRect()
    if (text.left < r.left - 1 || text.right > r.right + 1) out.push(`${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 40)}: text ${Math.round(text.left)}..${Math.round(text.right)} in box ${Math.round(r.left)}..${Math.round(r.right)}`)
  }
  return out
})

const expectFits = async (page, where) => {
  await expectNoHorizontalScroll(page, where)
  expect(await clippedControls(page), `${where}: controls that clip their text`).toEqual([])
  expect(await smallTargets(page), `${where}: controls under 44x44`).toEqual([])
}

const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

// The three routes of the two designs; `shot` is the one capture of each route and width (a theme each)
const ROUTES = [
  { name: 'center', path: '/help', template: undefined, design: 'center', shotTheme: 'cafe' },
  { name: 'topics', path: '/help', template: 'topics', design: 'topics', shotTheme: 'grill' },
  { name: 'topics-guide', path: '/help/guide', template: 'topics', design: 'topics', shotTheme: 'defaults', topic: 'guide' }
]

// ── 1. each route in each theme ────────────────────────────────────────────────────────────────────────────────────
test.describe('routes × themes', () => {
  for (const route of ROUTES) {
    for (const themeId of THEMES) {
      test(`${route.path} ${route.name} · ${themeId}`, async ({ app, page }) => {
        const net = await open({ app, page }, route.path, { themeId, template: route.template })
        await ready(page, route.design, net, { order: !route.topic })
        const primary = hexToRgb(net.theme.tokens?.color?.primary)
        if (route.design === 'center') {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('How can we help?')
          await expect(searchBox(page)).toBeVisible()
          await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Your order', 'Topics', 'Still need help?'])
          await expect(page.getByRole('button', { name: /Help with an order|Account and Payment Options|Guide to Ordering/ })).toHaveCount(3)
          // the theme's own primary on the main action of the order
          if (primary) expect(await lastOrder(page).getByRole('button', { name: 'Message the store' }).evaluate((el) => getComputedStyle(el).backgroundColor), `${themeId}: Message the store wears the theme's primary`).toBe(primary)
        } else if (!route.topic) {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help')
          await expect(topicButton(page, 1)).toContainText('A late or missing order, or something you want to change')
          await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Your last order', 'Still need help?'])
        } else {
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Guide to Ordering')
          await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('Placing an order', { timeout: 30_000 })
          await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Didn’t solve your question?', 'Other topics'])
        }
        await expectFits(page, `${route.name} · ${themeId}`)
        await app.check(`${route.name} · ${themeId}`, { header: false, autocomplete: false })
        if (themeId === route.shotTheme) await shot(page, `help-${route.name}-<w>-${themeId}`)
        expectOnlySimulatedWrites(app, net)
      })
    }
  }
})

// ── 2. the session ─────────────────────────────────────────────────────────────────────────────────────────────────
test.describe('with and without a session', () => {
  test('B without a session: the page opens (no redirect), a line to log in, the topics and the contact; nothing is asked for the order', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { guest: true })
    net.guest = true
    await ready(page, 'center', net)
    await expect(page).toHaveURL(/\/help$/)
    const guest = page.locator("[data-doc-state='guest']")
    await expect(guest).toBeVisible()
    await expect(guest).toContainText('A problem with an order?')
    await expect(guest).toContainText('Log in to see its status and message the store.')
    await expect(guest.getByRole('button', { name: 'Login' })).toBeVisible()
    await expect(lastOrder(page)).toHaveCount(0)
    await expect(topicButton(page, 1)).toBeVisible()
    await expect(contactOf(page)).toBeVisible()
    expect(net.desk.orderReads, 'no session: the order is not asked for').toBe(0)
    await expectFits(page, 'B guest')
    expectOnlySimulatedWrites(app, net)
  })

  test('B without a session: the login window opens from the line', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { guest: true })
    await ready(page, 'center', { ...net, guest: true })
    await page.locator("[data-doc-state='guest']").getByRole('button', { name: 'Login' }).click()
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 })
    await app.check('B guest login', { header: false, autocomplete: false })
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expectOnlySimulatedWrites(app, net)
  })

  test('A without a session: the topics and the contact, no line to log in', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { guest: true, template: 'topics' })
    await ready(page, 'topics', { ...net, guest: true })
    await expect(page).toHaveURL(/\/help$/)
    await expect(page.locator("[data-doc-control^='help-topic-']")).toHaveCount(3)
    await expect(contactOf(page)).toBeVisible()
    await expect(page.locator("[data-doc-state='guest']")).toHaveCount(0)
    await expect(lastOrder(page)).toHaveCount(0)
    expect(net.desk.orderReads).toBe(0)
    await expectFits(page, 'A guest')
    await shot(page, 'help-topics-guest-<w>-defaults')
    expectOnlySimulatedWrites(app, net)
  })

  for (const design of ['center', 'topics']) {
    test(`${design} with a session and no orders: no "last order" at all`, async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template: design === 'topics' ? 'topics' : undefined, desk: new Desk({ order: null }) })
      await readyNoOrder(page, design, net)
      await expect(lastOrder(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: /^Your (last )?order$/ })).toHaveCount(0)
      await expect(page.locator("[data-doc-state='guest']")).toHaveCount(0)
      await expect(topicButton(page, 1)).toBeVisible()
      if (design === 'center' && !isPhone(page)) await expect(indexOf(page).getByRole('link')).toHaveText([...NAMES, 'Contact'])
      expectOnlySimulatedWrites(app, net)
    })
  }

  test('B with a session and an order: the order goes FIRST (the theme saved no order), with "View Order" and "Message the store"', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    await expect(lastOrder(page)).toContainText('Synthetic Help Kitchen')
    await expect(lastOrder(page)).toContainText('Order no. 8901')
    await expect(lastOrder(page).getByRole('button', { name: 'View Order' })).toBeVisible()
    await expect(lastOrder(page).getByRole('button', { name: 'Message the store' })).toBeVisible()
    expect(await comesBefore(page, "[data-doc-section='help-last-order']", "[data-doc-control='help-topic-1']"), 'the order is before the topics').toBe(true)
    expect(await comesBefore(page, "[data-doc-control='help-topic-3']", "[data-doc-section='help-contact']"), 'the contact is last').toBe(true)
    // the order is asked for once, as the page always did: the newest active or completed one
    expect(net.desk.orderReads).toBe(1)
    expectOnlySimulatedWrites(app, net)
  })

  test('B with an order and an order of its own in the theme (topics, contact, order): the theme\'s order is the one', async ({ app, page }) => {
    const sections = [{ key: 'help_topics', visible: true }, { key: 'contact', visible: true }, { key: 'last_order', visible: true }]
    const net = await open({ app, page }, '/help', { sections })
    await ready(page, 'center', net, { order: true })
    expect(await comesBefore(page, "[data-doc-control='help-topic-1']", "[data-doc-section='help-contact']")).toBe(true)
    expect(await comesBefore(page, "[data-doc-section='help-contact']", "[data-doc-section='help-last-order']")).toBe(true)
    expectOnlySimulatedWrites(app, net)
  })

  test('A with an order: "Your last order" after the topics, with "View Order" and "Message the store"', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { template: 'topics' })
    await ready(page, 'topics', net, { order: true })
    await expect(lastOrder(page)).toContainText('Synthetic Help Kitchen')
    await expect(lastOrder(page).getByRole('button', { name: 'View Order' })).toBeVisible()
    await expect(lastOrder(page).getByRole('button', { name: 'Message the store' })).toBeVisible()
    expect(await comesBefore(page, "[data-doc-control='help-topic-3']", "[data-doc-section='help-last-order']"), 'the topics come first in A (the schema\'s order)').toBe(true)
    expectOnlySimulatedWrites(app, net)
  })
})

// ── 3. B: the help center ──────────────────────────────────────────────────────────────────────────────────────────
test.describe('B center', () => {
  test('the search: a word of a topic gives the topic with the phrase highlighted and says how many results', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    // nothing of the topics is asked for until there is something to search
    expect(net.desk.pageReads).toEqual([])
    // a long text never runs under the Clear action (the field's end padding was the plain 20 px, not the action's slot)
    await searchBox(page).fill('Refund Refund Refund Refund Refund Refund Refund Refund')
    await expectNoLayoutDefects(page, 'B search with a long text', { within: '[role=search]' })
    await searchBox(page).fill('Refund')
    await expect(page.getByRole('status').filter({ hasText: '1 result for “Refund”' })).toBeVisible({ timeout: 30_000 })
    const result = page.locator("[data-doc-control='help-result-1']")
    await expect(result).toBeVisible()
    await expect(result).toContainText('Help with an order')
    // the phrase, as it is written in the topic, in a mark; the rest of the page (order, topics) is out
    await expect(result.locator('mark')).toHaveText(['refund'])
    await expect(lastOrder(page)).toHaveCount(0)
    await expect(page.locator("[data-doc-control='help-result-2']")).toHaveCount(0)
    expect([...new Set(net.desk.pageReads)].sort()).toEqual(['account', 'guide', 'order'])
    await expectFits(page, 'B search')
    // two topics say "address"
    await searchBox(page).fill('address')
    await expect(page.getByRole('status').filter({ hasText: '2 results for “address”' })).toBeVisible()
    await expect(page.locator("[data-doc-control^='help-result-']")).toHaveCount(2)
    await expect(page.locator("[data-doc-control^='help-result-'] mark")).toHaveText(['address', 'address'])
    // the result opens its topic in place, the search is cleared
    await page.locator("[data-doc-control='help-result-3']").click()
    await expect(topicButton(page, 3)).toHaveAttribute('aria-expanded', 'true')
    await expect(searchBox(page)).toHaveValue('')
    await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('Placing an order')
    expectOnlySimulatedWrites(app, net)
  })

  test('the search with no result: it says so and offers the contact, which takes you there', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    await searchBox(page).fill('zzqxy')
    const none = page.locator("[data-doc-state='no-results']")
    await expect(none).toBeVisible({ timeout: 30_000 })
    await expect(none).toContainText('We found no “zzqxy” in the help')
    await expect(page.locator("[data-doc-control^='help-result-']")).toHaveCount(0)
    await expectFits(page, 'B no results')
    await none.getByRole('button', { name: 'See the contact' }).click()
    await expect(none).toHaveCount(0)
    await expect(contactOf(page).getByRole('heading', { level: 2 })).toBeFocused()
    await expect(searchBox(page)).toHaveValue('')
    expectOnlySimulatedWrites(app, net)
  })

  test('the search with no result and no contact: no link to a contact that does not exist', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { contact: NO_CONTACT })
    await ready(page, 'center', net, { order: true })
    await searchBox(page).fill('zzqxy')
    await expect(page.locator("[data-doc-state='no-results']")).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole('button', { name: 'See the contact' })).toHaveCount(0)
    expectOnlySimulatedWrites(app, net)
  })

  test('the accordion: closed by default (aria-expanded), opens and closes in place, one request for each topic', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    for (const n of [1, 2, 3]) await expect(topicButton(page, n)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator("[data-doc-section='help-topic-body']")).toHaveCount(0)
    const before = page.url()
    await topicButton(page, 1).click()
    await expect(topicButton(page, 1)).toHaveAttribute('aria-expanded', 'true')
    await expect(topicButton(page, 2)).toHaveAttribute('aria-expanded', 'false')
    const panel = page.getByRole('region', { name: 'Help with an order' })
    await expect(panel).toContainText('Late or missing orders')
    // it opens in place: the address does not change
    expect(page.url()).toBe(before)
    await expectFits(page, 'B accordion open')
    await topicButton(page, 1).click()
    await expect(topicButton(page, 1)).toHaveAttribute('aria-expanded', 'false')
    await expect(panel).toHaveCount(0)
    // opened again: the page is not asked for again
    await topicButton(page, 1).click()
    await expect(panel).toContainText('Late or missing orders')
    expect(net.desk.pageReads).toEqual(['order'])
    // the keyboard: Enter on the button
    await topicButton(page, 2).focus()
    await page.keyboard.press('Enter')
    await expect(topicButton(page, 2)).toHaveAttribute('aria-expanded', 'true')
    expectOnlySimulatedWrites(app, net)
  })

  test('/help#guide opens the guide and only the guide; /help/guide goes there too; a topic that does not exist is the list', async ({ app, page }) => {
    const net = await open({ app, page }, '/help#guide')
    await ready(page, 'center', net, { order: true })
    await expect(topicButton(page, 3)).toHaveAttribute('aria-expanded', 'true')
    await expect(topicButton(page, 1)).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('Placing an order')
    await page.goto('/help/account', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/help#account$/)
    await expect(topicButton(page, 2)).toHaveAttribute('aria-expanded', 'true')
    await page.goto('/help/nonexistent', { waitUntil: 'domcontentloaded' })
    await expect(page).toHaveURL(/\/help$/)
    await expect(root(page)).toHaveAttribute('data-doc-template', 'center')
    expectOnlySimulatedWrites(app, net)
  })

  test('the index beside the page: a column on a desktop, not there on a phone; a link goes to its section', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    if (isPhone(page)) {
      await expect(indexOf(page)).toHaveCount(0)
      await expect(indexOf(page)).not.toBeVisible()
    } else {
      await expect(indexOf(page)).toBeVisible()
      await expect(indexOf(page).getByRole('link')).toHaveText(['Your order', ...NAMES, 'Contact'])
      await expect(indexOf(page).getByRole('link', { name: 'Your order' })).toHaveAttribute('aria-current', 'location')
      await indexOf(page).getByRole('link', { name: NAMES[2] }).click()
      await expect(topicButton(page, 3)).toHaveAttribute('aria-expanded', 'true')
      await expect(topicButton(page, 3)).toBeFocused()
      await indexOf(page).getByRole('link', { name: 'Contact' }).click()
      await expect(contactOf(page).getByRole('heading', { level: 2 })).toBeFocused()
    }
    expectOnlySimulatedWrites(app, net)
  })

  test('a topic the CMS does not have says so and offers to write to us (the contact is on the page)', async ({ app, page }) => {
    const net = await open({ app, page }, '/help#order', { desk: new Desk({ missing: ['order'] }) })
    await ready(page, 'center', net, { order: true })
    const empty = page.locator("[data-doc-state='empty']")
    await expect(empty).toBeVisible({ timeout: 30_000 })
    await expect(empty).toContainText('This topic has no information yet')
    await empty.getByRole('button', { name: 'Write to us' }).click()
    await expect(contactOf(page).getByRole('heading', { level: 2 })).toBeFocused()
    expectOnlySimulatedWrites(app, net)
  })

  test('a topic that fails to load: "We couldn’t load this topic" and Retry, never the technical text; Retry asks again and shows the text', async ({ app, page }) => {
    const witness = 'SQLSTATE[HY000] connection refused'
    const net = await open({ app, page }, '/help#guide', { desk: new Desk({ failing: { guide: 1 } }), witness })
    await ready(page, 'center', net, { order: true })
    const error = page.locator("[data-doc-state='error']")
    await expect(error).toBeVisible({ timeout: 30_000 })
    await expect(error).toContainText('We couldn’t load this topic')
    await expect(page.getByText(/SQLSTATE|connection refused/i)).toHaveCount(0)
    await expectFits(page, 'B topic error')
    expect(net.desk.pageReads).toEqual(['guide'])
    await error.getByRole('button', { name: 'Retry' }).click()
    await expect(error).toHaveCount(0)
    await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('Placing an order')
    expect(net.desk.pageReads, 'Retry asks again for that topic only').toEqual(['guide', 'guide'])
    expectOnlySimulatedWrites(app, net)
  })

  test('the contact: the phone and the email are links, the hours are text', async ({ app, page }) => {
    const net = await open({ app, page }, '/help')
    await ready(page, 'center', net, { order: true })
    await expect(contactOf(page).getByRole('heading', { level: 2, name: 'Still need help?' })).toBeVisible()
    await expect(contactOf(page).getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+15550100199')
    await expect(contactOf(page).getByRole('link', { name: /Send an email/ })).toHaveAttribute('href', 'mailto:help@example.invalid')
    await expect(contactOf(page)).toContainText('Mon–Fri, 9:00–18:00')
    expectOnlySimulatedWrites(app, net)
  })
})

// ── 4. A: the topics ───────────────────────────────────────────────────────────────────────────────────────────────
test.describe('A topics', () => {
  test('the list: a row for each topic with its icon, its name and what is inside; the contact at the end', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { template: 'topics' })
    await ready(page, 'topics', net, { order: true })
    const rows = page.locator("[data-doc-control^='help-topic-']")
    await expect(rows).toHaveCount(3)
    const descriptions = ['A late or missing order, or something you want to change', 'Your account, saved cards and payment methods', 'How to place an order, step by step']
    for (const [index, name] of NAMES.entries()) {
      const row = topicButton(page, index + 1)
      await expect(row).toContainText(name)
      await expect(row).toContainText(descriptions[index])
      // its icon (the circle with an svg) and its chevron
      expect(await row.locator('svg').count(), `${name}: icon and chevron`).toBeGreaterThanOrEqual(2)
    }
    // no search, no accordion: the topics are rows that go somewhere
    await expect(searchBox(page)).toHaveCount(0)
    await expect(root(page).locator('[aria-expanded]')).toHaveCount(0)
    await expect(contactOf(page).getByRole('heading', { level: 2, name: 'Still need help?' })).toBeVisible()
    expectOnlySimulatedWrites(app, net)
  })

  test('opening a topic changes the address to /help/guide; Back returns to the list; the topic is not asked for until it opens', async ({ app, page }) => {
    const net = await open({ app, page }, '/help', { template: 'topics' })
    await ready(page, 'topics', net, { order: true })
    expect(net.desk.pageReads).toEqual([])
    await topicButton(page, 3).click()
    await expect(page).toHaveURL(/\/help\/guide$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Guide to Ordering')
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
    await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('Placing an order', { timeout: 30_000 })
    await expect(page.getByText('Updated', { exact: false })).toBeVisible()
    expect(net.desk.pageReads).toEqual(['guide'])
    await page.goBack()
    await expect(page).toHaveURL(/\/help$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Help')
    await expect(page.locator("[data-doc-control^='help-topic-']")).toHaveCount(3)
    // the row the customer came from has the focus back
    await expect(topicButton(page, 3)).toBeFocused()
    expectOnlySimulatedWrites(app, net)
  })

  test('the topic has crumbs of 44 px, the way out "Didn’t solve your question?" (contact, the other two topics)', async ({ app, page }) => {
    const net = await open({ app, page }, '/help/guide', { template: 'topics' })
    await ready(page, 'topics', net)
    await expect(page.locator("[data-doc-section='help-topic-body']")).toBeVisible({ timeout: 30_000 })
    const crumbs = page.getByRole('navigation', { name: 'Breadcrumbs' })
    await expect(crumbs.locator('[aria-current=page]')).toHaveText('Guide to Ordering')
    // the box of the crumb and the touch area it extends with a ::after; the design system gives that area to a touch screen (the phone), a mouse needs none
    const height = await crumbs.getByRole('button', { name: 'Help' }).evaluate((el) => Math.max(el.getBoundingClientRect().height, ...['::before', '::after'].map((pseudo) => parseFloat(getComputedStyle(el, pseudo).height) || 0)))
    if (isPhone(page)) expect(height, 'the crumb to the list is under 44 px').toBeGreaterThanOrEqual(43.5)
    const solved = page.getByRole('heading', { level: 2, name: 'Didn’t solve your question?' })
    await expect(solved).toBeVisible()
    await expect(contactOf(page).getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+15550100199')
    await expect(contactOf(page).getByRole('link', { name: /Send an email/ })).toHaveAttribute('href', 'mailto:help@example.invalid')
    // the guide is not about an order: no "Message the store about order no."
    await expect(page.getByRole('button', { name: /Message the store about order/ })).toHaveCount(0)
    const others = page.getByRole('heading', { level: 2, name: 'Other topics' }).locator('xpath=..')
    await expect(others.locator("[data-doc-control^='help-topic-']")).toHaveCount(2)
    await expect(others.locator("[data-doc-control='help-topic-3']")).toHaveCount(0)
    await expectFits(page, 'A topic')
    await crumbs.getByRole('button', { name: 'Help' }).click()
    await expect(page).toHaveURL(/\/help$/)
    expectOnlySimulatedWrites(app, net)
  })

  test('the topic about an order offers to message the store about it', async ({ app, page }) => {
    const net = await open({ app, page }, '/help/order', { template: 'topics' })
    await ready(page, 'topics', net)
    await expect(page.getByRole('button', { name: 'Message the store about order no. 8901' })).toBeVisible({ timeout: 30_000 })
    expectOnlySimulatedWrites(app, net)
  })

  test('a topic that fails to load: "We couldn’t load this topic" and Retry, never the technical text; Retry asks the page again', async ({ app, page }) => {
    const witness = 'SQLSTATE[HY000] connection refused'
    const net = await open({ app, page }, '/help/account', { template: 'topics', desk: new Desk({ failing: { account: 1 } }), witness })
    await ready(page, 'topics', net)
    const error = page.locator("[data-doc-state='error']")
    await expect(error).toBeVisible({ timeout: 30_000 })
    await expect(error).toContainText('We couldn’t load this topic')
    await expect(page.getByText(/SQLSTATE|connection refused/i)).toHaveCount(0)
    // not a blank page: the crumbs, the title and the way out are still there
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account and Payment Options')
    await expect(page.getByRole('heading', { level: 2, name: 'Didn’t solve your question?' })).toBeVisible()
    await expectFits(page, 'A topic error')
    expect(net.desk.pageReads).toEqual(['account'])
    await error.getByRole('button', { name: 'Retry' }).click()
    await expect(error).toHaveCount(0)
    await expect(page.locator("[data-doc-section='help-topic-body']")).toContainText('saved cards')
    expect(net.desk.pageReads).toEqual(['account', 'account'])
    expectOnlySimulatedWrites(app, net)
  })

  test('a topic the CMS does not have: "This topic has no information yet", with the contact below', async ({ app, page }) => {
    const net = await open({ app, page }, '/help/order', { template: 'topics', desk: new Desk({ missing: ['order'] }) })
    await ready(page, 'topics', net)
    const empty = page.locator("[data-doc-state='empty']")
    await expect(empty).toBeVisible({ timeout: 30_000 })
    await expect(empty).toContainText('This topic has no information yet')
    await expect(page.locator("[data-doc-state='error']")).toHaveCount(0)
    await expect(contactOf(page)).toBeVisible()
    await expectFits(page, 'A topic empty')
    expectOnlySimulatedWrites(app, net)
  })

  test('a topic that does not exist is the list', async ({ app, page }) => {
    const net = await open({ app, page }, '/help/nonexistent', { template: 'topics' })
    await ready(page, 'topics', net)
    await expect(page).toHaveURL(/\/help$/)
    await expect(page.locator("[data-doc-control^='help-topic-']")).toHaveCount(3)
    expectOnlySimulatedWrites(app, net)
  })
})

// ── 5. the contact and the sections, in both designs ───────────────────────────────────────────────────────────────
for (const design of ['center', 'topics']) {
  test.describe(`${design}: the contact and the sections of the theme`, () => {
    const template = design === 'topics' ? 'topics' : undefined

    test('the contact shows the three: phone and email as links, hours as text', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template })
      await ready(page, design, net, { order: true })
      await expect(contactOf(page)).toBeVisible()
      await expect(contactOf(page).getByRole('link')).toHaveCount(2)
      await expect(contactOf(page)).toContainText(CONTACT.phone)
      await expect(contactOf(page)).toContainText(CONTACT.email)
      await expect(contactOf(page)).toContainText(CONTACT.hours)
      expectOnlySimulatedWrites(app, net)
    })

    test('only the email is set: only its row', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template, contact: { ...NO_CONTACT, email: CONTACT.email } })
      await ready(page, design, net, { order: true })
      await expect(contactOf(page).getByRole('link')).toHaveCount(1)
      await expect(contactOf(page).getByRole('link')).toHaveAttribute('href', 'mailto:help@example.invalid')
      await expect(contactOf(page)).not.toContainText('Call')
      expectOnlySimulatedWrites(app, net)
    })

    test('the three empty: the contact is not there (nor an empty title)', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template, contact: NO_CONTACT })
      await ready(page, design, net, { order: true })
      await expect(contactOf(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Still need help?' })).toHaveCount(0)
      if (design === 'center' && !isPhone(page)) await expect(indexOf(page).getByRole('link', { name: 'Contact' })).toHaveCount(0)
      expectOnlySimulatedWrites(app, net)
    })

    test('the theme hides the contact section: it is not there, though the three are set', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template, sections: FULL_SECTIONS({ contact: false }) })
      await ready(page, design, net, { order: true })
      await expect(contactOf(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Still need help?' })).toHaveCount(0)
      await expect(topicButton(page, 1)).toBeVisible()
      await expect(lastOrder(page)).toBeVisible()
      expectOnlySimulatedWrites(app, net)
    })

    test('the theme hides the last order: it is not there; the contact stays', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template, sections: FULL_SECTIONS({ last_order: false }) })
      await ready(page, design, net)
      await expect(topicButton(page, 1)).toBeVisible()
      await expect(lastOrder(page)).toHaveCount(0)
      await expect(page.locator("[data-doc-state='guest']")).toHaveCount(0)
      await expect(contactOf(page)).toBeVisible()
      expectOnlySimulatedWrites(app, net)
    })

    test('the theme hides the topics: no topic, the order and the contact stay', async ({ app, page }) => {
      const net = await open({ app, page }, '/help', { template, sections: FULL_SECTIONS({ help_topics: false }) })
      await ready(page, design, net, { order: true })
      await expect(topicButton(page, 1)).toHaveCount(0)
      await expect(contactOf(page)).toBeVisible()
      expectOnlySimulatedWrites(app, net)
    })

    test('the owner\'s <style> and inline styles inside a topic do not apply (the structure, bold and links stay)', async ({ app, page }) => {
      const dirty = '<style>.owner p, .owner{color:#12ab34 !important;font-size:61px !important;background:#ab1234 !important}</style>' +
        '<div class="owner"><h2 style="color:#12ab34;font-size:61px">Owner heading</h2>' +
        '<p class="owner" style="color:#12ab34;font-size:61px;background:#ab1234;display:-webkit-box;-webkit-line-clamp:1">Owner <strong>bold</strong> text with a <a href="https://example.invalid/page">link</a>.</p></div>'
      const net = await open({ app, page }, design === 'topics' ? '/help/guide' : '/help#guide', { template, desk: new Desk({ bodies: { guide: dirty } }) })
      await ready(page, design, net, { order: design === 'center' })
      const body = page.locator("[data-doc-section='help-topic-body']")
      await expect(body).toContainText('Owner heading', { timeout: 30_000 })
      expect(await body.locator('style').count(), 'a <style> of the owner reached the page').toBe(0)
      expect(await body.locator('[style]').count(), 'an inline style of the owner reached the page').toBe(0)
      const seen = await body.evaluate((el) => {
        const p = el.querySelector('p')
        const css = getComputedStyle(p)
        return { color: css.color, size: css.fontSize, background: css.backgroundColor, clamp: css.webkitLineClamp, ownerRule: [...document.querySelectorAll('style')].some((tag) => /12ab34|ab1234/i.test(tag.textContent)) }
      })
      expect(seen.color).not.toBe('rgb(18, 171, 52)')
      expect(seen.size).not.toBe('61px')
      expect(seen.background).not.toBe('rgb(171, 18, 52)')
      expect(seen.clamp).not.toBe('1')
      expect(seen.ownerRule, 'the owner\'s rule is in the document').toBe(false)
      await expect(body.locator('strong')).toHaveText('bold')
      await expect(body.getByRole('link', { name: 'link' })).toBeVisible()
      expectOnlySimulatedWrites(app, net)
    })
  })
}

// ── 6. Arabic (right to left) and text 40 % bigger ──────────────────────────────────────────────────────────────────
test.describe('Arabic and bigger text', () => {
  for (const route of ROUTES) {
    for (const themeId of THEMES) {
      test(`${route.path} ${route.name} · ${themeId}: Arabic reads from the right, no overflow; then text +40 %: nothing sticks out`, async ({ app, page }) => {
        const net = await open({ app, page }, route.path, { template: route.template, themeId, rtl: true })
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        await ready(page, route.design, net, { order: !route.topic })
        const dictionary = arabicDictionary()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.design === 'center' ? dictionary.HELP_CENTER_TITLE : route.topic ? dictionary.GUIDE_TO_ORDERING : dictionary.HELP)
        if (route.topic) await expect(page.locator("[data-doc-section='help-topic-body']")).toBeVisible({ timeout: 30_000 })
        expect(await root(page).evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')
        await expectFits(page, `${route.name} · ${themeId} rtl`)
        await bigText(page)
        await expectFits(page, `${route.name} · ${themeId} rtl +40 %`)
        expectOnlySimulatedWrites(app, net)
      })
    }

    test(`${route.path} ${route.name}: text +40 % (English): nothing sticks out, nothing is cut, search and accordion open too`, async ({ app, page }) => {
      const net = await open({ app, page }, route.path, { template: route.template, themeId: 'cafe' })
      await ready(page, route.design, net, { order: !route.topic })
      if (route.topic) await expect(page.locator("[data-doc-section='help-topic-body']")).toBeVisible({ timeout: 30_000 })
      await bigText(page)
      await expectFits(page, `${route.name} +40 %`)
      if (route.design === 'center') {
        await topicButton(page, 2).click()
        await expect(topicButton(page, 2)).toHaveAttribute('aria-expanded', 'true')
        await expect(page.locator("[data-doc-section='help-topic-body']")).toBeVisible({ timeout: 30_000 })
        await expectFits(page, `${route.name} +40 % open`)
        await searchBox(page).fill('address')
        await expect(page.locator("[data-doc-control^='help-result-']")).toHaveCount(2, { timeout: 30_000 })
        await expectFits(page, `${route.name} +40 % search`)
      }
      expectOnlySimulatedWrites(app, net)
    })
  }
})
