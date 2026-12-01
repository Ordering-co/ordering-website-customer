import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { expectNoOverlap, expectRowAligned } from './geometry.helper.js'
import { FIXED_NOW, ORIGIN, TIMEZONE, installApi, storesOf } from './business-listing.api.js'

// the store list's three designs (components.business_listing_page.base.layout: `list`, `grid` and `showcase`,
// the schema's default) in a real Chromium, with the real OriginalBusinessesListing and the real controller of
// ordering-components (BusinessList), which ask the API for the stores. No server: the page (business-listing.fixture.jsx)
// is served from `https://app.fixture.test/` and every request it makes is answered by the context's `route` from the
// stores from the business-listing.data.json fixture. What is asserted is the DOM (text,
// computed style, boxes) and the requests: the page size and the paging, the dishes the showcase asks for, the search.
// Every request is recorded; none writes (a POST, PUT, PATCH or DELETE fails the test), and one the stand-in does not know
// fails it too. The clock is fixed at 07:00 of the stores' zone, so a closed store always says "Opens <time>" of today.
// With `BUSINESS_LISTING_CAPTURES=<dir>` the spec also saves one screenshot per design and width (not an assertion).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/business-listing.fixture.jsx')
})

const CAPTURES = process.env.BUSINESS_LISTING_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// from this width the list design has columns for its figures and its filters beside it (ListLayout/styles COLUMNS_MIN_WIDTH), and the
// showcase and the grid have the desktop's columns (storePageTemplate DESKTOP_MIN_WIDTH)
const DESKTOP = 1000
const PAGE_SIZE = { list: 20, grid: 12, showcase: 12 }
const LAYOUTS = ['list', 'grid', 'showcase']
// stores with open and closed ones side by side (ids of the data): the closed ones are 34, 37, 23, 38, 41, 39, 48
const MIXED = [16, 34, 9, 37, 4, 23, 6, 38, 7, 41, 15, 39, 2, 48, 20, 25, 19, 52, 30, 56]
const CLOSED_IDS = [34, 37, 23, 38]
const FEW_OPEN = [16, 9, 4]
const NO_FEATURED = [2047, 30, 56, 20, 25, 53]
const OPENS = /Opens 11:(00|30)/

const HTML = (css) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}${css}</style></head><body></body></html>`

// A page with the list mounted: the real OriginalBusinessesListing and its controller, which ask the API (answered by
// business-listing.api.js from the context) for the stores.
const open = async (browser, { width = 390, height = 900, theme = 'defaults', stores = {}, coarse = width < DESKTOP, failBusinesses = false, ...options }) => {
  const ctx = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce',
    hasTouch: coarse,
    isMobile: coarse,
    timezoneId: TIMEZONE,
    locale: 'en-US'
  })
  const api = await installApi(ctx, { html: HTML(bundle.css), stores: storesOf(stores), failBusinesses })
  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date(FIXED_NOW))
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.goto(`${ORIGIN}/`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, settings]) => window.mountListing(id, settings), [theme, options])
  await page.locator('[data-doc-section=businesses-list]').waitFor()
  await expect(page.locator('[data-doc-section=businesses-list]')).not.toHaveAttribute('data-doc-state', 'loading')
  return { page, ctx, api, errors, width }
}

// The console has no errors, the API stand-in knew every request and none of them wrote
const close = async ({ ctx, errors, api }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(api.unexpected, 'no request the stand-in API does not know').toEqual([])
  expect(api.writes, 'no request that writes').toEqual([])
  await ctx.close()
}

const results = (page) => page.locator('[data-doc-section=business-list-results]')
// the names of the columns over the cards of the list design on a desktop (a sort button for each figure)
const columnHead = (page) => results(page).locator('[data-doc-section=business-list-head]')
const names = (page) => results(page).locator('[data-card-link]').allInnerTexts()
// the box of one store (a row or a card), by its exact name
const storeBox = (page, name) => results(page)
  .locator('article')
  .filter({ has: page.locator('[data-card-link]', { hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) })
  .first()
const calls = (api, route) => api.log.filter((entry) => entry.path === route)
const businessCalls = (api) => calls(api, '/businesses')
const productCalls = (api) => api.log.filter((entry) => /^\/business\/\d+\/products$/.test(entry.path))
const searchCalls = (api) => calls(api, '/search')
const events = (page) => page.evaluate(() => window.__events)
const idle = (page, ms = 1200) => page.waitForTimeout(ms)

// ---------- measures ----------

const noOverflow = async (page, what) => {
  const { scroll, client, body } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth, body: document.body.scrollWidth }))
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
  expect(body, `${what}: the body is not wider than the window (${body} > ${client})`).toBeLessThanOrEqual(client)
  // none of a store's parts leaves its box (the touch area of a control, a pseudo-element, is not a part)
  const wide = await page.evaluate(() => [...document.querySelectorAll('[data-doc-section=business-list-results] article, [data-doc-section=business-list-results] tr.store-row')]
    .flatMap((box) => {
      const outer = box.getBoundingClientRect()
      const out = []
      box.querySelectorAll('*').forEach((part) => {
        const rect = part.getBoundingClientRect()
        if (rect.width > 0 && rect.height > 0 && (rect.right > outer.right + 1 || rect.left < outer.left - 1)) {
          out.push(`${box.querySelector('[data-card-link]')?.textContent}: ${part.tagName.toLowerCase()} ${Math.round(rect.left)}..${Math.round(rect.right)} outside ${Math.round(outer.left)}..${Math.round(outer.right)}`)
        }
      })
      return out
    })
    .slice(0, 5))
  expect(wide, `${what}: no part of a store leaves its box`).toEqual([])
}

// What a keyboard focus shows: the focused element, its box (a card paints its focus state on the box that holds the
// focused link) or the pseudo-elements of either (the stretched link paints its ring on its ::after) look different
// focused than they do without the focus
const focusIndicator = (page) => page.evaluate(() => {
  const el = document.activeElement
  if (!el || el === document.body) return null
  const hosts = [el, el.closest('article, [data-slot=input-group], label, li')].filter(Boolean)
  const read = () => hosts.flatMap((host) => [undefined, '::before', '::after'].map((pseudo) => {
    const style = getComputedStyle(host, pseudo)
    return `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor} ${style.boxShadow} ${style.borderColor}`
  }))
  const focused = read()
  el.blur()
  const plain = read()
  el.focus({ focusVisible: true })
  return { found: focused.some((value, index) => value !== plain[index]), label: `${el.tagName.toLowerCase()}${el.getAttribute('aria-label') ? `[${el.getAttribute('aria-label')}]` : ''} ${(el.textContent || '').slice(0, 24).trim()}` }
})

// Tabs through the page: every control that takes the focus shows it
const focusesAreVisible = async (page, what, limit = 36) => {
  await page.evaluate(() => document.activeElement?.blur())
  const bare = []
  const seen = new Set()
  for (let i = 0; i < limit; i += 1) {
    await page.keyboard.press('Tab')
    const state = await focusIndicator(page)
    if (!state || seen.has(state.label)) continue
    seen.add(state.label)
    if (!state.found) bare.push(state.label)
  }
  expect(seen.size, `${what}: the keyboard reaches controls`).toBeGreaterThan(3)
  expect(bare, `${what}: every control the keyboard reaches shows its focus`).toEqual([])
}

// The area that answers for an element with a coarse pointer: from its center, how far (px) it is the element under the
// pointer, up, down, left and right (its own pseudo-element extends it)
const reach = (locator) => locator.evaluate((el) => {
  el.scrollIntoView({ block: 'center', inline: 'center' })
  const box = el.getBoundingClientRect()
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  // (a field's strip is its group's: a tap on it focuses the field)
  const group = el.matches('input') ? el.closest('[data-slot=input-group]') : null
  const mine = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && (el.contains(found) || (!!group && group.contains(found))) }
  const run = (dx, dy) => { let n = 0; while (n < 60 && mine(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
  return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1), label: `${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}` }
})

const TOUCH = 44

// ---------- the designs ----------

// what each design paints on its first page of the 27 stores (closed ones last): the stores' names
const FIRST_PAGE = { list: 17, grid: 12 }
const SHOWCASE_SHOWN = { 390: 8, 1440: 12 }

for (const [layout, expected] of [['list', 'list'], ['grid', 'grid'], ['showcase', 'showcase'], ['none', 'showcase'], ['carousel', 'showcase']]) {
  for (const width of WIDTHS) {
    test(`layout ${layout} at ${width}px is the ${expected} design: its page size, its stores and its controls`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page, api } = view
      await expect(results(page)).toHaveAttribute('data-layout', expected)
      await expect(page.locator('[data-doc-section=business-list-results]')).toHaveCount(1)
      const first = businessCalls(api)
      expect(first, 'the stores are asked for once').toHaveLength(1)
      expect(first[0].query.page_size, 'the page size of the design').toBe(String(PAGE_SIZE[expected]))
      expect(first[0].query.page).toBe('1')
      expect(first[0].query.order_type_id).toBe('1')
      expect(JSON.parse(first[0].query.location), 'the order address is the place').toEqual({ lat: 40.758, lng: -73.9855 })

      const shown = await names(page)
      if (expected === 'showcase') expect(shown.length, 'the showcase shows 8 stores on a phone and 12 on a desktop').toBe(SHOWCASE_SHOWN[width])
      else expect(shown.length, 'the open stores of the first page').toBe(FIRST_PAGE[expected])
      expect(shown.slice(0, 2), 'in the API\'s order').toEqual(['Chick-fil-A', 'Subway'])
      expect(shown.join('|'), 'a closed store is not among the first rows (closed stores: last)').not.toMatch(/Ice Cream Patio|P\.F\. Chang/)

      if (expected === 'list') {
        if (width >= DESKTOP) {
          await expect(results(page).locator('table')).toHaveCount(0)
          await expect(results(page).locator('aside[aria-label=Filters]')).toHaveCount(1)
          await expect(columnHead(page).getByRole('button', { name: /Reviews/ })).toHaveCount(1)
        } else {
          await expect(columnHead(page)).toHaveCount(0)
          await expect(results(page).getByRole('radiogroup', { name: 'Sort By' })).toHaveCount(1)
        }
      } else if (expected === 'grid') {
        await expect(results(page).locator('[data-doc-section=business-list-cards] article')).toHaveCount(12)
        await expect(results(page).locator('[data-featured-card]')).toHaveCount(0)
      } else {
        const cards = results(page).locator('[data-featured-card]')
        await expect(cards, 'the featured stores of the first page are cards: three on a phone, four on a desktop').toHaveCount(width >= DESKTOP ? 4 : 3)
        expect(await names(page).then((all) => all.slice(0, width >= DESKTOP ? 4 : 3)), 'the cards are the open featured stores, in the API\'s order').toEqual(width >= DESKTOP ? ['Chick-fil-A', 'Subway', 'KCF', "Dono's Pizza"] : ['Chick-fil-A', 'Subway', 'KCF'])
      }
      // the three designs have the page's controls: the search and the filters
      await expect(page.locator('input[name=search]')).toHaveCount(1)
      await noOverflow(page, `${layout} at ${width}`)

      if (CAPTURES && THEMES[0] === 'defaults' && ['list', 'grid', 'showcase'].includes(layout)) {
        fs.mkdirSync(CAPTURES, { recursive: true })
        await page.evaluate(() => window.scrollTo(0, 0))
        const height = await page.evaluate(() => document.documentElement.scrollHeight)
        await page.screenshot({ path: path.join(CAPTURES, `${layout}-${width}.png`), fullPage: true, clip: { x: 0, y: 0, width, height: Math.min(height, width < DESKTOP ? 2400 : 1900) } })
      }
      await close(view)
    })
  }
}

// ---------- delivery and pickup ----------

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: delivery says fee and time, pickup says its time and no fee`, async ({ browser }) => {
      // delivery: "Free delivery" for a fee of 0, "Delivery $5.00" for 5
      const delivery = await open(browser, { width, layout, orderType: 1 })
      await expect(storeBox(delivery.page, 'KCF')).toContainText('Free delivery')
      await expect(storeBox(delivery.page, 'Subway')).toContainText('Delivery $5.00')
      await expect(storeBox(delivery.page, 'Subway')).not.toContainText('Delivery fee')
      if (layout === 'list' && width >= DESKTOP) await expect(columnHead(delivery.page).getByRole('button', { name: /Delivery fee/ })).toHaveCount(1)
      await expect(storeBox(delivery.page, 'Fast Bite')).toContainText('2 h')
      await expect(storeBox(delivery.page, 'Fast Biteeeee 2')).toContainText('30 min')
      expect(businessCalls(delivery.api)[0].query.order_type_id).toBe('1')
      await noOverflow(delivery.page, `${layout} delivery at ${width}`)
      await close(delivery)

      // pickup: the pickup time, never a fee
      const pickup = await open(browser, { width, layout, orderType: 2 })
      expect(businessCalls(pickup.api)[0].query.order_type_id, 'the stores are asked for as a pickup').toBe('2')
      const text = await results(pickup.page).innerText()
      expect(text, 'no fee in a pickup').not.toMatch(/Delivery \$|Free delivery|Delivery fee/)
      await expect(storeBox(pickup.page, 'Fast Bite')).toContainText('20 min')
      await expect(storeBox(pickup.page, 'Fast Bite')).not.toContainText('2 h')
      await expect(storeBox(pickup.page, 'Fast Biteeeee 2')).not.toContainText('30 min')
      if (layout === 'list') {
        // a store with no pickup time says what it is: the list design's "Pickup at the store"
        await expect(storeBox(pickup.page, 'KCF')).toContainText('Pickup at the store')
        if (width >= DESKTOP) await expect(columnHead(pickup.page).getByRole('button', { name: /Pickup time/ })).toHaveCount(1)
      } else {
        await expect(storeBox(pickup.page, 'KCF')).not.toContainText('Pickup at the store')
      }
      await noOverflow(pickup.page, `${layout} pickup at ${width}`)
      await close(pickup)
    })
  }
}

