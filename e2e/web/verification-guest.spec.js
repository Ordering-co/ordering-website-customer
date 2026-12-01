import { expect, test } from '../lib/fixtures.js'

// verification applies to accounts only. A guest (a session with guest_id) is never sent to /verify,
// while an unverified account still is. The project requires the email to be verified; the user's email is not.
const withEmailVerification = ({ guest }) => (fixture) => {
  const user = fixture.authSession.user
  Object.assign(user, { lastname: 'Synthetic Lastname', email_verified: false, phone_verified: true })
  if (guest) user.guest_id = 4242
  const route = fixture.routes.find(({ method, pattern }) => method === 'GET' && new RegExp(pattern).test('/v400/en/docsmarket/users/9301'))
  if (route) route.response.result = structuredClone(user)
  fixture.firstLoad.configs.verification_email_required.value = '1'
  fixture.firstLoad.configs.verification_phone_required.value = '0'
}

const FIXTURE = 'verification-profile-completion'
const PAGES = ['/profile?view=account', '/profile/orders', '/search?lat=30.2672&lng=-97.7431&order_type=1']

test.describe('1683 · verification of guests and accounts', () => {
  for (const route of PAGES) {
    test(`an unverified account goes to /verify from ${route}`, async ({ app, page }) => {
      await app.open(FIXTURE, route, { authenticated: true, mutate: withEmailVerification({ guest: false }), clock: false })
      await page.waitForURL(/\/verify$/, { timeout: 30_000 })
    })

    test(`a guest stays on ${route}`, async ({ app, page }) => {
      await app.open(FIXTURE, route, { authenticated: true, mutate: withEmailVerification({ guest: true }), clock: false })
      await app.settle()
      await page.waitForTimeout(1500)
      expect(new URL(page.url()).pathname, 'a guest was sent away from the page').toBe(new URL(route, 'http://x').pathname)
    })
  }

  test('a guest who opens /verify is sent away from it', async ({ app, page }) => {
    await app.open(FIXTURE, '/verify', { authenticated: true, mutate: withEmailVerification({ guest: true }), clock: false })
    await app.settle()
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/verify')
  })
})
