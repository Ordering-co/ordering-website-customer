import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'
import { loadFixture } from '../docs/lib/fixtures.js'

// implementation notes, browser test of the checkout designs: the guided steps (C, `steps`) end to end, and, in the three
// designs (`classic`, `single_page`, `steps`), the declined card and the right-to-left language (Arabic).
//
// Nothing here can order or charge for real. The whole API is a small simulated backend (`Backend`, below) that
// answers in front of the docs network guard: every read and every write the checkout makes is answered here, a write
// it does not know is aborted and fails the test, Stripe (`*.stripe.com`) is aborted, and nothing else leaves the
// page (the guard behind answers 418 to any host it does not know). Each test ends by checking the log of
// the writes it intercepted: the only ones are the ones listed in `SIMULATED_WRITES`, `place` appears as many times as
// the test pressed the main button, and none reached the network.

const API = 'https://api.docs.invalid'
const ROUTE = '/checkout/synthetic-cart-checkout'
const CART_UUID = 'synthetic-cart-checkout'
const ORDER_UUID = 'simulated-order-0001'
const DESIGNS = ['classic', 'single_page', 'steps']
const TEST_CARD = { id: 'simulated-card-4000000000000002', brand: 'visa', last4: '0002' }
// every write the checkout makes that this spec answers; anything else is aborted and fails the test
const SIMULATED_WRITES = [
  ['POST', /\/carts\/change_paymethod$/],
  ['POST', new RegExp(`/carts/${CART_UUID}/place$`)],
  ['POST', /\/users\/\d+$/],
  ['PUT', /\/users\/\d+$/],
  ['PUT', /\/order_options$/],
  ['POST', /\/tracking_events$/]
]

const product = (id, name, price, quantity) => ({
  id,
  code: `E2E-STEPS-${id}`,
  business_id: 8301,
  category_id: 8311,
  name,
  price,
  total: price * quantity,
  quantity,
  balance: quantity,
  stock: 20,
  inventoried: false,
  images: '/e2e/docs/assets/synthetic-business-header.svg',
  comment: null,
  valid: true,
  valid_menu: true,
  valid_quantity: true,
  ingredients: {},
  options: {}
})

const baseCart = (userId) => ({
  uuid: CART_UUID,
  business_id: 8301,
  user_id: userId,
  status: 0,
  type: 2,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_preorder: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 100,
  subtotal: 21,
  subtotal_with_discount: 21,
  discount: 0,
  discount_type: 2,
  discount_rate: 0,
  delivery_price_with_discount: 0,
  driver_tip: 0,
  tax: 0,
  taxes: [],
  fees: [],
  offers: [],
  metafields: [],
  total: 21,
  balance: 21,
  paymethod_id: null,
  paymethod_data: {},
  products: [product(8521, 'Synthetic Checkout Bowl', 13, 1), product(8522, 'Fixture Citrus Drink', 4, 2)],
  business: { id: 8301, slug: 'synthetic-market', name: 'Synthetic Market Kitchen', address: '200 Synthetic Checkout Avenue', location: { lat: 30.2672, lng: -97.7431 }, vertical: 'food', tax_type: 2, pickup_time: '00:15', configs: [] }
})

const CASH = { paymethod_id: 1, sandbox: true, data: {}, paymethod: { id: 1, name: 'Cash', gateway: 'cash', enabled: true } }
const CARD_ON_DELIVERY = { paymethod_id: 2, sandbox: true, data: {}, paymethod: { id: 2, name: 'Card on delivery', gateway: 'card_delivery', enabled: true } }
const STRIPE = { paymethod_id: 3, sandbox: true, data: { publishable: 'pk_test_simulated_only' }, paymethod: { id: 3, name: 'Stripe', gateway: 'stripe', enabled: true } }

const validationFields = () => {
  const field = (id, code, name, type) => ({ id, order_type_id: 2, enabled: true, required: false, required_with_guest: true, validation_field: { id, code, name, type, enabled: true, required: false } })
  return [field(1, 'name', 'Name', 'text'), field(2, 'lastname', 'Last name', 'text'), field(3, 'email', 'Email', 'email'), field(4, 'mobile_phone', 'Mobile phone', 'text')]
}

const arabicDictionary = () => {
  const all = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  return Object.fromEntries(Object.entries(all).filter(([, texts]) => texts.ar).map(([key, texts]) => [key, texts.ar]))
}

// The simulated backend of one test. `state` is what the API would remember (the cart, the customer, the time chosen);
// `writes` is every write the page made and how it was answered.
class Backend {
  constructor ({ guest = false, paymethods = [CASH], closed = false, cards = [], placeMode = 'ok', rtl = false, fixtureUser }) {
    this.guest = guest
    this.closed = closed
    this.paymethods = paymethods
    this.cards = cards
    this.placeMode = placeMode
    this.rtl = rtl
    this.writes = []
    this.unmocked = []
    this.stripe = []
    this.places = 0
    this.moment = null
    this.user = guest
      ? { id: 9201, guest_id: 4242, level: 3, name: '', lastname: '', email: '', cellphone: '', country_phone_code: '', enabled: true, email_verified: true, phone_verified: true, session: { access_token: fixtureUser.session.access_token } }
      : { ...fixtureUser, name: 'Maya', lastname: 'Fixture', email: 'maya@example.invalid', cellphone: '2025550199', country_phone_code: '1', level: 3 }
    this.cart = baseCart(this.user.id)
    // a closed store's cart does not declare its time valid: it is what asks the customer for one
    if (closed) delete this.cart.valid_preorder
  }