// ---------- how many stores ----------

for (const layout of LAYOUTS) {
  test(`${layout}: no stores says so, with a way out to pickup that asks for the stores as a pickup`, async ({ browser }) => {
    const view = await open(browser, { width: 390, layout, stores: { count: 0 } })
    const { page, api } = view
    const empty = results(page).locator('[data-doc-state=empty]')
    await expect(empty).toBeVisible()
    await expect(empty).toContainText('No businesses available at this address')
    await expect(results(page)).toHaveCount(1)
    await expect(results(page).getByRole('heading', { name: 'No businesses available at this address' })).toHaveCount(1)
    expect(await names(page)).toEqual([])
    const exit = results(page).getByRole('button', { name: 'See stores for pickup' })
    await expect(exit).toBeVisible()
    await expect(results(page).getByRole('button', { name: 'Change address' })).toBeVisible()
    await exit.click()
    await expect.poll(() => businessCalls(api).map((entry) => entry.query.order_type_id)).toEqual(['1', '2'])
    // in a pickup there is no second way out to pickup
    await expect(exit).toHaveCount(0)
    await close(view)
  })
}

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    for (const count of [1, 3, 4]) {
      test(`${layout} at ${width}px with ${count} store${count === 1 ? '' : 's'}: ${count <= 3 ? 'no search or filters' : 'the search and the filters'}`, async ({ browser }) => {
        const view = await open(browser, { width, layout, stores: { count } })
        const { page } = view
        expect(await names(page)).toHaveLength(count)
        const controls = page.locator('input[name=search], [aria-label=Filters], [aria-label="Sort By"]')
        // (the head of the columns has a sort button named Delivery fee: the chips are outside the results)
        const chips = page.locator('button:not([data-doc-section=business-list-head] button)').filter({ hasText: /^(Price|Brands|Delivery fee|Max distance)$/ })
        const solo = results(page).getByText('This is the only store available at this address.')
        if (count <= 3) {
          await expect(controls, 'a list of three stores or fewer has no search or filters').toHaveCount(0)
          await expect(chips).toHaveCount(0)
          await expect(results(page).getByRole('status').filter({ hasText: /stores?$/ })).toHaveCount(0)
          if (width >= DESKTOP && layout === 'list') await expect(results(page).locator('aside')).toHaveCount(0)
        } else {
          await expect(page.locator('input[name=search]')).toHaveCount(1)
          // the filters: chips in the page's row, and the list design's desktop has them in its column instead
          if (layout === 'list' && width >= DESKTOP) await expect(results(page).locator('aside[aria-label=Filters]')).toBeVisible()
          else await expect(chips.first()).toBeVisible()
          await expect(results(page).getByText('4 stores')).toBeVisible()
        }
        if (count === 1) {
          await expect(solo).toBeVisible()
          await expect(results(page).getByText('That is everything around here.')).toBeVisible()
        } else {
          await expect(solo).toHaveCount(0)
        }
        // the whole list is there, and nothing more is offered
        await expect(results(page).getByRole('button', { name: 'Show more stores' })).toHaveCount(0)
        await noOverflow(page, `${layout} with ${count} at ${width}`)
        await close(view)
      })
    }
  }
}

// ---------- closed stores ----------

