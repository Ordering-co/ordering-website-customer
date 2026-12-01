import { expect, test } from '../lib/fixtures.js'
import { loadFixture } from '../docs/lib/fixtures.js'

// the reviews popup (show_reviews_popups_enabled) opens on the entry page of each site type, not only
// on '/search' (which redirects on One store, full website and kiosk). With the setting off it never opens, and the
// kiosk never shows it. The orders endpoint answers one order without a review.
const FIXTURE = 'website-modes'
const POPUP = /Your feedback is very important to us/
const ORDERS = '^/v400/en/docsmarket/orders(?:\\?.*)?$'
const ORDER = {
  id: 9701,
  uuid: 'synthetic-order-review',
  status: 1,
  delivery_datetime_utc: '2026-08-01 17:00:00',
  business: { id: 9801, slug: 'synthetic-single-store', name: 'Synthetic Mode Kitchen', logo: null },
  products: [{ id: 1, name: 'Synthetic Bowl', type: 'item' }],
  review: null
}

const SITES = {
  marketplace: { route: '/search?lat=30.2672&lng=-97.7431&order_type=1', site: { mode: 'marketplace', business_slug: '' } },
  'one store': { route: '/', site: { mode: 'single_store', business_slug: 'synthetic-single-store' } },
  'full website, one store': { route: '/order', site: { mode: 'single_store', business_slug: 'synthetic-single-store', experience: 'full_website' } },
  'full website, marketplace': { route: '/order', site: { mode: 'marketplace', business_slug: '', experience: 'full_website' } }
}

// the session of a signed-in customer comes from the docs fixture that has one (website-modes has none)
const withSession = async (fixture) => {
  const donor = await loadFixture('verification-profile-completion')
  fixture.authSession = donor.authSession
  // a complete profile: an incomplete one gets the "Complete your profile" gate over the page
  fixture.authSession.user.lastname = 'Synthetic Lastname'
  const reads = donor.routes.filter(({ method, pattern }) => method === 'GET' && /users\/9301|order_options|validation_field_order_types/.test(pattern))
  reads.find(({ pattern }) => pattern.includes('users/9301')).response.result = structuredClone(fixture.authSession.user)
  fixture.routes.unshift(...reads)
  // landing with a location saves it to the account and the order (the writes of a signed-in visitor)
  const options = reads.find(({ pattern }) => pattern.includes('order_options')).response.result
  fixture.routes.unshift(
    { method: 'POST', pattern: '^/v400/en/docsmarket/users/9301/addresses(?:\\?.*)?$', response: { error: false, result: options.address } },
    { method: 'PUT', pattern: '^/v400/en/docsmarket/order_options(?:\\?.*)?$', response: { error: false, result: options } }
  )
}

const configure = ({ site, reviews, kiosk = false }) => async (fixture) => {
  await withSession(fixture)
  Object.assign(fixture.runtimeConfig, { use_marketplace: false, use_kiosk: kiosk, businessSlug: '', franchiseSlug: '' })
  if (kiosk) Object.assign(fixture.runtimeConfig, { businessSlug: 'synthetic-single-store' })
  Object.assign(fixture.firstLoad.theme.values.site, { business_slug: '', franchise_slug: '', ...site })
  fixture.firstLoad.configs.show_reviews_popups_enabled = { key: 'show_reviews_popups_enabled', value: reviews ? '1' : '0' }
  fixture.routes.unshift({ method: 'GET', pattern: ORDERS, response: { error: false, result: [ORDER] } })
}

test.describe('1695 · the reviews popup opens on the entry page of each site type', () => {
  for (const [name, { route, site }] of Object.entries(SITES)) {
    test(`${name}: setting on, the popup opens`, async ({ app, page }) => {
      await app.open(FIXTURE, route, { authenticated: true, mutate: configure({ site, reviews: true }), clock: false })
      await expect(page.getByText(POPUP)).toBeVisible({ timeout: 30_000 })
    })

    test(`${name}: setting off, the popup never opens`, async ({ app, page }) => {
      await app.open(FIXTURE, route, { authenticated: true, mutate: configure({ site, reviews: false }), clock: false })
      await app.settle()
      await page.waitForTimeout(2000)
      await expect(page.getByText(POPUP)).toHaveCount(0)
    })
  }

  test('kiosk: never', async ({ app, page }) => {
    await app.open(FIXTURE, '/', { authenticated: true, mutate: configure({ site: { mode: 'marketplace', business_slug: '' }, reviews: true, kiosk: true }), clock: false })
    await app.settle()
    await page.waitForTimeout(2000)
    await expect(page.getByText(POPUP)).toHaveCount(0)
  })
})
