import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '../lib/fixtures.js'
import { bundleFixture } from '../design/bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'
import { syntheticCart } from '../lib/flows.js'

// the checkout's loading state has the structure of the design that is selected
// (components.checkout.base.template: classic, single_page, steps). The whole app boots over the docs fixture
// `complete-checkout` (the API is mocked; the fixture fails the test on any write that has no mock and on any console
// error) and the design is forced with `?checkout_template=`. The two requests the page waits for (the store and the
// checkout's fields) are held back, so what the checkout draws while it loads is measured: the columns of the page
// (the sheet and the summary) and the state of the placeholders. Then they are let through and the page settles. What is
// asserted: the boxes of the columns do not move, nothing is left loading, and the layout shift of the swap, measured
// with a PerformanceObserver of `layout-shift` in a window as tall as the page (so the footer is in view), is under
// 0.1. Reads only: the checkout is never placed here. With `CHECKOUT_SKELETON_CAPTURES=<dir>` it saves a screenshot of
// each state.

const CAPTURES = process.env.CHECKOUT_SKELETON_CAPTURES
const CART = 'synthetic-cart-checkout'
const API = '^/v400/en/docsmarket'
// what the checkout waits for: the store (its payment methods, its schedule) and the fields it asks
const HELD = [`${API}/business/8301(?:\\?.*)?$`, `${API}/validation_field_order_types(?:\\?.*)?$`]
const HOLD_MS = 3000
const THEMES = ['defaults', 'grill', 'cafe']
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until it loads well)
const TEMPLATES = designValues('components.checkout.base.template')
const CLS_MAX = 0.1
// px: sub-pixel rounding, not a visible jump
const TOLERANCE = 4
const PARTS = {
  details: '[data-doc-section=checkout-details]',
  summary: '[data-doc-section=checkout-review-and-submit]'
}
const SKELETON = '[data-doc-section=checkout] .react-loading-skeleton'

let envelopes
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180000)
  const bundle = await bundleFixture('e2e/design/theme-envelopes.fixture.jsx')
  const page = await browser.newPage()
  await page.setContent('<!doctype html><html><body></body></html>')
  await page.addScriptTag({ content: bundle.js })
  envelopes = await page.evaluate(() => window.__ENVELOPES)
  await page.close()
})

const ARABIC = [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }]

const business = { id: 8301, slug: 'synthetic-market', name: 'Synthetic Market Kitchen', address: '200 Synthetic Checkout Avenue', location: { lat: 30.2672, lng: -97.7431 }, vertical: 'food', tax_type: 2, pickup_time: '00:15', configs: [] }
const cart = { ...syntheticCart(), uuid: CART, type: 2, valid_preorder: true, paymethod_id: null, paymethod_data: {}, business }

// the `complete-checkout` fixture with a pickup cart of a customer with an account (the checkout of the docs), as the
// checkout's own browser spec has it
const checkout = (fixture) => {
  const route = (method, pattern) => fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)
  route('GET', `${API}/order_options(?:\\?.*)?$`).response.result = { user_id: 9201, type: 2, moment: null, address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } }, carts: [cart] }
  route('GET', `${API}/business/8301(?:\\?.*)?$`).response.result = { ...business, paymethods: [{ paymethod_id: 1, sandbox: true, data: {}, paymethod: { id: 1, name: 'Cash', gateway: 'cash', enabled: true } }], schedule: [], today: null }
  route('POST', `${API}/carts/change_paymethod$`).response.result = { ...cart, paymethod_id: 1 }
  route('GET', `${API}/validation_field_order_types(?:\\?.*)?$`).response.result = []
}

