import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test.use({ hasTouch: false })

test('R2-A-M4 Change store takes link typography and preserves underline none on hover', async ({ page }) => {
  await mount(page, { surface: 'change-store' })
  const link = page.getByRole('button', { name: 'Change store' }).first()
  await expect(link).toHaveCSS('font-size', '18px')
  await link.hover()
  await expect(link).toHaveCSS('text-decoration-line', 'none')
})