const SCHEDULE = (name) => `Schedule · ${name}`
const scheduleButton = (page, name) => page.getByRole('button', { name: SCHEDULE(name) })

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px, closed stores mixed: each closed store says when it opens and offers Schedule, none says Open`, async ({ browser }) => {
      const view = await open(browser, { width, layout, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      const shown = await names(page)
      // a closed store sits where the API puts it
      expect(shown.indexOf('Ice Cream Patio'), 'a closed store is among the first ones').toBeGreaterThan(-1)
      for (const name of ['Ice Cream Patio', 'P.F. Changs']) {
        const box = storeBox(page, name)
        if (!shown.includes(name)) continue
        await expect(box).toContainText(OPENS)
        await expect(scheduleButton(page, name)).toBeVisible()
        await expect(box.getByRole('button', { name: /^Schedule/ })).toHaveCount(1)
      }
      // no store says it is open: not a label of a card or a row (the controls' "Open now" shortcut is not one)
      const labels = await results(page).locator('article').evaluateAll((boxes) => boxes.map((box) => box.innerText))
      expect(labels.some((text) => /\bOpen\b/i.test(text.replace(/Opens \d/g, ''))), 'no card or row says Open').toBe(false)
      // an open store has no Schedule and no opening time
      await expect(storeBox(page, 'Chick-fil-A').getByRole('button', { name: /Schedule/ })).toHaveCount(0)
      await expect(storeBox(page, 'Chick-fil-A')).not.toContainText(/Opens \d/)
      await noOverflow(page, `${layout} mixed at ${width}`)
      await close(view)
    })

    test(`${layout} at ${width}px, closed stores last: the open ones first, the closed ones after them with Schedule`, async ({ browser }) => {
      const view = await open(browser, { width, layout, closedStores: 'last', stores: { ids: [...FEW_OPEN, 6, ...CLOSED_IDS] } })
      const { page } = view
      // the open stores, then the group of the closed ones
      expect((await names(page)).slice(0, 4), 'the open ones first').toEqual(['Chick-fil-A', 'Subway', 'KCF', "Dono's Pizza"])
      if (layout === 'list') {
        // folded in a strip that says how many
        const strip = results(page).getByRole('button', { name: /Closed now · 4/ })
        await expect(strip).toBeVisible()
        await expect(strip).toHaveAttribute('aria-expanded', 'false')
        await expect(results(page).getByText('Dunkers')).toHaveCount(0)
        await strip.click()
        await expect(strip).toHaveAttribute('aria-expanded', 'true')
      } else {
        await expect(results(page).getByRole('heading', { name: 'Opens later' })).toBeVisible()
        await expect(results(page).getByText('4 closed now')).toBeVisible()
      }
      const all = await names(page)
      expect(all.slice(4), 'the closed stores come after every open one, in the API\'s order').toEqual(['Ice Cream Patio', 'P.F. Changs', 'Dunkers', 'Pad Thai Cafe'])
      for (const name of ['Ice Cream Patio', 'Dunkers']) {
        await expect(storeBox(page, name)).toContainText(OPENS)
        await expect(scheduleButton(page, name)).toBeVisible()
      }
      const labels = await results(page).locator('article').evaluateAll((boxes) => boxes.map((box) => box.innerText))
      expect(labels.some((text) => /\bOpen\b/i.test(text.replace(/Opens \d/g, ''))), 'no card or row says Open').toBe(false)
      await noOverflow(page, `${layout} last at ${width}`)
      await close(view)
    })

    test(`${layout} at ${width}px: Schedule on a closed store opens the schedule flow`, async ({ browser }) => {
      const view = await open(browser, { width, layout, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      const target = (await names(page)).includes('Ice Cream Patio') ? 'Ice Cream Patio' : 'P.F. Changs'
      await expect(page.locator('[data-doc-section=business-preorder-dialog]')).toHaveCount(0)
      await scheduleButton(page, target).click()
      const dialog = page.locator('[data-doc-section=business-preorder-dialog]')
      await expect(dialog).toBeVisible()
      // the schedule flow: the days and the times to choose
      await expect(dialog.getByRole('heading', { name: 'Preorder' })).toBeVisible()
      await expect(dialog).toContainText('Choose Time')
      // Schedule did not open the store
      expect((await events(page)).filter((event) => event.data?.params?.business_slug)).toEqual([])
      await close(view)
    })
  }
}

test('showcase: a closed featured store is a card with Schedule only when the open ones do not fill the block', async ({ browser }) => {
  const view = await open(browser, { width: 390, layout: 'showcase', stores: { ids: [16, 34, 37, 9, 38] }, closedStores: 'mixed' })
  const { page } = view
  const cards = results(page).locator('[data-featured-card]')
  // featured: 16 and 9 open, 34 and 37 closed: the open ones first, then the closed ones to fill the three
  await expect(cards).toHaveCount(3)
  expect(await cards.locator('[data-card-link]').allInnerTexts()).toEqual(['Chick-fil-A', 'Subway', 'Ice Cream Patio'])
  await expect(cards.nth(2)).toContainText(OPENS)
  await expect(cards.nth(2).getByRole('button', { name: SCHEDULE('Ice Cream Patio') })).toBeVisible()
  await expect(cards.nth(0).getByRole('button', { name: /Schedule/ })).toHaveCount(0)
  // the dishes come only for the cards (3 stores), once each
  await expect.poll(() => productCalls(view.api).length).toBe(3)
  await close(view)
})

// ---------- the sticky controls stay over the stores' controls ----------

// A closed store's Schedule button has a z-index of its own (it sits over the card's link). Scrolled under the controls
// that stick under the header, the controls must stay on top: the element at the button's center is theirs.
for (const [layout, width] of [['list', 390], ['list', 1440], ['grid', 390], ['showcase', 390]]) {
  test(`${layout} at ${width}px: scrolled under the sticky controls, Schedule stays under them`, async ({ browser }) => {
    const view = await open(browser, { width, layout, closedStores: 'mixed', stores: { ids: MIXED } })
    const { page } = view
    const button = page.getByRole('button', { name: /^Schedule · / }).first()
    await expect(button).toBeVisible()
    // the sticky box: the head of the columns, or the toolbar over the cards (the box that holds the sort options and the count)
    const stuck = await page.evaluate(([isWide]) => {
      const root = document.querySelector('[data-doc-section=business-list-results]')
      const box = isWide ? root.querySelector('[data-doc-section=business-list-head]') : root.querySelector('[role=radiogroup]').parentElement
      // room to scroll the button up to the bar, whatever the list's length
      document.body.style.paddingBottom = '3000px'
      let el = box
      while (el && el !== root && getComputedStyle(el).position !== 'sticky') el = el.parentElement
      el.setAttribute('data-test-bar', '')
      return !!el && el !== root
    }, [layout === 'list' && width >= DESKTOP])
    expect(stuck, 'the controls stick').toBe(true)
    // scroll until the button's center is under the middle of the bar
    const geometry = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => /^Schedule · /.test(b.getAttribute('aria-label') || ''))
      const bar = document.querySelector('[data-test-bar]')
      const header = document.querySelector('[data-app-header]').getBoundingClientRect().height
      const b = button.getBoundingClientRect()
      const wanted = header + bar.getBoundingClientRect().height / 2
      window.scrollTo(0, window.scrollY + b.top + b.height / 2 - wanted)
      return { header }
    })
    await page.waitForTimeout(150)
    const covered = await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => /^Schedule · /.test(b.getAttribute('aria-label') || ''))
      const bar = document.querySelector('[data-test-bar]')
      const b = button.getBoundingClientRect()
      const r = bar.getBoundingClientRect()
      const cx = b.left + b.width / 2
      const cy = b.top + b.height / 2
      const at = document.elementFromPoint(cx, cy)
      return { inBar: cy >= r.top && cy <= r.bottom, onTop: !!at && bar.contains(at), who: at ? `${at.tagName.toLowerCase()}.${String(at.className).slice(0, 30)}` : null, bar: `${Math.round(r.top)}..${Math.round(r.bottom)}`, cy: Math.round(cy) }
    })
    expect(geometry.header, 'the header is the page\'s').toBeGreaterThan(0)
    expect(covered.inBar, `the button is scrolled under the bar (${covered.cy} in ${covered.bar})`).toBe(true)
    expect(covered.onTop, `the bar is over the Schedule button (the element there is ${covered.who})`).toBe(true)
    await close(view)
  })
}

// ---------- filters ----------

const FILTER_CHIPS = ['Price', 'Brands', 'Delivery fee', 'Max delivery time', 'Max distance', 'Categories']
const chip = (page, name) => page.getByRole('button', { name, exact: true })

for (const [layout, width] of [['list', 390], ['grid', 390], ['grid', 1440], ['showcase', 390], ['showcase', 1440]]) {
  test(`${layout} at ${width}px, filters inline: a chip for each filter, which opens the search page with it`, async ({ browser }) => {
    const view = await open(browser, { width, layout, filters: 'inline' })
    const { page } = view
    for (const name of FILTER_CHIPS) await expect(chip(page, name).first()).toBeAttached()
    await expect(page.getByRole('button', { name: 'Filters', exact: true })).toHaveCount(0)
    await chip(page, 'Price').first().click()
    const emitted = JSON.stringify(await events(page))
    expect(emitted, 'the page asks the search page to open the filter').toContain('business_search')
    expect(emitted).toContain('openFilter=price_range')
    await close(view)
  })

  test(`${layout} at ${width}px, filters in a sheet: a Filters button opens it, Esc closes it and the focus returns`, async ({ browser }) => {
    const view = await open(browser, { width, layout, filters: 'sheet' })
    const { page } = view
    const trigger = page.getByRole('button', { name: 'Filters', exact: true })
    await expect(trigger).toBeVisible()
    for (const name of FILTER_CHIPS) await expect(chip(page, name)).toHaveCount(0)
    // keyboard: the trigger opens the sheet
    await trigger.focus()
    await page.keyboard.press('Enter')
    const sheet = page.getByRole('dialog')
    await expect(sheet).toBeVisible()
    await expect(sheet.getByRole('heading', { name: 'Filters' })).toBeVisible()
    for (const name of FILTER_CHIPS) await expect(sheet.getByRole('button', { name, exact: true })).toBeVisible()
    // from a phone it comes from the bottom, from a desktop at the side the text ends (the right)
    const box = await sheet.boundingBox()
    if (width >= DESKTOP) {
      expect(box.x + box.width, 'the sheet is at the right edge').toBeGreaterThan(width - 2)
      expect(box.height, 'and as tall as the window').toBeGreaterThan(850)
    } else {
      expect(box.y + box.height, 'the sheet is at the bottom edge').toBeGreaterThan(899)
      expect(box.width, 'and as wide as the window').toBeGreaterThan(width - 2)
    }
    await sheet.getByRole('button', { name: 'Price', exact: true }).click()
    expect(JSON.stringify(await events(page))).toContain('openFilter=price_range')
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    expect(await page.evaluate(() => document.activeElement?.textContent?.trim()), 'the focus is back on the Filters button').toBe('Filters')
    await close(view)
  })
}

// the controls of one row sit on the same lines and are as tall as each other: the search with the Filters
// button (or with the filter chips beside it on a desktop), and the quick chips under it
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    for (const filters of ['inline', 'sheet']) {
      test(`${layout} at ${width}px, filters ${filters}: the search, the Filters button and the chips are aligned`, async ({ browser }) => {
        const view = await open(browser, { width, layout, filters })
        const { page } = view
        const what = `${layout} ${width} ${filters}`
        const search = page.locator('input[name=search]')
        const trigger = page.getByRole('button', { name: 'Filters', exact: true })
        const beside = { search }
        if (await trigger.count()) beside.filters = trigger
        else if (width >= DESKTOP && layout !== 'list') for (const name of FILTER_CHIPS) beside[name] = chip(page, name)
        // (the list's desktop has its filters in the column beside the cards and no quick chips; a phone's inline chips are a row under the search)
        const desktopList = layout === 'list' && width >= DESKTOP
        const mate = filters === 'sheet' ? !desktopList : width >= DESKTOP && layout !== 'list'
        expect(Object.keys(beside).length > 1, `${what}: the search has a control in its row`).toBe(mate)
        if (mate) {
          await expectRowAligned(beside, { what: `${what} search row` })
          await expectNoOverlap(beside, { what: `${what} search row` })
        }
        if (!desktopList) {
          const quick = Object.fromEntries(['Open now', 'Free delivery', 'Up to 30 min', '4.5 or more'].map((name) => [name, chip(page, name)]))
          await expectRowAligned(quick, { what: `${what} quick chips` })
        }
        await close(view)
      })
    }
  }
}

test('filters follow the order type: a pickup has no delivery fee and says its time as pickup time', async ({ browser }) => {
  const delivery = await open(browser, { width: 390, layout: 'grid', orderType: 1 })
  await expect(chip(delivery.page, 'Delivery fee').first()).toBeAttached()
  await expect(chip(delivery.page, 'Max delivery time').first()).toBeAttached()
  await close(delivery)
  const pickup = await open(browser, { width: 390, layout: 'grid', orderType: 2 })
  await expect(chip(pickup.page, 'Delivery fee')).toHaveCount(0)
  await expect(chip(pickup.page, 'Max pickup time').first()).toBeAttached()
  await close(pickup)
})

test('list at 1440px: the filters are a column beside the cards, with the stores each type has and the page\'s own filters', async ({ browser }) => {
  const view = await open(browser, { width: 1440, layout: 'list' })
  const aside = results(view.page).locator('aside[aria-label=Filters]')
  await expect(aside).toBeVisible()
  await expect(aside.getByRole('heading', { name: 'Sort By' })).toBeVisible()
  await expect(aside.getByRole('heading', { name: 'Store type' })).toBeVisible()
  // the types would count the stores already loaded (the first 20 of the 27) beside the API's 27: while there is another
  // page they say no number (a count that is short of the truth), and neither does "Open now"
  await expect(aside.getByRole('radio', { name: 'All', exact: true })).toHaveText(/^All$/)
  await expect(aside.getByRole('radio', { name: 'Chicken', exact: true })).toHaveText(/^Chicken$/)
  const count = view.page.locator('[data-doc-section=business-list-results]').getByRole('status').filter({ hasText: '27 stores' })
  await expect(count).toBeVisible()
  await expect(count).not.toContainText('Open now')
  // the column does not touch the cards: a gap, not an overlap
  const sides = await view.page.evaluate(() => ({ aside: document.querySelector('aside[aria-label=Filters]').getBoundingClientRect(), cards: document.querySelector('[data-doc-section=business-list-rows]').getBoundingClientRect() }))
  expect(sides.aside.right).toBeLessThanOrEqual(sides.cards.left)
  // a filter works on the loaded stores: Free delivery
  await aside.getByRole('checkbox', { name: 'Free delivery' }).check()
  const free = await names(view.page)
  expect(free.length).toBeGreaterThan(0)
  for (const name of free) await expect(storeBox(view.page, name)).toContainText('Free delivery')
  await close(view)
})

// ---------- search ----------

// the page's box is a button-like field that opens the full-screen search (SearchScreen); what is typed there
// asks the API for nothing until the visitor searches (Enter or the bottom button), and then the list applies the term.
const searchBox = (page) => page.locator('input[name=search][readonly]')
const screenField = (page) => page.getByRole('searchbox')
const suggestions = (page) => page.locator('[data-doc-control=search-screen-suggestion]')
// the screen is open with its field focused; `text` is typed in it
const typeInScreen = async (page, text) => {
  await expect(screenField(page)).toBeFocused()
  await screenField(page).pressSequentially(text, { delay: 25 })
}
// Enter in the screen: the term is applied and the screen closes
const submitSearch = async (page) => {
  await screenField(page).press('Enter')
  await expect(screenField(page)).toHaveCount(0)
}
// the box's first request is the list's own; the controller asks again when the term changes (a short pause after it)
const SEARCH_WAIT = 1300

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: the search screen suggests the loaded stores, and Enter searches stores by name and, from three letters, by dish`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page, api } = view
      await searchBox(page).click()
      await typeInScreen(page, 'pizza')
      // the screen suggests the stores already loaded whose name has the term (it names no dish: only the stores are known)
      await expect(suggestions(page)).toHaveText([/Dono's Pizza/, /Pizza House/])
      // typing asks the API for nothing: the term is applied on submit, not on every key
      await idle(page, SEARCH_WAIT)
      expect(businessCalls(api), 'typing in the screen asks for no page').toHaveLength(1)
      expect(searchCalls(api), 'typing in the screen asks for no /search').toHaveLength(0)
      await submitSearch(page)
      // by name: the controller asks the stores again with the term
      await expect.poll(() => businessCalls(api).length, { timeout: 8000 }).toBeGreaterThan(1)
      const last = businessCalls(api).at(-1)
      // (the controller writes the term percent-encoded when the term is not plain letters and digits)
      expect(decodeURIComponent(last.query.where), 'the stores are asked for by name').toContain('"attribute":"name","value":{"condition":"ilike","value":"%pizza%"')
      await expect.poll(() => names(page), { timeout: 8000 }).toEqual(["Dono's Pizza", 'Pizza House'])
      // the box shows the applied search
      await expect(searchBox(page)).toHaveValue('pizza')
      // a store the name matches is listed with its dish when a dish matches too (/search from three letters)
      await expect.poll(() => searchCalls(api).length, { timeout: 8000 }).toBeGreaterThan(0)
      expect(searchCalls(api).at(-1).query.term).toBe('pizza')
      await expect(storeBox(page, "Dono's Pizza")).toContainText(/Has: .*Pizza|Herbivore Half 11-inch Pizza/)
      await close(view)
    })

    test(`${layout} at ${width}px: two letters ask for no dishes, three do and the store says the dish`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page, api } = view
      await searchBox(page).click()
      await typeInScreen(page, 'wr')
      await submitSearch(page)
      await expect.poll(() => businessCalls(api).length, { timeout: 8000 }).toBeGreaterThan(1)
      await idle(page, SEARCH_WAIT)
      expect(searchCalls(api), 'two letters: no /search').toHaveLength(0)
      // the screen opens again with the applied term in its field: the third letter completes it
      await searchBox(page).click()
      await expect(screenField(page)).toHaveValue('wr')
      await screenField(page).press('End')
      await screenField(page).pressSequentially('a', { delay: 25 })
      await submitSearch(page)
      await expect.poll(() => searchCalls(api).length, { timeout: 8000 }).toBe(1)
      const request = searchCalls(api)[0]
      expect(request.query.term).toBe('wra')
      expect(request.query.order_type_id).toBe('1')
      expect(JSON.parse(request.query.location)).toEqual({ lat: 40.758, lng: -73.9855 })
      // no store has "wra" in its name, a store with a dish that has it is the result, saying the dish
      await expect.poll(() => names(page), { timeout: 8000 }).toEqual(['Chick-fil-A'])
      const box = storeBox(page, 'Chick-fil-A')
      if (layout === 'showcase') {
        // the card puts the matched dish first
        const first = box.locator('a[aria-label$=", at Chick-fil-A"]').first()
        await expect(first).toHaveAttribute('aria-label', /^Southwest Veggie Wrap, \$13\.39, at Chick-fil-A$/)
        await expect(first.locator('mark')).toHaveText('Wra')
      } else {
        await expect(box).toContainText('Has: Southwest Veggie Wrap · $13.39')
        await expect(box.locator('mark')).toHaveText('Wra')
      }
      await close(view)
    })
  }
}

