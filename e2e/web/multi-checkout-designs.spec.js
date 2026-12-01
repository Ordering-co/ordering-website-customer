import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// /multi-checkout in the three designs of components.checkout.base.template (`classic`, `single_page`,
// `steps`), at 390 and 1440. Only `single_page` changes the page (a block per store with its «type · time», one
// time for the whole order with its single Change, who the order is for as it is typed, a button fixed at the
// bottom of a phone); `classic` and `steps` are the multi-checkout of before with the amount in the button.
//
// Nothing here can write for real: the whole API is answered by the multi-checkout docs fixture and by the
// handlers below (the guest's details, the tip, the place order that the fixture answers with an error "stopped
// before order creation"); a write nobody mocks is a 418 and fails the test (e2e/lib/fixtures.js). On top of that
// every test proves that no response came from a real server, and counts the writes it intercepted.
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const APP_PORT = new URL(APP_ORIGIN).port
const API = '/v400/en/docsmarket'
const GROUP = 'synthetic-cart-group-4401'
const ROUTE = `/multi-checkout/${GROUP}`
const TEMPLATES = ['classic', 'single_page', 'steps']
const PICKUP = 2
const DELIVERY = 1
const MOMENT = '2026-11-25 18:30:00'

const pattern = (path) => `^${API}/${path}(?:\\?.*)?$`
const route = (fixture, method, source) => fixture.routes.find((entry) => entry.method === method && entry.pattern === source)
const configValue = (key, value) => [key, { key, value }]

const product = (id, businessId, name, total) => ({
  id,
  code: `E2E-MULTI-LINE-${id}`,
  business_id: businessId,
  category_id: businessId + 10,
  name,
  price: total,
  total,
  quantity: 1,
  balance: 1,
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

const cart = ({ uuid, id, name, address, productId, productName, total, type }) => ({
  uuid,
  business_id: id,
  user_id: 9201,
  status: 0,
  type,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_preorder: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 100,
  subtotal: total,
  subtotal_with_discount: total,
  discount: 0,
  delivery_price_with_discount: 0,
  driver_tip: 0,
  tax: 0,
  taxes: [],
  fees: [],
  offers: [],
  metafields: [],
  wallets: [],
  total,
  balance: total,
  paymethod_id: null,
  paymethod_data: {},
  products: [product(productId, id, productName, total)],
  business: { id, slug: `synthetic-business-${id}`, name, address, logo: '/e2e/docs/assets/synthetic-business-header.svg', vertical: 'food', tax_type: 2, configs: [] }
})

const carts = (type = PICKUP) => [
  cart({ uuid: 'synthetic-multi-cart-a', id: 8401, name: 'Synthetic North Kitchen', address: '400 Synthetic North Avenue', productId: 8411, productName: 'Synthetic North Bowl', total: 12, type }),
  cart({ uuid: 'synthetic-multi-cart-b', id: 8501, name: 'Fixture South Kitchen', address: '500 Fixture South Street', productId: 8511, productName: 'Fixture South Wrap', total: 9, type })
]

// What the docs spec of the multi-checkout sets (the group, the methods, the order options) plus what this spec varies.
const prepare = (fixture, { guest = false, type = PICKUP, tip = false, tipAtPickup = true, moment = null } = {}) => {
  const list = carts(type)
  route(fixture, 'GET', `^${API}/cart_groups/${GROUP}(?:\\?.*)?$`).response = {
    error: false,
    result: { uuid: GROUP, status: 'pending', user_id: 9201, total: 21, balance: 21, carts: structuredClone(list), wallets: [], payment_events: [] }
  }
  route(fixture, 'GET', `^${API}/cart_groups/${GROUP}/prepare(?:\\?.*)?$`).response = {
    error: false,
    result: {
      paymethods: [
        { id: 1, name: 'Cash', gateway: 'cash', enabled: true, sandbox: true, data: {} },
        { id: 2, name: 'Card on delivery', gateway: 'card_delivery', enabled: true, sandbox: true, data: {} }
      ],
      wallets: []
    }
  }
  route(fixture, 'GET', pattern('order_options')).response.result = {
    user_id: 9201,
    type,
    moment,
    address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } },
    carts: structuredClone(list)
  }
  const field = (id, code, name, kind, orderType, required = guest) => ({
    id,
    order_type_id: orderType,
    enabled: true,
    required,
    required_with_guest: required,
    validation_field: { id, code, name, type: kind, enabled: true, required: false }
  })
  // the page asks the coupon and the tip of the order type's fields (validation_field_order_types)
  const rules = [PICKUP, DELIVERY].flatMap((orderType) => [
    ...(guest
      ? [
          field(orderType * 10 + 1, 'name', 'Name', 'text', orderType),
          field(orderType * 10 + 2, 'lastname', 'Last name', 'text', orderType),
          field(orderType * 10 + 3, 'email', 'Email', 'email', orderType),
          field(orderType * 10 + 4, 'mobile_phone', 'Mobile phone', 'text', orderType)
        ]
      : []),
    ...(tip
      ? [
          field(orderType * 10 + 5, 'driver_tip', 'Driver tip', 'text', orderType, false),
          field(orderType * 10 + 6, 'coupon', 'Coupon', 'text', orderType, false)
        ]
      : [])
  ])
  Object.assign(route(fixture, 'GET', pattern('validation_field_order_types')), {
    assert: { minCount: 0, maxCount: 8 },
    response: { error: false, result: rules }
  })
  Object.assign(fixture.firstLoad.configs, Object.fromEntries([
    configValue('preorder_status_enabled', '1'),
    configValue('driver_tip_enabled', tip ? '1' : '0'),
    ...(tip
      ? [
          configValue('driver_tip_options', '[0,10,15,20]'),
          configValue('driver_tip_type', '2'),
          configValue('driver_tip_use_custom', '0'),
          configValue('driver_tip_allowed_at_pickup', tipAtPickup ? '1' : '0'),
          configValue('multi_business_checkout_coupon_input_style', 'group')
        ]
      : [])
  ]))
  if (tip) {
    fixture.firstLoad.validation_fields = [
      { id: 1, code: 'driver_tip', validate: 'checkout', enabled: true, required: false },
      { id: 2, code: 'coupon', validate: 'checkout', enabled: true, required: false }
    ]
  }
  if (guest) Object.assign(fixture.authSession.user, { guest_id: 4242, name: '', lastname: '', email: '', cellphone: '' })
}

