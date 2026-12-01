import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the product window's loading skeleton has the structure of the layout that is selected
// (components.product_modal.base.layout: card, showcase, sheet, steps). The real ProductModal around the real ProductForm
// of product-skeleton.fixture.jsx is drawn with a product as the menu lists it (`load_type: 'lazy'`), so the form asks the
// API for its options, and the spec holds that request: the skeleton is what the window draws while it waits, and
// the content what it draws when the answer arrives. What is asserted is the DOM: the boxes the layout draws in both
// states (the photo, the heading with the price, the groups of options and the action bar) must be where the content puts
// them, and the layout shift of the swap, measured with a PerformanceObserver of `layout-shift`, under 0.1. The
// API is read only: a request that writes fails the test. With `PRODUCT_SKELETON_CAPTURES=<dir>` it also saves a
// screenshot of each state.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/product-skeleton.fixture.jsx')
})

const CAPTURES = process.env.PRODUCT_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every layout the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const LAYOUTS = designValues('components.product_modal.base.layout')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const WINDOW = '[data-doc-section=product-customization-dialog]'

// What both states draw, a box each: the selector in the skeleton and in the content
const PARTS = {
  photo: ['[data-doc-section=product-skeleton-image]', '[data-doc-section=product-image]'],
  details: ['[data-doc-section=product-skeleton-details]', '[data-doc-section=product-details]'],
  options: ['[data-doc-section=product-skeleton-options]', '[data-doc-section=product-options]'],
  actions: ['[data-doc-section=product-skeleton-actions]', '[data-doc-section=product-actions]']
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const open = async (browser, themeId, { width, height = 900, rtl = false, layout }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  const writes = []
  const requests = []
  let release
  const gate = new Promise((resolve) => { release = resolve })
  const answer = {}
  // reads only: the product's request is held until the spec lets it go, every other one gets an empty answer, and one
  // that writes fails the test
  await ctx.route(/^https?:/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    if (request.method() !== 'GET') {
      writes.push(`${request.method()} ${request.url()}`)
      return route.fulfill({ status: 405, contentType: 'application/json', headers: CORS, body: '{"error":true,"result":["reads only"]}' })
    }
    // the share script and the photos are answered here (empty), never fetched
    if (url.hostname !== 'api.fixture.test') {
      const script = request.resourceType() === 'script'
      return route.fulfill({ status: 200, contentType: script ? 'text/javascript' : 'image/svg+xml', headers: CORS, body: script ? '' : EMPTY_SVG })
    }
    if (/\/products\/\d+$/.test(url.pathname)) {
      requests.push(url.pathname)
      await gate
      return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: answer.body })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{"error":false,"result":[]}' })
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
  answer.body = await page.evaluate(() => window.productJson())
  await page.evaluate(([id, options]) => window.mountProduct(id, options), [themeId, { layout, rtl }])
  await page.locator(WINDOW).waitFor()
  return { page, ctx, errors, writes, requests, release }
}

const close = async ({ ctx, errors, writes }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(writes, 'no request that writes').toEqual([])
  await ctx.close()
}

// two frames and a beat: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

// the box of each part, in page coordinates (null when the state does not draw it); `state` is 0 (skeleton) or 1 (content)
const boxes = (page, state) => page.evaluate(([list, which]) => Object.fromEntries(Object.entries(list).map(([name, selectors]) => {
  const node = document.querySelector(selectors[which])
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), [PARTS, state])

const within = (a, b, what, key, slack = TOLERANCE) => expect.soft(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(slack)

const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

// the product's answer arrives: the swap, and the window settled
const finish = async ({ page, release }) => {
  await page.evaluate(() => { window.__swapAt = performance.now() })
  release()
  await page.locator('[data-doc-section=product-main]').waitFor({ timeout: 15000 })
  await page.waitForFunction(() => !document.querySelector('[data-doc-section=product-skeleton]'), null, { timeout: 15000 })
  await frames(page)
}

const swapShift = (page) => page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of CASES) {
      test(`${layout} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the layout's structure and the swap does not shift the window`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, layout, rtl })
        const { page } = view
        await expect(page.locator('[data-doc-section=product-skeleton]')).toBeAttached()
        await expect(page.locator(WINDOW)).toHaveAttribute('data-product-layout', layout)
        await frames(page)
        expect(view.requests.length, 'the product was asked for once and the request is held').toBe(1)
        // a loading window is not a form: nothing in it can be focused and it says it is busy
        await expect(page.locator('[data-doc-section=product-skeleton]')).toHaveAttribute('aria-busy', 'true')
        expect(await page.locator('[data-doc-section=product-skeleton]').evaluate((node) => node.closest('[inert]') !== null), 'the skeleton is inert').toBe(true)
        const skeleton = await boxes(page, 0)
        const label = `${layout}-${width}-${themeId}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`) })
        }
        await finish(view)
        const content = await boxes(page, 1)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`) })
        const cls = await swapShift(page)
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)
        console.log(`BOXES ${label}: ${JSON.stringify({ skeleton, content })}`)

        // The one thing a skeleton cannot know is how long the description is (the skeleton draws two lines): what comes
        // under the heading may sit one line of the description higher or lower than in the content.
        const line = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('[data-doc-section=product-details] p')).lineHeight))
        expect(line, 'the description has a line height').toBeGreaterThan(0)
        for (const name of Object.keys(PARTS)) {
          const [a, b] = [skeleton[name], content[name]]
          expect.soft(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a || !b) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          within(a, b, name, 'y', name === 'options' ? line + TOLERANCE : TOLERANCE * 2)
        }
        within(skeleton.details, content.details, 'details', 'height', line + TOLERANCE)
        expect(cls, `the swap shifts the window by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}
