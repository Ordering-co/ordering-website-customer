import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes review M2: the stars to vote of the real survey, on a phone, with a theme gap of 48 px and 24 px stars
// (the row would be 412 px of cells and gaps): five targets of 44 px, none over another, the last vote reachable
// with a tap and no horizontal scroll, left to right and right to left.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/rating-wide-gap.fixture.jsx') })
test.use({ hasTouch: true })

const mount = async (page, options, width = 390) => {
  await page.setViewportSize({ width, height: 800 })
  await page.setContent('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(opts => window.mountSurvey(opts), options)
  await page.getByRole('button', { name: 'Rate' }).click()
}

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    test(`M2: five targets of 44 px, no overlap, no horizontal scroll, the last vote is tapped · ${themeId} ${rtl ? 'RTL' : 'LTR'}`, async ({ page }) => {
      await mount(page, { themeId, rtl })
      const group = page.getByRole('radiogroup', { name: 'How was what you ordered?' })
      await expect(group).toBeVisible()
      const cells = await group.getByRole('radio').evaluateAll(radios => radios.map(radio => { const { left, right, top, width, height } = radio.parentElement.getBoundingClientRect(); return { left, right, top, width, height } }))
      expect(cells).toHaveLength(5)
      for (const cell of cells) {
        expect(cell.width).toBeGreaterThanOrEqual(43.5)
        expect(cell.height).toBeGreaterThanOrEqual(43.5)
        expect(cell.left).toBeGreaterThanOrEqual(-0.5)
        expect(cell.right).toBeLessThanOrEqual(390.5)
      }
      // one row, none over its neighbor
      expect(new Set(cells.map(cell => Math.round(cell.top))).size).toBe(1)
      const ordered = [...cells].sort((a, b) => a.left - b.left)
      for (let i = 1; i < ordered.length; i++) expect(ordered[i].left).toBeGreaterThanOrEqual(ordered[i - 1].right - 0.5)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth)).toBe(true)
      // the last star (the one at the end of the row) is tapped without scrolling
      const last = rtl ? ordered[0] : ordered[4]
      await page.touchscreen.tap(last.left + last.width / 2, last.top + last.height / 2)
      await expect(group.getByRole('radio', { name: '5 of 5 stars' })).toHaveAttribute('aria-checked', 'true')
      expect(await page.evaluate(() => window.scrollX)).toBe(0)
    })
  }
}

test.describe('with a mouse', () => {
  test.use({ hasTouch: false })
  test('M2: with room the row is as wide as the theme says (the gap is not spread)', async ({ page }) => {
    await mount(page, { themeId: 'defaults', gap: 8 }, 1280)
    const group = page.getByRole('radiogroup', { name: 'How was what you ordered?' })
    // 24 px stars, 8 px gap, a mouse: the stars are the cells
    expect((await group.boundingBox()).width).toBeCloseTo(5 * 24 + 4 * 8, 0)
  })
})