const json = (body) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
const bodyOf = (request) => {
  const raw = request.postData()
  try {
    return JSON.parse(raw)
  } catch {
    return Object.fromEntries(new URLSearchParams(raw || ''))
  }
}

// The writes this spec answers itself, each one recorded: the guest saving his details (the same user id the
// session has) and the tip of every store. The place order is the fixture's.
const simulateWrites = async (page, writes) => {
  await page.route(/\/users\/9201(?:\?.*)?$/, async (handler) => {
    const request = handler.request()
    if (request.method() === 'GET') return handler.fallback()
    const body = bodyOf(request)
    writes.push({ method: request.method(), path: new URL(request.url()).pathname, body })
    await handler.fulfill(json({
      error: false,
      result: { id: 9201, enabled: true, email_verified: true, phone_verified: true, guest_id: 4242, session: { access_token: 'docs-fixture-custom-product-session-token' }, ...body, country_phone_code: String(body.country_phone_code || '1') }
    }))
  })
  await page.route(/\/carts\/change_driver_tip(?:\?.*)?$/, async (handler) => {
    const request = handler.request()
    const body = bodyOf(request)
    writes.push({ method: request.method(), path: new URL(request.url()).pathname, body })
    const base = carts().find((entry) => entry.business_id === body.business_id) || carts()[0]
    const tip = Math.round(base.subtotal * body.driver_tip_rate) / 100
    await handler.fulfill(json({ error: false, result: { ...base, driver_tip: tip, driver_tip_rate: body.driver_tip_rate, total: base.total + tip, balance: base.total + tip } }))
  })
}

// Every response of the page: one that came from a real server (a remote address) and not from the dev server of
// the test is an escape. Fulfilled and aborted requests have none.
const watchResponses = (page) => {
  const pending = []
  page.on('response', (response) => pending.push(response.serverAddr().then((address) => ({ url: response.url(), address })).catch(() => ({ url: response.url(), address: null }))))
  return async () => (await Promise.all(pending)).filter(({ address }) => address && String(address.port) !== APP_PORT).map(({ url }) => url)
}

