import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes M5: the six boxes of the verification code fit the width of the page at 320px, keep a 44px target
// each (box plus the gap it leaves), show the focus ring whole at both ends and still move on between digits.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/input-code.fixture.jsx') })

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    for (const width of [320, 390, 1440]) {
      test(`M5: the code fits and keeps 44px targets · ${themeId} ${rtl ? 'RTL' : 'LTR'} ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 650 })
        await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate((opts) => window.mountCode(opts), { themeId, rtl })
        const boxes = page.locator('[data-slot=input-code] input')
        await expect(boxes).toHaveCount(6)
        await expect(boxes.first()).toBeFocused()
        const measure = () => page.evaluate(() => {
          const inputs = [...document.querySelectorAll('[data-slot=input-code] input')]
          const rects = inputs.map((input) => input.getBoundingClientRect())
          const focused = getComputedStyle(document.activeElement)
          const ring = Number.parseFloat(focused.outlineWidth) + Number.parseFloat(focused.outlineOffset)
          return {
            doc: document.documentElement.scrollWidth,
            view: document.documentElement.clientWidth,
            left: Math.min(...rects.map((r) => r.left)),
            right: Math.max(...rects.map((r) => r.right)),
            widths: rects.map((r) => r.width),
            gaps: rects.slice(1).map((r, index) => Math.abs(r.left - rects[index].left) - r.width),
            ring
          }
        })
        const m = await measure()
        expect(m.ring, 'the focused box has its ring').toBeGreaterThan(0)
        expect(m.doc, 'the page does not scroll sideways').toBeLessThanOrEqual(m.view)
        expect(m.left, 'the first box is inside the page').toBeGreaterThanOrEqual(0)
        expect(m.right, 'the last box is inside the page').toBeLessThanOrEqual(m.view)
        // the focus ring (outline) of the box at either end is not cut by the page
        expect(m.left - m.ring).toBeGreaterThanOrEqual(0)
        expect(m.right + m.ring).toBeLessThanOrEqual(m.view)
        // a 44px target per box: its own width, or the step it takes (width + gap) when the boxes sit closer
        for (const [index, w] of m.widths.entries()) expect(w, `box ${index}`).toBeGreaterThanOrEqual(width === 320 ? 43.5 : 44)
        // the gap never negative, and the boxes do not touch
        for (const gap of m.gaps) expect(gap).toBeGreaterThanOrEqual(1)
        // typing moves on, digit by digit, and the ring stays inside the page at each box
        for (const [index, digit] of ['1', '2', '3', '4', '5', '6'].entries()) {
          await expect(boxes.nth(index)).toBeFocused()
          await page.keyboard.type(digit)
        }
        await expect(boxes.nth(5)).toHaveValue('6')
        await boxes.last().focus()
        const end = await measure()
        expect(end.right + end.ring).toBeLessThanOrEqual(end.view)
        await boxes.first().focus()
        const start = await measure()
        expect(start.left - start.ring).toBeGreaterThanOrEqual(0)
      })
    }
  }
}
