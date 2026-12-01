import { test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { expectNoLayoutDefects } from '../lib/layout-audit.js'

// The order page's three designs (components.order_details.base.template) judged by what a person sees, with the layout
// audit of e2e/lib/layout-audit.js: no text sticks out of its button or card, no two neighbors cross, no text is cut with
// no «…», no icon is off its label's line, the page does not scroll sideways. order-details.spec.js asserts what the page
// says; this one asserts that it fits, which that one does not (it only checks the window's edges).
// The fixture is the one of order-details.spec.js. Three themes, the widths where a design changes (a phone, a tablet,
// a laptop, a desktop), the text 40 % bigger, and Arabic. ORDER_LAYOUT_FULL=1 runs every state instead of the four that
// differ in what they draw.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/order-details.fixture.jsx')
})

const FULL = process.env.ORDER_LAYOUT_FULL === '1'
// the three themes only with ORDER_LAYOUT_FULL=1: the overflow depends on the width and the text, and CI's browser lane has a time budget
const THEMES = FULL ? ['defaults', 'grill', 'cafe'] : ['defaults']
const DESIGNS = ['receipt', 'classic', 'live']
const WIDTHS = [390, 1024, 1440]
const MAP_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320"><rect width="640" height="320" fill="#e9eef0"/></svg>'
const BLANK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'
// what differs in what is drawn: the steps, the driver and the map, the done state and the one that did not go through
const STATES = [
  { mode: 'pickup', status: 7, map: true },
  { mode: 'pickup', status: 4 },
  { mode: 'delivery', status: 9, map: true, driver: true },
  { mode: 'delivery', status: 16 },
  ...(FULL
    ? [
        { mode: 'pickup', status: 0 }, { mode: 'pickup', status: 15 }, { mode: 'pickup', status: 16 },
        { mode: 'delivery', status: 0 }, { mode: 'delivery', status: 7, map: true }, { mode: 'delivery', status: 9 }, { mode: 'delivery', status: 11 }
      ]
    : [])
]
// [label, language, rtl, text scale]
const VARIANTS = [['', 'en', false, 100], ['text +40 %', 'en', false, 140], ['arabic', 'es', true, 140]]

const open = async (browser, { width, scale, ...settings }) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
  await ctx.route(/^https?:/, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: /api\.mapbox\.com/.test(route.request().url()) ? MAP_SVG : BLANK_SVG }))
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}${scale === 140 ? ' html { font-size: 140% !important; }' : ''}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountOrder(id, options), [settings.theme, settings])
  await page.locator('[data-doc-section=order-details]').waitFor()
  await page.waitForLoadState('load')
  return { page, ctx }
}

for (const theme of THEMES) {
  for (const design of DESIGNS) {
    test.describe(`${design} · ${theme}`, () => {
      for (const width of WIDTHS) {
        for (const state of STATES) {
          for (const [label, language, rtl, scale] of VARIANTS) {
            test(`${state.mode} status ${state.status}${state.map ? ' map' : ''}${state.driver ? ' driver' : ''} @ ${width}px${label ? ` · ${label}` : ''}: it fits`, async ({ browser }) => {
              const { page, ctx } = await open(browser, { width, scale, theme, template: design, language, rtl, ...state })
              await expectNoLayoutDefects(page, `${design} ${theme} ${state.mode} ${state.status} @ ${width}px${label ? ` ${label}` : ''}`, { within: '[data-doc-section=order-details]' })
              await ctx.close()
            })
          }
        }
      }
    })
  }
}
