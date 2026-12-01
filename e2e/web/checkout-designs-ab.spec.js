import { expect, test } from '../lib/fixtures.js'
import { syntheticCart } from '../lib/flows.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes (BT1): the checkout in its two first designs, A `classic` (two steps: "Your details", then "Payment")
// and B `single_page` (when / who / how to pay as blocks of one sheet), forced in DEV by `?checkout_template=`. Each
// case runs in both designs, at 390 and 1440 (the projects of playwright.web.config.js).
//
// Safety. The whole API is the docs fixture (`complete-checkout`) plus the routes this spec adds to it for the writes
// it simulates (the guest save, the tip, the coupon, the order). The fixture's network guard answers every other
// request with a 418 and records it, and the fixture of e2e/lib/fixtures.js fails the test if any write went
// unanswered by a mock. On top of that `guardNetwork` aborts Stripe and every host that is not the dev server or a
// fixture host, and records each write the page tried, so each test can say which writes the page made and that none
// of them was a surprise. Nothing here reaches a real host: no order, no charge, no card (cash is the only method).
const CART = 'synthetic-cart-checkout'
const API = '^/v400/en/docsmarket'
const ORDER_OPTIONS = `${API}/order_options(?:\\?.*)?$`
const VALIDATION = `${API}/validation_field_order_types(?:\\?.*)?$`
const CHANGE_PAYMETHOD = `${API}/carts/change_paymethod$`
const PLACE = `${API}/carts/${CART}/place$`
const GUEST_SAVE = `${API}/users/9201$`
const DRIVER_TIP = `${API}/carts/change_driver_tip$`
const APPLY_COUPON = `${API}/carts/apply_coupon$`
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR

const DESIGNS = [
  { key: 'classic', label: 'A classic', toPayment: true },
  { key: 'single_page', label: 'B single_page', toPayment: false }
]

const business = (extra = {}) => ({
  id: 8301,
  slug: 'synthetic-market',
  name: 'Synthetic Market Kitchen',
  address: '200 Synthetic Checkout Avenue',
  location: { lat: 30.2672, lng: -97.7431 },
  vertical: 'food',
  tax_type: 2,
  pickup_time: '00:15',
  configs: [],
  ...extra
})

const cartOf = (type, extra = {}) => ({ ...syntheticCart(), uuid: CART, type, valid_preorder: true, paymethod_id: null, paymethod_data: {}, business: business(), ...extra })

