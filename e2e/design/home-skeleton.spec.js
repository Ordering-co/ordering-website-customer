import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the home's loading skeleton has the structure of the design that is selected
// (components.home_hero.base.template: hero, nearby, explore). The real HomePage of home-designs.fixture.jsx is drawn
// twice: while the API is held back (the skeleton) and once it answers (the content). What is asserted is the DOM:
// the boxes each design draws in both states (the banner and the types row; the band, the types column and the first
// store row; the head, the mosaic of types and the featured stores) must be where the content puts them, and the layout
// shift of the swap, measured with a PerformanceObserver of `layout-shift` (the footer under the page is what moves),
// under 0.1. Reads only: a request that writes fails the test. With `HOME_SKELETON_CAPTURES=<dir>` it also saves a
// screenshot of each state.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/home-designs.fixture.jsx')
})

const CAPTURES = process.env.HOME_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const TEMPLATES = designValues('components.home_hero.base.template')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const ADDRESS = { id: 11, address: '350 5th Ave, New York, NY 10118', location: { lat: 40.7484, lng: -73.9857 } }

// What both states draw, by design: a box each, found by the same selector in the skeleton and in the content
// (`y` and `height` are compared for the bars and bands; the lists are as tall as what they hold, so only where they start)
const HOME = '[data-doc-section=website-home]'
const LINE = 20
const CAPTION = 22
const PARTS = {
  hero: {
    hero: { selector: '[data-doc-section=website-home-hero]', vertical: true },
    types: { selector: '[data-doc-section=website-home-business-types]', vertical: true }
  },
  nearby: {
    band: { selector: '[data-doc-section=website-home-nearby] > section', vertical: true },
    types: { selector: '[data-doc-section=website-home-nearby] aside', vertical: false },
    list: { selector: '[data-doc-section=website-home-nearby] .list-col', vertical: false },
    item: { selector: '[data-doc-section=website-home-nearby] .list-col li', vertical: false, ySlack: 4 }
  },
  explore: {
    head: { selector: '[data-doc-section=website-home-explore] header', vertical: true },
    // a name takes one or two lines (the skeleton holds two, the line of the text style, 20 px): the mosaic is a line of text apart per row of tiles
    types: { selector: '[data-doc-section=website-home-explore-types]', vertical: true, heightSlack: 2 * LINE },
    // the skeleton holds the two lines of a name; when every name of the row fits on one line (a narrower font) the tile is one line of text shorter
    tile: { selector: '[data-doc-section=website-home-explore-types] li', vertical: true, heightSlack: LINE },
    // under the mosaic, so it starts where the mosaic ends; a dish's name takes one or two lines (a line of the caption style, up to 22 px) in each of the three cards
    dishes: { selector: '[data-doc-section=website-home-explore-dishes]', vertical: true, ySlack: 2 * LINE, heightSlack: 3 * CAPTION }
  }
}

// --- the catalog: a few stores with their types, answered by the stand-in API --------------------------------------------

