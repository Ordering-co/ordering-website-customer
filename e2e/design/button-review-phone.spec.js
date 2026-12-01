import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test('R2-A-M1 the telephone link leaves Space to the browser and activates once with Enter', async ({ page }) => {
  await mount(page, { surface: 'phone' })
  const link = page.getByRole('link', { name: 'Call driver' })
  await link.evaluate(el => {
    document.addEventListener('keydown', event => { el.dataset.prevented = String(event.defaultPrevented) })
  })
  await link.press('Space')
  await expect(link).toHaveAttribute('data-prevented', 'false')
  await expect(page.locator('output')).toHaveText('0')
  await link.press('Enter')
  await expect(page.locator('output')).toHaveText('1')
})