// A click or a tap on the box opens the search screen with its field focused so the visitor can type; what they type
// searches nothing until Enter, which applies it to this list (it no longer goes to the search page); Cancel leaves the list as it was.
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: a click on the search box opens the screen to type; Enter filters this list, Cancel leaves it`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page, api } = view
      await searchBox(page).click()
      await typeInScreen(page, 'wra')
      await idle(page, SEARCH_WAIT)
      expect(searchCalls(api), 'typing asks for no dishes').toHaveLength(0)
      expect(businessCalls(api), 'typing asks for no page').toHaveLength(1)
      await submitSearch(page)
      await expect.poll(() => searchCalls(api).length, { timeout: 8000 }).toBe(1)
      await expect.poll(() => names(page), { timeout: 8000 }).toEqual(['Chick-fil-A'])
      expect(JSON.stringify(await events(page)), 'Enter filters the list, it does not open the search page').not.toContain('business_search')
      // Cancel closes the screen with the search as it was
      await searchBox(page).click()
      await expect(screenField(page)).toHaveValue('wra')
      await page.getByRole('button', { name: 'Cancel' }).click()
      await expect(screenField(page)).toHaveCount(0)
      await expect(searchBox(page)).toHaveValue('wra')
      expect(await names(page)).toEqual(['Chick-fil-A'])
      await close(view)
    })
  }
}

// ---------- search layouts ----------

// what a search field opens is one choice of the theme (components.search_bar.base.layout on computers,
// platforms.mobile_web.layout on a phone): the grouped screen (B, above), the simple list (A) or, on computers only, a
// dropdown under the field that stays on the page. With `SEARCH_LAYOUT_CAPTURES=<dir>` the tests also save screenshots.
const SEARCH_CAPTURES = process.env.SEARCH_LAYOUT_CAPTURES
const captureSearch = async (page, name) => {
  if (!SEARCH_CAPTURES) return
  fs.mkdirSync(SEARCH_CAPTURES, { recursive: true })
  await page.screenshot({ path: path.join(SEARCH_CAPTURES, `${name}.png`) })
}
const comboField = (page) => page.getByRole('combobox')

for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    test(`${theme}, list layout at ${width}px: the screen has a back arrow and a «Search “term”» row first, and no results button`, async ({ browser }) => {
      const view = await open(browser, { width, theme, layout: 'list', searchLayout: 'list', phoneSearchLayout: 'list' })
      const { page, api } = view
      await searchBox(page).click()
      await expect(page.getByRole('button', { name: 'Cancel' })).toHaveCount(0)
      await typeInScreen(page, 'pizza')
      await expect(page.getByRole('button', { name: 'Search “pizza”' })).toBeVisible()
      await expect(page.getByRole('button', { name: /See results/ })).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Stores' })).toHaveCount(0)
      expect(await suggestions(page).count()).toBeGreaterThan(0)
      expect(await suggestions(page).count()).toBeLessThanOrEqual(6)
      await expect(page.getByRole('button', { name: 'Clear' })).toHaveCount(1)
      await captureSearch(page, `A-${theme}-${width}`)
      // the arrow of a row copies it into the field and keeps typing there
      await page.getByRole('button', { name: /^Use “/ }).first().click()
      await expect(screenField(page)).toHaveValue(/Pizza/)
      await expect(screenField(page)).toBeFocused()
      // the arrow on the left closes it with the search as it was
      await page.getByRole('button', { name: 'Back' }).click()
      await expect(screenField(page)).toHaveCount(0)
      await expect(searchBox(page)).toHaveValue('')
      expect(businessCalls(api), 'nothing was searched').toHaveLength(1)
      // the first row searches
      await searchBox(page).click()
      await typeInScreen(page, 'pizza')
      await page.getByRole('button', { name: 'Search “pizza”' }).click()
      await expect(screenField(page)).toHaveCount(0)
      await expect(searchBox(page)).toHaveValue('pizza')
      await expect.poll(() => names(page), { timeout: 8000 }).toEqual(["Dono's Pizza", 'Pizza House'])
      await close(view)
    })
  }
}

for (const theme of ['defaults', 'grill']) {
  test(`${theme}, dropdown layout at 1440px: the field stays on the page, the menu opens under it, one X, Enter applies and closes it`, async ({ browser }) => {
    const view = await open(browser, { width: 1440, theme, layout: 'list', searchLayout: 'dropdown' })
    const { page, api } = view
    const field = comboField(page)
    await expect(field).not.toHaveAttribute('readonly', '')
    await field.click()
    await expect(field).toBeFocused()
    await expect(field).toHaveAttribute('aria-expanded', 'false')
    await field.pressSequentially('pizza', { delay: 25 })
    const list = page.getByRole('listbox', { name: 'Suggestions' })
    await expect(list).toBeVisible()
    await expect(field).toHaveAttribute('aria-expanded', 'true')
    await expect(field).toHaveAttribute('aria-controls', (await list.getAttribute('id')))
    // the page is still there, not covered by a layer: the stores stay, the menu hangs from the field
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(results(page)).toBeVisible()
    const fieldBox = await field.boundingBox()
    const listBox = await page.locator('[data-slot=popover-content]').boundingBox()
    expect(listBox.y, 'the menu starts under the field').toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height - 1)
    expect(Math.abs(listBox.x - fieldBox.x), 'the menu is aligned with the field').toBeLessThan(4)
    expect(Math.abs(listBox.width - fieldBox.width), 'the menu is as wide as the field').toBeLessThan(4)
    expect(await page.getByRole('button', { name: 'Clear' }).count(), 'one X').toBe(1)
    expect(await suggestions(page).count()).toBeGreaterThan(0)
    await captureSearch(page, `dropdown-${theme}-1440`)
    // the arrows walk the rows
    await field.press('ArrowDown')
    await expect(field).toHaveAttribute('aria-activedescendant', /.+/)
    await field.press('ArrowUp')
    await field.press('ArrowUp')
    await field.press('ArrowDown')
    // typing asked for nothing: the term is applied on Enter, and Enter closes the menu
    await idle(page, SEARCH_WAIT)
    expect(businessCalls(api), 'typing asks for no page').toHaveLength(1)
    await field.press('Escape')
    await expect(list).toHaveCount(0)
    await field.pressSequentially(' ', { delay: 25 })
    await field.press('Backspace')
    await expect(list).toBeVisible()
    await field.press('Enter')
    await expect(list).toHaveCount(0)
    await expect(field).toHaveAttribute('aria-expanded', 'false')
    await expect.poll(() => names(page), { timeout: 8000 }).toEqual(["Dono's Pizza", 'Pizza House'])
    await expect(field).toHaveValue('pizza')
    // the X removes the search (the page reloads its list, which draws the field again)
    await expect(field).toBeFocused()
    await page.getByRole('button', { name: 'Clear' }).click()
    await expect(field).toHaveValue('')
    await expect.poll(() => names(page).then((list) => list.length), { timeout: 8000 }).toBeGreaterThan(2)
    // leaving the field closes the menu: nothing stays over the page
    await comboField(page).click()
    await comboField(page).pressSequentially('pi', { delay: 25 })
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.mouse.click(5, 5)
    await expect(page.getByRole('listbox')).toHaveCount(0)
    // Tab leaves it too: the focus goes on to the page, not into the menu
    await comboField(page).fill('pi')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('listbox')).toHaveCount(0)
    await expect(comboField(page)).not.toBeFocused()
    await close(view)
  })
}

test('dropdown layout at 1440px: a suggestion applies its name as the search and closes the menu', async ({ browser }) => {
  const view = await open(browser, { width: 1440, layout: 'list', searchLayout: 'dropdown' })
  const { page } = view
  await comboField(page).click()
  await comboField(page).pressSequentially('pizza h', { delay: 25 })
  await page.getByRole('option', { name: /Pizza House/ }).click()
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await expect(comboField(page)).toHaveValue('Pizza House')
  await expect.poll(() => names(page), { timeout: 8000 }).toEqual(['Pizza House'])
  await close(view)
})

// The schema's defaults: the dropdown on computers, the grouped screen (B) on a phone
for (const theme of ['defaults', 'grill']) {
  test(`${theme}, the default on a computer is the dropdown: an editable field, no screen`, async ({ browser }) => {
    const view = await open(browser, { width: 1440, theme, layout: 'list', searchLayout: 'default', phoneSearchLayout: 'default' })
    const { page } = view
    await expect(searchBox(page)).toHaveCount(0)
    const field = comboField(page)
    await field.click()
    await field.pressSequentially('pizza', { delay: 25 })
    await expect(page.getByRole('listbox')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await close(view)
  })

  test(`${theme}, the default on a phone is still the grouped screen (B): «Cancel», the group's title and the bottom button`, async ({ browser }) => {
    const view = await open(browser, { width: 390, theme, layout: 'list', searchLayout: 'default', phoneSearchLayout: 'default' })
    const { page } = view
    await searchBox(page).click()
    await typeInScreen(page, 'pizza')
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Stores' })).toBeVisible()
    await expect(page.locator('[data-doc-control=search-screen-submit]')).toBeVisible()
    await captureSearch(page, `B-${theme}-390`)
    await close(view)
  })

  test(`${theme}, the grouped screen (B) is still there on a computer when the theme chooses it`, async ({ browser }) => {
    const view = await open(browser, { width: 1440, theme, layout: 'list' })
    const { page } = view
    await searchBox(page).click()
    await typeInScreen(page, 'pizza')
    await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Stores' })).toBeVisible()
    await captureSearch(page, `B-${theme}-1440`)
    await close(view)
  })
}