// What a scenario changes in the `complete-checkout` fixture. `guest`: a guest with nothing saved whose store asks for
// name, last name, phone and email. `closed`: the store is closed now (a time must be chosen). `preorder`: the cart's
// schedule is not valid (the same demand). `tip`: the store offers a tip (`pickupTip`: also at pickup, the store's
// `driver_tip_allowed_at_pickup`). `coupon`: the store takes coupons.
const scenario = ({ type = 2, guest = false, closed = false, preorder = false, tip = false, pickupTip = false, coupon = false, tipRequired = false } = {}) => (fixture) => {
  const route = (method, pattern) => fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)
  // a closed store's cart says nothing of its schedule (a cart that says it is valid is never missing a time)
  const schedule = closed ? undefined : !preorder
  // closed as the cart says it (valid_schedule false, what the page reads: the business' own `open` is not fetched there)
  const cart = cartOf(type, { valid_preorder: schedule, ...(closed ? { valid_schedule: false } : {}) })
  route('GET', ORDER_OPTIONS).response.result = { user_id: 9201, type, moment: null, address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } }, carts: [cart] }
  route('GET', `${API}/business/8301(?:\\?.*)?$`).response.result = {
    id: 8301,
    slug: 'synthetic-market',
    name: 'Synthetic Market Kitchen',
    address: '200 Synthetic Checkout Avenue',
    paymethods: [{ paymethod_id: 1, sandbox: true, data: {}, paymethod: { id: 1, name: 'Cash', gateway: 'cash', enabled: true } }],
    configs: [],
    schedule: [],
    today: null,
    vertical: 'food',
    ...(closed ? { open: false } : {})
  }
  // choosing cash: the API answers with the cart and its method
  route('POST', CHANGE_PAYMETHOD).response.result = cartOf(type, { valid_preorder: schedule, paymethod_id: 1, paymethod_data: { success_url: `${APP_ORIGIN}/checkout/${CART}`, cancel_url: `${APP_ORIGIN}/checkout/${CART}` } })

  const field = (id, code, name, required) => ({ id, order_type_id: type, enabled: true, required, required_with_guest: required, validation_field: { id, code, name, type: 'text', enabled: true, required } })
  const fields = []
  if (guest) fields.push(field(1, 'name', 'Name', true), field(2, 'lastname', 'Last name', true), field(3, 'email', 'Email', true), field(4, 'mobile_phone', 'Mobile phone', true))
  if (tip) fields.push(field(5, 'driver_tip', 'Driver tip', tipRequired))
  if (coupon) fields.push(field(6, 'coupon', 'Coupon', false))
  route('GET', VALIDATION).response.result = fields
  fixture.firstLoad.validation_fields = coupon ? [{ id: 91, code: 'coupon', validate: 'checkout', enabled: true, required: false }] : []
  if (tip) {
    Object.assign(fixture.firstLoad.configs, {
      driver_tip_enabled: { key: 'driver_tip_enabled', value: '1' },
      driver_tip_options: { key: 'driver_tip_options', value: '[0,10,15,20]' },
      driver_tip_type: { key: 'driver_tip_type', value: '2' },
      driver_tip_allowed_at_pickup: { key: 'driver_tip_allowed_at_pickup', value: pickupTip ? '1' : '0' }
    })
  }
  if (guest) Object.assign(fixture.authSession.user, { guest_id: 4242, name: '', lastname: '', email: '', cellphone: '' })

  // the writes this spec simulates, answered by the fixture's own guard (and so counted in app.requestLog.matched)
  const simulate = (method, pattern, ...responses) => fixture.routes.unshift({ method, pattern, responseSequence: responses.map((result) => ({ error: false, result })), assert: { minCount: 0, maxCount: 3 } })
  simulate('POST', GUEST_SAVE, { id: 9201, guest_id: 4242, name: 'Ana', lastname: 'Gomez', email: 'ana@example.com', cellphone: '2025550199', country_phone_code: '1', enabled: true, email_verified: true, phone_verified: true })
  // 10 % of the 19 the order costs, then back to nothing
  simulate('POST', DRIVER_TIP, cartOf(type, { driver_tip: 1.9, driver_tip_rate: 10, total: 20.9, balance: 20.9 }), cartOf(type, { driver_tip: 0, driver_tip_rate: 0 }))
  // a coupon takes 5 off
  simulate('POST', APPLY_COUPON, cartOf(type, { coupon: 'SAVE5', discount: 7, subtotal_with_discount: 14, total: 14, balance: 14 }))
}

const WRITES_THE_SPEC_SIMULATES = [GUEST_SAVE, DRIVER_TIP, APPLY_COUPON, CHANGE_PAYMETHOD, PLACE]
const KNOWN_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.onesignal.com', 'www.google-analytics.com', 'purecatamphetamine.github.io', new URL(APP_ORIGIN).host])

// Belt and braces on top of the fixture's guard (it falls back to the fixture's guard, which mocks or blocks): Stripe
// and any host that is not the dev server, a fixture host or a known third party get aborted, and every write the
// page tries is recorded. Registered after the fixture's guard, it answers first.
const guardNetwork = async (page) => {
  const log = { writes: [], aborted: [] }
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    // a blob: URL is the page's own memory (WebKit lists it as a request), never a host
    const known = url.protocol === 'blob:' || KNOWN_HOSTS.has(url.host) || url.host.endsWith('.docs.invalid')
    if (/(^|\.)stripe\.com$/.test(url.hostname) || !known) {
      log.aborted.push(`${request.method()} ${url.host}${url.pathname}`)
      return route.abort('blockedbyclient')
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) log.writes.push(`${request.method()} ${url.pathname}`)
    return route.fallback()
  })
  return log
}