  get business () {
    return {
      id: 8301,
      slug: 'synthetic-market',
      name: 'Synthetic Market Kitchen',
      address: '200 Synthetic Checkout Avenue',
      location: { lat: 30.2672, lng: -97.7431 },
      open: !this.closed,
      enabled: true,
      timezone: 'America/Chicago',
      paymethods: this.paymethods,
      configs: [],
      vertical: 'food',
      ...(this.closed
        ? { today: { enabled: false, lapses: [] }, schedule: [1, 2, 3, 4, 5, 6, 7].map(() => ({ enabled: true, lapses: [{ open: { hour: 8, minute: 0 }, close: { hour: 18, minute: 0 } }] })) }
        : { schedule: [], today: null })
    }
  }

  get orderOptions () {
    return { user_id: this.user.id, type: 2, moment: this.moment, address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } }, carts: [structuredClone(this.cart)] }
  }

  reply (route, result, extra = {}) {
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
  }

  fail (route, messages, status = 200) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: messages }) })
  }

  async read (route, path, url) {
    if (/\/order_options$/.test(path)) return this.reply(route, this.orderOptions)
    if (/\/business\/(8301|synthetic-market)$/.test(path)) return this.reply(route, this.business)
    if (/\/validation_field_order_types$/.test(path) && this.guest) return this.reply(route, validationFields())
    if (new RegExp(`/users/${this.user.id}$`).test(path)) return this.reply(route, this.user)
    if (/\/payments\/stripe\/cards$/.test(path) || /\/users\/\d+\/paymethods\/\d+\/cards$/.test(path)) return this.reply(route, this.cards)
    if (this.rtl && /\/languages$/.test(path)) return this.reply(route, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (this.rtl && /\/translations$/.test(path)) return this.reply(route, arabicDictionary())
    if (new RegExp(`/orders/${ORDER_UUID}$`).test(path)) {
      return this.reply(route, { id: 5001, uuid: ORDER_UUID, status: 0, type: 2, business_id: 8301, business: this.business, customer: this.user, products: this.cart.products, total: this.cart.total, subtotal: this.cart.subtotal, summary: { total: this.cart.total, subtotal: this.cart.subtotal }, paymethod: { gateway: 'cash', name: 'Cash' }, delivery_datetime: '2026-11-24 12:00:00' })
    }
    return false
  }

  async write (route, request, path) {
    const method = request.method()
    const raw = request.postData()
    let body = null
    try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
    this.writes.push({ method, path, body })
    if (/\/carts\/change_paymethod$/.test(path)) {
      Object.assign(this.cart, { paymethod_id: body.paymethod_id, paymethod_data: typeof body.paymethod_data === 'string' ? JSON.parse(body.paymethod_data) : body.paymethod_data })
      return this.reply(route, this.cart)
    }
    if (new RegExp(`/carts/${CART_UUID}/place$`).test(path)) {
      this.places += 1
      if (this.placeMode === 'declined') return this.fail(route, ['ERROR_PLACE_PAY_WITH_CARD2'])
      return this.reply(route, { ...this.cart, status: 1, order: { id: 5001, uuid: ORDER_UUID }, paymethod_data: { gateway: 'cash' } })
    }
    if (/\/users\/\d+$/.test(path)) {
      const { guest_token: _token, country_code: _country, ...fields } = body || {}
      Object.assign(this.user, fields)
      return this.reply(route, this.user)
    }
    if (/\/order_options$/.test(path)) {
      // the API keeps the moment as UTC text; the page sends it as epoch seconds
      if (body && 'moment' in body) this.moment = typeof body.moment === 'number' ? new Date(body.moment * 1000).toISOString().slice(0, 19).replace('T', ' ') : body.moment
      return this.reply(route, this.orderOptions)
    }
    if (/\/tracking_events$/.test(path)) return this.reply(route, true)
    return false
  }

  // what the test reports as the writes the page tried: how many, and none unanswered
  get summary () {
    return { writes: this.writes.map(({ method, path }) => `${method} ${path}`), unmocked: this.unmocked, stripe: this.stripe, places: this.places }
  }
}

