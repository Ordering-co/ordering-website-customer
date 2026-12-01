import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the saved addresses' loading skeleton has the structure of the design that is selected
// (components.address_list.base.template: classic, map_list). The real addresses page of address-list-skeleton.fixture.jsx
// is drawn twice: while the list of addresses (GET /users/7/addresses) is held back, and once it answers. What is
// asserted is the DOM: the boxes the design draws in both states (classic: the cards; map_list: the panel, its head, its
// rows and, when the site has Google Maps, the map beside it) must be where the content puts them, and the layout shift
// of the swap, measured with a PerformanceObserver of `layout-shift` (the footer under the page is what moves), under
// 0.1. Reads only: a request that writes fails the test. With `ADDRESS_SKELETON_CAPTURES=<dir>` it also saves a
// screenshot of each state.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/address-list-skeleton.fixture.jsx')
})

const CAPTURES = process.env.ADDRESS_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const TEMPLATES = designValues('components.address_list.base.template')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const PAGE = '[data-doc-section=address-list]'
const WRAP = 40

// What both states draw, by design: a box each, found by the same selector in the skeleton and in the content
const PARTS = {
  classic: {
    title: '[data-doc-section=address-list] h1',
    list: '[data-doc-section=address-list] #list',
    card: '[data-doc-section=address-list] article'
  },
  // On a phone the head holds the count and Add address on one line when they fit and wraps them when they do not (a
  // dark theme's text is wider): the head is `WRAP` apart (a line of the button) whichever it is, and what is under it
  map_list: {
    title: '[data-doc-section=address-list] h1',
    panel: { selector: '[data-doc-template=map_list] section', slack: { height: WRAP } },
    head: { selector: '[data-doc-template=map_list] section > div:first-child', slack: { height: WRAP } },
    row: { selector: '[data-doc-template=map_list] section > div:nth-of-type(2) > div', slack: { y: WRAP, height: 2 * TOLERANCE } },
    map: '[data-doc-template=map_list] > div'
  }
}

// the addresses the API answers: three, as the skeleton holds three
const ADDRESSES = [
  { id: 21, address: '350 5th Ave, New York, NY 10118', tag: 'home', location: { lat: 40.7484, lng: -73.9857 }, default: true },
  { id: 22, address: '30 Rockefeller Plaza, New York, NY 10112', tag: 'work', location: { lat: 40.7587, lng: -73.9787 }, default: false },
  { id: 23, address: '1 Times Square, New York, NY 10036', tag: 'other', location: { lat: 40.758, lng: -73.9855 }, default: false }
]

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const open = async (browser, themeId, { width, height = 900, rtl = false, template, map = false }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  const writes = []
  let release
  const gate = new Promise((resolve) => { release = resolve })
  // reads only: the list of addresses waits for `release()`, the rest of the API answers empty, and a request that writes fails the test
  await ctx.route(/^https?:/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    if (request.method() !== 'GET') {
      writes.push(`${request.method()} ${request.url()}`)
      return route.fulfill({ status: 405, contentType: 'application/json', headers: CORS, body: '{"error":true,"result":["reads only"]}' })
    }
    // Google Maps' script: here it only says it is ready (the map's canvas stays empty; its box is what is measured)
    if (url.hostname === 'maps.googleapis.com') return route.fulfill({ status: 200, contentType: 'text/javascript', body: 'window.googleAsyncInit && window.googleAsyncInit()' })
    if (url.hostname === 'api.fixture.test') {
      if (/\/users\/\d+\/addresses$/.test(url.pathname)) {
        await gate
        return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify({ error: false, result: ADDRESSES }) })
      }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{"error":false,"result":[]}' })
    }
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', headers: CORS, body: EMPTY_SVG })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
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
  await page.evaluate(([id, options]) => window.mountAddresses(id, options), [themeId, { template, rtl, map }])
  await page.locator(PAGE).waitFor()
  // the footer the app has under the page (after the page: the fixture appends its root to the body)
  await page.evaluate(() => {
    const footer = document.createElement('footer')
    footer.setAttribute('data-test-footer', '')
    footer.style.cssText = 'height:160px;background:currentColor;opacity:.1'
    document.body.append(footer)
  })
  return { page, ctx, errors, writes, release }
}

