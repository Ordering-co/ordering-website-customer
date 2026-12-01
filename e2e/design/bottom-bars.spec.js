import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// implementation notes, M2: tabbing to a control that sits under a bar fixed at the bottom leaves it, and its focus ring,
// above the bar (390 × 650: a phone with the browser's chrome). Real bars and the real hook of the app, in the
// three themes; the page without the hook (`padding: false`) is the defect shown.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/bottom-bars.fixture.jsx')
})

const open = async (browser, options) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 650 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate((opts) => window.mountBars(opts), options)
  await page.locator('#b0').waitFor()
  return { page, ctx }
}

// Tab through the page; for each control that comes into view near the bottom, the room between it (and its ring)
// and the highest bar, and what answers at its centre.
const tabToEnd = async (page) => {
  const rows = []
  for (let step = 0; step < 40; step++) {
    await page.keyboard.press('Tab')
    await page.waitForTimeout(20)
    rows.push(await page.evaluate(() => {
      const el = document.activeElement
      const box = el.getBoundingClientRect()
      const ring = parseFloat(getComputedStyle(el).outlineWidth) + parseFloat(getComputedStyle(el).outlineOffset)
      const bars = [...document.querySelectorAll('.bottom-nav-docked, [data-doc-section=mobile-bottom-navigation]')].filter((bar) => bar.getBoundingClientRect().height > 0)
      const top = Math.min(innerHeight, ...bars.map((bar) => bar.getBoundingClientRect().top))
      const hit = document.elementFromPoint(box.left + box.width / 2, box.bottom - 2)
      return { id: el.id, ringBottom: box.bottom + ring, top, onTop: hit === el }
    }))
  }
  return rows
}

const SETS = [['nav'], ['nav', 'cart'], ['place']]
for (const themeId of ['defaults', 'grill', 'cafe']) {
  for (const bars of SETS) {
    test(`${themeId}: the focused control and its ring stay above ${bars.join(' + ')}`, async ({ browser }) => {
      const { page, ctx } = await open(browser, { themeId, bars })
      const rows = await tabToEnd(page)
      expect(rows.filter((row) => row.ringBottom > row.top || !row.onTop), JSON.stringify(rows.filter((row) => row.ringBottom > row.top || !row.onTop).slice(0, 3))).toEqual([])
      // the page keeps going to its last control, which is reachable
      expect(rows.at(-1).id).toBe('b39')
      await ctx.close()
    })
  }
}

test('without the hook the last controls are under the bar (the defect)', async ({ browser }) => {
  const { page, ctx } = await open(browser, { bars: ['nav'], padding: false })
  const rows = await tabToEnd(page)
  expect(rows.some((row) => row.ringBottom > row.top)).toBe(true)
  await ctx.close()
})

test('the room follows a bar that appears and goes away', async ({ browser }) => {
  const { page, ctx } = await open(browser, { bars: ['nav'] })
  const padding = () => page.evaluate(() => document.documentElement.style.scrollPaddingBottom)
  const first = parseFloat(await padding())
  expect(first).toBeGreaterThan(0)
  await page.evaluate(() => { const bar = document.querySelector('[data-doc-section=mobile-bottom-navigation]'); bar.style.height = '120px' })
  await expect.poll(async () => parseFloat(await padding())).toBeGreaterThan(first + 50)
  await page.evaluate(() => document.querySelector('[data-doc-section=mobile-bottom-navigation]').remove())
  await expect.poll(padding).toBe('')
  await ctx.close()
})
