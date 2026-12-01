import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

for (const rtl of [false, true]) {
  for (const width of [767, 768, 1440]) {
    test(`R2-A-M2 last order summary and total at ${width}px RTL=${rtl}`, async ({ page }) => {
      await mount(page, { surface: 'orders', rtl }, width)
      const summary = page.locator('.order-container')
      const total = page.locator('.order-price')
      await expect(total).toBeVisible()
      const [a, b] = await Promise.all([summary.boundingBox(), total.boundingBox()])
      if (width < 768) expect(b.y).toBeGreaterThanOrEqual(a.y + a.height)
      else {
        expect(b.y).toBe(a.y)
        expect(rtl ? b.x + b.width : a.x + a.width).toBeLessThan(rtl ? a.x : b.x)
      }
    })
  }
}
