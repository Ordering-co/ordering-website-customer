import { expect, test } from '../lib/fixtures.js'
import { loadFixture } from '../docs/lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes / how the web starts in an order type, in the browser, over the real app with the whole
// API mocked (the `business-menu` docs fixture), at 390 and 1440 px and with two of the design system's themes.
//   1. `order_types_allowed = 6|2` + `store_entry_order_type = seatdelivery`: a link to a store in a clean session
//      starts in pickup (2); no write, no URL and no localStorage value ever carries type 6; the selector offers pickup only.
//   2. `?order_type=6` in the URL is ignored (the web does not support seat delivery) and never persisted.
//   3. a signed-in customer (no address, no cart) whose entry type differs from the current one, with the order options
//      write that never answers: the menu opens within seconds and without the boot spinner (the gate lets go at
//      the entry write timeout, 4 s).
//   4. `store_entry_order_type = reservation` with `9|2`: the entry type is 9.
// Every write (POST/PUT/PATCH/DELETE) and every storage write is recorded; nothing here orders or changes a real setting.
const FIXTURE = 'business-menu'
const THEMES = ['defaults', 'grill']
const STORE = '/store/synthetic-market'
const SEARCH = '/search?lat=30.2672&lng=-97.7431'
const WRITES = ['POST', 'PUT', 'PATCH', 'DELETE']
// about 6 s: the entry write's own timeout is 4 s, plus the page's load
const MENU_BUDGET_MS = 6500

let envelopes
test.beforeAll(async ({ browser }) => {
  // the dev server serves the design system's test themes; that page is never the app, so nothing leaves for a real API
  const page = await browser.newPage()
  await page.route((url) => url.origin !== APP_ORIGIN, (route) => route.abort())
  const themesModule = '/src/ui/src/design-system/preview/themes.js'
  await page.goto(`${APP_ORIGIN}${themesModule}`)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})

const config = (key, value) => ({ key, value })
const isDesktop = (page) => page.viewportSize().width >= 1024

// does the value carry an order type 6 (a `type` or `order_type` key, at any depth, or the same inside a JSON string)?
const carriesSeat = (value) => {
  if (typeof value === 'string') {
    try { return carriesSeat(JSON.parse(value)) } catch { return false }
  }
  if (Array.isArray(value)) return value.some(carriesSeat)
  if (value && typeof value === 'object') {
    return Object.entries(value).some(([key, child]) => (['type', 'order_type'].includes(key) && String(child) === '6') || carriesSeat(child))
  }
  return false
}
const SEAT_IN_URL = /[?&](?:order_)?type=6(?!\d)/

// Records, from before the first script of the app: every request that leaves (writes with their body), and every
// localStorage write (key and value), so a 6 that was stored and then replaced is still seen.
const record = async (page) => {
  const log = { requests: [], writes: [] }
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.origin === APP_ORIGIN) return
    const entry = { method: request.method(), url: url.pathname + url.search, body: request.postData() }
    log.requests.push(entry)
    if (WRITES.includes(entry.method)) log.writes.push(entry)
  })
  await page.addInitScript(() => {
    window.__STORED__ = []
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (this === window.localStorage) window.__STORED__.push({ key, value: String(value) })
      return set.call(this, key, value)
    }
  })
  return log
}

const stored = (page) => page.evaluate(() => ({ writes: window.__STORED__, now: Object.fromEntries(Object.entries(window.localStorage)) }))

const expectNoSeat = async (page, log, at) => {
  expect(log.requests.filter((entry) => SEAT_IN_URL.test(entry.url)).map((entry) => entry.url), `${at} a request URL carries type 6`).toEqual([])
  expect(log.writes.filter((entry) => carriesSeat(entry.body)).map((entry) => `${entry.method} ${entry.url} ${entry.body}`), `${at} a write carries type 6`).toEqual([])
  const storage = await stored(page)
  expect(storage.writes.filter(({ value }) => carriesSeat(value)).map(({ key }) => key), `${at} localStorage was written with type 6`).toEqual([])
  expect(Object.entries(storage.now).filter(([, value]) => carriesSeat(value)).map(([key]) => key), `${at} localStorage holds type 6`).toEqual([])
}

// the `type` the store page asked its business with (the order type the page is in)
const businessTypes = (log) => log.requests
  .filter((entry) => entry.method === 'GET' && /\/business\/[^/?]+\?/.test(entry.url))
  .map((entry) => new URL(entry.url, APP_ORIGIN).searchParams.get('type'))