// Opens the checkout over the docs fixture with the simulated backend in front of the docs guard.
const openCheckout = async (app, page, { design, rtl = false, clock = false, ...options }) => {
  // the fixture only gives the session of the customer; every answer is the backend's
  const probe = await loadFixture('complete-checkout')
  const backend = new Backend({ ...options, rtl, fixtureUser: probe.authSession.user })
  // `app.open` installs the docs guard and then navigates; this spec needs its backend in front of the guard before the
  // first request, so that navigation is held back here and made below, once the backend is installed.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('complete-checkout', ROUTE, { authenticated: true, clock, mutate: (fixture) => { fixture.authSession.user = backend.user } })
  } finally {
    page.goto = navigate
  }
  if (rtl) {
    await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))
  }
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (/(^|\.)stripe\.(com|network)$/.test(url.hostname)) {
      backend.stripe.push(`${request.method()} ${url.hostname}`)
      return route.abort('blockedbyclient')
    }
    if (url.origin === APP_ORIGIN) {
      if (request.method() === 'GET') return route.fallback()
      backend.unmocked.push(`${request.method()} ${url.pathname}`)
      return route.abort('blockedbyclient')
    }
    if (url.origin !== API) return route.fallback()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    const isWrite = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())
    if (isWrite) {
      const known = SIMULATED_WRITES.some(([method, pattern]) => method === request.method() && pattern.test(path))
      if (!known) {
        backend.unmocked.push(`${request.method()} ${path}`)
        return route.abort('blockedbyclient')
      }
      if (await backend.write(route, request, path) === false) {
        backend.unmocked.push(`${request.method()} ${path}`)
        return route.abort('blockedbyclient')
      }
      return undefined
    }
    if (await backend.read(route, path, url) !== false) return undefined
    // the fixture's reads carry `/en/`; the Arabic page asks with `/ar/`
    return route.fallback({ url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto(`${ROUTE}?checkout_template=${design}`, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return backend
}

// ── helpers of the tests ────────────────────────────────────────────────────────────────────────────────────────────

let current = null
const open = async (app, page, options) => {
  current = await openCheckout(app, page, options)
  return current
}

test.afterEach(async ({ page }, testInfo) => {
  if (current) console.log(`SIM ${testInfo.project.name} · ${testInfo.title} · intercepted writes: ${current.writes.length} (${current.writes.map(({ method, path }) => `${method} ${path}`).join(', ') || 'none'}) · unmocked: ${current.unmocked.length} · stripe aborted: ${current.stripe.length}`)
  current = null
})

// The end of every test: nothing the page wrote was left unanswered, Stripe was never reached, and the orders placed
// are the ones the test pressed the main button for.
const expectSafe = (app, backend, { places = 0, stripe = 0 } = {}) => {
  expect(backend.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(backend.stripe.length, 'requests to Stripe (aborted)').toBe(stripe)
  expect(backend.places, 'place requests made').toBe(places)
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
}

// the steps' bar is fixed at the bottom under 576 px (Checkout/index.js showMobilePlaceOrder)
const isPhone = (page) => page.viewportSize().width < 576
const shot = async (page, name) => {
  if (process.env.E2E_SHOTS) await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}-${page.viewportSize().width}.png`, scale: 'css' })
}

// The page's width against the layout width (clientWidth): on a phone `innerWidth` grows with the overflow, so it can
// not be the reference.
const expectNoOverflow = async (page, label) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }))
  expect(scroll, `${label}: horizontal overflow (page ${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// How far (px) the control answers to a press around its center, and who owns the four edges of a 44 x 44 box: the
// element itself or what is inside it (its pseudo-element) counts, as in e2e/design/touch-areas.spec.js.
const reach = (locator) => locator.first().evaluate((el) => {
  el.scrollIntoView({ block: 'center', inline: 'center' })
  const box = el.getBoundingClientRect()
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  const mine = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && el.contains(found) }
  const run = (dx, dy) => { let n = 0; while (n < 80 && mine(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
  return { width: Math.max(box.width, run(-1, 0) + run(1, 0)), height: Math.max(box.height, run(0, -1) + run(0, 1)) }
})

// 44 px is the floor of a coarse pointer (a phone); a mouse is not asked for it (the same rule as touch-areas.spec.js)
const expectTouchArea = async (locator, label) => {
  if (!(await locator.first().evaluate(() => matchMedia('(pointer: coarse)').matches))) return
  const { width, height } = await reach(locator)
  expect.soft(width, `${label}: touch width`).toBeGreaterThanOrEqual(44)
  expect.soft(height, `${label}: touch height`).toBeGreaterThanOrEqual(44)
}

// is the control (or a parent of it) fixed to the viewport, and where
const fixedBox = (locator) => locator.first().evaluate((el) => {
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    if (getComputedStyle(node).position === 'fixed') {
      const { left, right, top, bottom } = node.getBoundingClientRect()
      return { left, right, top, bottom, height: innerHeight, width: innerWidth }
    }
  }
  return null
})

const steps = {
  next: (page) => page.locator('[data-doc-control=checkout-steps-next]'),
  title: (page, key) => page.locator(`#checkout-steps-${key}-title`),
  needed: (page) => page.locator('[data-doc-section=checkout-steps-needed]'),
  nav: (page) => page.locator('[data-doc-section=checkout-steps-nav]'),
  place: (page) => page.locator('[data-doc-control=checkout-place-order]'),
  async on (page, key) {
    await expect(steps.title(page, key)).toBeVisible()
    await expect(steps.title(page, key)).toBeFocused()
    for (const other of ['when', 'details', 'pay', 'review'].filter((name) => name !== key)) await expect(steps.title(page, other)).toBeHidden()
  },
  async fillGuest (page, { name = 'Ana', lastname = 'Gomez', phone = '2025550148', email = 'ana@example.com' } = {}) {
    await page.locator('input[name=name]').fill(name)
    await page.locator('input[name=lastname]').fill(lastname)
    await page.locator('input[name=telefono]').fill(phone)
    await page.locator('input[name=email]').fill(email)
  }
}

const startSteps = async (app, page, options = {}) => {
  const backend = await open(app, page, { design: 'steps', ...options })
  await expect(page.locator('[data-checkout-design=steps]')).toBeVisible({ timeout: 30000 })
  await expect(steps.next(page)).toBeVisible()
  return backend
}

// Chooses cash on the payment question (already chosen when it is the only method)
const chooseMethod = async (page, gateway) => {
  const method = page.locator(`[data-doc-control=payment-method][data-doc-payment-gateway=${gateway}]:visible`)
  // a design that folds the payment to the chosen method (and card) opens the methods again with its Change
  if (!(await method.isVisible())) {
    await page.locator('[data-doc-section=checkout-payment-section], [data-doc-section=checkout-block-payment]').getByRole('button', { name: 'Change', exact: true }).first().click()
  }
  await expect(method).toBeVisible()
  if ((await method.getAttribute('aria-pressed')) !== 'true') await method.click()
  await expect(method).toHaveAttribute('aria-pressed', 'true')
}

// ── C · guided steps ────────────────────────────────────────────────────────────────────────────────────────────────

test.describe('C · steps', () => {
  test('named steps on top; Next does not move with something missing and says what; the title takes the focus', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: true })
    const nav = steps.nav(page)
    await expect(nav.locator('li')).toHaveCount(4)
    await expect(nav.locator('li').nth(0)).toContainText('When')
    await expect(nav.locator('li').nth(1)).toContainText('Your details')
    await expect(nav.locator('li').nth(2)).toContainText('Payment')
    await expect(nav.locator('li').nth(3)).toContainText('Review')
    await expect(nav.locator('[aria-current=step]')).toContainText('When')
    await expect(page.locator('[data-doc-section=checkout-steps-when]')).toBeVisible()
    await expectNoOverflow(page, 'when')
    await shot(page, 'steps-when')

    await steps.next(page).click()
    await steps.on(page, 'details')
    await expect(nav.locator('[aria-current=step]')).toContainText('Your details')
    await expect(nav.locator('[data-doc-control=checkout-steps-go-when]')).toBeVisible()

    // nothing typed: Next stays and says what it needs; no details were saved and no order was made
    await steps.next(page).click()
    await expect(steps.needed(page)).toContainText('Still needed:')
    await expect(steps.needed(page)).toContainText('your details')
    await expect(steps.title(page, 'details')).toBeVisible()
    await expect(steps.title(page, 'pay')).toBeHidden()
    await expect(steps.next(page)).toBeVisible()
    expect(backend.writes.filter(({ path }) => /\/users\//.test(path))).toEqual([])
    await expectNoOverflow(page, 'details with something missing')
    expectSafe(app, backend)
  })

  test('guest: from "Who is the order for?" to payment saves the details (simulated write) and places no order', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: true })
    await steps.next(page).click()
    await steps.on(page, 'details')
    await steps.fillGuest(page)
    // the store's card shows what is typed, live, as the store will read it
    const ask = page.locator('[data-doc-section=checkout-will-ask-for]')
    await expect(ask).toContainText('Ana Gomez')
    await expect(ask).toContainText('+1 202 555 0148')
    await shot(page, 'steps-details')

    await steps.next(page).click()
    await steps.on(page, 'pay')
    const saves = backend.writes.filter(({ method, path }) => method === 'POST' && /\/users\/9201$/.test(path))
    expect(saves).toHaveLength(1)
    expect(saves[0].body).toMatchObject({ name: 'Ana', lastname: 'Gomez', cellphone: '2025550148', email: 'ana@example.com' })
    expect(backend.user.name).toBe('Ana')
    expect(backend.places, 'saving the details does not place the order').toBe(0)
    await expect(steps.place(page)).toHaveCount(0)
    await expectNoOverflow(page, 'payment')
    expectSafe(app, backend)
  })

  test('a done step is tappable to go back, and it still shows what was saved', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: true })
    await steps.next(page).click()
    await steps.fillGuest(page)
    await steps.next(page).click()
    await steps.on(page, 'pay')

    // from payment, back to the details: what was typed is still there
    await page.locator('[data-doc-control=checkout-steps-go-details]').click()
    await steps.on(page, 'details')
    // the details are saved: the step shows them (not an empty form)
    await expect(page.locator('[data-doc-section=checkout-steps-details]')).toContainText('Ana')
    await expect(page.locator('[data-doc-section=checkout-steps-details]')).toContainText('ana@example.com')
    await expect(page.locator('input[name=name]')).toHaveCount(0)
    await page.locator('[data-doc-control=checkout-steps-go-when]').click()
    await steps.on(page, 'when')
    // the steps ahead of the current one are not buttons
    await expect(page.locator('[data-doc-control=checkout-steps-go-pay]')).toHaveCount(0)
    await expect(page.locator('[data-doc-control=checkout-steps-go-review]')).toHaveCount(0)
    expectSafe(app, backend)
  })

  test('review: Change on each line goes back to its step and "Back to review" returns', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: false })
    await steps.next(page).click()
    await steps.on(page, 'details')
    await steps.next(page).click()
    await steps.on(page, 'pay')
    await chooseMethod(page, 'cash')
    await steps.next(page).click()
    await steps.on(page, 'review')
    await expect(page.locator('[data-doc-section=checkout-steps-review-details]')).toContainText('Maya Fixture')
    await expect(page.locator('[data-doc-section=checkout-steps-review-pay]')).toContainText('Cash')
    for (const key of ['when', 'details', 'pay']) await expect(page.locator(`[data-doc-control=checkout-steps-change-${key}]`)).toBeVisible()
    await shot(page, 'steps-review')

    for (const key of ['when', 'details', 'pay']) {
      await page.locator(`[data-doc-control=checkout-steps-change-${key}]`).click()
      await steps.on(page, key)
      await expect(steps.next(page)).toContainText('Back to review')
      await steps.next(page).click()
      await steps.on(page, 'review')
    }
    expect(backend.places).toBe(0)
    expectSafe(app, backend)
  })

  test('the bar: total and Next fixed on a phone; at the end "Place Order · $X" makes ONE simulated cash order', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: false })
    const total = page.locator('[data-doc-section=checkout-steps-total]')
    const phone = isPhone(page)
    const bar = await fixedBox(steps.next(page))
    if (phone) {
      expect(bar, 'on a phone Next is in a fixed bar').not.toBeNull()
      expect(bar.bottom, 'the bar sits at the bottom of the window').toBeGreaterThanOrEqual(bar.height - 1)
      expect(bar.width).toBe(bar.right - bar.left)
      await expect(total).toContainText('USD 21.00')
      const fixedTotal = await fixedBox(total)
      expect(fixedTotal, 'the total is in the bar with Next').not.toBeNull()
    } else {
      expect(bar, 'on a wide screen Next is not in a fixed bar').toBeNull()
      // the summary column is from 769 px (CHECKOUT_COLUMNS_MIN); a tablet below it shows the total beside Next
      await expect(page.locator(page.viewportSize().width >= 769 ? '[data-doc-section=checkout-summary]' : '[data-doc-section=checkout-steps-total]')).toContainText('USD 21.00')
    }

    await steps.next(page).click()
    await steps.on(page, 'details')
    await steps.next(page).click()
    await steps.on(page, 'pay')
    await chooseMethod(page, 'cash')
    await steps.next(page).click()
    await steps.on(page, 'review')
    const place = steps.place(page)
    await expect(place).toHaveText('Place Order · USD 21.00')
    if (phone) expect(await fixedBox(place), 'Place Order is in the fixed bar').not.toBeNull()
    await expectNoOverflow(page, 'review')

    await place.dblclick()
    await expect(page).toHaveURL(new RegExp(`/orders/${ORDER_UUID}`))
    const places = backend.writes.filter(({ path }) => /\/place$/.test(path))
    expect(places, 'one place request, even with a double click').toHaveLength(1)
    expect(places[0].body).toMatchObject({ paymethod_id: 1, user_id: 9201 })
    expectSafe(app, backend, { places: 1 })
  })

  test('with an account: the saved details go on without a save, and the order is placed once', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: false })
    await steps.next(page).click()
    await steps.on(page, 'details')
    await expect(page.locator('[data-doc-section=checkout-steps-details]')).toContainText('Maya')
    await steps.next(page).click()
    await steps.on(page, 'pay')
    await steps.next(page).click()
    await steps.on(page, 'review')
    await expect(page.locator('[data-doc-section=checkout-steps-review-details]')).toContainText('Maya Fixture')
    await expect(page.locator('[data-doc-section=checkout-steps-review-details]')).toContainText('+1 202 555 0199')
    expect(backend.writes.filter(({ path }) => /\/users\//.test(path)), 'a saved account is not saved again').toEqual([])
    await steps.place(page).click()
    await expect(page).toHaveURL(new RegExp(`/orders/${ORDER_UUID}`))
    expectSafe(app, backend, { places: 1 })
  })

  test('closed store: the time is required, Next says so, and choosing one lets the order go', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: false, closed: true, clock: true })
    const when = page.locator('[data-doc-section=checkout-steps-when]')
    await expect(when).toContainText('The store is closed now. Choose when you want your order.')
    await expect(when).toContainText('No time chosen')
    await expect(page.locator('[data-doc-control=checkout-time-change]')).toHaveText('Choose a time')

    await steps.next(page).click()
    await expect(steps.needed(page)).toContainText('Still needed:')
    await expect(steps.needed(page)).toContainText('a time')
    await expect(steps.title(page, 'when')).toBeVisible()

    await page.locator('[data-doc-control=checkout-time-change]').click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('radio', { name: /Schedule for later/ }).click()
    await dialog.locator('[data-doc-control=business-preorder-date-day][data-doc-date="2026-08-12"]').click()
    const slot = dialog.locator('[data-doc-control=business-preorder-time-slot][data-doc-time="10:00"]')
    await slot.click()
    await expect(slot).toHaveAttribute('data-doc-selected', 'true')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toBeHidden()
    expect(backend.writes.filter(({ method, path }) => method === 'PUT' && /order_options$/.test(path))).toHaveLength(1)
    // 10:00 in the store's time zone (America/Chicago, UTC-5 in August) is 15:00 UTC, sent as epoch seconds
    expect(backend.writes.find(({ method, path }) => method === 'PUT' && /order_options$/.test(path)).body.moment).toBe(Date.UTC(2026, 7, 12, 15) / 1000)
    await expect(when).not.toContainText('No time chosen')
    await expect(steps.needed(page)).toHaveCount(0)

    await steps.next(page).click()
    await steps.on(page, 'details')
    await steps.next(page).click()
    await steps.on(page, 'pay')
    await steps.next(page).click()
    await steps.on(page, 'review')
    await expect(page.locator('[data-doc-section=checkout-steps-review-when]')).toContainText('10:00')
    await steps.place(page).click()
    await expect(page).toHaveURL(new RegExp(`/orders/${ORDER_UUID}`))
    expectSafe(app, backend, { places: 1 })
  })

  test('controls answer in 44 x 44 px', async ({ app, page }) => {
    const backend = await startSteps(app, page, { guest: false })
    await expectTouchArea(steps.next(page), 'Next')
    await expectTouchArea(page.locator('[data-doc-control=checkout-time-change]'), 'time Change')
    await steps.next(page).click()
    await steps.on(page, 'details')
    await expectTouchArea(page.locator('[data-doc-control=checkout-steps-go-when]'), 'a done step')
    await steps.next(page).click()
    await steps.on(page, 'pay')
    await expectTouchArea(page.locator('[data-doc-control=payment-method]'), 'a payment method')
    await steps.next(page).click()
    await steps.on(page, 'review')
    for (const key of ['when', 'details', 'pay']) await expectTouchArea(page.locator(`[data-doc-control=checkout-steps-change-${key}]`), `Change ${key}`)
    await expectTouchArea(steps.place(page), 'Place Order')
    if (!isPhone(page)) await expectTouchArea(page.locator('[data-doc-control=checkout-steps-back]'), 'Back')
    expectSafe(app, backend)
  })
})

