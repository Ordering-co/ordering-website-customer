import { expect, test } from '../lib/fixtures.js'
import { GROUP_PLACE, MULTI_CHECKOUT_ROUTE, THEMES, checkoutField, computed, controlFields, trackWrites, withMultiCheckout, withTheme } from '../lib/review-checkout.js'

// the multi-checkout does not place while the order types' fields (the rules of the order) load, or after
// they failed to load; a failed read says so and offers "Try again". A card of Stripe with no zipcode blocks when the
// order type requires it, and a required coupon is shown in the group's section when the theme hides the carts' own
// input. The API is the fixture's (a place answers with an error); every write is counted. Each case runs on two site
// themes: the notice is the theme's `components.alert` (warning) and the button its primary.

const place = (page) => page.locator('[data-doc-control=multi-checkout-place-order]')
const cash = (page) => page.locator('[data-doc-control=multi-checkout-payment-method]', { hasText: 'Cash' })
const NOTICE = "We couldn't load the checkout details"

const open = async (app, page, { theme, hold, fail, tweak, ...options }) => {
  const writes = trackWrites(page)
  await app.open('multi-checkout', MULTI_CHECKOUT_ROUTE, {
    authenticated: true,
    mutate: (fixture) => { withMultiCheckout(options)(fixture); withTheme(theme)(fixture); tweak?.(fixture) },
    clock: false
  })
  const fields = await controlFields(page)
  if (hold) fields.mode = 'hold'
  if (fail) fields.mode = 'fail'
  // app.reload waits for the lazy modules first: WebKit reports the ones a plain reload cuts as page errors
  if (hold || fail) await app.reload()
  await expect(page.locator('[data-doc-section=multi-checkout]')).toBeVisible({ timeout: 30_000 })
  return { writes, fields }
}

const ZIPCODE_NOTICE = 'Your card selected has not zipcode'
const CARDS_PATTERN = '^/v400/en/docsmarket/payments/stripe/cards(?:\\?.*)?$'

// A group that pays with a saved Stripe card (`zipcode` is the card's) where the order type requires the zipcode
const stripe = ({ zipcode }) => ({
  fields: [checkoutField(12, 'zipcode', 'Zipcode', 'text', { required: true, requiredWithGuest: true })],
  paymethods: [{ id: 3, name: 'Stripe', gateway: 'stripe', enabled: true, sandbox: true, data: {}, credentials: { publishable: 'pk_test_synthetic' } }],
  tweak: (fixture) => {
    fixture.routes.unshift({ method: 'GET', pattern: CARDS_PATTERN, response: { error: false, result: [{ id: 'card_synthetic_1', brand: 'visa', last4: '4242', default: true, zipcode }] } })
  }
})

const selectStripeCard = async (page) => {
  await page.locator('[data-doc-control=multi-checkout-payment-method]', { hasText: 'Stripe' }).click()
  const card = page.getByRole('radio', { name: /4242/ })
  await expect(card).toBeVisible()
  if ((await card.getAttribute('aria-checked')) !== 'true') await card.click()
  await expect(card).toHaveAttribute('aria-checked', 'true')
}