const open = async ({ app, page }, design, options) => {
  await app.open('complete-checkout', `/checkout/${CART}?checkout_template=${design.key}`, { authenticated: true, mutate: scenario(options), clock: false })
  // registered after the fixture's guard, so it sees what the guard lets through; the page only writes when a person acts
  const net = await guardNetwork(page)
  await expect(page.locator('[data-doc-control=checkout-place-order]:visible').first()).toBeVisible({ timeout: 30_000 })
  return net
}

const matched = (app, pattern) => app.requestLog.matched.filter(({ method, pattern: p }) => method !== 'GET' && p === pattern)
const writesOf = (app) => app.requestLog.matched.filter(({ method }) => method !== 'GET')
const placeOrder = (page) => page.locator('[data-doc-control=checkout-place-order]:visible')

// The page's writes were exactly the simulated ones, none unmocked, nothing aborted. Returns the count by kind.
const expectOnlySimulatedWrites = async (app, net, testInfo) => {
  const unexpected = writesOf(app).filter(({ pattern }) => !WRITES_THE_SPEC_SIMULATES.includes(pattern))
  expect(unexpected.map(({ method, url }) => `${method} ${url}`), 'a write the spec does not simulate').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write with no mock').toEqual([])
  expect(net.aborted, 'a request to a host that is not the dev server or a fixture').toEqual([])
  expect(net.writes.length, 'writes seen by the page guard = writes answered by a mock').toBe(writesOf(app).length)
  const counts = {}
  for (const { method, pattern } of writesOf(app)) {
    const kind = pattern.replace(API, '')
    counts[`${method} ${kind}`] = (counts[`${method} ${kind}`] ?? 0) + 1
  }
  testInfo.annotations.push({ type: 'writes', description: JSON.stringify(counts) })
  return counts
}

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────

const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, width } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), width: window.innerWidth }))
  expect(scroll, `${where}: the page scrolls horizontally`).toBeLessThanOrEqual(width)
}