// ── payment in the three designs ────────────────────────────────────────────────────────────────────────────────────

const startDesign = async (app, page, design, options) => {
  const backend = await open(app, page, { design, ...options })
  await expect(page.locator(`[data-checkout-design=${design}], [data-doc-section=checkout]`).first()).toBeVisible({ timeout: 30000 })
  return backend
}

// Gets to the payment methods, whatever the design asks first
const reachPayment = async (page, design) => {
  const methods = page.locator('[data-doc-control=payment-method]:visible')
  if (design === 'steps') {
    await steps.next(page).click()
    await steps.on(page, 'details')
    await steps.next(page).click()
    await steps.on(page, 'pay')
  } else if (design === 'classic') {
    const toPayment = steps.place(page).filter({ hasText: /Continue to payment/i })
    await expect(methods.first().or(toPayment)).toBeVisible({ timeout: 30000 })
    if (!(await methods.first().isVisible())) await toPayment.click()
  }
  await expect(methods.first()).toBeVisible()
}

// From the payment question to the main button of the design (C: on to the review)
const toMainButton = async (page, design, { amount = true } = {}) => {
  if (design === 'steps') {
    await steps.next(page).click()
    await steps.on(page, 'review')
  }
  const place = steps.place(page)
  await expect(place).toBeVisible()
  if (amount) await expect(place).toContainText('USD 21.00')
  await expect(place).toBeEnabled()
  return place
}

