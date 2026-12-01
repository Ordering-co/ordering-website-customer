import { expect, test } from '../lib/fixtures.js'
import { GROUP_PLACE, MULTI_CHECKOUT_ROUTE, THEMES, checkoutField, route, trackWrites, withMultiCheckout, withTheme } from '../lib/review-checkout.js'

// a guest's email and phone are saved by the API as guest_email / guest_cellphone, and email / cellphone
// stay empty. The multi-checkout read only the empty ones, so a guest whose order type asks for both
// (required_with_guest) was asked for them again and again. It reads the saved contact now, as the checkout does:
// the guest places the group at once; a guest with no contact saved is still asked (control). Two site themes.

const USER_PATTERN = '^/v400/en/docsmarket/users/9201(?:\\?.*)?$'
const NAME = { name: 'Synthetic Guest', lastname: 'Synthetic Lastname' }
const SAVED = { email: '', cellphone: '', guest_email: 'docs@e.invalid', guest_cellphone: '5550101', country_phone_code: '1' }
const NONE = { email: '', cellphone: '', guest_email: '', guest_cellphone: '', country_phone_code: '1' }

const fields = [
  checkoutField(1, 'name', 'Name', 'text'),
  checkoutField(2, 'lastname', 'Last name', 'text'),
  checkoutField(3, 'email', 'Email', 'email', { requiredWithGuest: true }),
  checkoutField(4, 'mobile_phone', 'Mobile phone', 'text', { requiredWithGuest: true })
]

const openAsGuest = async (app, page, { theme, contact }) => {
  const writes = trackWrites(page)
  await app.open('multi-checkout', MULTI_CHECKOUT_ROUTE, {
    authenticated: true,
    mutate: (fixture) => {
      withMultiCheckout({ fields, guest: true, contact: { ...NAME, ...contact } })(fixture)
      withTheme(theme)(fixture)
      // the API answers the same session: the guest keeps the contact where the API keeps it
      route(fixture, 'GET', USER_PATTERN).response.result = structuredClone(fixture.authSession.user)
    },
    clock: false
  })
  await expect(page.locator('[data-doc-section=multi-checkout]')).toBeVisible({ timeout: 30_000 })
  await page.locator('[data-doc-control=multi-checkout-payment-method]', { hasText: 'Cash' }).click()
  const place = page.locator('[data-doc-control=multi-checkout-place-order]')
  await expect(place).toHaveText(/^Place Order · /)
  await expect(place).toBeEnabled()
  return { writes, place }
}

test.describe('1680 · the multi-checkout reads the contact the guest saved', () => {
  for (const theme of Object.values(THEMES)) {
    test(`theme ${theme.name}: guest_email and guest_cellphone saved, email and cellphone empty: not asked again, the group is placed`, async ({ app, page }) => {
      const { writes, place } = await openAsGuest(app, page, { theme, contact: SAVED })
      const mark = writes.mark()
      await place.click()
      await expect.poll(() => writes.matching(GROUP_PLACE).length, { message: 'places of the group' }).toBe(1)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      expect(JSON.parse(writes.matching(GROUP_PLACE)[0].body)).toMatchObject({ paymethod_id: 1 })
      expect(writes.since(mark).filter((write) => !write.endsWith('/place'))).toEqual([])
    })

    test(`theme ${theme.name}: control, no contact saved: the guest is asked (a dialog) and nothing is placed`, async ({ app, page }) => {
      const { writes, place } = await openAsGuest(app, page, { theme, contact: NONE })
      const mark = writes.mark()
      await place.click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.waitForTimeout(500)
      expect(writes.since(mark), 'writes while the guest is asked for the contact').toEqual([])
      expect(writes.placements()).toEqual([])
    })
  }
})
