import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { expect, test } from '@playwright/test'

const origin = process.env.DS_REVIEW_ORIGIN
test.skip(!origin, 'Requires the DS_REVIEW dev server and a store fixture')

const locale = { id: 999, code: 'ar', rtl: true }
const token = 'fixture-read-only-session'
const customer = {
  id: 9301,
  name: 'QA',
  lastname: 'Fixture',
  email: 'qa@example.invalid',
  cellphone: '2025550199',
  country_phone_code: '1',
  session_strategy: 'jwt_session',
  enabled: true,
  level: 3,
  session: { access_token: token }
}
const cash = { id: 1, name: 'Cash', gateway: 'cash', enabled: true }
const paymethods = [{ paymethod: cash, data: {}, sandbox: true }]
const checkoutMessages = {
  CHECKOUT: 'إتمام الطلب',
  CART: 'السلة',
  NO_PAYMENT_METHODS: 'لا توجد طرق الدفع!',
  ERROR_UNKNOWN: 'لقد حدث خطأ',
  CHECKOUT_TRY_AGAIN: 'حاول مرة أخرى'
}
const makeCart = (business) => ({
  uuid: 'fixture-cart',
  business_id: business.id,
  user_id: customer.id,
  status: 0,
  type: 2,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 1000,
  subtotal: 10,
  discount: 0,
  discount_type: 0,
  discount_rate: 0,
  delivery_price_with_discount: 0,
  driver_tip: 0,
  tax: 0,
  taxes: [],
  fees: [],
  offers: [],
  metafields: [],
  subtotal_with_discount: 10,
  total: 10,
  balance: 10,
  products: [{
    id: 9000,
    code: 'fixture-item',
    business_id: business.id,
    category_id: 1,
    name: 'Fixture meal',
    price: 10,
    total: 10,
    balance: 10,
    quantity: 1,
    stock: 20,
    inventoried: false,
    valid: true,
    valid_menu: true,
    valid_quantity: true,
    ingredients: {},
    options: {}
  }],
  business,
  customer
})

let business
test.beforeAll(async ({ request }) => {
  const review = process.env.VITE_DS_REVIEW_PROJECT ?? parseEnv(readFileSync('.env.local', 'utf8')).VITE_DS_REVIEW_PROJECT
  const config = JSON.parse(review)
  const api = config.api?.url ?? JSON.parse(readFileSync('src/config.json', 'utf8')).api.url
  const response = await request.get(`${api.replace(/\/$/, '')}/v400/en/${config.project}/business/cha_sha?version=v2&type=2&params=id,name,slug,timezone,tax_type`, { timeout: 10000 })
  expect(response.ok()).toBe(true)
  const { result } = await response.json()
  expect(result.id).toBeTruthy()
  business = { ...result, open: true, paymethods }
})