test.describe('payment · declined card and card on delivery', () => {
  for (const design of DESIGNS) {
    test(`${design}: a declined card shows the error, and the order goes through with cash`, async ({ app, page }) => {
      const backend = await startDesign(app, page, design, { paymethods: [CASH, STRIPE], cards: [{ id: TEST_CARD.id, brand: TEST_CARD.brand, last4: TEST_CARD.last4, default: true }], placeMode: 'declined' })
      await reachPayment(page, design)
      await chooseMethod(page, 'stripe')
      const card = page.getByRole('radio', { name: /0002/ })
      await expect(card).toBeVisible()
      await card.click()
      await expect(card).toHaveAttribute('aria-checked', 'true')
      await expect.poll(() => backend.cart.paymethod_id, { message: 'the card is the cart\'s payment' }).toBe(3)

      // (with a card chosen the button reads "Pay with Visa 0002 · USD 21.00")
      await (await toMainButton(page, design)).click()
      // the simulated gateway says no: the error is read, nothing was ordered, the page is still the checkout
      // the app's error alert (its text is the generic one: see the report) and the notice over the button
      const alert = page.getByRole('dialog').filter({ hasText: 'Error' })
      await expect(alert).toBeVisible()
      await expect(page.getByText("Your order wasn't placed")).toBeVisible()
      expect(backend.places).toBe(1)
      await expect(page).toHaveURL(new RegExp(`${ROUTE}`))
      await shot(page, `${design}-declined`)
      await alert.getByRole('button', { name: 'Accept' }).click()
      await expect(alert).toBeHidden()
      await expectNoOverflow(page, `${design}: after the decline`)

      // change to cash and order
      backend.placeMode = 'ok'
      if (design === 'steps') {
        await page.locator('[data-doc-control=checkout-steps-change-pay]').click()
        await steps.on(page, 'pay')
      }
      await chooseMethod(page, 'cash')
      await expect.poll(() => backend.cart.paymethod_id, { message: 'cash is the cart\'s payment' }).toBe(1)
      if (design === 'steps') {
        await steps.next(page).click()
        await steps.on(page, 'review')
      }
      await steps.place(page).click()
      await expect(page).toHaveURL(new RegExp(`/orders/${ORDER_UUID}`))
      const places = backend.writes.filter(({ path }) => /\/place$/.test(path))
      expect(places.map(({ body }) => body.paymethod_id)).toEqual([3, 1])
      expectSafe(app, backend, { places: 2 })
    })

    test(`${design}: card on delivery can be chosen and ordered`, async ({ app, page }) => {
      const backend = await startDesign(app, page, design, { paymethods: [CASH, CARD_ON_DELIVERY] })
      await reachPayment(page, design)
      const method = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=card_delivery]:visible')
      await expect(method).toBeVisible()
      await method.click()
      await expect(method).toHaveAttribute('aria-pressed', 'true')
      // a design that folds the payment to the chosen method has no Cash left to show
      const cash = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=cash]:visible')
      if (await cash.count()) await expect(cash).toHaveAttribute('aria-pressed', 'false')
      await expect.poll(() => backend.cart.paymethod_id).toBe(2)
      await expectNoOverflow(page, `${design}: card on delivery`)
      await (await toMainButton(page, design)).click()
      await expect(page).toHaveURL(new RegExp(`/orders/${ORDER_UUID}`))
      const places = backend.writes.filter(({ path }) => /\/place$/.test(path))
      expect(places).toHaveLength(1)
      expect(places[0].body.paymethod_id).toBe(2)
      expectSafe(app, backend, { places: 1 })
    })
  }
})