const mutate = ({ theme, rtl, phase }) => (fixture) => {
  checkout(fixture)
  fixture.firstLoad.theme = envelopes[theme]
  if (phase === 'cart') {
    // a person who orders for a customer (the app's `user-customer`) always asks the API for the cart (a read), and the
    // page draws the design when it arrives
    fixture.authSession.customer = { ...fixture.authSession.user, id: 9301, name: 'Pat', lastname: 'Customer' }
    fixture.routes.unshift({ method: 'GET', pattern: `${API}/carts/${CART}(?:\\?.*)?$`, response: { error: false, result: cart }, transport: { delayMs: HOLD_MS }, assert: { minCount: 0, maxCount: 5 } })
  }
  for (const pattern of phase === 'cart' ? [] : HELD) {
    const route = fixture.routes.find((entry) => entry.method === 'GET' && entry.pattern === pattern)
    if (!route) throw new Error(`the fixture has no route ${pattern}`)
    route.transport = { ...route.transport, delayMs: HOLD_MS }
  }
  if (rtl) {
    fixture.localStorage = { ...fixture.localStorage, language: JSON.stringify(ARABIC[0]) }
    fixture.edgeXhr.languages_default = { error: false, result: ARABIC }
    for (const entry of fixture.fallbackRoutes ?? []) if (/languages/.test(entry.pattern)) entry.response = { error: false, result: ARABIC }
    // the API's path carries the language: every mock of the fixture answers in Arabic too
    for (const entry of [...fixture.routes, ...(fixture.fallbackRoutes ?? [])]) entry.pattern = entry.pattern.replace('/v400/en/', '/v400/ar/')
    // the page saves the language on the order (a write of the order's options, simulated like the checkout's own spec does)
    const options = fixture.routes.find((entry) => entry.method === 'GET' && entry.pattern.includes('/order_options'))
    fixture.routes.unshift({ method: 'PUT', pattern: '^/v400/ar/docsmarket/order_options$', responseSequence: [{ error: false, result: options.response.result }], assert: { minCount: 0, maxCount: 3 } })
  }
}

const boxes = (page) => page.evaluate((parts) => Object.fromEntries(Object.entries(parts).map(([name, selector]) => {
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), PARTS)

const within = (a, b, what, key) => expect(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(TOLERANCE)

const CASES = [...THEMES.map((theme) => ({ theme, rtl: false })), { theme: THEMES[0], rtl: true }]

// `cart`: the page asks for the cart before it draws anything (a reload, a link); `store`: the design is drawn and waits
// for the store and the fields it asks
const PHASES = ['cart', 'store']

for (const template of TEMPLATES) {
  for (const { phase, theme, rtl } of PHASES.flatMap((phase) => CASES.map((entry) => ({ phase, ...entry })))) {
    test(`${template}, ${phase} loading, ${theme}${rtl ? ' (rtl)' : ''}: the checkout loads in the structure of its design and the swap does not shift the page`, async ({ app, page }) => {
      const width = page.viewportSize().width
      // a window as tall as the page: the footer under it is in view, so every shift of the swap is counted
      await page.setViewportSize({ width, height: 2600 })
      await page.addInitScript(() => {
        window.__shifts = []
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue
            window.__shifts.push({ at: Math.round(entry.startTime), value: entry.value, nodes: entry.sources.map((source) => `${source.node?.outerHTML?.slice(0, 90)} y${source.previousRect.y}->${source.currentRect.y} h${source.previousRect.height}->${source.currentRect.height}`) })
          }
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await app.open('complete-checkout', `/checkout/${CART}?checkout_template=${template}`, { authenticated: true, clock: false, mutate: mutate({ theme, rtl, phase }) })
      await expect(page.locator('[data-doc-section=checkout]')).toBeVisible()
      await expect(page.locator(SKELETON).first(), 'the checkout is loading while the store is held back').toBeVisible()
      if (rtl) await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await page.waitForTimeout(400)
      const loading = await boxes(page, PARTS)
      const label = `${template}-${phase}-${width}-${theme}${rtl ? '-rtl' : ''}`
      if (CAPTURES) {
        fs.mkdirSync(CAPTURES, { recursive: true })
        await page.screenshot({ path: path.join(CAPTURES, `${label}-loading.png`), fullPage: false })
      }
      await page.evaluate(() => { window.__swapAt = performance.now() })
      await expect(page.locator(SKELETON), 'nothing is left loading').toHaveCount(0, { timeout: 20000 })
      await expect(page.locator('[data-doc-section=checkout]')).toHaveAttribute('data-checkout-design', template)
      await page.waitForTimeout(600)
      const loaded = await boxes(page, PARTS)
      if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-loaded.png`), fullPage: false })
      const shifts = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))
      const cls = shifts.reduce((sum, shift) => sum + shift.value, 0)
      if (cls > 0) console.log(JSON.stringify(shifts))
      console.log(`CLS ${label}: ${cls.toFixed(4)}`)

      for (const name of Object.keys(PARTS)) {
        const [a, b] = [loading[name], loaded[name]]
        expect(Boolean(a), `${name}: it is drawn while loading exactly when it is once loaded`).toBe(Boolean(b))
        if (!a) continue
        for (const key of ['x', 'width']) within(a, b, name, key)
      }
      expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
    })
  }
}