// The order types the capsule offers (the header's row from 1024 px, the order bar under it): its radios plus the options of
// each group's select. With a single type the control may be a plain label, so its text is read as well.
const offeredTypes = async (page) => {
  const scope = isDesktop(page) ? page.locator('[data-app-header]') : page.getByLabel('Your order', { exact: true }).first()
  await expect(scope).toBeVisible()
  const names = []
  const bar = scope.getByRole('radiogroup', { name: 'Order type' })
  if (await bar.count()) {
    const segments = bar.locator('[role=radio], [role=combobox]')
    for (let index = 0; index < await segments.count(); index += 1) {
      const segment = segments.nth(index)
      if ((await segment.getAttribute('role')) === 'radio') { names.push((await segment.innerText()).trim()); continue }
      await segment.click()
      const listbox = page.getByRole('listbox').filter({ visible: true })
      await expect(listbox).toBeVisible()
      for (const option of await listbox.getByRole('option').all()) names.push((await option.innerText()).split('\n')[0].trim())
      await page.keyboard.press('Escape')
      await expect(listbox).toHaveCount(0)
    }
  }
  // what is chosen: the checked radio, or the trigger of a group's select
  const chosen = scope.locator('[role=radio][aria-checked=true], [role=combobox]')
  const selected = (await chosen.allInnerTexts()).map((text) => text.replaceAll(/\s+/g, ' ').trim()).filter(Boolean)
  return { names, selected, text: (await scope.innerText()).replaceAll(/\s+/g, ' ').trim() }
}

const optionsRoutes = async ({ type = 1, putDelayMs = 0 } = {}) => {
  const donor = await loadFixture('choose-location-order-type')
  const own = (route) => ({ ...route, assert: undefined })
  const kept = donor.routes.filter(({ pattern }) => /users|addresses/.test(pattern) && !/order_options/.test(pattern)).map(own)
  const options = { user_id: 9101, type }
  return [
    ...kept.map((route) => (route.method === 'GET' && /users\/9101\/addresses/.test(route.pattern) ? { ...route, response: { error: false, result: [] } } : route)),
    { method: 'GET', pattern: '^/v400/en/docsmarket/order_options(?:\\?.*)?$', response: { error: false, result: options } },
    // the write answers with what it was given, or never does (the guard waits `delayMs` before answering)
    { method: 'PUT', pattern: '^/v400/en/docsmarket/order_options(?:\\?.*)?$', transport: { delayMs: putDelayMs }, response: { error: false, result: { ...options, type: 2 } } }
  ]
}

// Opens the store (or another route) as the fixture's site, painted by `theme`, with the project's configs set in memory only.
const open = async (app, page, route, { theme, configs, authenticated = false, routes = [] }) => {
  const log = await record(page)
  const startedAt = Date.now()
  await app.open(FIXTURE, route, {
    authenticated,
    clock: false,
    mutate: async (fixture) => {
      fixture.firstLoad.theme = { version: 2, values: envelopes[theme].values }
      for (const [key, value] of Object.entries(configs)) fixture.firstLoad.configs[key] = config(key, value)
      // a clean session: no order options kept from an earlier visit
      delete fixture.localStorage.options
      fixture.routes.unshift(...routes)
      if (authenticated) {
        const { authSession } = await loadFixture('addresses')
        authSession.user.id = 9101
        fixture.authSession = authSession
      }
    }
  })
  return { log, startedAt }
}

const menu = (page) => page.locator("[data-doc-section='business-menu'][data-doc-state]")
const menuReady = async (page) => {
  await expect(menu(page)).toHaveAttribute('data-doc-state', 'results')
  await expect(menu(page).getByText('Synthetic Market Kitchen')).toBeVisible()
}
const shot = async (page, name) => {
  if (process.env.SETTINGS_BOOT_SHOTS_DIR) await page.screenshot({ path: `${process.env.SETTINGS_BOOT_SHOTS_DIR}/${name}-${page.viewportSize().width}.png` })
}