// ── right to left (Arabic) in the three designs ─────────────────────────────────────────────────────────────────────

// What reads wrong in a right-to-left view: the facts are measured in the page, the verdicts are made here.
const rtlSnapshot = () => {
  // The page's own overflow, and what is left of it without the app header: in RTL on a phone the header's
  // `#left-side` ends at 392px in a 390px layout, so the page scrolls 2px sideways in every design (known bug below).
  const overflow = () => {
    const width = () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
    const header = document.querySelector('[data-app-header]')
    const stray = width()
    if (header) header.style.display = 'none'
    const scroll = width()
    if (header) header.style.display = ''
    return { scroll, stray, inner: document.documentElement.clientWidth }
  }
  const root = document.querySelector('[data-doc-section=checkout]')
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
  const box = (el) => { const { left, right, top, bottom, width, height } = el.getBoundingClientRect(); return { left, right, top, bottom, width, height } }
  // the way a horizontal chevron really points: its glyph (chevronRight or chevronLeft) times every mirror above it
  const chevrons = [...root.querySelectorAll('svg')].filter(visible).flatMap((svg) => {
    const d = svg.querySelector('path')?.getAttribute('d') ?? ''
    if (!/^m9 18 6-6-6-6$|^m15 18-6-6 6-6$/.test(d)) return []
    let mirror = 1
    for (let node = svg; node; node = node.parentElement) {
      const transform = getComputedStyle(node).transform
      if (transform && transform !== 'none') mirror *= Math.sign(new DOMMatrixReadOnly(transform).a)
    }
    const owner = svg.closest('button, a, [data-doc-control]')
    return [{ pointsRight: d.startsWith('m9') === (mirror > 0), mirrored: mirror < 0, control: owner?.getAttribute('data-doc-control') ?? owner?.textContent?.trim().slice(0, 30) ?? '', box: box(svg), ownerBox: owner ? box(owner) : null }]
  })
  const main = [...document.querySelectorAll('[data-doc-control=checkout-steps-next], [data-doc-control=checkout-place-order]')].find(visible)
  const range = main && document.createRange()
  if (range) range.selectNodeContents(main)
  const bar = (() => {
    for (let node = main; node && node !== document.body; node = node.parentElement) if (getComputedStyle(node).position === 'fixed') return box(node)
    return null
  })()
  const total = document.querySelector('[data-doc-section=checkout-steps-total]')
  const details = root.querySelector('[data-doc-section=checkout-details]')
  const side = root.querySelector('[data-doc-section=checkout-review-and-submit]')
  return {
    dir: { html: document.documentElement.dir, lang: document.documentElement.lang, root: getComputedStyle(root).direction },
    ...overflow(),
    chevrons,
    main: main && { text: main.innerText, box: box(main), scrollWidth: main.scrollWidth, clientWidth: main.clientWidth, text_box: box(range), control: main.getAttribute('data-doc-control') },
    bar,
    total: total && visible(total) ? box(total) : null,
    details: details && visible(details) ? box(details) : null,
    side: side && visible(side) ? box(side) : null
  }
}

