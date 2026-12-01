import { expect, test } from '../lib/fixtures.js'

// the order type selector offered Curbside and Drive thru on a store whose menus have neither, on a One
// store site and on a store opened directly; choosing one left the store without a menu. With a store chosen, the
// selector now offers the site's types its menus offer, and an order in a type the store does not offer moves to
// the first one it does, saying so.
// The site allows pickup, delivery, eat in, curbside and drive thru (in that order); a store opened directly is
// entered in pickup .
const STORE = (type) => `/store/synthetic-market?lat=30.2672&lng=-97.7431&order_type=${type}`
const MENUS = /\/business\/8301\/menus$/
const menu = (fields) => ({ id: 1, enabled: true, delivery: false, pickup: false, eatin: false, curbside: false, driver_thru: false, seat_delivery: false, ...fields })
const allowsFive = (fixture) => {
  fixture.firstLoad = fixture.firstLoad || {}
  fixture.firstLoad.configs = { ...fixture.firstLoad.configs, order_types_allowed: { key: 'order_types_allowed', value: '2|1|3|4|5' } }
}
const answerMenus = (result) => (page) => page.route((url) => MENUS.test(url.pathname), (route) => route.request().method() === 'GET'
  ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: false, result }) })
  : route.fallback())
const selector = (page) => page.locator("[data-doc-section='header-order-types']").first()
const storeShown = (page) => expect(page.locator("[data-doc-section='business-menu'][data-doc-state]")).toHaveAttribute('data-doc-state', /results|empty/, { timeout: 30_000 })
const orderType = (page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('options') || '{}')?.type)

test('a store with delivery and pickup menus: the selector offers only those, no Eat in, Curbside or Drive thru', async ({ app, page }) => {
  await app.open('business-menu', STORE(4), { mutate: allowsFive, beforeGoto: answerMenus([menu({ delivery: true }), menu({ id: 2, pickup: true })]) })
  await storeShown(page)
  // two types are two tabs, no group to open: with the site's five, pickup's group would be a select with the rest
  await expect(selector(page).getByRole('combobox')).toHaveCount(0, { timeout: 15_000 })
  await expect.poll(() => selector(page).getByRole('radio').allTextContents()).toEqual(['Delivery', 'Pickup'])
  await expect.poll(() => orderType(page)).toBe(2)
})

test("a store without the order's type moves the order to the first it offers, saying so", async ({ app, page }) => {
  // entered in pickup, which this store's menus do not offer: delivery, the first of the site's the store has
  await app.open('business-menu', STORE(2), { mutate: allowsFive, beforeGoto: answerMenus([menu({ delivery: true, curbside: true })]) })
  await storeShown(page)
  await expect(page.getByText('This store does not offer Pickup: your order is now Delivery.')).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => orderType(page)).toBe(1)
  await expect.poll(() => selector(page).textContent()).toBe('DeliveryCurbside')
})

test("a store whose menus cannot be read keeps the site's types", async ({ app, page }) => {
  await app.open('business-menu', STORE(2), {
    mutate: allowsFive,
    beforeGoto: (page) => page.route((url) => MENUS.test(url.pathname), (route) => route.abort('failed'))
  })
  await storeShown(page)
  await selector(page).getByRole('combobox').first().click()
  await expect(page.getByRole('option', { name: /Curbside/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /Drive thru/ })).toBeVisible()
})
