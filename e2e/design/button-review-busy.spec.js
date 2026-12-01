import { expect, test } from '@playwright/test'
import { mount } from './button-review.js'

test.use({ hasTouch: false })

test('R3-A-B2 busy heading keeps the spinner on the title row and metadata below', async ({ page }) => {
  await mount(page, { surface: 'busy' })
  const heading = page.getByRole('button', { name: 'Option title Option details' })
  await expect(heading).toBeVisible()
  const rest = await heading.boundingBox()
  await page.evaluate(() => window.setReviewBusy(true))
  await expect(heading).toHaveAttribute('data-busy', '')
  const spinner = await heading.locator('[data-slot=button-spinner]').boundingBox()
  const title = await heading.getByText('Option title').boundingBox()
  const details = await heading.getByText('Option details').boundingBox()
  expect((await heading.boundingBox()).height).toBeCloseTo(rest.height, 0)
  expect(spinner.x + spinner.width).toBeLessThan(title.x)
  expect(spinner.y + spinner.height / 2).toBeCloseTo(title.y + title.height / 2, 0)
  expect(details.y).toBeGreaterThanOrEqual(title.y + title.height)
  expect(details.x).toBeCloseTo(rest.x, 0)
})

test('R3-A-B2 busy focused card keeps its resting shadow with the pointer over it', async ({ page }) => {
  await mount(page, { surface: 'busy' })
  const card = page.getByRole('button', { name: 'Order summary' })
  await expect(card).toBeVisible()
  const resting = await card.evaluate(node => getComputedStyle(node).boxShadow)
  await card.click()
  await expect(card).toBeFocused()
  await expect(card).not.toHaveCSS('box-shadow', resting)
  await page.evaluate(() => window.setReviewBusy(true))
  await expect(card).toHaveAttribute('aria-busy', 'true')
  await expect(card).toBeFocused()
  await expect(card).toHaveCSS('box-shadow', resting)
})
