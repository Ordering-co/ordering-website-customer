import { expect, test } from '@playwright/test'

const origin = process.env.DS_REVIEW_ORIGIN
test.skip(!origin, 'Requires the design-system preview server')

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`the catalog shares one direction in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(`${origin}/design-system-preview.html?theme=${theme}`, { waitUntil: 'domcontentloaded' })
      const direction = page.getByRole('button', { name: 'Right-to-left', exact: true })
      const activeTheme = page.locator('[data-theme-id]')
      await direction.press('Enter')
      await expect(direction).toHaveAttribute('aria-pressed', 'true')
      await expect(activeTheme).toHaveAttribute('data-theme-id', theme)
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('body')).toHaveCSS('direction', 'rtl')

      const tabs = page.getByTestId('tabs-default')
      const delivery = tabs.getByRole('tab', { name: 'Delivery' })
      const pickup = tabs.getByRole('tab', { name: 'Pickup' })
      await expect(tabs).toHaveCSS('direction', 'rtl')
      await delivery.press('ArrowLeft')
      await expect(pickup).toBeFocused()
      await pickup.press('Enter')
      await expect(pickup).toHaveAttribute('aria-selected', 'true')

      const ordersArrow = page.getByTestId('button-link').locator('svg')
      await expect(ordersArrow).toHaveClass(/lucide-arrow-left/)
      const next = page.getByTestId('bv-end-piece')
      await expect(next.locator('[data-slot=button-icon-end] svg')).toHaveClass(/lucide-arrow-left/)
      const input = page.getByTestId('inputs-plain').locator('[data-slot=input-group]').filter({ has: page.getByTestId('plain-both') })
      expect(await input.evaluate((element) => {
        const prefix = element.querySelector('[data-slot=input-prefix]').getBoundingClientRect()
        const suffix = element.querySelector('[data-slot=input-suffix]').getBoundingClientRect()
        return suffix.right <= prefix.left
      })).toBe(true)

      const select = page.getByTestId('selects-outlined').getByTestId('outlined-default')
      await select.press('ArrowDown')
      const options = page.locator('[role=listbox][data-slot=select-list]')
      await expect(options).toHaveCSS('direction', 'rtl')
      await options.getByRole('option', { name: 'Español' }).click()
      await expect(select).toContainText('ES')

      const sheetTrigger = page.getByTestId('sheetdrag-bottom-trigger')
      await sheetTrigger.press('Enter')
      const sheet = page.getByTestId('sheetdrag-bottom')
      await expect(sheet).toHaveCSS('direction', 'rtl')
      const close = sheet.getByRole('button', { name: 'Close', exact: true })
      expect(await close.evaluate((button) => button.getBoundingClientRect().left < innerWidth / 2)).toBe(true)
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(sheetTrigger).toBeFocused()

      const nextTheme = theme === 'defaults' ? 'grill' : 'defaults'
      await page.getByTestId(`theme-${nextTheme}`).click()
      await expect(activeTheme).toHaveAttribute('data-theme-id', nextTheme)
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
      await direction.press('Enter')
      await expect(direction).toHaveAttribute('aria-pressed', 'false')
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
      await expect(page.locator('body')).toHaveCSS('direction', 'ltr')
      await expect(activeTheme).toHaveAttribute('data-theme-id', nextTheme)
      await expect(next.locator('[data-slot=button-icon-end] svg')).toHaveClass(/lucide-arrow-right/)
      await expect(ordersArrow).toHaveClass(/lucide-arrow-right/)
    })
  }
}