const open = async ({ app, page }, { template, authenticated = true, ...options } = {}) => {
  const writes = []
  const escapes = watchResponses(page)
  const requested = []
  page.on('request', (request) => requested.push(`${request.method()} ${request.url()}`))
  const query = template ? `?checkout_template=${template}` : ''
  await app.open('multi-checkout', `${ROUTE}${query}`, { authenticated, clock: false, mutate: (fixture) => prepare(fixture, options) })
  // after the guard of app.open: the last route registered answers first
  await simulateWrites(page, writes)
  await expect(page.locator('[data-doc-section=multi-checkout]')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-doc-section=multi-checkout-business-cart]')).toHaveCount(2)
  return { writes, escapes, requested }
}

// Zero real exits, and the number of writes the test intercepted (the fixture's own plus the handlers').
const seal = async (app, ctx, testInfo, expected) => {
  await app.settle()
  expect(await ctx.escapes(), 'a response came from a real server').toEqual([])
  // the app loads js.stripe.com at start; the guard answers it 418 (no escape above) and nothing else is sent to Stripe
  expect(ctx.requested.filter((entry) => /stripe\.com/.test(entry) && !entry.startsWith('GET https://js.stripe.com/')), 'Stripe was reached').toEqual([])
  const fixtureWrites = app.requestLog.matched.filter(({ method }) => method !== 'GET').map(({ method, url }) => `${method} ${url.split('?')[0]}`)
  const handled = ctx.writes.map(({ method, path }) => `${method} ${path}`)
  const all = [...fixtureWrites, ...handled].sort()
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write nobody mocked').toEqual([])
  if (expected) expect(all).toEqual(expected.map((entry) => `${entry.split(' ')[0]} ${API}/${entry.split(' ')[1]}`).sort())
  testInfo.annotations.push({ type: 'writes', description: `${all.length} intercepted, 0 real: ${all.join(', ') || 'none'}` })
  return all
}

const place = (page) => page.locator('[data-doc-control=multi-checkout-place-order]')
const cash = (page) => page.locator('[data-doc-control=multi-checkout-payment-method][data-doc-payment-gateway=cash]')
const isPhone = (testInfo) => testInfo.project.name === 'w390'

const noOverflow = (page) => page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), width: window.innerWidth }))

// Interactive targets by their effective size: the box, or the ::after the base Button grows to 44px on a coarse pointer.
const targets = (page) => page.evaluate(() => {
  const root = document.querySelector('[data-doc-section=multi-checkout]')
  const bar = document.querySelector('[data-doc-control=multi-checkout-place-order]')?.closest('[class*=MobileWrapperPlaceOrderButton]')
  const nodes = [...root.querySelectorAll('a[href],button,input,select,textarea,[role=radio],[role=button],[role=checkbox]'), ...(bar && !root.contains(bar) ? bar.querySelectorAll('button') : [])]
  const seen = new Set()
  const out = []
  for (const el of nodes) {
    if (seen.has(el)) continue
    seen.add(el)
    if (el.type === 'hidden') continue
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    // a visually hidden input (the 1px native control behind a Choice) is not a target: its Choice is
    if (rect.width <= 1 || rect.height <= 1 || style.visibility === 'hidden' || style.display === 'none') continue
    const after = getComputedStyle(el, '::after')
    const ow = after.position === 'absolute' ? Math.max(parseFloat(after.width) || 0, parseFloat(after.minWidth) || 0) : 0
    const oh = after.position === 'absolute' ? Math.max(parseFloat(after.height) || 0, parseFloat(after.minHeight) || 0) : 0
    out.push({
      inCart: Boolean(el.closest('[data-doc-section=cart]')),
      label: el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || (el.innerText || el.name || el.placeholder || el.tagName).trim().slice(0, 30),
      width: Math.round(Math.max(rect.width, ow)),
      height: Math.round(Math.max(rect.height, oh))
    })
  }
  return out
})

const small = (list, min = 44) => list.filter(({ width, height }) => width < min || height < min).map(({ label, width, height }) => `${label} ${width}x${height}`)

const sectionOrder = (page) => page.locator('[data-doc-section]').evaluateAll((els) => els.map((el) => el.getAttribute('data-doc-section')).filter((name) => /^(multi-checkout|checkout-)/.test(name)))