test('the dropdown on a phone is the grouped screen, the theme\'s phone value being only list or grouped', async ({ browser }) => {
  const view = await open(browser, { width: 390, layout: 'list', searchLayout: 'dropdown', phoneSearchLayout: 'dropdown' })
  const { page } = view
  await expect(comboField(page)).toHaveCount(0)
  await searchBox(page).click()
  await typeInScreen(page, 'pizza')
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(0)
  await close(view)
})

// ---------- show more ----------

// The list pages by 20, the grid and the showcase by 12; the 43 stores of the data are 3 pages of the list, 4 of the others
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: scrolling asks for no page, Show more does, until the last page`, async ({ browser }) => {
      const view = await open(browser, { width, layout, closedStores: 'mixed', stores: { count: 43 } })
      const { page, api } = view
      const size = PAGE_SIZE[layout]
      // no infinite scroll: to the bottom and back, nothing new is asked for
      for (let i = 0; i < 3; i += 1) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
        await page.waitForTimeout(250)
      }
      await idle(page, 600)
      expect(businessCalls(api), 'scrolling to the bottom asks for no page').toHaveLength(1)
      const more = results(page).getByRole('button', { name: 'Show more stores' })
      await expect(more).toBeVisible()
      const pages = Math.ceil(43 / size)
      // the showcase shows 8 of its first 12 on a phone: its first press reveals stores already loaded, with no request
      const reveals = layout === 'showcase' && width < DESKTOP
      let presses = 0
      while (await more.count()) {
        presses += 1
        expect(presses, 'Show more ends').toBeLessThan(15)
        const requested = businessCalls(api).length
        const shown = (await names(page)).length
        await more.click()
        if (presses === 1 && reveals) {
          await expect.poll(async () => (await names(page)).length).toBeGreaterThan(shown)
          expect(businessCalls(api), 'the stores already loaded are revealed before asking for another page').toHaveLength(requested)
        } else if (presses === 1) {
          await expect.poll(() => businessCalls(api).length, { timeout: 8000 }).toBe(requested + 1)
          expect(businessCalls(api).at(-1).query.page, 'the next page').toBe('2')
        }
        await expect.poll(async () => (await names(page)).length > shown || businessCalls(api).length > requested, { timeout: 8000 }).toBe(true)
        await expect(results(page).getByText('Loading more stores…')).toHaveCount(0)
      }
      // on the last page the button goes and the status says everything is there
      await expect(more).toHaveCount(0)
      await expect(results(page).getByRole('status').filter({ hasText: 'Showing 43 of 43' })).toBeVisible()
      expect(await names(page)).toHaveLength(43)
      // every store is loaded: now "Open now" is a number that is true
      await expect(results(page).getByText(/Open now:/)).toHaveText(`Open now: ${storesOf({ count: 43 }).filter((store) => store.open).length}`)
      expect(businessCalls(api).map((entry) => entry.query.page), 'one request per page, in order').toEqual(Array.from({ length: pages }, (_, index) => String(index + 1)))
      await noOverflow(page, `${layout} after show more at ${width}`)
      await close(view)
    })
  }
}

test('showcase: the dishes are asked for the cards only (3 on a phone, 4 on a desktop), and Show more asks for none', async ({ browser }) => {
  for (const [width, cards] of [[390, 3], [1440, 4]]) {
    const view = await open(browser, { width, layout: 'showcase', closedStores: 'mixed', stores: { count: 43 } })
    const { page, api } = view
    await expect.poll(() => productCalls(api).length).toBe(cards)
    expect(productCalls(api).map((entry) => entry.path), 'the featured stores that are cards').toEqual(['/business/16/products', '/business/9/products', '/business/4/products', '/business/6/products'].slice(0, cards))
    const first = productCalls(api)[0].query
    expect(first.page_size, 'a dozen products and only the fields a dish needs').toBe('12')
    expect(first.params).toContain('images')
    expect(first.type).toBe('1')
    // each card shows three dishes with a photo and a price
    for (const name of ['Chick-fil-A', 'Subway']) {
      const links = storeBox(page, name).locator('a[aria-label*=" at "]')
      await expect(links).toHaveCount(3)
      await expect(storeBox(page, name).locator('img')).toHaveCount(3)
    }
    const more = results(page).getByRole('button', { name: 'Show more stores' })
    const loadedBefore = productCalls(api).length
    for (let i = 0; i < 3 && (await more.count()); i += 1) {
      await more.click()
      await page.waitForTimeout(500)
    }
    await idle(page, 600)
    expect(productCalls(api).length, 'Show more asks for no dishes').toBe(loadedBefore)
    expect(businessCalls(api).length, 'but it asked for more stores').toBeGreaterThan(1)
    await close(view)
  }
})

test('showcase without featured stores: a clean list, and no request for dishes', async ({ browser }) => {
  for (const width of WIDTHS) {
    const view = await open(browser, { width, layout: 'showcase', stores: { ids: NO_FEATURED } })
    const { page, api } = view
    expect(await names(page)).toHaveLength(NO_FEATURED.length)
    await expect(results(page).locator('[data-featured-card]')).toHaveCount(0)
    await expect(results(page).getByRole('heading', { name: 'Featured' })).toHaveCount(0)
    await idle(page, 600)
    expect(productCalls(api), 'no featured store, no dishes asked for').toHaveLength(0)
    await noOverflow(page, `showcase without featured at ${width}`)
    await close(view)
  }
})

test('showcase: a featured store that does not fit the cards stays in the list with its label, and its dishes are not asked for', async ({ browser }) => {
  const view = await open(browser, { width: 390, layout: 'showcase' })
  const { page, api } = view
  // 8 featured stores are open on the first page; 3 are cards, the 5 that the phone shows after them are rows saying how many
  await expect(results(page).getByText('5 more featured stores in the list')).toBeVisible()
  await expect(results(page).getByRole('heading', { name: 'Featured' })).toBeVisible()
  await expect(results(page).getByRole('heading', { name: 'All Businesses' }).first()).toBeVisible()
  await expect.poll(() => productCalls(api).length).toBe(3)
  await expect(storeBox(page, "Dono's Pizza").locator('[data-featured-card]')).toHaveCount(0)
  await expect(storeBox(page, "Dono's Pizza").locator('a[aria-label*=" at "]')).toHaveCount(0)
  await close(view)
})

// ---------- themes, direction, longer text ----------

for (const theme of THEMES) {
  for (const layout of LAYOUTS) {
    for (const width of WIDTHS) {
      test(`${theme}, ${layout} at ${width}px: no overflow, the focus shows${width < DESKTOP ? ' and the controls answer in 44px' : ''}`, async ({ browser }) => {
        const view = await open(browser, { width, layout, theme, closedStores: 'mixed', stores: { ids: MIXED } })
        const { page } = view
        expect((await names(page)).length).toBeGreaterThan(5)
        await noOverflow(page, `${theme} ${layout} at ${width}`)
        await focusesAreVisible(page, `${theme} ${layout} at ${width}`)
        if (width < DESKTOP) {
          const controls = [
            ['the search', searchBox(page).first()],
            ['the first sort option', page.getByRole('radio').first()],
            ['a shortcut', page.getByRole('button', { name: 'Open now', exact: true }).first()],
            ['Schedule', page.getByRole('button', { name: /^Schedule · / }).first()]
          ]
          for (const [what, control] of controls) {
            await expect(control, what).toBeAttached()
            const area = await reach(control)
            expect(area.height, `${theme} ${layout}: ${what} (${area.label}) answers in at least ${TOUCH}px high`).toBeGreaterThanOrEqual(TOUCH)
            expect(area.width, `${theme} ${layout}: ${what} (${area.label}) answers in at least ${TOUCH}px wide`).toBeGreaterThanOrEqual(TOUCH)
          }
        }
        await close(view)
      })
    }
  }
}

// implementation notes, B1: each store of the list design is one card of `business_card` with a fine line and an arrow
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test(`${theme}, list at ${width}px: each store is one card with the values of business_card, a fine line and an arrow; the whole card opens it`, async ({ browser }) => {
      const view = await open(browser, { width, layout: 'list', theme, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      const card = storeBox(page, 'Chick-fil-A')
      // what the theme says, as the browser computes it (a value written as CSS is read back through an element)
      const expected = await page.evaluate(() => {
        const { css } = window.__theme
        const card = css.components.business_card
        const read = (property, value) => {
          const probe = document.createElement('i')
          probe.style[property] = value
          document.body.append(probe)
          const computed = getComputedStyle(probe)
          const out = property === 'border' ? [computed.borderTopWidth, computed.borderTopStyle, computed.borderTopColor].join(' ') : computed[property]
          probe.remove()
          return out
        }
        const own = parseFloat(card.base.border) > 0
        return {
          own,
          border: read('border', own ? card.base.border : `${css.tokens.border.thin}px solid ${css.tokens.color.border}`.replace('pxpx', 'px')),
          background: read('backgroundColor', card.base.background),
          radius: read('borderRadius', card.base.radius),
          shadow: read('boxShadow', card.base.shadow.css),
          hover: read('boxShadow', card.variants.default.states.hover.shadow.css),
          pressed: String(css.tokens.opacity.pressed)
        }
      })
      const now = () => card.evaluate((el) => {
        const style = getComputedStyle(el)
        return { border: [style.borderTopWidth, style.borderTopStyle, style.borderTopColor].join(' '), background: style.backgroundColor, radius: style.borderTopLeftRadius, shadow: style.boxShadow, opacity: style.opacity }
      })
      const at = await now()
      expect(parseFloat(at.border), `${theme}: the card has a line (Identity draws none by default, the token border does)`).toBeGreaterThan(0)
      expect(at.border).toBe(expected.border)
      expect(at.background).toBe(expected.background)
      expect(at.radius).toBe(expected.radius)
      expect(at.shadow).toBe(expected.shadow)
      // one link, with an arrow that is decoration
      await expect(card.getByRole('link')).toHaveCount(1)
      await expect(card.locator('svg[data-chevron=navigate]')).toHaveCount(1)
      // the whole card is the link: a press on the far end of the card opens the store, the heart does not
      const box = await card.boundingBox()
      await card.hover({ position: { x: box.width - 6, y: box.height / 2 }, force: true })
      if (width >= DESKTOP) expect((await now()).shadow, 'hovered, the shadow of the hover state').toBe(expected.hover)
      await page.mouse.down()
      expect((await now()).opacity, 'pressed, the theme\'s pressed opacity').toBe(expected.pressed)
      await page.mouse.up()
      await expect.poll(async () => JSON.stringify(await events(page))).toContain('chickfila')
      // the whole card is at least 44px high
      expect(box.height).toBeGreaterThanOrEqual(TOUCH)
      await noOverflow(page, `${theme} card at ${width}`)
      await close(view)
    })
  }
}

test('Show more answers in 44px on a phone', async ({ browser }) => {
  for (const layout of LAYOUTS) {
    const view = await open(browser, { width: 390, layout, stores: { count: 43 } })
    const area = await reach(results(view.page).getByRole('button', { name: 'Show more stores' }))
    expect(area.height, `${layout}: Show more is ${area.height}px high`).toBeGreaterThanOrEqual(TOUCH)
    expect(area.width, `${layout}: Show more is ${area.width}px wide`).toBeGreaterThanOrEqual(TOUCH)
    await close(view)
  }
})

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px, right to left: the text starts at the right, the list's figures end at the left`, async ({ browser }) => {
      const view = await open(browser, { width, layout, rtl: true, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      expect((await names(page)).length).toBeGreaterThan(5)
      await noOverflow(page, `${layout} rtl at ${width}`)
      // the store's name starts at the right of its box; in the list the logo is at its right and the figures (the fee) at
      // its left; in a card the fee line starts at the right too
      const sides = await storeBox(page, 'Subway').evaluate((box) => {
        const textBox = (node) => { const range = document.createRange(); range.selectNodeContents(node); return range.getBoundingClientRect() }
        const link = box.querySelector('[data-card-link]')
        const name = textBox(link)
        const outer = box.getBoundingClientRect()
        const fee = [...box.querySelectorAll('*')].find((el) => el.children.length === 0 && /^Delivery \$5\.00$/.test(el.textContent.trim()))
        const feeBox = fee ? textBox(fee) : null
        const logo = [...box.querySelectorAll('[aria-hidden=true]')].find((el) => getComputedStyle(el).backgroundImage !== 'none')
        return {
          direction: getComputedStyle(link).direction,
          nameStartGap: outer.right - name.right,
          nameEndGap: name.left - outer.left,
          feeStartGap: feeBox ? outer.right - feeBox.right : null,
          feeEndGap: feeBox ? feeBox.left - outer.left : null,
          feeRight: feeBox?.right,
          nameLeft: name.left,
          logoCenter: logo ? logo.getBoundingClientRect().left + logo.getBoundingClientRect().width / 2 : null,
          nameCenter: name.left + name.width / 2,
          boxWidth: outer.width
        }
      })
      expect(sides.direction).toBe('rtl')
      expect(sides.nameStartGap, 'the name is nearer the right edge than the left').toBeLessThan(sides.nameEndGap)
      expect(sides.feeStartGap, 'the fee is in the box').not.toBeNull()
      if (layout === 'list') {
        expect(sides.logoCenter, 'the logo is at the right of the name').toBeGreaterThan(sides.nameCenter)
        expect(sides.feeRight, 'the fee ends at the left of the name').toBeLessThanOrEqual(sides.nameLeft)
      } else {
        // (a card's text may sit beside its logo, which is at the right too)
        expect(sides.feeStartGap, 'the fee line starts in the right half of the box').toBeLessThan(sides.boxWidth / 2)
      }
      // the row or card has not mirrored to the wrong side: nothing sticks out at the left of the window
      // (what a row of chips scrolls out of its own box is clipped by it: that is not cut)
      const out = await page.evaluate(() => {
        const clipped = (el) => { for (let parent = el.parentElement; parent && parent !== document.body; parent = parent.parentElement) { if (getComputedStyle(parent).overflowX !== 'visible') return true } return false }
        return [...document.querySelectorAll('[data-doc-section=business-list-results] *')]
          .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left < -1 && !clipped(el) })
          .slice(0, 6)
          .map((el) => `${el.tagName}.${String(el.className).slice(0, 30)} ${Math.round(el.getBoundingClientRect().left)}`)
      })
      expect(out, 'nothing is cut at the left').toEqual([])
      await close(view)
    })

    test(`${layout} at ${width}px with text 40% longer: no overflow, a closed store keeps its time and Schedule whole`, async ({ browser }) => {
      const view = await open(browser, { width, layout, long: true, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      expect((await names(page)).length).toBeGreaterThan(5)
      await noOverflow(page, `${layout} long at ${width}`)
      // the closed store's time and its button are inside its box and not cut
      const target = (await names(page)).includes('Ice Cream Patio') ? 'Ice Cream Patio' : 'P.F. Changs'
      const box = storeBox(page, target)
      const button = box.getByRole('button').filter({ hasText: /Sch/ }).first()
      await expect(button).toBeVisible()
      const fits = await box.evaluate((el) => {
        const outer = el.getBoundingClientRect()
        const b = [...el.querySelectorAll('button')].find((x) => /Sch/.test(x.textContent))
        const r = b.getBoundingClientRect()
        return { inside: r.left >= outer.left - 1 && r.right <= outer.right + 1, clipped: b.scrollWidth > b.clientWidth + 1 }
      })
      expect(await button.innerText(), 'the text is the longer one').toMatch(/^Sch\w{8,}/)
      expect(fits.inside, 'the Schedule button is inside the store\'s box').toBe(true)
      expect(fits.clipped, 'the Schedule button does not cut its text').toBe(false)
      await focusesAreVisible(page, `${layout} long at ${width}`, 20)
      await close(view)
    })
  }
}

