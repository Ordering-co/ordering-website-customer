import { expect, test } from '@playwright/test'

const origin = process.env.DS_REVIEW_ORIGIN
test.skip(!origin, 'Requires the design-system preview server')

const demos = [
  { id: 'portal', title: 'Component variables' },
  { id: 'button-portal-box', title: 'Button scope' },
  { id: 'bv-portal-layer', title: 'Button variants' }
]

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`portal demos open on demand in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${origin}/design-system-preview.html?theme=${theme}`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('[data-theme-id]')).toHaveAttribute('data-theme-id', theme)
      for (const { id } of demos) await expect(page.getByTestId(id)).toHaveCount(0)
      for (const { id, title } of demos) {
        const trigger = page.getByRole('button', { name: `Open portal demo for ${title}`, exact: true })
        const popup = page.getByRole('dialog', { name: title, exact: true })
        await expect(trigger).toHaveCount(1)
        await trigger.press('Enter')
        await expect(popup).toHaveAttribute('data-testid', id)
        const rendered = await popup.evaluate((element) => {
          const box = element.getBoundingClientRect()
          return {
            portal: element.closest('[data-base-ui-portal]')?.parentElement === document.body,
            fits: box.left >= 0 && box.right <= innerWidth,
            background: getComputedStyle(element).backgroundColor
          }
        })
        expect(rendered).toMatchObject({ portal: true, fits: true })
        expect(rendered.background).not.toBe('rgba(0, 0, 0, 0)')
        for (const { id: other } of demos.filter((item) => item.id !== id)) {
          await expect(page.getByTestId(other)).toHaveCount(0)
        }
        await page.keyboard.press('Escape')
        await expect(popup).toHaveCount(0)
        await expect(trigger).toBeFocused()
        await trigger.click()
        await popup.getByRole('button', { name: 'Close', exact: true }).click()
        await expect(popup).toHaveCount(0)
      }
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    })
  }
}

test.describe('Spanish browser locale', () => {
  test.use({ locale: 'es-MX' })

  test('localizes each portal trigger and its accessible title in the preview', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto(`${origin}/design-system-preview.html?theme=defaults`, { waitUntil: 'domcontentloaded' })
    for (const title of ['Variables de componentes', 'Ámbito del botón', 'Variantes de botones']) {
      const trigger = page.getByRole('button', { name: `Abrir la demo de portal para ${title}`, exact: true })
      await expect(trigger).toHaveCount(1)
      await expect(trigger).toHaveAttribute('lang', 'es')
      await trigger.press('Enter')
      const portal = page.getByRole('dialog', { name: title, exact: true })
      await expect(portal).toBeVisible()
      await portal.getByRole('button', { name: 'Cerrar', exact: true }).click()
      await expect(portal).toHaveCount(0)
    }
  })
})