// The guest's path: "Continue as guest", then his details open as the form.
const startGuestForm = async (page) => {
  await page.getByRole('button', { name: 'Continue as guest' }).click()
  await page.locator('[data-doc-control=checkout-customer-edit]').click()
  await expect(page.locator('input[name=name]')).toBeVisible()
}
const fillGuest = async (page) => {
  await page.locator('input[name=name]').fill('Ana')
  await page.locator('input[name=lastname]').fill('Gomez Ruiz')
  await page.locator('input[name=telefono]').fill('2025550123')
  await page.locator('input[name=email]').fill('ana@example.com')
}

for (const template of TEMPLATES) {
  test.describe(`multi-checkout · ${template}`, () => {
    test('a logged-in customer chooses cash and places the simulated order: the amount is in the button, one write', async ({ app, page }, testInfo) => {
      const ctx = await open({ app, page }, { template })
      await expect(place(page)).toHaveCount(1)
      await expect(place(page)).toBeVisible()
      await expect(place(page)).toHaveText('Place Order · USD 21.00')
      await expect(place(page)).toBeDisabled()
      await expect(page.locator('[data-doc-section=multi-checkout-payment]')).toHaveAttribute('data-doc-state', 'unselected')

      await cash(page).click()
      await expect(page.locator('[data-doc-section=multi-checkout-payment]')).toHaveAttribute('data-doc-state', 'selected')
      await expect(place(page)).toBeEnabled()
      await expect(place(page)).toHaveText('Place Order · USD 21.00')
      expect(ctx.writes).toEqual([])

      await place(page).click()
      await expect.poll(() => app.requestLog.matched.filter(({ method }) => method === 'POST').length).toBe(1)
      const posted = app.requestLog.matched.find(({ method }) => method === 'POST')
      expect(posted.url).toBe(`${API}/cart_groups/${GROUP}/place`)
      expect(posted.body).toEqual({ amount: 21, paymethod_id: 1, user_id: 9201 })
      // the fixture refuses the order ("stopped before order creation"): the button comes back, ready to retry
      await expect(place(page)).toBeEnabled()
      await seal(app, ctx, testInfo, [`POST cart_groups/${GROUP}/place`])
    })

    test('a delivery with tip and coupon: no overflow, targets of 44px, one button, the tip writes once per store', async ({ app, page }, testInfo) => {
      const ctx = await open({ app, page }, { template, type: DELIVERY, tip: true })
      await expect(page.getByText('Driver Tips')).toBeVisible()
      await expect(page.getByText('Discount coupon')).toBeVisible()
      await expect(place(page)).toHaveCount(1)
      await page.locator('button:has-text("15%")').click()
      await expect.poll(() => ctx.writes.length).toBe(2)
      expect(ctx.writes.map(({ body }) => [body.business_id, body.driver_tip_rate])).toEqual([[8401, 15], [8501, 15]])
      await app.check(`${template} delivery`, { header: false, autocomplete: false })
      const size = await noOverflow(page)
      expect(size.scroll, 'the page scrolls horizontally').toBeLessThanOrEqual(size.width)
      const list = await targets(page)
      // the measure of the coarse pointer (a phone): 44px; a desktop pointer is held to 24px (WCAG 2.2 AA)
      // the lines of the cart (the store name, Edit) are the legacy Cart, the same in the three designs and in the
      // multi-checkout of before: on a desktop they are reported, not held (the 44px of a phone holds for everything)
      if (!isPhone(testInfo)) {
        testInfo.annotations.push({ type: 'legacy cart targets below 24px', description: small(list.filter(({ inCart }) => inCart), 24).join(', ') })
      }
      expect(small(isPhone(testInfo) ? list : list.filter(({ inCart }) => !inCart), isPhone(testInfo) ? 44 : 24), 'targets below the minimum').toEqual([])
      await seal(app, ctx, testInfo, ['POST carts/change_driver_tip', 'POST carts/change_driver_tip'])
    })

    test('a guest: continue as guest, details with an order of fields, missing details stop the order, saved details place it', async ({ app, page }, testInfo) => {
      const ctx = await open({ app, page }, { template, authenticated: true, guest: true })
      await expect(page.getByRole('button', { name: 'Continue as guest' })).toBeVisible()
      await expect(place(page)).toBeDisabled()
      await startGuestForm(page)
      await cash(page).click()
      await expect(place(page)).toBeEnabled()

      // nothing typed: the order does not go; the details open in a dialog that fits the screen, with the four fields
      await place(page).click()
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible()
      await expect(dialog.locator('input[name=name]')).toBeVisible()
      await app.check(`${template} guest dialog`, { header: false, autocomplete: false })
      expect(app.requestLog.matched.filter(({ method }) => method !== 'GET')).toEqual([])
      expect(ctx.writes).toEqual([])
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)

      await fillGuest(page)
      await page.locator('button', { hasText: /^Continue$/ }).click()
      await expect.poll(() => ctx.writes.length).toBe(1)
      expect(ctx.writes[0].body).toMatchObject({ name: 'Ana', lastname: 'Gomez Ruiz', cellphone: '2025550123', email: 'ana@example.com' })
      await expect(page.locator('[data-doc-section=multi-checkout-details]')).toContainText('Ana Gomez Ruiz')
      await place(page).click()
      await expect.poll(() => app.requestLog.matched.filter(({ method }) => method === 'POST').length).toBe(1)
      expect(app.requestLog.matched.find(({ method }) => method === 'POST').body).toEqual({ amount: 21, paymethod_id: 1, user_id: 9201 })
      await seal(app, ctx, testInfo, ['POST users/9201', `POST cart_groups/${GROUP}/place`])
    })

    test('the guest form asks name, last name, phone and last the email', async ({ app, page }, testInfo) => {
      // implementation notes decision: guest data in the order name, last name, phone, email, in every design
      const ctx = await open({ app, page }, { template, guest: true })
      await startGuestForm(page)
      const names = await page.locator('[data-doc-section=multi-checkout-details] input:visible').evaluateAll((els) => els.map((el) => el.name).filter((name) => ['name', 'lastname', 'telefono', 'email'].includes(name)))
      expect(names).toEqual(['name', 'lastname', 'telefono', 'email'])
      await seal(app, ctx, testInfo, [])
    })
  })
}

