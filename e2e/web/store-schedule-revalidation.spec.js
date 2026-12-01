import { expect, test } from '../lib/fixtures.js'

// the store closed with the page open. The page kept "Open now" and an Add to cart that the API then
// refused with an "Error" ("There is no menu available for the selected time" plus "Failed to add product"); only a
// reload showed "Closed" and Schedule for later. Now:
//  - the page asks for the store again when the schedule changes, and an open product form turns read-only, saying
//    the store just closed: Schedule for later when the store takes preorders, its closed label when it does not;
//  - a refusal that still happens (a computer clock behind, say) is not an error: the alert says the store is closed
//    (and that the order can be scheduled, with preorders), and the store is asked again.
// The fixture's clock starts at 12:00 in Chicago (the store's zone); its lapse closes at 12:02.
const PRODUCT = '/store/synthetic-market/bowls/synthetic-custom-bowl'
const lapses = [{ open: { hour: 9, minute: 0 }, close: { hour: 12, minute: 2 } }]
const storeRoute = (fixture) => fixture.routes.find(({ method, pattern }) => method === 'GET' && pattern.includes('/business/synthetic-market'))
const closesAtTwoPastNoon = (preorders) => (fixture) => {
  const store = storeRoute(fixture).response.result
  store.open = true
  store.today = { enabled: true, lapses }
  store.schedule = Array.from({ length: 7 }, () => ({ enabled: true, lapses }))
  fixture.firstLoad = fixture.firstLoad || {}
  fixture.firstLoad.configs = { ...fixture.firstLoad.configs, preorder_status_enabled: { key: 'preorder_status_enabled', value: preorders ? '1' : '0' } }
}
const storeGets = (app) => app.requestLog.matched.filter((request) => request.method === 'GET' && request.url.includes('/business/synthetic-market')).length
const scheduleButton = (page) => page.locator("[data-doc-control='product-schedule-for-later']")

for (const preorders of [true, false]) {
  const variant = preorders ? 'with preorders' : 'without preorders'

  test(`${variant}: an open product turns read-only when the store closes, without a reload`, async ({ app, page }) => {
    await app.open('customize-product', PRODUCT, { authenticated: true, mutate: closesAtTwoPastNoon(preorders) })
    const add = page.getByRole('button', { name: /add to cart/i }).first()
    await expect(add).toBeVisible({ timeout: 30_000 })
    await expect(scheduleButton(page)).toHaveCount(0)
    const before = storeGets(app)

    // the API answers closed from the close on; the page has to ask
    storeRoute(app.fixture).response.result.open = false
    await page.clock.fastForward('02:10')

    await expect(scheduleButton(page)).toBeVisible({ timeout: 15_000 })
    await expect(page.locator("[data-doc-state='just-closed']")).toContainText('The store just closed.')
    await expect(add).toHaveCount(0)
    if (preorders) {
      await expect(scheduleButton(page)).toBeEnabled()
      await expect(scheduleButton(page)).toHaveText('Schedule for later')
    } else {
      // no preorders: the action is the store's closed label, disabled
      await expect(scheduleButton(page)).toBeDisabled()
      await expect(scheduleButton(page)).toContainText('Closed')
    }
    expect(storeGets(app), 'the store was not asked again at the close').toBeGreaterThan(before)
  })

  test(`${variant}: a product refused for want of a menu says the store is closed, not an error`, async ({ app, page }) => {
    await app.open('customize-product', PRODUCT, { authenticated: true, mutate: closesAtTwoPastNoon(preorders) })
    const add = page.getByRole('button', { name: /add to cart/i }).first()
    await expect(add).toBeVisible({ timeout: 30_000 })
    // the store closed before the page's timer saw it: the API refuses the product
    storeRoute(app.fixture).response.result.open = false
    await page.route((url) => url.pathname.includes('/carts/'), (route) => route.request().method() === 'POST'
      ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: true, result: ['Error adding product, no menus'] }) })
      : route.fallback())

    // the product's required sauce, so the form can send it
    await page.locator("[data-doc-control='product-suboption']").first().click()
    await add.click()
    const alert = page.getByRole('dialog', { name: 'Store closed' })
    await expect(alert).toContainText(preorders ? 'Schedule your order for later' : 'The business is closed at the moment')
    await expect(page.getByRole('dialog', { name: 'Error' })).toHaveCount(0)
    await alert.getByRole('button', { name: 'Accept' }).click()

    // the store was asked again: the page says it is closed (the product sheet closed with the attempt, as before)
    await expect(page.getByText(/Closed · Opens/).first()).toBeVisible({ timeout: 15_000 })
  })
}