// the amount as the page writes it in Arabic: Latin or Arabic-Indic digits, "21.00" or "٢١٫٠٠"
const AMOUNT = /(21[.,٫]00|٢١[.,٫]٠٠)/

const expectRtl = async (page, label, { design }) => {
  const snap = await page.evaluate(rtlSnapshot)
  const at = `[${design} · ${label} @ ${snap.inner}px]`
  expect(snap.dir, `${at} direction`).toEqual({ html: 'rtl', lang: 'ar', root: 'rtl' })
  expect(snap.scroll, `${at} the page scrolls horizontally`).toBeLessThanOrEqual(snap.inner)
  // every horizontal arrow is mirrored
  for (const chevron of snap.chevrons) expect(chevron.mirrored, `${at} the arrow of "${chevron.control}" is not mirrored`).toBe(true)
  if (snap.main) {
    const { box, text_box: text } = snap.main
    expect(snap.main.scrollWidth, `${at} the main button clips its text`).toBeLessThanOrEqual(snap.main.clientWidth + 1)
    expect(text.left, `${at} text outside the main button (start)`).toBeGreaterThanOrEqual(box.left - 1)
    expect(text.right, `${at} text outside the main button (end)`).toBeLessThanOrEqual(box.right + 1)
    expect(box.height, `${at} the main button wraps to many lines`).toBeLessThanOrEqual(96)
    if (snap.main.control === 'checkout-place-order') expect(snap.main.text, `${at} the amount in the button`).toMatch(AMOUNT)
    // the arrow of Next points to the end of the line (left) and sits after its words (to their left)
    if (snap.main.control === 'checkout-steps-next') {
      const arrow = snap.chevrons.find((chevron) => chevron.control === 'checkout-steps-next')
      expect(arrow, `${at} Next has its arrow`).toBeTruthy()
      expect(arrow.pointsRight, `${at} the arrow of Next points right`).toBe(false)
      expect(arrow.box.left + arrow.box.width / 2, `${at} the arrow of Next is not after its words`).toBeLessThan(box.left + box.width / 2)
    }
  }
  if (snap.bar) {
    expect(snap.bar.left, `${at} the bar starts at the edge`).toBeLessThanOrEqual(1)
    expect(snap.bar.right, `${at} the bar ends at the edge`).toBeGreaterThanOrEqual(snap.inner - 1)
    // the total is at the start of the line (right) and the way on at its end (left)
    if (snap.total) expect(snap.total.left, `${at} the total is on the wrong side of the way on`).toBeGreaterThan(snap.main.box.left)
  }
  // a wide page puts the order beside the questions, on the end side (left)
  if (snap.details && snap.side && snap.side.top < snap.details.bottom && snap.side.bottom > snap.details.top) {
    expect(snap.side.left, `${at} the order column is not at the end (left) side`).toBeLessThan(snap.details.left)
  }
  return snap
}