test.describe('multi-checkout · single_page', () => {
  test('a block per store with its logo, name, type and time, its dishes and its subtotal', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page' })
    const blocks = page.locator('[data-doc-section=multi-checkout-business-cart]')
    const expected = [
      ['Synthetic North Kitchen', 'Synthetic North Bowl', 'USD 12.00'],
      ['Fixture South Kitchen', 'Fixture South Wrap', 'USD 9.00']
    ]
    for (const [index, [name, dish, subtotal]] of expected.entries()) {
      const block = blocks.nth(index)
      const header = block.locator('[data-doc-section=multi-checkout-business-header]')
      await expect(header).toContainText(name)
      await expect(header).toContainText('Pickup · ASAP')
      const logo = header.locator('img')
      await expect(logo).toHaveCount(1)
      expect(await logo.evaluate((img) => img.complete && img.naturalWidth > 0), 'the store logo did not load').toBe(true)
      await expect(block).toContainText(dish)
      await expect(block.locator('[data-doc-section=cart-summary]')).toContainText(subtotal)
    }
    await expect(page.locator('[data-doc-section=multi-checkout-business-header]')).toHaveCount(2)
    await seal(app, ctx, testInfo, [])
  })

  test('each store block shows its dishes and its subtotal without opening anything', async ({ app, page }, testInfo) => {
    // the block of a store reads logo, name, "type · time", its dishes and its subtotal: the Cart inside
    // starts open in this design.
    const ctx = await open({ app, page }, { template: 'single_page' })
    const blocks = page.locator('[data-doc-section=multi-checkout-business-cart]')
    for (const index of [0, 1]) await expect(blocks.nth(index).locator('[data-doc-control=business-cart-accordion]')).toHaveAttribute('data-doc-state', 'expanded')
    await seal(app, ctx, testInfo, [])
  })

  test('each store block names the store once', async ({ app, page }, testInfo) => {
    // the strip of the block (logo, name, type and time) names the store; the Cart header inside does not
    const ctx = await open({ app, page }, { template: 'single_page' })
    const blocks = page.locator('[data-doc-section=multi-checkout-business-cart]')
    for (const [index, name] of ['Synthetic North Kitchen', 'Fixture South Kitchen'].entries()) {
      await expect(blocks.nth(index).getByText(name, { exact: true }).filter({ visible: true })).toHaveCount(1)
    }
    await seal(app, ctx, testInfo, [])
  })

  test('a delivery reads Delivery in every store block, and the card says the driver will ask for the name', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', type: DELIVERY })
    const headers = page.locator('[data-doc-section=multi-checkout-business-header]')
    await expect(headers).toHaveCount(2)
    await expect(headers.nth(0)).toContainText('Delivery · ASAP')
    await expect(headers.nth(1)).toContainText('Delivery · ASAP')
    await expect(page.locator('[data-doc-section=checkout-will-ask-for]')).toContainText(/ask for/i)
    await seal(app, ctx, testInfo, [])
  })

  test('one time for the whole order: one row, one Change, the same time in every store block', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', moment: MOMENT })
    await expect(page.locator('[data-doc-section=checkout-time]')).toHaveCount(1)
    await expect(page.locator('[data-doc-control=checkout-time-change]')).toHaveCount(1)
    const row = await page.locator('[data-doc-section=checkout-time] .time-text').innerText()
    expect(row).not.toMatch(/ASAP/)
    expect(row).toMatch(/\d{1,2}:\d{2}/)
    const headers = page.locator('[data-doc-section=multi-checkout-business-header]')
    for (const index of [0, 1]) await expect(headers.nth(index)).toContainText(`Pickup · ${row}`)
    await seal(app, ctx, testInfo, [])
  })

  test('Change opens the time dialog inside the screen, it closes with Escape, the focus goes back to Change, no write', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page' })
    const change = page.locator('[data-doc-control=checkout-time-change]')
    await change.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Pickup time')
    await app.check('single_page time dialog', { header: false, autocomplete: false })
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(change).toBeFocused()
    await seal(app, ctx, testInfo, [])
  })

  test('the payment is asked once, after the details, and the button after the payment', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page' })
    await expect(page.locator('[data-doc-section=multi-checkout-payment]')).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Payment Methods' })).toHaveCount(1)
    const top = (selector) => page.locator(selector).first().evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    const time = await top('[data-doc-section=checkout-time]')
    const will = await top('[data-doc-section=checkout-will-ask-for]')
    const payment = await top('[data-doc-section=multi-checkout-payment]')
    const summary = await top('[data-doc-section=multi-checkout-order-summary]')
    expect(time).toBeLessThan(will)
    expect(will).toBeLessThan(payment)
    // the payment is in the details column; the order (the stores, the total, the button) follows it
    if (!isPhone(testInfo)) expect(await top('[data-doc-section=multi-checkout-review-and-submit]')).toBeGreaterThanOrEqual(0)
    else expect(payment).toBeLessThan(summary)
    await seal(app, ctx, testInfo, [])
  })

  test('the button with the total is always in view: a bar fixed at the bottom of a phone, in the order column on a desktop', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', type: DELIVERY, tip: true })
    const button = place(page)
    const inView = () => button.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth
    })
    await expect(button).toHaveText(/Place Order · USD 21\.00/)
    expect(await inView(), 'the button is out of view at the top').toBe(true)
    if (!isPhone(testInfo)) {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      expect(await inView(), 'the button is out of view at the bottom').toBe(true)
      const sticky = await button.evaluate((el) => { let node = el; while (node) { if (['sticky', 'fixed'].includes(getComputedStyle(node).position)) return true; node = node.parentElement } return false })
      testInfo.annotations.push({ type: 'desktop button', description: sticky ? 'sticky or fixed' : 'in the flow of the order column (not sticky)' })
    }
    if (isPhone(testInfo)) {
      const bar = await button.evaluate((el) => {
        let node = el
        while (node && getComputedStyle(node).position !== 'fixed') node = node.parentElement
        if (!node) return null
        const rect = node.getBoundingClientRect()
        const navEl = document.querySelector('[data-doc-section=mobile-bottom-navigation]')
        const nav = navEl?.getBoundingClientRect()
        return { top: rect.top, bottom: rect.bottom, height: rect.height, navTop: nav && nav.height > 0 ? nav.top : null, nav: nav && { top: nav.top, height: nav.height, position: getComputedStyle(navEl).position, display: getComputedStyle(navEl).display } }
      })
      expect(bar, 'the button is not in a fixed bar').not.toBeNull()
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      expect(await inView(), 'the button is out of view at the bottom').toBe(true)
      // the page keeps room for the bar: what comes last is not under it
      const last = await page.locator('[data-doc-section=multi-checkout-review-and-submit]').evaluate((el) => el.getBoundingClientRect().bottom)
      const barTop = await button.evaluate((el) => {
        let node = el
        while (node && getComputedStyle(node).position !== 'fixed') node = node.parentElement
        return node.getBoundingClientRect().top
      })
      expect(last, 'the end of the order is under the bar').toBeLessThanOrEqual(barTop + 1)
      if (bar.navTop !== null) expect(bar.bottom, `the bar overlaps the bottom navigation ${JSON.stringify(bar)}`).toBeLessThanOrEqual(bar.navTop + 1)
    }
    await seal(app, ctx, testInfo, [])
  })

  test('who the order is for is read as it is typed, with the phone as the store sees it', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', guest: true })
    await expect(page.locator('[data-doc-section=checkout-will-ask-for]')).toHaveCount(0)
    await startGuestForm(page)
    const card = page.locator('[data-doc-section=checkout-will-ask-for]')
    await expect(card).toBeVisible()
    await expect(card).toContainText('Your name will appear here')
    await page.locator('input[name=name]').fill('Ana')
    await expect(card).toContainText('Ana')
    await page.locator('input[name=lastname]').fill('Gomez Ruiz')
    await expect(card).toContainText('Ana Gomez Ruiz')
    await page.locator('input[name=telefono]').fill('2025550123')
    await expect(card).toContainText('+1 202 555 0123')
    await page.locator('input[name=lastname]').fill('')
    await expect(card).not.toContainText('Gomez')
    await seal(app, ctx, testInfo, [])
  })

  test('a logged-in customer reads his name in the card, and a pickup tip follows the store setting', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', tip: true, tipAtPickup: false })
    await expect(page.locator('[data-doc-section=checkout-will-ask-for]')).toContainText('Synthetic Product Customer')
    // today a pickup shows the tip only when driver_tip_allowed_at_pickup is on; the page keeps that rule
    await expect(page.getByText('Driver Tips')).toHaveCount(0)
    await expect(page.getByText('Discount coupon')).toBeVisible()
    await seal(app, ctx, testInfo, [])
  })

  test('a pickup tip is offered when the store allows it', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, { template: 'single_page', tip: true, tipAtPickup: true })
    await expect(page.getByText('Driver Tips')).toBeVisible()
    await seal(app, ctx, testInfo, [])
  })
})

