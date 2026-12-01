import { expect, test } from '../lib/fixtures.js'

// implementation notes / every order type selector offers exactly the types of `order_types_allowed` (catering
// included, seat delivery never), and one rule (src/utils/preorder.js) decides whether the customer can schedule:
// catering (7, 8) always, another type only with `preorder_status_enabled = '1'`, a missing setting being off.
//
// Over the real app, the whole API mocked by the `schedule-preorder` docs fixture (order_types_allowed '1|2|7|8').
// The setting is changed in memory only; no fixture file is touched. No write leaves the page (the `app` fixture fails
// on one without a mock), and nothing here orders or changes a setting.
const FIXTURE = 'schedule-preorder'
const route = (type) => `/search?lat=30.2672&lng=-97.7431&order_type=${type}`
// the capsule lists the types by group (brought to an address, then every other one: ORDER_TYPE_GROUPS), so the order
// of the list is not the order of the setting; what is checked is the set, once each
const ALL_TYPES = ['Catering Delivery', 'Catering Pickup', 'Delivery', 'Pickup']
// types the platform knows that this site does not allow (or does not offer yet: seat delivery)
const OTHER_TYPES = ['Eat in', 'Curbside', 'Drive thru', 'Seat delivery', 'Reservation']

// `setting`: a value for preorder_status_enabled, or null to delete the key (the setting absent from the config)
const open = (app, type, setting) => app.open(FIXTURE, route(type), {
  mutate: (fixture) => {
    if (setting === null) delete fixture.firstLoad.configs.preorder_status_enabled
    else fixture.firstLoad.configs.preorder_status_enabled.value = setting
    fixture.firstLoad.configs.order_types_allowed.value = '1|2|7|8'
  }
})

const isDesktop = (page) => page.viewportSize().width >= 1024

const waitForListing = async (page) => {
  const listing = page.locator("[data-doc-section='businesses-list']")
  await expect(listing).toHaveAttribute('data-doc-state', 'results')
  await expect(listing.getByText('Fixture Bakery', { exact: true })).toBeVisible()
  return listing
}

const openPreorder = async (page) => {
  const listing = await waitForListing(page)
  // a closed store's row has Schedule, which opens the preorder page (the name is a link to the store)
  await listing.getByRole('button', { name: 'Schedule · Fixture Bakery' }).click()
  const dialog = page.locator("[data-doc-section='business-preorder-dialog']")
  await expect(dialog).toBeVisible()
  const preorder = dialog.locator("[data-doc-section='business-preorder']")
  await expect(preorder).toBeVisible()
  return preorder
}

// The order types the capsule offers: its radios (a type alone) plus the options of each group's select (two types of a
// group), read by opening each one. `scope` is the capsule's container. Returns the names, in the order listed.
const offeredTypes = async (page, scope) => {
  const names = []
  const bar = scope.getByRole('radiogroup', { name: 'Order type' })
  await expect(bar).toBeVisible()
  // a type alone is a radio; a group of types is a combobox whose list holds them
  const segments = bar.locator('[role=radio], [role=combobox]')
  const count = await segments.count()
  for (let index = 0; index < count; index += 1) {
    const segment = segments.nth(index)
    if ((await segment.getAttribute('role')) === 'radio') {
      names.push((await segment.innerText()).trim())
      continue
    }
    await segment.click()
    const listbox = page.getByRole('listbox').filter({ visible: true })
    await expect(listbox).toBeVisible()
    for (const option of await listbox.getByRole('option').all()) names.push((await option.innerText()).split('\n')[0].trim())
    await page.keyboard.press('Escape')
    await expect(listbox).toHaveCount(0)
  }
  return names
}

const header = (page) => page.locator('[data-app-header]')
const headerMoment = (page) => header(page).getByRole('button', { name: /ASAP/ })
const notScrollingSideways = (page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) <= document.documentElement.clientWidth)

