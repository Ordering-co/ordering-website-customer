import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test.use({ hasTouch: false })

for (const bottom of [false, true]) {
  test(`R2-A-B1 the header field shows its focus border with the pointer over it · bottom=${bottom}`, async ({ page }) => {
    await mount(page, { surface: 'field', bottom })
    const field = page.getByRole('button', { name: 'ASAP' })
    await expect(field).toHaveCSS('border-bottom-color', 'rgb(17, 34, 51)')
    await field.hover()
    await page.keyboard.press('Tab')
    await expect(field).toBeFocused()
    await expect(field).toHaveCSS('border-bottom-color', 'rgb(0, 85, 170)')
    await expect(field).toHaveCSS('border-bottom-width', '2px')
    if (bottom) await expect(field).toHaveCSS('border-top-width', '0px')
    await page.mouse.move(0, 0)
    await expect(field).toHaveCSS('border-bottom-color', 'rgb(0, 85, 170)')
  })
}
