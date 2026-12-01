import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes review fixes in a real Chromium (the cascade is what jsdom cannot say):
// B2: no bullet before the first detail of a store, and the margin only on the bullet's own element.
// B3: the slider's origin keeps a visible ring with the boxes' border set to none (or a thin line of 0).
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/review-fix2.fixture.jsx') })

const mount = async (page, options, width = 390) => {
  await page.setViewportSize({ width, height: 700 })
  await page.setContent('<html><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(opts => window.mountReview(opts), options)
}

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    test(`B2: no bullet before the first detail, no extra margin on the bullet's dot · ${themeId} ${rtl ? 'RTL' : 'LTR'}`, async ({ page }) => {
      await mount(page, { themeId, rtl })
      const display = (selector) => page.locator(selector).first().evaluate(el => getComputedStyle(el).display)
      // pickup: the time is the first detail, so its bullet is hidden; the distance keeps its own
      expect(await display('[data-testid=pickup] p:nth-child(1) > span')).toBe('none')
      expect(await display('[data-testid=pickup] p:nth-child(2) > span')).not.toBe('none')
      // delivery: the fee is first, so the time keeps its bullet
      expect(await display('[data-testid=delivery] p:nth-child(2) > span')).not.toBe('none')
      // the margin belongs to the bullet, never to the dot inside it
      const dot = page.locator('[data-testid=pickup] p:nth-child(2) [data-slot=dot]')
      const margins = await dot.evaluate(el => { const css = getComputedStyle(el); return [css.marginLeft, css.marginRight] })
      expect(margins).toEqual(['0px', '0px'])
      // the fee's label still has its space on the side of the text
      const fee = await page.getByTestId('fee').evaluate(el => { const css = getComputedStyle(el); return [css.marginLeft, css.marginRight] })
      expect(fee[rtl ? 0 : 1]).not.toBe('0px')
    })
  }

  for (const options of [{ noBorders: true }, { zeroThin: true }, {}]) {
    test(`B3: the slider origin ring is visible · ${themeId} ${JSON.stringify(options)}`, async ({ page }) => {
      await mount(page, { themeId, ...options })
      const ring = await page.getByTestId('ring').evaluate(el => { const css = getComputedStyle(el); return { width: Number.parseFloat(css.borderTopWidth), style: css.borderTopStyle, color: css.borderTopColor, bg: css.backgroundColor } })
      expect(ring.style).toBe('solid')
      expect(ring.width).toBeGreaterThanOrEqual(1)
      expect(ring.bg).toBe('rgba(0, 0, 0, 0)')
      expect(ring.color).not.toBe('rgba(0, 0, 0, 0)')
    })
  }
}