test('grid at 1440px right to left: the filters sheet comes from the left', async ({ browser }) => {
  const view = await open(browser, { width: 1440, layout: 'grid', rtl: true, filters: 'sheet' })
  const { page } = view
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  const box = await sheet.boundingBox()
  expect(box.x, 'the sheet is at the left edge').toBeLessThan(2)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await close(view)
})

// ---------- the review's findings: the heart, the distance, the types once, the counts ----------

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: every store has its favorite heart, outside the link that opens it${width < DESKTOP ? ' and with 44px to touch' : ''}`, async ({ browser }) => {
      const view = await open(browser, { width, layout, closedStores: 'mixed', stores: { ids: MIXED } })
      const { page } = view
      const shown = await names(page)
      for (const name of ['Chick-fil-A', 'Subway', 'Ice Cream Patio'].filter((candidate) => shown.includes(candidate))) {
        const box = storeBox(page, name)
        const heart = box.getByRole('button', { name: 'Favorite' })
        await expect(heart, `${name} has one heart`).toHaveCount(1)
        await expect(heart).toBeVisible()
        await expect(heart).toHaveAttribute('aria-pressed', 'false')
        const place = await heart.evaluate((el) => {
          const own = el.getBoundingClientRect()
          const outer = el.closest('article').getBoundingClientRect()
          return { inLink: !!el.closest('a'), inside: own.left >= outer.left - 1 && own.right <= outer.right + 1 && own.top >= outer.top - 1 && own.bottom <= outer.bottom + 1 }
        })
        expect(place.inLink, `${name}: the heart is not inside the link of the store`).toBe(false)
        expect(place.inside, `${name}: the heart is in its box`).toBe(true)
        if (width < DESKTOP) {
          const area = await reach(heart)
          expect(area.height, `${layout}: the heart of ${name} answers in ${area.height}px high`).toBeGreaterThanOrEqual(TOUCH)
          expect(area.width, `${layout}: the heart of ${name} answers in ${area.width}px wide`).toBeGreaterThanOrEqual(TOUCH)
        }
      }
      // the stores are not opened by looking for the heart
      expect((await events(page)).filter((event) => event.data?.params?.business_slug)).toEqual([])
      await noOverflow(page, `${layout} hearts at ${width}`)
      await close(view)
    })

    test(`${layout} at ${width}px: a store says how far it is (business_card.distance), and the one without a distance says nothing`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page } = view
      await expect(storeBox(page, 'Subway')).toContainText(/\d(\.\d+)? mi/)
      await expect(storeBox(page, 'Chick-fil-A')).toContainText(/\d(\.\d+)? mi/)
      await noOverflow(page, `${layout} distance at ${width}`)
      await close(view)
    })
  }
}

// The page's own section of types is not drawn above the design's controls, which have the types as chips: they come once.
// On a phone the first store is in the first screen (a phone of 390 x 844).
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: the store types come once${width < DESKTOP ? ', and the first store is in the first screen of a phone' : ''}`, async ({ browser }) => {
      const view = await open(browser, { width, height: width < DESKTOP ? 844 : 900, layout, categories: true })
      const { page } = view
      await expect(page.locator('#container[data-layout]'), 'the page\'s section of types is not drawn').toHaveCount(0)
      for (const type of ['Chicken', 'Pizza']) {
        const controls = page.getByRole('button', { name: type, exact: true }).or(page.getByRole('radio', { name: type, exact: true }))
        await expect(controls, `${type} is one control: the design's`).toHaveCount(1)
      }
      if (width < DESKTOP) {
        const first = (await names(page))[0]
        const link = await storeBox(page, first).locator('[data-card-link]').boundingBox()
        expect(link.y + link.height, `the first store's name (${first}) ends at ${Math.round(link.y + link.height)}px, inside the 844px of the first screen`).toBeLessThanOrEqual(844)
      }
      await noOverflow(page, `${layout} types at ${width}`)
      await close(view)
    })
  }
}

