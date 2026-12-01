import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the franchise's store selector draws, while the stores load, the skeleton of the design that is selected
// (components.store_selector.base.layout: cards, nearest, steps, list_map). The real StoreSelector of
// store-selector.fixture.jsx is drawn twice: while the read of the franchise's stores is held back (the skeleton) and once
// it answers (the content). What is asserted is the DOM: the boxes each design draws in both states (the heading, the
// controls, the first card, the nearest panel, the step's panel, the map) must be where the content puts them, and the
// layout shift of the swap, measured with a PerformanceObserver of `layout-shift` (the footer under the page is what
// moves), under 0.1. Reads only: a request that writes fails the test. With `STORE_SELECTOR_CAPTURES=<dir>` it also saves
// a screenshot of each state. It draws 4 stores: a franchise of more than 8 adds the search and the cities over `cards`
// (the skeleton cannot know the count before the stores arrive), so that case is not part of the swap.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/store-selector.fixture.jsx')
})

const CAPTURES = process.env.STORE_SELECTOR_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const LAYOUTS = designValues('components.store_selector.base.layout')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const LINE = 24

// What both states draw, by design: a box each, found by the same selector in the skeleton and in the content
const ROOT = '[data-doc-section=store-selector]'
const HEAD = { selector: `${ROOT} > header`, vertical: true }
const CONTROLS = { selector: `${ROOT} [data-doc-section=store-selector-controls]`, vertical: true }
// (a card is as tall as its name and address take: where the first one starts is what is compared)
const ITEM = { selector: `${ROOT} [data-store-card]`, vertical: false, ySlack: 2 * LINE }
const PARTS = {
  cards: { head: HEAD, controls: CONTROLS, item: ITEM },
  nearest: {
    controls: CONTROLS,
    // the nearest's own lines take one or two rows of text
    panel: { selector: `${ROOT} [data-doc-section=store-selector-nearest]`, vertical: true, heightSlack: 3 * LINE }
  },
  // step 1 holds two choices of two lines (the label and what it is); the skeleton holds their line each
  steps: { panel: { selector: `${ROOT} [data-doc-section=store-selector-step]`, vertical: true, heightSlack: 4 * LINE } },
  list_map: {
    head: HEAD,
    controls: CONTROLS,
    item: ITEM,
    map: { selector: `${ROOT} [data-doc-section=store-selector-map]`, vertical: false }
  }
}

// --- the franchise: four stores answered by the stand-in API ------------------------------------------------------------

const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'
// the still map the page asks Google for: a 640 x 360 picture, as the real one is
const MAP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#cfd8dc"/></svg>'
const allDay = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const STORES = [
  ['Warren – Hoover Rd', '27980 Hoover Rd, Warren', 'Warren'],
  ['Sterling Heights – Van Dyke', '40428 Van Dyke, Sterling Heights', 'Sterling Heights'],
  ['Troy – Rochester Rd', '3176 Rochester Rd, Troy', 'Troy'],
  ['Rochester Hills – Crooks Rd', '2228 Crooks Rd, Rochester Hills', 'Rochester Hills']
].map(([name, address, city], index) => ({
  id: index + 1,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  address,
  city: { id: index + 1, name: city },
  location: { lat: 40.75 + index / 100, lng: -73.98 },
  timezone: 'America/New_York',
  schedule: allDay,
  open: true,
  today: {},
  phone: `(586) 555-01${String(index).padStart(2, '0')}`,
  online_ordering: true
}))

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) })

// Every request of the API waits for `gate` (the skeleton is what the visitor sees meanwhile); a request that writes is recorded and fails the test
const serve = (state, gate) => async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  const method = request.method()
  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
  if (url.hostname !== 'api.fixture.test') {
    const map = url.hostname === 'maps.googleapis.com'
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: CORS, body: map ? MAP_SVG : EMPTY_SVG })
  }
  const endpoint = url.pathname.replace(/^\/v400\/[a-z-]+\/fixture/, '')
  state.requests.push(`${method} ${endpoint}`)
  if (method !== 'GET') {
    state.writes.push(`${method} ${endpoint}`)
    return json(route, { error: true, result: ['reads only'] }, 405)
  }
  await gate
  if (endpoint === '/franchises/7/businesses') return json(route, { error: false, result: STORES })
  return json(route, { error: false, result: [] })
}

// --- the scene ---------------------------------------------------------------------------------------------------------

const open = async (browser, themeId, { width, height = 900, rtl = false, layout }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const state = { requests: [], writes: [] }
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
  await page.evaluate(([id, options]) => window.mountSelector(id, options), [themeId, { layout, rtl }])
  await page.locator(ROOT).waitFor()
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

const swap = async (view) => {
  await view.page.evaluate(() => { window.__swapAt = performance.now() })
  view.release()
  await view.page.waitForLoadState('networkidle')
  await view.page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
  await frames(view.page)
}

const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of CASES) {
      test(`${layout} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, layout, rtl })
        const { page } = view
        const parts = PARTS[layout]
        expect(parts, `the spec knows the parts of the design ${layout}`).toBeTruthy()
        await expect(page.locator('[aria-busy=true]').first()).toBeAttached()
        await frames(page)
        const skeleton = await boxes(page, parts)
        const label = `${layout}-${width}-${themeId}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`) })
        }
        await swap(view)
        const content = await boxes(page, parts)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`) })
        // the shifts of the swap itself: those from the moment the API was let through
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const [name, { vertical, ySlack, heightSlack }] of Object.entries(parts)) {
          const [a, b] = [skeleton[name], content[name]]
          // (a phone's list and map are two tabs: its map is not on the page)
          if (name === 'map' && width < 1024) continue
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
for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    test(`${layout} at ${width}px, the whole page in view: the swap shifts the page by less than ${CLS_MAX}`, async ({ browser }) => {
      const view = await open(browser, THEMES[0], { width, height: 3000, layout })
      await expect(view.page.locator('[aria-busy=true]').first()).toBeAttached()
      await frames(view.page)
      await swap(view)
      const cls = await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
      if (cls > 0.02) console.log(JSON.stringify(await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
      console.log(`CLS ${layout} ${width} whole page: ${cls.toFixed(4)}`)
      expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
      await close(view)
    })
  }
}

// The measure itself: with the footer in view, a page that gets shorter moves it and the observer sees it
test('the layout-shift measure sees a footer that moves', async ({ browser }) => {
  const view = await open(browser, 'defaults', { width: 1440, height: 3000, layout: 'cards' })
  await frames(view.page)
  const before = await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))
  await view.page.evaluate((root) => { document.querySelector(root).style.display = 'none' }, ROOT)
  await frames(view.page)
  expect((await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))) - before).toBeGreaterThan(0)
  view.release()
  await close(view)
})