test.describe('RTL · Arabic', () => {
  for (const design of DESIGNS) {
    test(`${design}: no overflow, arrows and bar on the right side, the amount in the button reads`, async ({ app, page }) => {
      const backend = await startDesign(app, page, design, { rtl: true, guest: false, paymethods: [CASH, CARD_ON_DELIVERY] })
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expectRtl(page, 'first view', { design })
      await shot(page, `${design}-rtl`)
      if (design === 'steps') {
        await steps.next(page).click()
        await steps.on(page, 'details')
        await expectRtl(page, 'details', { design })
        await steps.next(page).click()
        await steps.on(page, 'pay')
        await expectRtl(page, 'payment', { design })
        await steps.next(page).click()
        await steps.on(page, 'review')
        await expectRtl(page, 'review', { design })
        await shot(page, 'steps-rtl-review')
        await page.locator('[data-doc-control=checkout-steps-change-details]').click()
        await steps.on(page, 'details')
        await expectRtl(page, 'details from the review', { design })
      } else {
        await reachPayment(page, design)
        await expectRtl(page, 'payment', { design })
        await expect(steps.place(page)).toContainText('21')
      }
      expectSafe(app, backend)
    })
  }
})

// The shared header's end group keeps its margin on the end side in RTL (a physical right margin left the cart at the screen's edge,
// its 44 px touch area stuck out and the page scrolled 2 px sideways on a phone).
test.describe('RTL · the page does not scroll sideways', () => {
  for (const design of DESIGNS) {
    test(`${design}: scrollWidth equals the layout width`, async ({ app, page }) => {
      const backend = await startDesign(app, page, design, { rtl: true, guest: false })
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('[data-doc-section=checkout]')).toBeVisible()
      const { scroll, client } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }))
      expect(scroll, `the page is ${scroll}px wide in a ${client}px layout`).toBeLessThanOrEqual(client)
      expectSafe(app, backend)
    })
  }
})

// With a saved card chosen the main button reads "Pay with Visa 0002 · USD 21.00": it carries the amount like every
// final label (placeOrderLabel in Checkout/index.js).
test.describe('payment · the button with a card chosen carries the amount', () => {
  for (const design of DESIGNS) {
    test(`${design}: "Pay with Visa 0002 · USD 21.00"`, async ({ app, page }) => {
      const backend = await startDesign(app, page, design, { paymethods: [CASH, STRIPE], cards: [{ id: TEST_CARD.id, brand: TEST_CARD.brand, last4: TEST_CARD.last4, default: true }] })
      await reachPayment(page, design)
      await chooseMethod(page, 'stripe')
      await page.getByRole('radio', { name: /0002/ }).click()
      await expect.poll(() => backend.cart.paymethod_id).toBe(3)
      await toMainButton(page, design)
      expectSafe(app, backend)
    })
  }
})