test.describe('1685 · multi-checkout rules of the order', () => {
  for (const theme of Object.values(THEMES)) {
    test(`a · fields slow · theme ${theme.name}: the button is disabled and reads Loading, nothing is placed`, async ({ app, page }) => {
      const { writes, fields } = await open(app, page, { theme, hold: true })
      await expect(place(page)).toBeDisabled()
      await expect(place(page)).toHaveText('Loading')
      await expect(cash(page)).toBeVisible()
      await cash(page).click()
      await expect(place(page)).toBeDisabled()
      await expect(place(page)).toHaveText('Loading')
      const mark = writes.mark()
      await place(page).click({ force: true })
      await place(page).focus()
      await page.keyboard.press('Enter')
      await page.waitForTimeout(500)
      expect(fields.calls, 'reads of the fields held').toBeGreaterThan(0)
      expect(writes.since(mark), 'writes while the fields load').toEqual([])
      expect(writes.placements(), 'placements while the fields load').toEqual([])

      // the fields arrive: the button offers the order, and now it does place (control)
      fields.release()
      await expect(place(page)).toHaveText(/^Place Order · /)
      await expect(place(page)).toBeEnabled()
      // the pointer is off the button (a hover has its own color, the theme's pressed tone)
      await page.mouse.move(0, 0)
      await expect.poll(() => computed(place(page), 'backgroundColor'), { message: 'main button color' }).toBe(theme.primaryRgb)
      await place(page).click()
      await expect.poll(() => writes.matching(GROUP_PLACE).length, { message: 'places of the group after the fields arrived' }).toBe(1)
    })

    test(`b · fields fail · theme ${theme.name}: a notice and Try again; retrying loads them`, async ({ app, page }) => {
      const { writes, fields } = await open(app, page, { theme, fail: true })
      await cash(page).click()
      const notice = page.locator('p', { hasText: NOTICE })
      await expect(notice).toBeVisible()
      await expect(place(page)).toHaveText('Try again')
      await expect(place(page)).toBeEnabled()
      expect(await computed(notice)).toBe(theme.alertColorRgb)
      expect(await computed(notice, 'backgroundColor')).toBe(theme.alertBackgroundRgb)
      await expect.poll(() => computed(place(page), 'backgroundColor'), { message: 'main button color' }).toBe(theme.primaryRgb)

      // Try again reads again (still failing: still the notice, nothing placed)
      const mark = writes.mark()
      let reads = fields.calls
      await place(page).click()
      await expect.poll(() => fields.calls).toBeGreaterThan(reads)
      await expect(notice).toBeVisible()
      await expect(place(page)).toHaveText('Try again')
      expect(writes.since(mark), 'writes of Try again').toEqual([])
      expect(writes.placements()).toEqual([])

      // the API recovers: the next Try again loads the fields, the notice goes and the order is offered
      fields.mode = 'ok'
      reads = fields.calls
      await place(page).click()
      await expect.poll(() => fields.calls).toBeGreaterThan(reads)
      await expect(notice).toHaveCount(0)
      await expect(place(page)).toHaveText(/^Place Order · /)
      await expect(place(page)).toBeEnabled()
      expect(writes.since(mark), 'writes up to the recovery').toEqual([])
      expect(writes.placements(), 'a Try again that succeeded must not place by itself').toEqual([])
    })

    test(`c · Stripe card with no zipcode, zipcode required · theme ${theme.name}: blocks with a notice`, async ({ app, page }) => {
      const { writes } = await open(app, page, { theme, ...stripe({ zipcode: null }) })
      await selectStripeCard(page)
      const notice = page.locator('p', { hasText: ZIPCODE_NOTICE })
      await expect(notice).toBeVisible()
      expect(await computed(notice)).toBe(theme.alertColorRgb)
      expect(await computed(notice, 'backgroundColor')).toBe(theme.alertBackgroundRgb)
      await expect(place(page)).toHaveText(/^Place Order · /)
      const mark = writes.mark()
      await place(page).click()
      await page.waitForTimeout(800)
      expect(writes.since(mark), 'writes with the card zipcode missing').toEqual([])
      expect(writes.placements()).toEqual([])
      await expect(notice).toBeVisible()
    })

    test(`d · required coupon hidden by the theme · ${theme.name}: shown in the group's section, the order is not placed without it`, async ({ app, page }) => {
      const hide = (fixture) => {
        const values = fixture.firstLoad.theme.values
        values.visibility = { ...values.visibility, 'cart.discount_coupon': false }
        values.platforms = { ...values.platforms, mobile_web: { ...values.platforms?.mobile_web, visibility: { ...values.platforms?.mobile_web?.visibility, 'cart.discount_coupon': false } } }
      }
      const fields = [checkoutField(11, 'coupon', 'Coupon', 'text', { required: true, requiredWithGuest: true })]
      const { writes } = await open(app, page, { theme, fields, tweak: hide })
      const section = page.locator('[data-doc-section=multi-checkout-coupon]')
      await expect(section).toBeVisible()
      await expect(section).toContainText('Discount coupon')
      // the group's control: the button that opens "Offers and coupons", and the notice that the coupon is required
      await expect(section.getByRole('button', { name: /Offers and coupons/ })).toBeVisible()
      const notice = page.locator('p', { hasText: 'Coupon is required.' })
      await expect(notice).toBeVisible()
      expect(await computed(notice)).toBe(theme.alertColorRgb)
      expect(await computed(notice, 'backgroundColor')).toBe(theme.alertBackgroundRgb)
      await cash(page).click()
      await expect(place(page)).toHaveText(/^Place Order · /)
      const mark = writes.mark()
      await place(page).click()
      await page.waitForTimeout(800)
      expect(writes.since(mark), 'writes with the required coupon missing').toEqual([])
      expect(writes.placements()).toEqual([])
    })
  }

  // control: the same required coupon with the theme showing the carts' own input (and no group style): the group's
  // section is not there, so what the test above sees comes from the theme hiding the input
  test('d · control · required coupon, theme shows the carts input: no section of the group', async ({ app, page }) => {
    const fields = [checkoutField(11, 'coupon', 'Coupon', 'text', { required: true, requiredWithGuest: true })]
    await open(app, page, { theme: THEMES.forest, fields })
    await expect(page.locator('[data-doc-section=multi-checkout-coupon]')).toHaveCount(0)
  })

  // control: the same card with its zipcode: no notice, and the order goes out (the fixture answers the place with an error)
  test('c · control · Stripe card with its zipcode: no notice, the order is placed once', async ({ app, page }) => {
    const { writes } = await open(app, page, { theme: THEMES.forest, ...stripe({ zipcode: '78701' }) })
    await selectStripeCard(page)
    await expect(page.locator('p', { hasText: ZIPCODE_NOTICE })).toHaveCount(0)
    await place(page).click()
    await expect.poll(() => writes.matching(GROUP_PLACE).length).toBe(1)
  })

  // layout of the notice of a failed read: it stands on a line of its own over the button, as wide as their container
  for (const theme of Object.values(THEMES)) {
    test(`b · layout · theme ${theme.name}: the notice of the failed read is over the button, as wide as the container`, async ({ app, page }) => {
      await open(app, page, { theme, fail: true })
      const notice = page.locator('p', { hasText: NOTICE })
      await expect(notice).toBeVisible()
      await expect(place(page)).toHaveText('Try again')
      const width = page.viewportSize().width
      const box = await notice.boundingBox()
      const button = await place(page).boundingBox()
      const container = await place(page).locator('..').boundingBox()
      expect(Math.abs(box.width - container.width), `width of the notice (${box.width}) and of the container (${container.width}) at ${width}px`).toBeLessThanOrEqual(1)
      expect(Math.abs(box.x - container.x), `left edge of the notice and of the container at ${width}px`).toBeLessThanOrEqual(1)
      expect(box.y + box.height, `the notice ends (${box.y + box.height}) over the button (${button.y}) at ${width}px`).toBeLessThanOrEqual(button.y + 1)
      expect(Math.abs(button.width - container.width), `width of the button at ${width}px`).toBeLessThanOrEqual(1)
      expect(Math.abs(button.x - container.x), `left edge of the button at ${width}px`).toBeLessThanOrEqual(1)
    })

    // control: with no notice the button is alone in its container and keeps its whole width and place
    test(`b · layout · control · theme ${theme.name}: with no notice the button keeps the width of its container`, async ({ app, page }) => {
      await open(app, page, { theme })
      await cash(page).click()
      await expect(place(page)).toHaveText(/^Place Order · /)
      await expect(page.locator('p', { hasText: NOTICE })).toHaveCount(0)
      const width = page.viewportSize().width
      const button = await place(page).boundingBox()
      const container = await place(page).locator('..').boundingBox()
      expect(button.width, `width of the button at ${width}px`).toBeGreaterThan(width / 4)
      expect(Math.abs(button.width - container.width), `width of the button (${button.width}) and of its container (${container.width}) at ${width}px`).toBeLessThanOrEqual(1)
      expect(Math.abs(button.x - container.x), `left edge of the button at ${width}px`).toBeLessThanOrEqual(1)
      expect(Math.abs(button.y - container.y), `top of the button at ${width}px`).toBeLessThanOrEqual(1)
      expect(Math.abs(button.height - container.height), `height of the button at ${width}px`).toBeLessThanOrEqual(1)
    })
  }
})