const art = (fill, size = 160) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'><rect width='${size}' height='${size}' fill='${fill}'/></svg>`)}`
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'
const STORES = [
  [16, 'Chick-fil-A', true, 'Chicken', 5, 25, true], [9, 'Subway', true, 'Sandwishes', 5, 30, true], [4, 'KCF', true, 'Chicken', 0, 40, true],
  [6, "Dono's Pizza", true, 'Pizza', 6, 35, true], [25, 'Orchard House', true, 'Healthy', 0, 45, false], [7, 'Pizza House', true, 'Pizza', 0, 30, false],
  [2, 'Fast Bite', true, 'Burgers', 0, 120, false], [15, 'Panera', true, 'Sandwishes', 0, 30, false], [30, "Jen & Berry's", true, 'Dessert', 0, 30, false],
  [20, "Tim's Cafe", true, 'Coffee', 0, 30, false], [53, 'The Healthy Bar', true, 'Healthy', 0, 60, false], [52, 'Tacos Texas', true, 'Mexican', 0, 25, false],
  [34, 'Ice Cream Patio', false, 'Dessert', 0, 35, false]
].map(([id, name, open, type, price, minutes, featured], index) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, ''),
  logo: art('#c9904a'),
  header: art('#c9904a', 400),
  location: { lat: 40.75 + index / 1000, lng: -73.98 },
  schedule: [],
  open,
  enabled: true,
  delivery_price: price,
  distance: 0.4 + index,
  delivery_time: `0:${minutes}`,
  pickup_time: '0:15',
  reviews: { total: 4.5 },
  timezone: 'America/New_York',
  today: {},
  types: [{ id: 40, name: type }],
  city: { id: 1, name: 'New York', country: { id: 1, name: 'United States' } },
  featured
}))
const TYPE_NAMES = ['Food & Beverages', 'Coffee & Smoothies', 'Ice Cream & Dessert', 'Asian Delight', 'Mexican', 'Healthy', 'Steak', 'Ramen', 'Sushi', 'Chicken', 'Thai', 'Convenience', 'Burgers', 'Sandwishes', 'Pizza']
const TYPES = TYPE_NAMES.map((name, index) => ({ id: index + 1, name, enabled: true, image: art(['#e9c27a', '#b98a5c', '#e8a0b5', '#d65a4a', '#e0953b', '#7ab648', '#8c3b2a', '#d9a05b', '#5a9bd4', '#d4342a', '#4a9b8f', '#8a8f9b', '#c9904a', '#d9b27a', '#c4552f'][index], 240) }))

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) })

// Every request of the API waits for `gate` (the skeleton is what the visitor sees meanwhile); a request that writes is recorded and fails the test
const serve = (state, gate) => async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  const method = request.method()
  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
  if (url.hostname !== 'api.fixture.test') {
    if (url.hostname === 'api.mapbox.com') state.outside.push(`${method} ${url.hostname}`)
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: CORS, body: EMPTY_SVG })
  }
  const endpoint = url.pathname.replace(/^\/v400\/[a-z-]+\/fixture/, '')
  state.requests.push(`${method} ${endpoint}`)
  if (method !== 'GET') {
    state.writes.push(`${method} ${endpoint}`)
    return json(route, { error: true, result: ['reads only'] }, 405)
  }
  await gate
  if (endpoint === '/businesses') {
    const where = url.searchParams.get('where') ? JSON.parse(url.searchParams.get('where')) : null
    const list = where?.conditions?.some((condition) => condition.attribute === 'featured') ? STORES.filter((store) => store.featured) : STORES
    return json(route, { error: false, result: list, pagination: { current_page: 1, total_pages: 1, page_size: 25, total: list.length } })
  }
  if (endpoint === '/business_types') return json(route, { error: false, result: TYPES })
  if (/^\/business\/\d+\/products$/.test(endpoint)) {
    const id = Number(endpoint.split('/')[2])
    return json(route, { error: false, result: [0, 1, 2].map((n) => ({ id: id * 10 + n, category_id: 1, name: `Dish ${n + 1} of ${id}`, price: 7.5 + n, images: art('#c9904a', 200) })) })
  }
  if (/^\/pages\//.test(endpoint)) return json(route, { error: true, result: ['Page not found'] })
  return json(route, { error: false, result: [] })
}

// --- the scene ---------------------------------------------------------------------------------------------------------

