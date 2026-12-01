import { expect, test } from '../lib/fixtures.js'
import { GUEST_CHECKOUT_ROUTE, withGuestCheckout } from '../lib/flows.js'
import { THEMES, route, trackWrites, withTheme } from '../lib/review-checkout.js'

// with verification_phone_required on, saving the phone in "Your details" opens the SMS code dialog for an
// account, never for a guest. A guest saves the phone with the user's write and no code is sent (the code is sent by
// POST /auth/sms/twilio/verify). Both run on two site themes, with the network mocked: the save is answered by the
// fixture, and for the guest the send of a code has no mock at all, so one would also fail the test as an unknown write.

const SEND_CODE = /\/auth\/sms\/twilio\/verify$/
const SAVE_USER = /\/users\/9201$/
const PHONE = '2025550199'

const withPhoneRequired = ({ guest }) => (fixture) => {
  withGuestCheckout(fixture)
  fixture.firstLoad.configs.verification_phone_required = { key: 'verification_phone_required', value: '1' }
  const user = fixture.authSession.user
  // the guest of withGuestCheckout has no name, email or phone; an account is the same session without guest_id
  if (!guest) {
    delete user.guest_id
    // an account with its details complete (the checkout shows them with Edit): changing the phone is what asks for a code
    Object.assign(user, { name: 'Synthetic Account', lastname: 'Synthetic Lastname', email: 'docs@e.invalid', cellphone: '5550101', country_phone_code: '1' })
    route(fixture, 'GET', '^/v400/en/docsmarket/users/9201(?:\\?.*)?$').response.result = structuredClone(user)
  }
  user.email_verified = true
  user.phone_verified = !guest
  const saved = { ...user, name: 'Synthetic Ana', lastname: 'Synthetic Gomez', ...(guest ? { guest_email: 'ana@example.com', guest_cellphone: PHONE } : { email: 'ana@example.com', cellphone: PHONE }), country_phone_code: '1' }
  for (const method of ['PUT', 'POST']) fixture.routes.unshift({ method, pattern: '^/v400/en/docsmarket/users/9201(?:\\?.*)?$', response: { error: false, result: saved } })
  // an account's code is sent (a mock exists), a guest's must never be (no mock: an unknown write fails the test)
  if (!guest) fixture.routes.unshift({ method: 'POST', pattern: '/auth/sms/twilio/verify$', response: { error: false, result: { sid: 'synthetic' } } })
  const fieldsRoute = route(fixture, 'GET', '^/v400/en/docsmarket/validation_field_order_types(?:\\?.*)?$')
  for (const field of fieldsRoute.response.result) field.required = true
}

const fillAndSave = async (page) => {
  const form = page.locator('[data-doc-control=profile-form]')
  await expect(form).toBeVisible({ timeout: 30_000 })
  await form.locator('input[name=name]').fill('Ana')
  await form.locator('input[name=lastname]').fill('Gomez')
  await form.locator('input[name=email]').fill('ana@example.com')
  await form.locator('input[name=telefono]').fill(`+1${PHONE}`)
  return form
}

test.describe('1683 · the SMS code is for accounts, not for guests', () => {
  for (const theme of Object.values(THEMES)) {
    test(`guest · theme ${theme.name}: the phone is saved, no code is sent, no code dialog opens`, async ({ app, page }) => {
      const writes = trackWrites(page)
      await app.open('complete-checkout', GUEST_CHECKOUT_ROUTE, { authenticated: true, mutate: (fixture) => { withPhoneRequired({ guest: true })(fixture); withTheme(theme)(fixture) }, clock: false })
      await app.settle()
      const form = await fillAndSave(page)
      await form.locator('input[name=email]').press('Enter')
      await expect.poll(() => writes.matching(SAVE_USER).length, { message: 'the save of the user' }).toBe(1)
      await app.settle()
      await page.waitForTimeout(1000)
      const save = writes.matching(SAVE_USER)[0]
      expect(save.body).toContain(PHONE)
      expect(writes.matching(SEND_CODE), 'sends of an SMS code').toHaveLength(0)
      await expect(page.getByText('Enter verification code')).toHaveCount(0)
      await expect(page.getByRole('dialog')).toHaveCount(0)
      // the form closed on the saved details: the guest goes on with the checkout
      await expect(page.locator('[data-doc-control=profile-form]')).toHaveCount(0)
      await expect(page.locator('[data-doc-section=checkout-step-details]')).toContainText('Synthetic Ana')
    })

    test(`account · theme ${theme.name}: the SMS code dialog opens and the code is sent`, async ({ app, page }) => {
      const writes = trackWrites(page)
      await app.open('complete-checkout', GUEST_CHECKOUT_ROUTE, { authenticated: true, mutate: (fixture) => { withPhoneRequired({ guest: false })(fixture); withTheme(theme)(fixture) }, clock: false })
      await app.settle()
      await page.locator('[data-doc-control=checkout-step-details-edit]').click()
      const form = page.locator('[data-doc-control=profile-form]')
      await expect(form).toBeVisible({ timeout: 30_000 })
      await form.locator('input[name=telefono]').fill(`+1${PHONE}`)
      await expect(page.getByRole('dialog', { name: 'Enter verification code' })).toBeVisible({ timeout: 15_000 })
      await expect.poll(() => writes.matching(SEND_CODE).length, { message: 'sends of an SMS code' }).toBe(1)
    })
  }
})
