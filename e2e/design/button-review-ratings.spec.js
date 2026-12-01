import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test.use({ hasTouch: true })

for (const rtl of [false, true]) {
  for (const [width, modalPadding] of [[390, null], [390, 64], [320, 20]]) {
    test(`R3-A-M6 separate 44px targets for all five ratings · ${width}px padding=${modalPadding} RTL=${rtl}`, async ({ page }) => {
      await mount(page, { surface: 'ranking', rtl, reviewDialog: !!modalPadding, modalPadding }, width)
      const scope = modalPadding ? page.getByRole('dialog') : page
      await expect(scope.getByRole('button', { name: /of 5 stars/ })).toHaveCount(5)
      const bar = await scope.getByRole('progressbar').boundingBox()
      if (modalPadding) expect(bar.width).toBeCloseTo(width - 2 * modalPadding, 0)
      for (const value of [1, 5, 2, 3, 4]) {
        const filter = scope.getByRole('button', { name: `${value} of 5 stars` })
        const label = await filter.locator(':scope > span').boundingBox()
        const mark = rtl ? bar.x + bar.width - label.x - label.width : label.x - bar.x
        expect(mark).toBeCloseTo(value === 5 ? bar.width - label.width : bar.width * (value - 1) / 4, 0)
        expect((await filter.boundingBox()).height).toBeGreaterThanOrEqual(44)
        const extent = await filter.evaluate(button => {
          const { x, y, width, height } = button.getBoundingClientRect()
          const center = x + width / 2
          const hits = []
          const radius = Math.max(44, Math.ceil(width / 2))
          for (let dx = -radius; dx <= radius; dx++) {
            if (button.contains(document.elementFromPoint(center + dx, y + height / 2))) hits.push(center + dx)
          }
          const target = getComputedStyle(button, '::after')
          return { hits, y: y + height / 2, x, width, edge: { left: target.left, right: target.right, width: target.width, translate: target.translate } }
        })
        expect(extent.hits.length, JSON.stringify({ value, ...extent })).toBeGreaterThanOrEqual(44)
        const nearRight = (value === 4 && !rtl) || (value === 5 && rtl)
        await page.touchscreen.tap(nearRight ? extent.hits.at(-1) - 1 : extent.hits[0] + 1, extent.y)
        await expect(page.locator('output')).toHaveText(String(value))
        await expect(filter).toHaveAttribute('aria-pressed', 'true')
      }
    })
  }
}
