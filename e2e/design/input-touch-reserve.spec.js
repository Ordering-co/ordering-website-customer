import { chromium, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle'

// a field the theme paints lower than the 44 px touch minimum keeps its painted height and reserves the
// rest in the layout, so the touch areas of two stacked fields (8 px apart) never overlap: a tap at the last pixel of the
// first is the first's, and at the first pixel of the second, the second's.
let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/field-focus.fixture.jsx')
})

const launch = (name) => (name === 'webkit' ? webkit.launch() : chromium.launch())

const open = async (browser, { width, compact }) => {
  const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 600, isMobile: width < 600, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate((options) => window.mountField(options), { scene: 'inputs', themeId: 'defaults', compact })
  await page.locator('#tight-2').waitFor()
  return page
}

const measure = (page) => page.evaluate(() => {
  const read = (id) => {
    const input = document.getElementById(id)
    const wrapper = input.closest('[data-slot=input-touch]')
    const rect = (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, width: r.width, height: r.height } }
    return { field: rect(input), box: rect(wrapper), display: getComputedStyle(wrapper).display }
  }
  return { a: read('tight-1'), b: read('tight-2') }
})

for (const name of ['chromium', 'webkit']) {
  for (const compact of [true, false]) {
    test(`390: two stacked fields keep their painted height and their touch areas apart · ${compact ? 'compact 28 px' : 'default 40 px'} · ${name}`, async () => {
      const browser = await launch(name)
      try {
        const page = await open(browser, { width: 390, compact })
        const { a, b } = await measure(page)
        // the painted height is the theme's, not the touch minimum
        expect(a.field.height).toBe(compact ? 28 : 40)
        expect(b.field.height).toBe(compact ? 28 : 40)
        // the touch area is 44 px, around the field, and in the layout: it does not reach the next field's
        expect(a.box.height).toBe(44)
        expect(b.box.height).toBe(44)
        expect(a.box.bottom).toBeLessThanOrEqual(b.box.top)
        expect(b.box.top - a.field.bottom, 'the first field to the second').toBeGreaterThanOrEqual(8)

        const x = a.field.left + a.field.width / 2
        const reach = async (y) => {
          await page.touchscreen.tap(x, y)
          return page.evaluate(() => document.activeElement?.id)
        }
        // the extremes: the last pixel of the first area, and the first of the second
        expect(await reach(a.box.bottom - 0.5), 'last pixel of the first area').toBe('tight-1')
        expect(await reach(b.box.top + 0.5), 'first pixel of the second area').toBe('tight-2')
        expect(await reach(a.box.top + 0.5), 'first pixel of the first area').toBe('tight-1')
        expect(await reach(b.box.bottom - 0.5), 'last pixel of the second area').toBe('tight-2')
      } finally {
        await browser.close()
      }
    })

    test(`1440: with a mouse the wrapper has no box and the fields keep their gap · ${compact ? 'compact 28 px' : 'default 40 px'} · ${name}`, async () => {
      const browser = await launch(name)
      try {
        const page = await open(browser, { width: 1440, compact })
        const { a, b } = await measure(page)
        expect(a.display).toBe('contents')
        expect(a.field.height).toBe(compact ? 28 : 40)
        expect(b.field.top - a.field.bottom).toBe(8)
        await page.mouse.click(a.field.left + a.field.width / 2, a.field.bottom - 0.5)
        expect(await page.evaluate(() => document.activeElement?.id)).toBe('tight-1')
      } finally {
        await browser.close()
      }
    })
  }
}