const seedCheckout = async (page, paymentScenario) => {
  const cart = makeCart(business)
  const businessWithoutMethods = { ...business }
  delete businessWithoutMethods.paymethods
  await page.addInitScript(({ locale, token, customer }) => {
    localStorage.setItem('language', JSON.stringify(locale))
    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(customer))
  }, { locale, token, customer })
  await page.routeWebSocket('**/*', socket => socket.close())
  await page.route('**/*', async (route) => {
    const request = route.request()
    const { pathname, searchParams } = new URL(request.url())
    if (request.method() !== 'GET') return route.abort()
    if (!/^\/v\d+\//.test(pathname)) return route.continue()

    const reply = (result) => route.fulfill({ json: { error: false, result }, headers: { 'access-control-allow-origin': '*' } })
    if (pathname.endsWith('/languages')) return reply([locale])
    if (pathname.endsWith('/translations')) return reply(checkoutMessages)
    if (pathname.endsWith('/order_options')) return reply({ user_id: customer.id, type: 2, carts: [cart] })
    if (pathname.endsWith(`/users/${customer.id}`)) return reply(customer)
    if (pathname.endsWith('/carts/fixture-cart')) return reply(cart)
    if (pathname.endsWith(`/business/${business.id}`)) {
      if (!paymentScenario) return reply(business)
      if (paymentScenario.kind === 'business-error') {
        paymentScenario.businessQueries.push(searchParams.toString())
        if (paymentScenario.recovered) return reply(business)
        return route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } })
      }
      if (paymentScenario.kind === 'empty') return reply({ ...businessWithoutMethods, paymethods: [] })
      if (paymentScenario.kind === 'error' && searchParams.get('params') === 'id,name,paymethods') {
        await paymentScenario.waitForProvider
        if (paymentScenario.recovered) return reply(business)
        return route.fulfill({
          json: { error: true, result: [{ message: 'Provider unavailable' }] },
          headers: { 'access-control-allow-origin': '*' }
        })
      }
      return reply(businessWithoutMethods)
    }
    if (pathname.endsWith('/paymethods_and_wallets')) return reply({ paymethods: [cash], wallets: [] })
    if (pathname.endsWith('/paymethods')) return reply([cash])
    if (/\/(wallets|payment_methods|upselling)$/.test(pathname)) return reply([])
    if (pathname.endsWith('/business/cha_sha')) {
      const response = await route.fetch({ timeout: 9000 })
      const body = await response.json()
      if (body.result) Object.assign(body.result, { open: true, paymethods })
      return route.fulfill({ response, json: body })
    }
    return route.continue()
  })
}