// Interactive controls of the checkout that are smaller than 44x44 once their touch area (a ::before / ::after that
// extends the control, as `Button` does) is counted. The floor is for a coarse pointer (the design system gives the
// bigger area only there: a phone, project w390); with a mouse (w1440) nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const root = document.querySelector('[data-doc-section=checkout]')
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const el of root?.querySelectorAll('button, a[href], input, select, textarea, [role=radio], [role=checkbox], [role=button]') ?? []) {
    if (el.getAttribute('aria-hidden') === 'true' || el.type === 'hidden' || !visible(el)) continue
    // a field keeps its painted height and reserves its 44 px in the wrapper around it
    const box = el.tagName === 'INPUT' ? el.closest('[data-slot=input-touch], [data-slot=input-group]') : null
    const r = (box && getComputedStyle(box).display !== 'contents' ? box : el).getBoundingClientRect()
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

// ── the cases ───────────────────────────────────────────────────────────────────────────────────────────────────

const fill = async (page, { name, lastname, phone, email }) => {
  if (name != null) await page.locator('input[name=name]').pressSequentially(name)
  if (lastname != null) await page.locator('input[name=lastname]').pressSequentially(lastname)
  if (phone != null) await page.locator('input[name=telefono]').pressSequentially(phone)
  if (email != null) await page.locator('input[name=email]').pressSequentially(email)
}

const describedBy = async (page, name) => {
  const input = page.locator(`input[name=${name}]`)
  return input.evaluate((el) => (el.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' | '))
}

for (const design of DESIGNS) {
  test.describe(`${design.label}`, () => {
    test('guest delivery: amount on the button, what is missing named and focused, live card, payment, one order', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 1, guest: true })
      const width = page.viewportSize().width
      const button = placeOrder(page)

      await test.step('on arrival the button carries the amount', async () => {
        await expect(button).toHaveCount(1)
        await expect(button).toHaveText(design.toPayment ? /^Continue to payment · .*19\.00$/ : /^Place Order · .*19\.00$/)
        await expectNoHorizontalScroll(page, 'arrival')
      })

      await test.step('payment: A is locked until the details are done, B is open from the start', async () => {
        const cash = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=cash]:visible')
        if (design.toPayment) {
          const locked = page.locator('[data-doc-section=checkout-payment-locked]')
          await expect(locked).toContainText('Opens when you complete your details')
          await expect(locked).toContainText(/Still needed:.*your details/)
          await expect(cash).toHaveCount(0)
        } else {
          await expect(page.locator('[data-doc-section=checkout-payment-locked]')).toHaveCount(0)
          await expect(cash).toBeVisible()
        }
      })

      await test.step('with everything empty, pressing names what is missing and focuses the first field', async () => {
        await button.click()
        await expect(page.locator('input[name=name]')).toBeFocused()
        await expect(page.getByText('Name is required', { exact: true })).toBeVisible()
        await expect(page.getByText('Last name is required', { exact: true })).toBeVisible()
        // the line that names what is missing (under the button)
        await expect(page.getByText(/Still needed:.*your details/).first()).toBeVisible()
        expect(await describedBy(page, 'name')).toMatch(/required/i)
        // nothing was sent: no save, no order
        expect(writesOf(app).filter(({ pattern }) => [GUEST_SAVE, PLACE].includes(pattern))).toEqual([])
      })

      await test.step('"ana@" and leaving the field: the notice is under the field', async () => {
        await page.locator('input[name=email]').pressSequentially('ana@')
        await page.locator('input[name=email]').blur()
        await expect.poll(() => describedBy(page, 'email')).toMatch(/\S/)
        expect(await describedBy(page, 'email')).toMatch(/email/i)
      })

      await test.step('typing fills the "They will ask for" card as it goes', async () => {
        await page.locator('input[name=email]').fill('')
        const card = page.locator('[data-doc-section=checkout-will-ask-for]')
        await expect(card).toBeVisible()
        await expect(card).toContainText('The driver will ask for')
        await page.locator('input[name=name]').pressSequentially('An')
        await expect(card).toContainText('An')
        await expect(card).not.toContainText('Your name will appear here')
        await page.locator('input[name=name]').pressSequentially('a')
        await fill(page, { lastname: 'Gomez' })
        await expect(card.locator('.ask-name')).toHaveText('Ana Gomez')
        await fill(page, { phone: '2025550199' })
        await expect(card.locator('.ask-phone')).toHaveText('+1 202 555 0199')
        await fill(page, { email: 'ana@example.com' })
        await page.locator('input[name=email]').blur()
        await expect(card.locator('.ask-name')).toHaveText('Ana Gomez')
        await expect(page.getByText('Name is required', { exact: true })).toHaveCount(0)
        await expectNoHorizontalScroll(page, 'details filled')
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/bt1-${design.key}-guest-filled-${width}.png`, fullPage: true })
      })

      if (design.toPayment) {
        await test.step('A: Continue saves the guest once and opens the payment', async () => {
          await expect(page.locator('[data-doc-section=checkout-payment-locked]')).toContainText('Opens when you complete your details')
          await button.click()
          await expect.poll(() => matched(app, GUEST_SAVE).length).toBe(1)
          const cash = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=cash]:visible')
          await expect(cash).toBeVisible({ timeout: 15_000 })
          await expect(page.locator('[data-doc-section=checkout-payment-locked]')).toHaveCount(0)
          await cash.click()
          await expect(cash).toHaveAttribute('aria-pressed', 'true')
          await expect(button).toHaveText(/^Place Order · .*19\.00$/)
          expect(matched(app, PLACE)).toHaveLength(0)
          await button.click()
        })
      } else {
        await test.step('B: choose cash, Place Order saves the guest and then places ONE order', async () => {
          const cash = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=cash]:visible')
          await cash.click()
          await expect(cash).toHaveAttribute('aria-pressed', 'true')
          await expect(button).toHaveText(/^Place Order · .*19\.00$/)
          expect(matched(app, GUEST_SAVE)).toHaveLength(0)
          await button.click()
        })
      }

      await test.step('exactly one simulated order, after the one guest save', async () => {
        await expect.poll(() => matched(app, PLACE).length).toBe(1)
        // a second order must not come, however long we wait
        await page.waitForTimeout(1500)
        expect(matched(app, PLACE)).toHaveLength(1)
        expect(matched(app, GUEST_SAVE)).toHaveLength(1)
        const order = writesOf(app).map(({ pattern }) => pattern)
        expect(order.indexOf(GUEST_SAVE), 'the guest is saved before the order').toBeLessThan(order.indexOf(PLACE))
        const body = matched(app, PLACE)[0].body
        expect(body.paymethod_id).toBe(1)
        // (the payment data the cart carries is the fixture's to say: a static answer to change_paymethod)
        expect(typeof body.paymethod_data).toBe('string')
        expect(matched(app, GUEST_SAVE)[0].body).toMatchObject({ name: 'Ana', lastname: 'Gomez', email: 'ana@example.com', cellphone: '2025550199' })
      })

      const counts = await expectOnlySimulatedWrites(app, net, testInfo)
      expect(counts['POST /users/9201$']).toBe(1)
      expect(await smallTargets(page), 'controls under 44x44').toEqual([])
    })

    test('every interactive control of the page is at least 44x44 (guest, details open, payment open)', async ({ app, page }, testInfo) => {
      test.skip(page.viewportSize().width > 430, 'the 44 px touch floor is for a coarse pointer (the phone project)')
      const net = await open({ app, page }, design, { type: 1, guest: true, tip: true })
      if (!design.toPayment) await expect(page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=cash]:visible')).toBeVisible()
      expect(await smallTargets(page), 'controls under 44x44').toEqual([])
      await expectOnlySimulatedWrites(app, net, testInfo)
    })

    // the tip: chosen and left at 0 again, the amount on the button following it
    const tipCycle = async ({ app, page }) => {
      const button = placeOrder(page)
      const tips = page.locator('[data-doc-section=checkout-driver-tips]')
      await expect(tips).toBeVisible()
      await expect(button).toHaveText(/·\s.*19\.00$/)
      await tips.getByRole('radio', { name: '10%', exact: true }).click()
      await expect(tips.getByRole('radio', { name: '10%', exact: true })).toHaveAttribute('aria-checked', 'true')
      await expect(button).toHaveText(/·\s.*20\.90$/)
      await tips.getByRole('radio', { name: '0%', exact: true }).click()
      await expect(tips.getByRole('radio', { name: '0%', exact: true })).toHaveAttribute('aria-checked', 'true')
      await expect(button).toHaveText(/·\s.*19\.00$/)
      expect(matched(app, DRIVER_TIP)).toHaveLength(2)
      expect(matched(app, DRIVER_TIP).map(({ body }) => body.driver_tip_rate)).toEqual([10, 0])
      expect(matched(app, PLACE)).toHaveLength(0)
    }

    test('tip at delivery with an account: choose 10 %, leave it at 0, the amount follows', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 1, tip: true })
      await tipCycle({ app, page })
      await expectNoHorizontalScroll(page, 'tip')
      await expectOnlySimulatedWrites(app, net, testInfo)
      expect(await smallTargets(page), 'controls under 44x44').toEqual([])
    })

    test('tip at pickup with an account: offered only when the store allows it (driver_tip_allowed_at_pickup)', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 2, tip: true, pickupTip: true })
      await tipCycle({ app, page })
      await expectOnlySimulatedWrites(app, net, testInfo)
      testInfo.annotations.push({ type: 'pickup tip', description: 'allowed by the store config: the tip is offered at pickup in this design' })
    })

    test('tip at pickup, the store does not allow it: no tip section, no tip write', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 2, tip: true, pickupTip: false })
      await expect(page.locator('[data-doc-section=checkout-driver-tips]')).toHaveCount(0)
      await expect(page.getByText('Driver Tips', { exact: true })).toHaveCount(0)
      await expect(placeOrder(page)).toHaveText(/^Place Order · .*19\.00$/)
      expect(matched(app, DRIVER_TIP)).toHaveLength(0)
      await expectOnlySimulatedWrites(app, net, testInfo)
      testInfo.annotations.push({ type: 'pickup tip', description: 'not allowed by the store config: nothing offered (the design does not invent it)' })
    })

    test('pickup with an account: one time card with Change, also at pickup', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 2 })
      const time = page.locator('[data-doc-section=checkout-time]')
      await expect(time).toHaveCount(1)
      await expect(time).toContainText('ASAP')
      const change = time.locator('[data-doc-control=checkout-time-change]')
      await expect(change).toHaveText('Change')
      await expect(page.locator('[data-doc-section=checkout-context]').or(page.locator('[data-doc-section=checkout-block-when]')).first()).toContainText('Pickup at Synthetic Market Kitchen')
      await expect(placeOrder(page)).toHaveText(/^Place Order · .*19\.00$/)
      await change.click()
      const dialog = page.getByRole('dialog')
      await expect(dialog.first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expectNoHorizontalScroll(page, 'pickup')
      await expectOnlySimulatedWrites(app, net, testInfo)
      expect(await smallTargets(page), 'controls under 44x44').toEqual([])
    })

    for (const [name, options, note] of [
      ['store closed', { type: 2, closed: true }, 'The store is closed now. Choose when you want your order.'],
      ['preorder window not valid', { type: 2, preorder: true }, null]
    ]) {
      test(`${name}: the time is required, "a time" is what is missing, the button leads to it`, async ({ app, page }, testInfo) => {
        const net = await open({ app, page }, design, options)
        const time = page.locator('[data-doc-section=checkout-time]')
        await expect(time).toContainText('No time chosen')
        if (note) await expect(time).toContainText(note)
        const choose = time.locator('[data-doc-control=checkout-time-change]')
        await expect(choose).toHaveText('Choose a time')
        await expect(page.getByText(/Still needed:.*a time/).first()).toBeVisible()
        if (!design.toPayment) await expect(page.locator('[data-doc-section=checkout-block-when]')).toContainText('Missing')
        await placeOrder(page).click()
        await expect(choose).toBeFocused()
        await page.waitForTimeout(500)
        expect(matched(app, PLACE), 'no order without a time').toHaveLength(0)
        await choose.click()
        await expect(page.getByRole('dialog').first()).toBeVisible()
        await page.keyboard.press('Escape')
        await expectNoHorizontalScroll(page, name)
        await expectOnlySimulatedWrites(app, net, testInfo)
        expect(await smallTargets(page), 'controls under 44x44').toEqual([])
      })
    }

    test('coupon: apply a simulated one, the total on the button changes', async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, design, { type: 1, coupon: true })
      const button = placeOrder(page)
      await expect(button).toHaveText(/·\s.*19\.00$/)
      await page.getByRole('button', { name: /Offers and coupons/ }).click()
      await page.getByRole('textbox', { name: 'Discount coupon' }).fill('SAVE5')
      await page.getByRole('button', { name: 'Apply', exact: true }).click()
      await expect(button).toHaveText(/·\s.*14\.00$/)
      expect(matched(app, APPLY_COUPON)).toHaveLength(1)
      expect(matched(app, APPLY_COUPON)[0].body.coupon).toBe('SAVE5')
      expect(matched(app, PLACE)).toHaveLength(0)
      await expectNoHorizontalScroll(page, 'coupon')
      await expectOnlySimulatedWrites(app, net, testInfo)
    })
  })
}

test.describe('A classic on a phone: the order folds at the top with its total', () => {
  test('summary toggle above the details, with the total; it opens and closes', async ({ app, page }, testInfo) => {
    test.skip(page.viewportSize().width > 430, 'the folded summary is the phone layout')
    const net = await open({ app, page }, DESIGNS[0], { type: 1, guest: true })
    const toggle = page.locator('[data-doc-section=checkout-summary-toggle]')
    await expect(toggle).toBeVisible()
    await expect(toggle).toContainText('Your order · 3 items')
    await expect(toggle).toContainText('19.00')
    const head = toggle.getByRole('button')
    await expect(head).toHaveAttribute('aria-expanded', 'false')
    // above the details form
    const above = await page.evaluate(() => document.querySelector('[data-doc-section=checkout-summary-toggle]').getBoundingClientRect().bottom <= document.querySelector('input[name=name]').getBoundingClientRect().top)
    expect(above, 'the summary is above the details').toBe(true)
    await expect(toggle.getByText('Synthetic Custom Bowl')).toHaveCount(0)
    await head.click()
    await expect(head).toHaveAttribute('aria-expanded', 'true')
    await expect(toggle.getByText('Synthetic Custom Bowl')).toBeVisible()
    await head.click()
    await expect(head).toHaveAttribute('aria-expanded', 'false')
    await expect(toggle.getByText('Synthetic Custom Bowl')).toHaveCount(0)
    await expectNoHorizontalScroll(page, 'summary toggle')
    await expectOnlySimulatedWrites(app, net, testInfo)
  })

  test('the folded summary reads "Your order · 3 items" on one or two lines, not broken letter by letter', async ({ app, page }, testInfo) => {
    test.skip(page.viewportSize().width > 430, 'the folded summary is the phone layout')
    const net = await open({ app, page }, DESIGNS[0], { type: 1, guest: true })
    const label = page.locator('[data-doc-section=checkout-summary-toggle] .count')
    await expect(label).toBeVisible()
    const lines = await label.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))
    expect(lines, 'lines of the label').toBeLessThanOrEqual(2.5)
    await expectOnlySimulatedWrites(app, net, testInfo)
  })

  test('on a desktop there is no folded summary: the order is a column beside the details', async ({ app, page }, testInfo) => {
    test.skip(page.viewportSize().width <= 430, 'desktop layout')
    const net = await open({ app, page }, DESIGNS[0], { type: 1, guest: true })
    await expect(page.locator('[data-doc-section=checkout-summary-toggle]')).toHaveCount(0)
    await expect(page.locator('[data-doc-section=checkout-summary]')).toBeVisible()
    await expectOnlySimulatedWrites(app, net, testInfo)
  })
})

test.describe('B single_page on a phone: the button with its amount is always in view', () => {
  test('the bar is fixed at the bottom and shows the amount without scrolling', async ({ app, page }, testInfo) => {
    test.skip(page.viewportSize().width > 430, 'the fixed bar is the phone layout')
    const net = await open({ app, page }, DESIGNS[1], { type: 1, guest: true })
    const button = placeOrder(page)
    await expect(button).toHaveText(/^Place Order · .*19\.00$/)
    const fixed = await button.evaluate((el) => { for (let node = el; node; node = node.parentElement) if (getComputedStyle(node).position === 'fixed') return true; return false })
    expect(fixed, 'the button sits in a fixed bar').toBe(true)
    const box = await button.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(page.viewportSize().height)
    // (mobile WebKit has no mouse.wheel)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(300)
    const after = await button.boundingBox()
    expect(after.y + after.height, 'still in view after scrolling').toBeLessThanOrEqual(page.viewportSize().height)
    await expectOnlySimulatedWrites(app, net, testInfo)
  })
})