test.describe('order types and scheduling follow order_types_allowed and the one preorder rule', () => {
  test('A. header: the selector offers the four allowed types; the moment follows type and setting', async ({ app, page }) => {
    test.skip(!isDesktop(page), 'The header row carries the order context from 1024px; the phone is case C.')
    await open(app, 7, '0')
    await waitForListing(page)
    const bar = header(page).getByRole('radiogroup', { name: 'Order type' })
    await expect(bar).toBeVisible()

    // the capsule lists the four allowed types and no other
    const offered = await offeredTypes(page, header(page))
    expect([...offered].sort()).toEqual(ALL_TYPES)
    for (const other of OTHER_TYPES) expect(offered).not.toContain(other)
    await expect(header(page).getByText(/Seat delivery/)).toHaveCount(0)

    // catering delivery with the setting off: the moment control shows (catering always schedules)
    await expect(headerMoment(page)).toBeVisible()
    expect(await notScrollingSideways(page)).toBe(true)
    if (process.env.ORDER_TYPE_SHOTS_DIR) await page.screenshot({ path: `${process.env.ORDER_TYPE_SHOTS_DIR}/A-catering-off-${page.viewportSize().width}.png` })
  })

  for (const [label, type, setting, shown] of [
    ['catering pickup (8), setting 0', 8, '0', true],
    ['delivery (1), setting 0', 1, '0', false],
    ['pickup (2), setting 0', 2, '0', false],
    ['delivery (1), setting absent', 1, null, false],
    ['catering delivery (7), setting absent', 7, null, true],
    ['delivery (1), setting 1', 1, '1', true]
  ]) {
    test(`A. header moment: ${label} -> ${shown ? 'shown' : 'hidden'}`, async ({ app, page }) => {
      test.skip(!isDesktop(page), 'The header row carries the moment from 1024px; the phone is case C.')
      await open(app, type, setting)
      await expect(header(page).getByRole('radiogroup', { name: 'Order type' })).toBeVisible()
      // the type of the route is the one the order has: its radio (or its group's select) is the chosen one
      if (shown) await expect(headerMoment(page)).toBeVisible()
      else {
        await expect(headerMoment(page)).toHaveCount(0)
        // nothing of the moment anywhere in the page's order bars either
        await expect(page.locator("[data-doc-control='order-moment-open']")).toHaveCount(0)
      }
      expect(await notScrollingSideways(page)).toBe(true)
    })
  }

  test('B. preorder page: catering with the setting off shows the date and time block, not the closed message', async ({ app, page }) => {
    await open(app, 7, '0')
    const preorder = await openPreorder(page)
    await expect(preorder).toHaveAttribute('data-doc-variant', 'catering')
    await expect(preorder.locator("[data-doc-section='business-preorder-date-time']")).toBeVisible()
    await expect(preorder.getByText('The business is closed at the moment')).toHaveCount(0)
    expect(await notScrollingSideways(page)).toBe(true)
    if (process.env.ORDER_TYPE_SHOTS_DIR) await page.screenshot({ path: `${process.env.ORDER_TYPE_SHOTS_DIR}/B-catering-off-${page.viewportSize().width}.png` })
  })

  test('B. preorder page: catering pickup with the setting absent also shows the block', async ({ app, page }) => {
    await open(app, 8, null)
    const preorder = await openPreorder(page)
    await expect(preorder.locator("[data-doc-section='business-preorder-date-time']")).toBeVisible()
    await expect(preorder.getByText('The business is closed at the moment')).toHaveCount(0)
  })

  // a type that is not catering schedules only with the setting: without it the closed store's row has no Schedule
  for (const [label, setting] of [['off', '0'], ['absent', null]]) {
    test(`B. preorder page: delivery with the setting ${label} offers no Schedule on a closed store`, async ({ app, page }) => {
      await open(app, 1, setting)
      const listing = await waitForListing(page)
      await expect(listing.getByText('Fixture Bakery', { exact: true })).toBeVisible()
      await expect(listing.getByRole('button', { name: 'Schedule · Fixture Bakery' })).toHaveCount(0)
      await expect(page.locator("[data-doc-section='business-preorder-dialog']")).toHaveCount(0)
      expect(await notScrollingSideways(page)).toBe(true)
    })
  }

  test('C. phone: the header has no type list; the order bar offers the four types and the catering moment', async ({ app, page }) => {
    test.skip(isDesktop(page), 'The phone is the order bar, not the header row.')
    await open(app, 7, '0')
    await waitForListing(page)
    // no type list in the header
    await expect(header(page).getByRole('radiogroup', { name: 'Order type' })).toHaveCount(0)
    const bar = page.getByLabel('Your order', { exact: true }).first()
    await expect(bar).toBeVisible()
    expect([...await offeredTypes(page, bar)].sort()).toEqual(ALL_TYPES)
    // catering with the setting off: the bar has the moment control
    await expect(bar.locator("[data-doc-control='order-moment-open']")).toBeVisible()
    expect(await notScrollingSideways(page)).toBe(true)
    if (process.env.ORDER_TYPE_SHOTS_DIR) await page.screenshot({ path: `${process.env.ORDER_TYPE_SHOTS_DIR}/C-catering-off-${page.viewportSize().width}.png` })
  })

  for (const [label, type, setting, shown] of [
    ['delivery (1), setting 0', 1, '0', false],
    ['delivery (1), setting absent', 1, null, false],
    ['delivery (1), setting 1', 1, '1', true]
  ]) {
    test(`C. phone order bar moment: ${label} -> ${shown ? 'shown' : 'hidden'}`, async ({ app, page }) => {
      test.skip(isDesktop(page), 'The phone is the order bar, not the header row.')
      await open(app, type, setting)
      await waitForListing(page)
      const bar = page.getByLabel('Your order', { exact: true }).first()
      await expect(bar).toBeVisible()
      await expect(bar.getByRole('radiogroup', { name: 'Order type' })).toBeVisible()
      await expect(bar.locator("[data-doc-control='order-moment-open']")).toHaveCount(shown ? 1 : 0)
    })
  }
})