for (const theme of THEMES) {
  test.describe(`${theme} theme`, () => {
    test('1. seat delivery named as the entry type, allowed 6|2 -> a direct link starts in pickup, no 6 anywhere', async ({ app, page }) => {
      const { log } = await open(app, page, STORE, { theme, configs: { order_types_allowed: '6|2', store_entry_order_type: 'seatdelivery' } })
      await menuReady(page)
      await app.settle()
      const at = `[1 ${theme} @ ${page.viewportSize().width}px]`
      expect(businessTypes(log), `${at} the business was asked in pickup`).toEqual(['2'])
      await expectNoSeat(page, log, at)
      const { names, text } = await offeredTypes(page)
      expect(text, `${at} the selector shows pickup`).toContain('Pickup')
      expect(text, `${at} the selector never offers seat delivery`).not.toMatch(/Seat delivery/)
      for (const other of ['Delivery', 'Eat in', 'Curbside', 'Drive thru', 'Reservation']) expect(names, `${at} only pickup is offered`).not.toContain(other)
      await expect(page.getByText(/Seat delivery/)).toHaveCount(0)
      await shot(page, `1-${theme}`)
    })

    test('2a. ?order_type=6 on a store link is ignored and never persisted', async ({ app, page }) => {
      // 6 is in the allowed list on purpose: without the web's own list it would be applied
      const { log } = await open(app, page, `${STORE}?order_type=6`, { theme, configs: { order_types_allowed: '1|2|6', store_entry_order_type: 'pickup' } })
      await menuReady(page)
      await app.settle()
      const at = `[2a ${theme} @ ${page.viewportSize().width}px]`
      expect(businessTypes(log), `${at} the business was asked in pickup, the entry type`).toEqual(['2'])
      await expectNoSeat(page, log, at)
      const { names, text } = await offeredTypes(page)
      expect(text).not.toMatch(/Seat delivery/)
      expect(names).not.toContain('Seat delivery')
      await shot(page, `2a-${theme}`)
    })

    test('2b. ?order_type=6 on the search link is ignored and never persisted', async ({ app, page }) => {
      const { log } = await open(app, page, `${SEARCH}&order_type=6`, { theme, configs: { order_types_allowed: '1|2|6', default_order_type: 'pickup' } })
      await expect(page.locator("[data-doc-section='businesses-list']")).toBeVisible()
      await app.settle()
      const at = `[2b ${theme} @ ${page.viewportSize().width}px]`
      await expectNoSeat(page, log, at)
      const { names, text } = await offeredTypes(page)
      expect(text, `${at} the selector never shows seat delivery`).not.toMatch(/Seat delivery/)
      expect(names).not.toContain('Seat delivery')
      expect(names, `${at} the selector offers delivery and pickup`).toEqual(expect.arrayContaining(['Delivery', 'Pickup']))
      await shot(page, `2b-${theme}`)
    })

    test(`3. a write of the entry type that never answers does not hold the boot (menu in < ${MENU_BUDGET_MS / 1000} s, no spinner)`, async ({ app, page }) => {
      // the current type is delivery (1), the entry type is pickup (2): the entry writes it; the PUT answers after a minute
      const routes = await optionsRoutes({ type: 1, putDelayMs: 60000 })
      const { log, startedAt } = await open(app, page, STORE, { theme, authenticated: true, routes, configs: { order_types_allowed: '1|2', store_entry_order_type: 'pickup', default_order_type: 'delivery' } })
      await menuReady(page)
      const elapsed = Date.now() - startedAt
      const at = `[3 ${theme} @ ${page.viewportSize().width}px]`
      const puts = log.writes.filter((entry) => entry.method === 'PUT' && /\/order_options/.test(entry.url))
      expect(puts.length, `${at} the entry fired its order options write`).toBeGreaterThanOrEqual(1)
      expect(puts.map((entry) => JSON.parse(entry.body).type), `${at} the write carries the entry type`).toContain(2)
      expect(elapsed, `${at} the menu opened in ${elapsed} ms`).toBeLessThan(MENU_BUDGET_MS)
      await expect(page.locator("[data-doc-section='global-boot-loading']")).toHaveCount(0)
      await expect(page.getByText('Pickup').first()).toBeVisible()
      test.info().annotations.push({ type: 'menu-ms', description: String(elapsed) })
      // the type was applied locally while the write hangs, and kept
      expect(JSON.parse((await stored(page)).now.options).type, `${at} the entry type stays applied locally`).toBe(2)
      await expectNoSeat(page, log, at)
      await shot(page, `3-${theme}`)
    })

    test('4. store_entry_order_type = reservation with 9|2 -> the entry type is 9', async ({ app, page }) => {
      const { log } = await open(app, page, STORE, { theme, configs: { order_types_allowed: '9|2', store_entry_order_type: 'reservation' } })
      await menuReady(page)
      await app.settle()
      const at = `[4 ${theme} @ ${page.viewportSize().width}px]`
      expect(businessTypes(log), `${at} the business was asked in reservation`).toEqual(['9'])
      const storage = await stored(page)
      expect(JSON.parse(storage.now.options ?? '{"type":9}').type, `${at} the stored options, if any, are reservation`).toBe(9)
      const { names, selected, text } = await offeredTypes(page)
      expect(names, `${at} the selector offers reservation and pickup (9|2)`).toEqual(expect.arrayContaining(['Pickup', 'Reservation']))
      expect(selected, `${at} reservation is the chosen type`).toContain('Reservation')
      test.info().annotations.push({ type: 'selector', description: `${JSON.stringify(names)} chosen ${JSON.stringify(selected)} | ${text}` })
      await shot(page, `4-${theme}`)
    })
  })
}