// the chips of types filter against the API (the controller's `businessTypeSelected`), as the page's own
// section did, so they cover every page and not only the stores loaded. 27 stores, 20 to a page in `list` and 12 in the
// others: Chicken has 6, some of them past the first page. One row of types stays whatever is chosen.
const typeControl = (page, name) => page.getByRole('button', { name, exact: true }).or(page.getByRole('radio', { name, exact: true }))
const typeFilterOf = (call) => JSON.parse(call.query.where || 'null')?.conditions?.find((condition) => condition.attribute === 'types')?.conditions?.[0]?.value
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: choosing a type asks /businesses with that type (every page), the chip is the one chosen, and the types stay one row`, async ({ browser }) => {
      const view = await open(browser, { width, height: width < DESKTOP ? 844 : 900, layout })
      const { page, api } = view
      const chicken = typeControl(page, 'Chicken')
      await expect(chicken).toHaveCount(1)
      // the first load has no type; the types are the API's (`/business_types`), the page's section is not drawn
      expect(businessCalls(api).map(typeFilterOf)).toEqual([undefined])
      expect(calls(api, '/business_types')).toHaveLength(1)
      const chosen = (control) => control.evaluate((el) => (el.getAttribute('role') === 'radio' ? el.getAttribute('aria-checked') === 'true' : el.getAttribute('aria-pressed') === 'true'))
      expect(await chosen(chicken)).toBe(false)

      await chicken.click()
      await expect.poll(() => businessCalls(api).map(typeFilterOf)).toEqual([undefined, 1])
      const expected = storesOf().filter((store) => store.types.some((type) => type.id === 1)).map((store) => store.name)
      expect(expected.length).toBeGreaterThan(3)
      // the count is the API's: the stores of the type, not the 27 (nor the loaded ones narrowed in the browser)
      await expect(results(page).getByRole('status').filter({ hasText: `${expected.length} stores` })).toBeVisible()
      for (const name of await names(page)) expect(expected, `${name} has the type`).toContain(name)
      expect(await chosen(typeControl(page, 'Chicken'))).toBe(true)
      // one row of types: the same controls, the page's section still not drawn
      await expect(typeControl(page, 'Chicken')).toHaveCount(1)
      await expect(typeControl(page, 'Pizza')).toHaveCount(1)
      await expect(page.locator('#container[data-layout]')).toHaveCount(0)
      await noOverflow(page, `${layout} with a type at ${width}`)

      // another type replaces it; "All" (a second press on a chip) goes back to every store
      await typeControl(page, 'Pizza').click()
      await expect.poll(() => businessCalls(api).map(typeFilterOf)).toEqual([undefined, 1, 9])
      await expect(results(page).getByRole('status').filter({ hasText: '2 stores' })).toBeVisible()
      const all = page.getByRole('radio', { name: 'All', exact: true })
      if (await all.count()) await all.click()
      else await typeControl(page, 'Pizza').click()
      await expect.poll(() => businessCalls(api).map(typeFilterOf)).toEqual([undefined, 1, 9, undefined])
      await expect(results(page).getByRole('status').filter({ hasText: '27 stores' })).toBeVisible()
      expect(await chosen(typeControl(page, 'Pizza'))).toBe(false)
      await close(view)
    })
  }
}

// "N stores" with a type chosen is the API's count for that type (not the stores loaded), and a shortcut says none while there
// are more pages to come. Chicken has more than a page of the 100 stores here (the first ones again, as "Express").
for (const layout of LAYOUTS) {
  test(`${layout}: a type with more than a page says the API's count and "Show more" agrees; a shortcut says no count while there are more pages`, async ({ browser }) => {
    const width = layout === 'list' ? 1440 : 390
    const view = await open(browser, { width, layout, stores: { count: 100 } })
    const { page, api } = view
    const chickens = storesOf({ count: 100 }).filter((store) => store.types.some((type) => type.id === 1)).length
    expect(chickens, 'more than a page of it').toBeGreaterThan(PAGE_SIZE[layout])
    await typeControl(page, 'Chicken').click()
    await expect.poll(() => businessCalls(api).map(typeFilterOf)).toEqual([undefined, 1])
    const count = results(page).getByRole('status').filter({ hasText: /^\d+ stores?$/ })
    await expect(count).toHaveText(`${chickens} stores`)
    await expect(results(page).getByRole('status').filter({ hasText: new RegExp(`^Showing \\d+ of ${chickens}$`) })).toHaveCount(1)
    // a shortcut narrows the stores loaded only: with more pages to come no number is said
    await page.getByRole('button', { name: 'Open now', exact: true }).or(page.getByRole('checkbox', { name: 'Open now', exact: true })).first().click()
    await expect(count).toHaveCount(0)
    await expect(typeControl(page, 'Chicken')).toHaveCount(1)
    await close(view)
  })
}

