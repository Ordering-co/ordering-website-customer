import { expect, test } from '../lib/fixtures.js'
import { GUEST_CHECKOUT_ROUTE, withGuestCheckout } from '../lib/flows.js'
import { BUSINESS_PATTERN, CHANGE_PAYMETHOD_PATTERN, ORDER_OPTIONS_PATTERN, THEMES, VALIDATION_FIELDS_PATTERN, checkoutField, computed, installFakeSquare, route, trackWrites, withTheme } from '../lib/review-checkout.js'

// Square places the cart inside its own dialog, and used to skip what the main button asks first. Now a
// guest who may not order, or who leaves a required field empty, presses Accept and nothing leaves the page: no place
// of the cart, no payment, no token asked of Square, and the dialog says why. The Square SDK is replaced by a stand-in
// inside the page (installFakeSquare); its tokenize answers OK, so a UI that skipped the check would place the cart.
// Each case runs on two site themes: the notice is the theme's `text_muted`.

const GUEST = { guest_id: 4242, name: 'Synthetic Guest', lastname: 'Synthetic Lastname', email: 'docs@e.invalid', cellphone: '5550101', country_phone_code: '1' }

const withSquare = ({ guestAllowed, commentsRequired }) => (fixture) => {
  withGuestCheckout(fixture)
  Object.assign(fixture.authSession.user, GUEST)
  // the API sends `comment: null` for a cart with no comment; the synthetic cart leaves the key out
  route(fixture, 'GET', ORDER_OPTIONS_PATTERN).response.result.carts[0].comment = null
  route(fixture, 'POST', CHANGE_PAYMETHOD_PATTERN).response.result.comment = null
  fixture.firstLoad.configs.guest_checkout_enabled.value = guestAllowed ? '1' : '0'
  const paymethods = route(fixture, 'GET', BUSINESS_PATTERN).response.result.paymethods
  paymethods.push({ paymethod_id: 2, sandbox: true, data: {}, paymethod: { id: 2, name: 'Square', gateway: 'square', enabled: true, credentials: { application_id: 'sandbox-sq0idb-synthetic', location_id: 'LSYNTHETIC' } } })
  // the details of the guest are all there (name, last name, email, phone): only the comments can be missing
  route(fixture, 'GET', VALIDATION_FIELDS_PATTERN).response.result = [
    checkoutField(1, 'name', 'Name', 'text', { requiredWithGuest: true }),
    checkoutField(2, 'lastname', 'Last name', 'text', { requiredWithGuest: true }),
    checkoutField(3, 'email', 'Email', 'email', { requiredWithGuest: true }),
    checkoutField(4, 'mobile_phone', 'Mobile phone', 'text', { requiredWithGuest: true }),
    ...(commentsRequired ? [checkoutField(5, 'comments', 'Comments', 'text', { requiredWithGuest: true })] : [])
  ]
}

const CASES = [
  { id: 'a · guest checkout off', options: { guestAllowed: false, commentsRequired: false }, notice: /Guest checkout is not available for this order type\./ },
  { id: 'b · guest allowed, required comments empty', options: { guestAllowed: true, commentsRequired: true }, notice: /^Still needed: a comment$/ }
]

test.describe('1678 · Square asks what the main button asks', () => {
  test('the two themes differ', () => {
    expect(THEMES.forest.textMutedRgb).not.toBe(THEMES.plum.textMutedRgb)
  })

  for (const theme of Object.values(THEMES)) {
    for (const { id, options, notice } of CASES) {
      test(`${id} · theme ${theme.name}: pressing Accept sends nothing and says why`, async ({ app, page }) => {
        const writes = trackWrites(page)
        await app.open('complete-checkout', GUEST_CHECKOUT_ROUTE, {
          authenticated: true,
          mutate: (fixture) => { withSquare(options)(fixture); withTheme(theme)(fixture) },
          clock: false
        })
        // after app.open: the last route registered answers first, and the guard of the app blocks what it does not know
        await installFakeSquare(page)
        const square = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=square]')
        await expect(square).toBeVisible({ timeout: 30_000 })
        await app.settle()
        await square.click()
        const dialog = page.getByRole('dialog', { name: 'Square' })
        await expect(dialog).toBeVisible()
        await dialog.getByRole('tab', { name: 'Card payments' }).click()
        const accept = dialog.locator('#card-button')
        await expect(accept).toBeEnabled()
        await expect.poll(() => page.evaluate(() => window.__square?.payments ?? 0)).toBe(1)

        const mark = writes.mark()
        await accept.click()

        // a visible notice, the theme's color
        const alert = dialog.locator('p[role=alert]')
        await expect(alert).toBeVisible()
        await expect(alert).toHaveText(notice)
        expect(await computed(alert)).toBe(theme.textMutedRgb)

        // nothing left the page: no write at all after pressing, no place, no payment, no token asked of Square
        await app.settle()
        expect(writes.since(mark), 'writes after pressing Accept').toEqual([])
        expect(writes.placements(), 'placements of the cart or payments').toEqual([])
        expect(await page.evaluate(() => window.__square.tokenize), 'tokenize calls').toBe(0)
        // the button is usable again (the attempt did not stay busy)
        await expect(accept).toBeEnabled()
        await app.check(`square ${id} ${theme.name}`, { header: false })
      })
    }
  }

  // control: with nothing missing the same press does reach Square and does place the cart (the fixture answers the
  // place with an error), so the zero of the cases above is not a harness that cannot see a write
  test('control · nothing missing: Accept asks Square for the token and places the cart once', async ({ app, page }) => {
    const writes = trackWrites(page)
    await app.open('complete-checkout', GUEST_CHECKOUT_ROUTE, { authenticated: true, mutate: withSquare({ guestAllowed: true, commentsRequired: false }), clock: false })
    await installFakeSquare(page)
    const square = page.locator('[data-doc-control=payment-method][data-doc-payment-gateway=square]')
    await expect(square).toBeVisible({ timeout: 30_000 })
    await app.settle()
    await square.click()
    const dialog = page.getByRole('dialog', { name: 'Square' })
    await dialog.getByRole('tab', { name: 'Card payments' }).click()
    await expect(dialog.locator('#card-button')).toBeEnabled()
    await expect.poll(() => page.evaluate(() => window.__square?.payments ?? 0)).toBe(1)
    await dialog.locator('#card-button').click()
    await expect.poll(() => writes.placements()).toEqual(['POST /v400/en/docsmarket/carts/synthetic-cart-checkout/place'])
    expect(await page.evaluate(() => window.__square.tokenize)).toBe(1)
    await expect(dialog.locator('p[role=alert]')).toHaveCount(0)
  })
})
