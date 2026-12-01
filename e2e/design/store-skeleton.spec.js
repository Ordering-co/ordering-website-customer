import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the store page's loading skeleton has the structure of the design that is selected
// (components.store_page.base.template: menu_index_no_cart, menu_index, classic, showcase). Each design is drawn twice by
// the real RenderProductsLayout (store-page.fixture.jsx, no network): loading, and loaded. What is asserted is the DOM:
// the boxes of the columns (categories, menu, cart), the bar, the search, the tabs or chips and the first cards must be
// where the content puts them (a skeleton that is not the content's shape makes the page jump when it loads), and the
// layout shift of the swap, measured with a PerformanceObserver of `layout-shift` (the footer under the page is what
// moves), is under 0.1. With `STORE_SKELETON_CAPTURES=<dir>` it also saves one screenshot per design and width.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/store-page.fixture.jsx')
})

const CAPTURES = process.env.STORE_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const TEMPLATES = designValues('components.store_page.base.template')
// the CLS the swap may cost (Core Web Vitals "good")
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
// what both states draw, by `data-doc-section`; the skeleton gives its pieces the same names as the content
const PARTS = {
  menu: '[data-doc-section=business-menu]',
  index: '[data-doc-section=business-menu-index-list]',
  bar: '[data-doc-section=business-menu-bar]',
  tabs: '[data-doc-section=business-menu-categories]',
  cart: '[data-doc-section=business-cart-aside]'
}

const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const open = async (browser, themeId, { width, height = 900, rtl = false, ...store }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  await ctx.route(/^https?:/, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: EMPTY_SVG }))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  // the layout shifts the page makes, from the first paint
  await page.evaluate(() => {
    window.__cls = 0
    window.__shifts = []
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.hadRecentInput) continue
        window.__cls += entry.value
        window.__shifts.push({ at: Math.round(entry.startTime), value: entry.value, nodes: entry.sources.map((source) => `${source.node?.outerHTML?.slice(0, 90)} x${source.previousRect.x}->${source.currentRect.x} w${source.previousRect.width}->${source.currentRect.width} y${source.previousRect.y}->${source.currentRect.y} h${source.previousRect.height}->${source.currentRect.height}`) })
      }
    }).observe({ type: 'layout-shift', buffered: true })
  })
  await page.evaluate(([id, options]) => window.mountStore(id, options), [themeId, { loading: true, rtl, ...store }])
  return { page, ctx, errors }
}

const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

// two frames: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 150)))))

// the box of each part that is drawn, in page coordinates (null when the state does not draw it)
const boxes = (page) => page.evaluate((parts) => Object.fromEntries(Object.entries(parts).map(([name, selector]) => {
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), PARTS)

// the first row, card or tile (the content's) or its skeleton: a box with the same classes
const firstItem = (page) => page.evaluate(() => {
  const node = document.querySelector('[data-doc-section=business-menu] :is([data-doc-section=business-product-row], [data-doc-section=business-product-card], [data-doc-section=business-product-tile], [data-skeleton-item])')
  if (!node) return null
  const { x, y, width, height } = node.getBoundingClientRect()
  return { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }
})

const within = (a, b, what, key) => expect(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(TOLERANCE)

// the themes, and the first one again right-to-left (the columns and the bar mirror)
const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of CASES) {
      test(`${template} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, template, rtl })
        const { page } = view
        await expect(page.locator('[data-doc-section=business-menu][data-skeleton]')).toHaveCount(1)
        expect(await page.evaluate(() => window.__template), `the page knows the design ${template}`).toBe(template)
        await frames(page)
        const skeleton = { parts: await boxes(page), item: await firstItem(page) }
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${template}-${width}-${themeId}${rtl ? '-rtl' : ''}-skeleton.png`) })
        }
        await page.evaluate(() => { window.__swapAt = performance.now(); window.finishLoading() })
        await frames(page)
        await expect(page.locator('[data-doc-section=business-menu][data-skeleton]')).toHaveCount(0)
        const content = { parts: await boxes(page), item: await firstItem(page) }
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${template}-${width}-${themeId}${rtl ? '-rtl' : ''}-content.png`) })
        // the shifts of the swap itself: those from the moment the content replaced the skeleton
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${template} ${width} ${themeId}${rtl ? ' rtl' : ''}: ${cls.toFixed(4)}`)

        for (const name of Object.keys(PARTS)) {
          const [a, b] = [skeleton.parts[name], content.parts[name]]
          expect(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          // the vertical size of a bar is the content's; the menu and the cart are as tall as what they hold
          if (!['menu', 'cart', 'index'].includes(name)) for (const key of ['y', 'height']) within(a, b, name, key)
        }
        expect(Boolean(skeleton.item), 'the skeleton draws a first item').toBe(true)
        for (const key of ['x', 'width']) within(skeleton.item, content.item, 'first item', key)
        expect(Math.abs(skeleton.item.y - content.item.y), 'first item: y').toBeLessThanOrEqual(TOLERANCE * 4)
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}

// The measure itself: with the footer in view, a page that gets shorter moves it and the observer sees it
test('the layout-shift measure sees a footer that moves', async ({ browser }) => {
  const view = await open(browser, 'defaults', { width: 1440, height: 3000, template: 'menu_index_no_cart' })
  await frames(view.page)
  const before = await view.page.evaluate(() => window.__cls)
  await view.page.evaluate(() => { document.querySelector('[data-doc-section=business-menu][data-skeleton]').style.display = 'none' })
  await frames(view.page)
  expect((await view.page.evaluate(() => window.__cls)) - before).toBeGreaterThan(0)
  await close(view)
})