const close = async ({ ctx, errors, writes }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(writes, 'no request that writes').toEqual([])
  await ctx.close()
}

// two frames and a beat: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

// the box of each part, in page coordinates (null when the state does not draw it)
const boxes = (page, parts) => page.evaluate((list) => Object.fromEntries(Object.entries(list).map(([name, part]) => {
  const selector = typeof part === 'string' ? part : part.selector
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), parts)

const within = (a, b, what, key, slack = TOLERANCE) => expect.soft(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(slack)

const finish = async (view) => {
  const { page } = view
  await page.evaluate(() => { window.__swapAt = performance.now() })
  view.release()
  await expect(page.locator(PAGE)).not.toHaveAttribute('data-doc-state', 'loading')
  await page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
  await frames(page)
}

const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

// `map_list` is also drawn without the map (a site with no Google Maps key), in the default theme
const VARIANTS = TEMPLATES.flatMap((template) => (template === 'map_list'
  ? [{ template, map: true, cases: CASES }, { template, map: false, cases: CASES.slice(0, 1) }]
  : [{ template, map: false, cases: CASES }]))

for (const { template, map, cases } of VARIANTS) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of cases) {
      test(`${template}${map ? ' with the map' : ''} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, template, rtl, map })
        const { page } = view
        const parts = PARTS[template]
        expect(parts, `the spec knows the parts of the design ${template}`).toBeTruthy()
        await expect(page.locator(PAGE)).toHaveAttribute('data-doc-state', 'loading')
        await frames(page)
        const skeleton = await boxes(page, parts)
        const label = `${template}${map ? '-map' : ''}-${width}-${themeId}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`), fullPage: true })
        }
        await finish(view)
        const content = await boxes(page, parts)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`), fullPage: true })
        // the shifts of the swap itself: those from the moment the addresses were let through
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const [name, part] of Object.entries(parts)) {
          const slack = (typeof part === 'object' && part.slack) || {}
          const [a, b] = [skeleton[name], content[name]]
          expect.soft(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a || !b) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          within(a, b, name, 'y', slack.y ?? TOLERANCE * 2)
          within(a, b, name, 'height', slack.height ?? TOLERANCE * 2)
        }
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}

// The shifts of the swap with the whole page in view (a window as tall as the page, the footer under it)
for (const { template, map } of VARIANTS.filter((variant) => variant.map || variant.template !== 'map_list')) {
  for (const width of WIDTHS) {
    test(`${template}${map ? ' with the map' : ''} at ${width}px, the whole page in view: the swap shifts the page by less than ${CLS_MAX}`, async ({ browser }) => {
      const view = await open(browser, THEMES[0], { width, height: 3000, template, map })
      await expect(view.page.locator(PAGE)).toHaveAttribute('data-doc-state', 'loading')
      await frames(view.page)
      await finish(view)
      const cls = await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
      console.log(`CLS ${template}${map ? ' map' : ''} ${width} whole page: ${cls.toFixed(4)}`)
      expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
      await close(view)
    })
  }
}

// The measure itself: with the footer in view, a page that gets shorter moves it and the observer sees it
test('the layout-shift measure sees a footer that moves', async ({ browser }) => {
  const view = await open(browser, 'defaults', { width: 1440, height: 3000, template: 'classic' })
  await frames(view.page)
  const before = await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))
  await view.page.evaluate((page) => { document.querySelector(page).style.display = 'none' }, PAGE)
  await frames(view.page)
  expect((await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))) - before).toBeGreaterThan(0)
  view.release()
  await close(view)
})