test.describe('checkout payment methods unavailable', () => {
  test.use({ hasTouch: true })

  test('retries the initial business lookup after a 503', async ({ page }) => {
    const scenario = { kind: 'business-error', recovered: false, businessQueries: [] }
    await page.setViewportSize({ width: 390, height: 900 })
    await seedCheckout(page, scenario)
    await page.goto(`${origin}/checkout/fixture-cart?ds_theme=defaults`, { waitUntil: 'domcontentloaded' })

    const methods = page.locator('[data-doc-section=payment-method-options]')
    await expect(methods.getByRole('heading', { name: checkoutMessages.ERROR_UNKNOWN })).toBeVisible()
    expect(scenario.businessQueries).toHaveLength(1)
    expect(new URLSearchParams(scenario.businessQueries[0]).get('params')).toContain('slug')
    scenario.recovered = true
    await methods.getByRole('button', { name: checkoutMessages.CHECKOUT_TRY_AGAIN }).click()
    await expect(methods.getByRole('button', { name: 'Cash' })).toBeVisible()
    expect(scenario.businessQueries).toEqual([scenario.businessQueries[0], scenario.businessQueries[0]])
  })

  for (const theme of ['defaults', 'grill', 'cafe']) {
    for (const width of [390, 1440]) {
      for (const kind of ['omitted', 'empty', 'error']) {
        test(`${kind} in ${theme} at ${width}px`, async ({ page }) => {
          const errors = []
          page.on('pageerror', error => errors.push(error.message))
          await page.setViewportSize({ width, height: 900 })
          const scenario = { kind, recovered: false }
          await seedCheckout(page, scenario)
          await page.goto(`${origin}/checkout/fixture-cart?ds_theme=${theme}`, { waitUntil: 'domcontentloaded' })

          await expect(page.locator('[data-doc-section=checkout-summary]')).toBeVisible()
          const methods = page.locator('[data-doc-section=payment-method-options]')
          const message = methods.getByText(checkoutMessages[kind === 'error' ? 'ERROR_UNKNOWN' : 'NO_PAYMENT_METHODS'], { exact: true })
          await expect(message).toBeVisible()
          await expect(message).toHaveCSS('direction', 'rtl')
          await expect(methods.locator('[data-doc-control=payment-method]')).toHaveCount(0)

          if (kind === 'error') {
            const usesThemeColor = await message.evaluate(node => {
              const probe = document.createElement('span')
              probe.style.color = 'var(--ot-color-text-muted)'
              node.append(probe)
              const matches = getComputedStyle(node).color === getComputedStyle(probe).color
              probe.remove()
              return matches
            })
            expect(usesThemeColor).toBe(true)
            const retry = methods.getByRole('button', { name: checkoutMessages.CHECKOUT_TRY_AGAIN })
            const paymentHeading = page.locator('h2 > button[aria-controls=checkout-payment-content]')
            await paymentHeading.focus()
            await page.keyboard.press('Tab')
            await expect(retry).toBeFocused()
            await expect(retry).toHaveCSS('outline-style', 'solid')
            await expect(methods.getByRole('group')).toHaveCount(0)
            const target = await retry.evaluate(node => {
              node.scrollIntoView({ block: 'center' })
              const area = getComputedStyle(node, '::after')
              const rect = node.getBoundingClientRect()
              const x = rect.left + rect.width / 2
              const y = rect.top + rect.height / 2
              const hits = [[x - 21, y], [x + 21, y], [x, y - 21], [x, y + 21]]
                .every(([x, y]) => node.contains(document.elementFromPoint(x, y)))
              return { size: Math.min(parseFloat(area.width), parseFloat(area.height)), hits }
            })
            expect(target.size).toBeGreaterThanOrEqual(44)
            expect(target.hits).toBe(true)

            let releaseProvider
            scenario.waitForProvider = new Promise(resolve => { releaseProvider = resolve })
            await page.keyboard.press('Enter')
            try {
              await expect(retry).toHaveAttribute('aria-busy', 'true')
              await expect(retry).toBeFocused()
            } finally {
              releaseProvider()
            }
            await expect(retry).not.toHaveAttribute('aria-busy', 'true')
            await expect(retry).toBeFocused()
            await expect(methods.getByRole('status')).toHaveText(checkoutMessages.ERROR_UNKNOWN)

            scenario.recovered = true
            await page.keyboard.press('Enter')
            await expect(methods.getByRole('button', { name: 'Cash' })).toBeVisible()
            await expect(message).toHaveCount(0)
            await expect(page.locator('h2 > button[aria-controls=checkout-payment-content]:focus, [data-doc-payment-gateway][aria-pressed=true]:focus')).toHaveCount(1)
          }
          expect(errors).toEqual([])
        })
      }
    }
  }
})

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    for (const entry of ['direct', 'cart']) {
      test(`checkout keeps RTL from ${entry} in ${theme} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await seedCheckout(page)
        const goto = path => page.goto(`${origin}${path}?ds_theme=${theme}`, { waitUntil: 'domcontentloaded' })
        if (entry === 'cart') {
          await goto('/store/cha_sha')
          const cart = page.locator('[data-doc-control=cart-open], button[aria-label*="Cart" i], a[aria-label*="Cart" i], button[aria-label="السلة"]').filter({ visible: true }).first()
          await cart.click()
          await page.locator('[data-doc-control=cart-checkout]').filter({ visible: true }).first().click()
          await expect(page).toHaveURL(/\/checkout\/fixture-cart(?:[?#]|$)/)
        } else {
          await goto('/checkout/fixture-cart')
        }
        const summary = page.locator('[data-doc-section=checkout-summary]')
        await expect(summary).toBeVisible()
        await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
        if (theme === 'grill') await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(27, 21, 19)')
        await expect(summary).toHaveCSS('direction', 'rtl')
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')

        const edit = page.locator('[data-doc-control=checkout-step-details-edit], [data-doc-control=checkout-customer-edit]').filter({ visible: true }).first()
        await edit.click()
        const field = page.locator('[data-doc-section=checkout-customer-details] input:not([type=hidden])').filter({ visible: true }).first()
        await expect(field).toBeVisible()
        await expect(field).toHaveCSS('direction', 'rtl')
      })
    }
  }
}
