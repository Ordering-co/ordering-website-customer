import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'
import { FIXED_NOW, ORIGIN, TIMEZONE, installApi, storesOf } from './business-listing.api.js'

// the store list's loading skeleton has the structure of the design that is selected
// (components.business_listing_page.base.layout: list, grid, showcase). The real OriginalBusinessesListing and its real
// controller (business-listing.fixture.jsx) are drawn twice: while `/businesses` is held back (the skeleton) and once it
// answers (the stores). What is asserted is the DOM: the boxes of the results, of the first row, card or featured card
// and, with the filters in a column (the list design on a desktop), the column; and the layout shift of the swap,
// measured with a PerformanceObserver of `layout-shift` (the footer under the list is what moves), under 0.1. Reads
// only: a request that writes fails the test. With `LISTING_SKELETON_CAPTURES=<dir>` it also saves a screenshot of each.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/business-listing.fixture.jsx')
})

const CAPTURES = process.env.LISTING_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const LAYOUTS = designValues('components.business_listing_page.base.layout')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const RESULTS = '[data-doc-section=business-list-results]'
const ITEM = `${RESULTS} :is(article, [data-skeleton-item])`
const FILTERS = `${RESULTS} :is(aside, [data-skeleton-filters])`

const HTML = (css) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}${css}</style></head><body></body></html>`

// The page with the stores held back until `release()`, and a footer after it (what the app has under the list)
const open = async (browser, { width, height = 900, theme, layout, rtl = false }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse, timezoneId: TIMEZONE, locale: 'en-US' })
  const api = await installApi(ctx, { html: HTML(bundle.css), stores: storesOf({}) })
  let release
  const gate = new Promise((resolve) => { release = resolve })
  await ctx.route(/\/api\/businesses(\?|$)/, async (route) => {
    await gate
    await route.fallback()
  })
  const page = await ctx.newPage()
  await page.clock.setFixedTime(new Date(FIXED_NOW))
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.goto(`${ORIGIN}/`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(() => {
    window.__shifts = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue
        window.__shifts.push({ at: Math.round(entry.startTime), value: entry.value, nodes: entry.sources.map((source) => `${source.node?.outerHTML?.slice(0, 90)} x${source.previousRect.x}->${source.currentRect.x} w${source.previousRect.width}->${source.currentRect.width} y${source.previousRect.y}->${source.currentRect.y} h${source.previousRect.height}->${source.currentRect.height}`) })
      }
    }).observe({ type: 'layout-shift', buffered: true })
    const footer = document.createElement('footer')
    footer.setAttribute('data-test-footer', '')
    footer.style.cssText = 'height:160px;background:currentColor;opacity:.1'
    document.body.append(footer)
  })
  await page.evaluate(([id, settings]) => window.mountListing(id, settings), [theme, { layout, rtl }])
  return { page, ctx, api, errors, release }
}

const close = async ({ ctx, errors, api }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(api.unexpected, 'no request the stand-in API does not know').toEqual([])
  expect(api.writes, 'no request that writes').toEqual([])
  await ctx.close()
}

const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

const box = (page, selector) => page.evaluate((query) => {
  const node = document.querySelector(query)
  if (!node) return null
  const { x, y, width, height } = node.getBoundingClientRect()
  return { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }
}, selector)

const measure = async (page) => ({ results: await box(page, RESULTS), item: await box(page, ITEM), filters: await box(page, FILTERS) })

const within = (a, b, what, key) => expect(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(TOLERANCE)

const CASES = [...THEMES.map((theme) => ({ theme, rtl: false })), { theme: THEMES[0], rtl: true }]

for (const layout of LAYOUTS) {
  for (const width of WIDTHS) {
    for (const { theme, rtl } of CASES) {
      test(`${layout} at ${width}px, ${theme}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, { width, theme, layout, rtl })
        const { page } = view
        await expect(page.locator(RESULTS)).toHaveAttribute('aria-busy', 'true')
        expect(await page.evaluate(() => window.__layout), `the page knows the design ${layout}`).toBe(layout)
        await frames(page)
        const skeleton = await measure(page)
        const label = `${layout}-${width}-${theme}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`) })
        }
        await page.evaluate(() => { window.__swapAt = performance.now() })
        view.release()
        await expect(page.locator('[data-doc-section=businesses-list]')).not.toHaveAttribute('data-doc-state', 'loading')
        await expect(page.locator(RESULTS)).not.toHaveAttribute('aria-busy', 'true')
        await frames(page)
        const content = await measure(page)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`) })
        // the shifts of the swap itself: those from the moment the stores were let through
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const key of ['x', 'width']) within(skeleton.results, content.results, 'results', key)
        expect(Boolean(skeleton.filters), 'the skeleton has the column of filters exactly when the list does').toBe(Boolean(content.filters))
        if (content.filters) for (const key of ['x', 'width']) within(skeleton.filters, content.filters, 'filters column', key)
        expect(Boolean(skeleton.item), 'the skeleton draws a first item').toBe(true)
        for (const key of ['x', 'width']) within(skeleton.item, content.item, 'first item', key)
        within(skeleton.item, content.item, 'first item', 'y')
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}