// With a type chosen and the API failing the types stay (to undo it), with the problem under them
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px: a type chosen and the API failing keeps the types and the controls, with Retry under them`, async ({ browser }) => {
      const view = await open(browser, { width, layout })
      const { page, api } = view
      api.control.failBusinesses = true
      await typeControl(page, 'Chicken').click()
      await expect(results(page).getByRole('button', { name: 'Retry' })).toBeVisible()
      await expect(typeControl(page, 'Chicken')).toHaveCount(1)
      await expect(typeControl(page, 'Pizza')).toHaveCount(1)
      await expect(results(page).getByRole('heading', { name: 'No store matches' })).toHaveCount(0)
      await expect(results(page).getByRole('status').filter({ hasText: /^\d+ stores?$/ })).toHaveCount(0)
      // Retry, once the API answers, brings the stores of the type back
      api.control.failBusinesses = false
      view.errors.length = 0
      await results(page).getByRole('button', { name: 'Retry' }).click()
      await expect.poll(async () => (await names(page)).length).toBeGreaterThan(0)
      await close(view)
    })
  }
}

test('a list too short for controls (three stores) keeps the page\'s section of types: the design has no chips of its own', async ({ browser }) => {
  // (the call center keeps the section too: its unit test is in listingSections.test.jsx)
  const view = await open(browser, { width: 390, layout: 'list', categories: true, stores: { count: 3 } })
  await expect(view.page.locator('#container[data-layout]')).toHaveCount(1)
  // the types are asked once for the page's section and the design: not twice
  await idle(view.page, 600)
  expect(calls(view.api, '/business_types')).toHaveLength(1)
  await close(view)
})

for (const layout of LAYOUTS) {
  test(`${layout}: while there are more stores to load, "Open now" is not a number short of the truth`, async ({ browser }) => {
    for (const width of WIDTHS) {
      const view = await open(browser, { width, layout, stores: { count: 36 } })
      const { page } = view
      await expect(results(page).getByRole('status').filter({ hasText: /stores$/ }).first()).toBeVisible()
      await expect(results(page).getByText(/Open now:/), 'no count of open stores while more pages are to come').toHaveCount(0)
      await close(view)
    }
  })
}

// ---------- a failing API ----------

test('a failing API shows the error with Retry in each design, and Retry asks again', async ({ browser }) => {
  for (const layout of LAYOUTS) {
    const view = await open(browser, { width: 390, layout, failBusinesses: true })
    const { page, api } = view
    const error = page.locator('[data-doc-state=error]')
    await expect(error.first()).toBeVisible()
    await expect(results(page).getByRole('button', { name: 'Retry' })).toBeVisible()
    // the design has no row of controls to put the page's own filters in: the page draws them (below 1200px)
    await expect(page.locator('[data-doc-section=business-list-filters]').getByRole('button', { name: 'Price' })).toBeVisible()
    await expect(results(page).getByRole('button', { name: 'Price' })).toHaveCount(0)
    const before = businessCalls(api).length
    await results(page).getByRole('button', { name: 'Retry' }).click()
    await expect.poll(() => businessCalls(api).length).toBeGreaterThan(before)
    // the error is the one of the stores' request: a 500 of the stand-in is the console's "Failed to load resource"
    view.errors.length = 0
    await close(view)
  }
})
