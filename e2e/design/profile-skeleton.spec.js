import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { designValues } from '../../scripts/design/skeletons.mjs'

// the profile's loading skeleton has the structure of the design that is selected
// (components.profile.base.template: classic, record). The real Profile page of profile-skeleton.fixture.jsx is drawn
// twice: while the project's validation fields (what decides the rows and the fields the account has) are held back,
// and once they arrive. What is asserted is the DOM: the boxes the design draws in both states (classic: the photo's
// card, the account's card and the session block; record: the identity, the index and the sections of the sheet) must
// be where the content puts them, and the layout shift of the swap, measured with a PerformanceObserver of
// `layout-shift` (the footer under the page is what moves), under 0.1. Reads only: the page makes no request that
// writes. With `PROFILE_SKELETON_CAPTURES=<dir>` it also saves a screenshot of each state.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/profile-skeleton.fixture.jsx')
})

const CAPTURES = process.env.PROFILE_SKELETON_CAPTURES
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
// every design the builder offers (the schema's values: a new one is drawn here the day it is added, and fails until its skeleton exists)
const TEMPLATES = designValues('components.profile.base.template')
const CLS_MAX = 0.1
// px: sub-pixel rounding and the text a skeleton line has not, not a visible jump
const TOLERANCE = 4
const PAGE = '[data-doc-section=user-profile]'

// What both states draw, by design: a box each, found by the same selector in the skeleton and in the content
const PARTS = {
  classic: {
    title: '[data-doc-section=user-profile] h1',
    photo: '[data-doc-section=user-profile] [data-doc-control=profile-photo]',
    card: '[data-doc-section=user-profile] .user-form',
    session: '[data-doc-section=user-profile] [aria-label=Session]'
  },
  record: {
    identity: '[data-doc-section=user-profile-record] [data-doc-control=profile-photo]',
    index: '[data-doc-section=user-profile-record] nav',
    personal: '[data-section=personal]',
    security: '[data-section=security]',
    preferences: '[data-section=preferences]',
    places: '[data-section=places]',
    session: '[data-section=session]'
  }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'

const open = async (browser, themeId, { width, height = 900, rtl = false, template }) => {
  const coarse = width < 1000
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', hasTouch: coarse, isMobile: coarse })
  const writes = []
  // reads only: the page asks the API for nothing it does not get as an empty answer, and a request that writes fails the test
  await ctx.route(/^https?:/, (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    if (request.method() !== 'GET') {
      writes.push(`${request.method()} ${request.url()}`)
      return route.fulfill({ status: 405, contentType: 'application/json', headers: CORS, body: '{"error":true,"result":["reads only"]}' })
    }
    if (new URL(request.url()).hostname === 'api.fixture.test') return route.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{"error":false,"result":[]}' })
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
  await page.evaluate(([id, options]) => window.mountProfile(id, options), [themeId, { template, rtl, loading: true }])
  await page.locator(PAGE).waitFor()
  // the footer the app has under the page (after the page: the fixture appends its root to the body)
  await page.evaluate(() => {
    const footer = document.createElement('footer')
    footer.setAttribute('data-test-footer', '')
    footer.style.cssText = 'height:160px;background:currentColor;opacity:.1'
    document.body.append(footer)
  })
  return { page, ctx, errors, writes }
}

const close = async ({ ctx, errors, writes }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  expect(writes, 'no request that writes').toEqual([])
  await ctx.close()
}

// two frames and a beat: the layout is final and the observer has seen its shifts
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 250)))))

// the box of each part, in page coordinates (null when the state does not draw it)
const boxes = (page, parts) => page.evaluate((list) => Object.fromEntries(Object.entries(list).map(([name, selector]) => {
  const node = document.querySelector(selector)
  if (!node) return [name, null]
  const { x, y, width, height } = node.getBoundingClientRect()
  return [name, { x: Math.round(x), y: Math.round(y + window.scrollY), width: Math.round(width), height: Math.round(height) }]
})), parts)

const within = (a, b, what, key, slack = TOLERANCE) => expect.soft(Math.abs(a[key] - b[key]), `${what}: ${key} ${a[key]} vs ${b[key]}`).toBeLessThanOrEqual(slack)

const CASES = [...THEMES.map((themeId) => ({ themeId, rtl: false })), { themeId: THEMES[0], rtl: true }]

const finish = async (page) => {
  await page.evaluate(() => { window.__swapAt = performance.now(); window.finishLoading() })
  await page.waitForFunction(() => !document.querySelector('[aria-busy=true]'), null, { timeout: 15000 })
  await frames(page)
}

for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    for (const { themeId, rtl } of CASES) {
      test(`${template} at ${width}px, ${themeId}${rtl ? ' (rtl)' : ''}: the skeleton has the design's structure and the swap does not shift the page`, async ({ browser }) => {
        const view = await open(browser, themeId, { width, template, rtl })
        const { page } = view
        const parts = PARTS[template]
        expect(parts, `the spec knows the parts of the design ${template}`).toBeTruthy()
        await expect(page.locator(`${PAGE} [aria-busy=true]`).first()).toBeAttached()
        await frames(page)
        const skeleton = await boxes(page, parts)
        const label = `${template}-${width}-${themeId}${rtl ? '-rtl' : ''}`
        if (CAPTURES) {
          fs.mkdirSync(CAPTURES, { recursive: true })
          await page.screenshot({ path: path.join(CAPTURES, `${label}-skeleton.png`), fullPage: true })
        }
        await finish(page)
        const content = await boxes(page, parts)
        if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${label}-content.png`), fullPage: true })
        // the shifts of the swap itself: those from the moment the validation fields arrived
        const cls = await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
        if (cls > 0) console.log(JSON.stringify(await page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt))))
        console.log(`CLS ${label}: ${cls.toFixed(4)}`)

        for (const name of Object.keys(parts)) {
          const [a, b] = [skeleton[name], content[name]]
          expect.soft(Boolean(a), `${name}: the skeleton draws it exactly when the content does`).toBe(Boolean(b))
          if (!a || !b) continue
          for (const key of ['x', 'width']) within(a, b, name, key)
          within(a, b, name, 'y', TOLERANCE * 2)
          within(a, b, name, 'height', TOLERANCE * 2)
        }
        expect(cls, `the swap shifts the page by ${cls}`).toBeLessThan(CLS_MAX)
        await close(view)
      })
    }
  }
}

// The shifts of the swap with the whole page in view (a window as tall as the page, the footer under it)
for (const template of TEMPLATES) {
  for (const width of WIDTHS) {
    test(`${template} at ${width}px, the whole page in view: the swap shifts the page by less than ${CLS_MAX}`, async ({ browser }) => {
      const view = await open(browser, THEMES[0], { width, height: 3000, template })
      await expect(view.page.locator(`${PAGE} [aria-busy=true]`).first()).toBeAttached()
      await frames(view.page)
      await finish(view.page)
      const cls = await view.page.evaluate(() => window.__shifts.filter((shift) => shift.at >= window.__swapAt).reduce((sum, shift) => sum + shift.value, 0))
      console.log(`CLS ${template} ${width} whole page: ${cls.toFixed(4)}`)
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
  await close(view)
})
