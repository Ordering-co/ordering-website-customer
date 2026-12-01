import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test.use({ hasTouch: true })

for (const rtl of [false, true]) {
  test(`R2-A-M3 Clear cart and its chevron have separate touch targets RTL=${rtl}`, async ({ page }) => {
    await mount(page, { surface: 'cart', rtl })
    const row = page.locator('[data-doc-control=business-cart-accordion]').first()
    const clear = row.getByRole('button', { name: 'Clear cart' })
    const toggle = row.getByRole('button', { name: 'One' })
    await expect(clear).toBeVisible()
    const a = await clear.boundingBox()
    const b = await toggle.boundingBox()
    await page.touchscreen.tap(rtl ? a.x + 1 : a.x + a.width - 1, a.y + a.height / 2)
    await expect(page.locator('output')).toHaveText('One')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    const toggleEdge = rtl ? b.x + b.width / 2 + 21 : b.x + b.width / 2 - 21
    expect(await toggle.evaluate((node, point) => node.contains(document.elementFromPoint(...point)), [toggleEdge, b.y + b.height / 2])).toBe(true)
    await page.touchscreen.tap(toggleEdge, b.y + b.height / 2)
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })
}

test('R3-A-M3 the cart chevron retains its DOM node and focus when Clear cart disappears', async ({ page }) => {
  await mount(page, { surface: 'cart' })
  const row = page.locator('[data-doc-control=business-cart-accordion]').first()
  const toggle = row.getByRole('button', { name: 'One' })
  const clear = row.getByRole('button', { name: 'Clear cart' })
  await expect(clear).toBeVisible()
  await toggle.focus()
  const original = await toggle.elementHandle()
  for (const pending of [true, false]) {
    await page.evaluate(value => window.setCartPending(value), pending)
    await expect(clear).toHaveCount(pending ? 0 : 1)
    expect(await toggle.evaluate((node, original) => node === original, original)).toBe(true)
    await expect(toggle).toBeFocused()
  }
  await toggle.press('Enter')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
})