const open = async (browser, themeId, { width, height = 900, rtl = false, template }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const state = { requests: [], writes: [], outside: [] }
  await ctx.route(/^https?:/, serve(state, gate))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  // (the fixture's main is a screen tall: here the footer follows the page at once, so what moves is in the window)
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style><style>main{min-height:0 !important}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(() => {
    window.__shifts = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue
        window.__shifts.push({ at: Math.round(entry.startTime), value: entry.value, nodes: entry.sources.map((source) => `${source.node?.outerHTML?.slice(0, 90)} x${source.previousRect.x}->${source.currentRect.x} w${source.previousRect.width}->${source.currentRect.width} y${source.previousRect.y}->${source.currentRect.y} h${source.previousRect.height}->${source.currentRect.height}`) })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.evaluate(([id, options]) => window.mountHome(id, options), [themeId, { template, address: ADDRESS, rtl }])
  await page.locator(HOME).waitFor()
  // the footer the app has under the page (after the page: the fixture appends its root to the body)
  await page.evaluate(() => {
    const footer = document.createElement('footer')
    footer.setAttribute('data-test-footer', '')
    footer.style.cssText = 'height:160px;background:currentColor;opacity:.1'
    document.body.append(footer)
  })
  return { page, ctx, errors, state, release }
}

const close = async ({ ctx, errors, state }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(state.writes, 'no request that writes').toEqual([])
  expect(state.outside, 'nothing asked of the address search').toEqual([])
  await ctx.close()
}

// two frames and a beat: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

// the box of each part, in page coordinates (null when the state does not draw it); the first match is the one measured
const boxes = (page, parts) => page.evaluate((list) => Object.fromEntries(Object.entries(list).map(([name, { selector }]) => {
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), parts)

const within = (a, b, what, key, slack = TOLERANCE) => expect.soft(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(slack)

const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of CASES) {
      test(`${template} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, template, rtl })
        const { page } = view
        const parts = PARTS[template]
        expect(parts, `the spec knows the parts of the design ${template}`).toBeTruthy()
        await expect(page.locator('[aria-busy=true]').first()).toBeAttached()
        await frames(page)
        const skeleton = await boxes(page, parts)
        const label = `${template}-${width}-${themeId}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`) })
        }
        await page.evaluate(() => { window.__swapAt = performance.now() })
        view.release()
        await page.waitForLoadState('networkidle')
        await page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
        await frames(page)
        const content = await boxes(page, parts)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`) })
        // the shifts of the swap itself: those from the moment the API was let through
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const [name, { vertical, ySlack, heightSlack }] of Object.entries(parts)) {
          const [a, b] = [skeleton[name], content[name]]
          expect(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          if (vertical) {
            within(a, b, name, 'y', ySlack)
            within(a, b, name, 'height', heightSlack)
          } else within(a, b, name, 'y', ySlack ?? TOLERANCE * 4)
        }
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}

// The shifts of the swap with the whole page in view (a window as tall as the page, the footer under it): what is below
// the first screen moves the footer, and the observer counts what is in the window
for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    test(`${template} at ${width}px, the whole page in view: the swap shifts the page by less than ${CLS_MAX}`, async ({ browser }) => {
      const view = await open(browser, THEMES[0], { width, height: 3000, template })
      await expect(view.page.locator('[aria-busy=true]').first()).toBeAttached()
      await frames(view.page)
      await view.page.evaluate(() => { window.__swapAt = performance.now() })
      view.release()
      await view.page.waitForLoadState('networkidle')
      await view.page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
      await frames(view.page)
      const cls = await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
      if (cls > 0.02) console.log(JSON.stringify(await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
      console.log(`CLS ${template} ${width} whole page: ${cls.toFixed(4)}`)
      expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
      await close(view)
    })
  }
}

// The measure itself: with the footer in view, a page that gets shorter moves it and the observer sees it
test('the layout-shift measure sees a footer that moves', async ({ browser }) => {
  const view = await open(browser, 'defaults', { width: 1440, height: 3000, template: 'nearby' })
  await frames(view.page)
  const before = await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))
  await view.page.evaluate((home) => { document.querySelector(home).style.display = 'none' }, HOME)
  await frames(view.page)
  expect((await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))) - before).toBeGreaterThan(0)
  view.release()
  await close(view)
})
