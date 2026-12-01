import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the order page's loading skeleton has the structure of the design that is selected
// (components.order_details.base.template: receipt, classic, live). The page (order-details.fixture.jsx) is the app's real
// OrderDetails with ordering-components' real controller, which asks for the order and the store: both reads are held
// back (the skeleton) and then let through (the content). Reads only: the stand-in API has no write and the spec fails
// on any request that is not a GET. What is asserted is the DOM: the boxes of the page, its status, its columns or its
// map and sheet must be where the content puts them, and the layout shift of the swap, measured with a
// PerformanceObserver of `layout-shift` (the footer under the page is what moves), is under 0.1.
// With `ORDER_SKELETON_CAPTURES=<dir>` it also saves a screenshot of each.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/order-details.fixture.jsx')
})

const CAPTURES = process.env.ORDER_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const TEMPLATES = designValues('components.order_details.base.template')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const ROOTS = {
  receipt: '[data-doc-section=order-details-receipt]',
  live: '[data-doc-section=order-details-live]',
  classic: '[data-doc-section=order-details-active]'
}
// the boxes each design has, as a path from its root (the skeleton is built with the same pieces, so the same path).
// `size`: also the y and the height (`true`: within TOLERANCE; `'page'`: a page's height, within 5%: the order has what
// the order has, the skeleton draws an order in progress)
const PARTS = {
  receipt: {
    root: { selector: ROOTS.receipt, size: 'page' },
    band: { selector: `${ROOTS.receipt} > :nth-child(1)`, size: true },
    columns: { selector: `${ROOTS.receipt} > :nth-child(2)`, size: false },
    left: { selector: `${ROOTS.receipt} > :nth-child(2) > :nth-child(1)`, size: false },
    right: { selector: `${ROOTS.receipt} > :nth-child(2) > :nth-child(2)`, size: false },
    leftCard: { selector: `${ROOTS.receipt} > :nth-child(2) > :nth-child(1) > section`, size: false },
    rightCard: { selector: `${ROOTS.receipt} > :nth-child(2) > :nth-child(2) > section`, size: false }
  },
  live: {
    root: { selector: ROOTS.live, size: 'page' },
    sheet: { selector: '[data-doc-section=order-status]', size: false },
    map: { selector: `${ROOTS.live} > :nth-child(1):not([data-doc-section=order-status])`, size: true }
  },
  classic: {
    root: { selector: ROOTS.classic, size: 'page' },
    status: { selector: `${ROOTS.classic} > :nth-child(2)`, size: false },
    map: { selector: `${ROOTS.classic} > :nth-child(3)`, size: false },
    summary: { selector: '[data-doc-section=order-details-summary]', size: false }
  }
}

// a window as tall as the page: the footer under it is in view, so every shift of the swap is counted
const open = async (browser, { width, height = 2600, theme, template, rtl = false, map }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  const net = []
  await ctx.route(/^https?:/, (route) => {
    net.push({ method: route.request().method(), url: route.request().url() })
    return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: EMPTY_SVG })
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0}${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  // the layout shifts the page makes, from the first paint; the footer is what the app has under the page
  await page.evaluate(() => {
    window.__shifts = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue
        window.__shifts.push({ at: Math.round(entry.startTime), value: entry.value, nodes: entry.sources.map((source) => `${source.node?.outerHTML?.slice(0, 90)} x${source.previousRect.x}->${source.currentRect.x} w${source.previousRect.width}->${source.currentRect.width} y${source.previousRect.y}->${source.currentRect.y} h${source.previousRect.height}->${source.currentRect.height}`) })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.evaluate(([id, settings]) => window.mountOrder(id, settings), [theme, { template, mode: 'pickup', status: 7, map, rtl, loading: true }])
  await page.evaluate(() => {
    const footer = document.createElement('footer')
    footer.style.cssText = 'height:160px;background:currentColor;opacity:.1'
    document.body.append(footer)
  })
  return { page, ctx, errors, net }
}

const close = async ({ ctx, errors, net, page }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  const recorded = await page.evaluate(() => window.__requests)
  expect(recorded.filter((request) => request.method !== 'GET'), 'the page wrote nothing through fetch').toEqual([])
  expect(net.filter((request) => request.method !== 'GET'), 'no request that writes left the page').toEqual([])
  await ctx.close()
}

// two frames: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

// the box of each part that is drawn, in page coordinates (null when the state does not draw it)
const boxes = (page, parts) => page.evaluate((entries) => Object.fromEntries(Object.entries(entries).map(([name, { selector }]) => {
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), parts)

const within = (a, b, what, key) => expect(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(TOLERANCE)

// the themes, the first one again right-to-left (the columns mirror) and one without a map (the live design is another page then)
const CASES = [
  ...THEMES.map((theme) => ({ theme, rtl: false, map: true })),
  { theme: THEMES[0], rtl: true, map: true },
  { theme: THEMES[0], rtl: false, map: false }
]

for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    for (const { theme, rtl, map } of CASES) {
      const label = `${template}-${width}-${theme}${rtl ? '-rtl' : ''}${map ? '' : '-nomap'}`
      test(`${template} at ${width}px, ${theme}${rtl ? ' (rtl)' : ''}${map ? '' : ', no map'}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, { width, theme, template, rtl, map })
        const { page } = view
        const parts = PARTS[template]
        expect(parts, `the spec knows the boxes of the design ${template}`).toBeTruthy()
        await expect(page.locator('[data-doc-section=order-details] [data-skeleton]')).toHaveCount(1)
        expect(await page.evaluate(() => window.expected().template), `the page knows the design ${template}`).toBe(template)
        await frames(page)
        const skeleton = await boxes(page, parts)
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'the skeleton does not overflow the window').toBeLessThanOrEqual(0)
        expect(await page.evaluate(() => innerWidth), 'nothing widened the window').toBe(width)
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`) })
        }
        await page.evaluate(() => { window.__swapAt = performance.now(); window.finishLoading() })
        await expect(page.locator('[data-doc-section=order-details] [data-skeleton]')).toHaveCount(0)
        await page.waitForLoadState('load')
        await frames(page)
        const content = await boxes(page, parts)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`) })
        // the shifts of the swap itself: those from the moment the order was let through
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const [name, { size }] of Object.entries(parts)) {
          const [a, b] = [skeleton[name], content[name]]
          expect(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          if (size === 'page') {
            within(a, b, name, 'y')
            expect(Math.abs(a.height - b.height), `${name}: height ${a.height} vs ${b.height}`).toBeLessThanOrEqual(Math.max(TOLERANCE, b.height * 0.05))
          } else if (size) for (const key of ['y', 'height']) within(a, b, name, key)
        }
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}

// The measure itself: with the footer in view, a page that gets shorter moves it and the observer sees it
test('the layout-shift measure sees a footer that moves', async ({ browser }) => {
  const view = await open(browser, { width: 1440, height: 3000, theme: 'defaults', template: 'receipt', map: false })
  await frames(view.page)
  const before = await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))
  await view.page.evaluate(() => { document.querySelector('[data-doc-section=order-details] [data-skeleton]').style.display = 'none' })
  await frames(view.page)
  expect((await view.page.evaluate(() => window.__shifts.reduce((sum, shift) => sum + shift.value, 0))) - before).toBeGreaterThan(0)
  await close(view)
})
