import { expect, test } from '../lib/fixtures.js'

// /signup_business and /signup-driver show their form only when the project allows that sign up
// (business_signup_allow, driver_signup_allow). With the setting off the visitor goes home and never sees the form,
// not even for a moment (the fixture's text watcher would catch a flash of the form's section).
const FIXTURE = 'business-driver-signup'
const ROUTES = [
  { route: '/signup_business', setting: 'business_signup_allow', section: 'application-business' },
  { route: '/signup-driver', setting: 'driver_signup_allow', section: 'application-driver' }
]

const withSetting = (setting, value) => (fixture) => { fixture.firstLoad.configs[setting].value = value }

test.describe('1687 · partner sign up routes follow the project settings', () => {
  for (const { route, setting, section } of ROUTES) {
    test(`${route}: allowed, the form shows`, async ({ app, page }) => {
      await app.open(FIXTURE, route, { mutate: withSetting(setting, '1'), clock: false })
      await expect(page.locator(`[data-doc-section='${section}']`)).toBeVisible({ timeout: 30_000 })
      expect(new URL(page.url()).pathname).toBe(route)
    })

    test(`${route}: off, the visitor leaves and the form never shows`, async ({ app, page }) => {
      // the form's section appearing at any moment is recorded from the first paint
      await page.addInitScript((name) => {
        window.__FORM_SEEN__ = false
        new MutationObserver(() => {
          if (document.querySelector(`[data-doc-section='${name}']`)) window.__FORM_SEEN__ = true
        }).observe(document, { subtree: true, childList: true })
      }, section)
      await app.open(FIXTURE, route, { mutate: withSetting(setting, '0'), clock: false })
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe(route)
      await app.settle()
      await expect(page.locator(`[data-doc-section='${section}']`)).toHaveCount(0)
      expect(await page.evaluate(() => window.__FORM_SEEN__), 'the form flashed before the redirect').toBe(false)
    })
  }

  test('each route follows its own setting', async ({ app, page }) => {
    await app.open(FIXTURE, '/signup-driver', {
      mutate: (fixture) => { fixture.firstLoad.configs.business_signup_allow.value = '1'; fixture.firstLoad.configs.driver_signup_allow.value = '0' },
      clock: false
    })
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/signup-driver')
  })
})