test.describe('multi-checkout · classic and steps are the multi-checkout of before', () => {
  const pieces = ['multi-checkout-business-header', 'checkout-will-ask-for', 'checkout-time']
  const structure = async (page) => ({
    sections: await sectionOrder(page),
    text: (await page.locator('[data-doc-section=multi-checkout]').innerText()).replace(/\s+/g, ' ')
  })

  test('with no template, with classic and with steps the page has none of the one page pieces and the same content', async ({ app, page }, testInfo) => {
    const ctx = await open({ app, page }, {})
    const seen = { default: await structure(page) }
    for (const template of ['classic', 'steps']) {
      await page.goto(`${ROUTE}?checkout_template=${template}`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('[data-doc-section=multi-checkout-business-cart]')).toHaveCount(2)
      await expect(page.locator('[data-doc-section=multi-checkout-payment]')).toBeVisible()
      seen[template] = await structure(page)
    }
    for (const piece of pieces) await expect(page.locator(`[data-doc-section=${piece}]`)).toHaveCount(0)
    expect(seen.classic).toEqual(seen.default)
    expect(seen.steps).toEqual(seen.default)
    // what the multi-checkout of before had (4e23b66c): the same sections, in this order, and "Place Order" with the amount
    expect(seen.default.sections.filter((name) => !name.startsWith('checkout-')).slice(0, 5)).toEqual([
      'multi-checkout', 'multi-checkout-details', 'multi-checkout-payment', 'multi-checkout-review-and-submit', 'multi-checkout-order-summary'
    ])
    expect(seen.default.text).toContain('Place Order · USD 21.00')
    await seal(app, ctx, testInfo, [])
  })
})

test.describe('multi-checkout · screenshots of the three designs', () => {
  for (const template of TEMPLATES) {
    test(`${template}`, async ({ app, page }, testInfo) => {
      const ctx = await open({ app, page }, { template, type: DELIVERY, tip: true })
      await cash(page).click()
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/multi-${template}-${testInfo.project.name}.png`, fullPage: true })
      await seal(app, ctx, testInfo, [])
    })
  }
})
