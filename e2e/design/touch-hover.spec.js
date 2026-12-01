import { devices, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// implementation notes / implementation notes. Use the same components and generated CSS as the app.
const FINE_HOVER = '(hover: hover) and (pointer: fine)'
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/touch-hover.fixture.jsx') })

const mount = async (page, theme) => {
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(id => window.mountTouchHover(id), theme)
}

for (const theme of ['defaults', 'grill']) {
  test(`iPhone: one tap edits the address, toggles the disclosure and activates a button outside a popover · ${theme}`, async () => {
    const browser = await webkit.launch()
    try {
      const context = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' })
      const page = await context.newPage()
      await mount(page, theme)
      expect(await page.evaluate(query => matchMedia(query).matches, FINE_HOVER)).toBe(false)

      const edit = page.getByRole('button', { name: 'Edit address' })
      const address = page.getByTestId('address')
      await edit.tap()
      await expect(page.getByTestId('edits')).toHaveText('1')
      await expect(address).not.toHaveAttribute('data-hovered')
      // Also exercise a compatibility mouse event without any pointer metadata.
      await edit.dispatchEvent('mouseover')
      await expect(address).not.toHaveAttribute('data-hovered')

      const deliveryInfo = page.getByTestId('delivery-info')
      const deliveryTip = page.locator('#delivery-tip')
      await expect(deliveryTip).toBeHidden()
      await deliveryInfo.tap()
      await expect(deliveryTip).toBeVisible()

      const step = page.getByRole('button', { name: 'Order time' })
      const rest = await step.evaluate(node => getComputedStyle(node).backgroundColor)
      await step.tap()
      await expect(step).toHaveAttribute('aria-expanded', 'true')
      await expect(deliveryTip).toBeHidden()
      await step.tap()
      await expect(step).toHaveAttribute('aria-expanded', 'false')
      await expect(step).toHaveCSS('background-color', rest)

      await page.getByRole('button', { name: 'Open cart' }).tap()
      await expect(page.getByRole('dialog', { name: 'Cart' })).toBeVisible()
      await page.getByRole('button', { name: 'Connection status' }).tap()
      await expect(page.getByTestId('presses')).toHaveText('1')
      await expect(page.getByRole('dialog', { name: 'Cart' })).toBeHidden()
      await expect(page.getByRole('tooltip', { name: 'Server information' })).toBeHidden()
    } finally {
      await browser.close()
    }
  })

  test(`desktop: hover uses the theme and requires a fine pointer · ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await mount(page, theme)
    expect(await page.evaluate(query => matchMedia(query).matches, FINE_HOVER)).toBe(true)
    const step = page.getByRole('button', { name: 'Order time' })
    const hoverColor = await step.evaluate(node => {
      const probe = document.createElement('span')
      probe.style.color = getComputedStyle(node).getPropertyValue('--ui-accordion-header-hover')
      node.appendChild(probe)
      const color = getComputedStyle(probe).color
      probe.remove()
      return color
    })
    const hoverGuards = await page.evaluate((condition) => {
      const guards = []
      const visit = (rules, media = false) => [...rules].forEach(rule => {
        const fineHover = rule.conditionText === condition || rule.conditionText === `(${condition})`
        if (rule.cssRules) visit(rule.cssRules, media || fineHover)
        if (rule.style?.backgroundColor === 'var(--ui-accordion-header-hover)') guards.push(media)
      })
      for (const sheet of document.styleSheets) visit(sheet.cssRules)
      return guards
    }, FINE_HOVER)
    expect(hoverGuards.length).toBeGreaterThan(0)
    expect(hoverGuards).not.toContain(false)
    await step.hover()
    await expect(step).toHaveCSS('background-color', hoverColor)
    const address = page.getByTestId('address')
    const rest = await address.evaluate(node => getComputedStyle(node).backgroundColor)
    await page.getByRole('button', { name: 'Edit address' }).hover()
    await expect(address).toHaveAttribute('data-hovered')
    await expect(address).not.toHaveCSS('background-color', rest)
    await page.getByTestId('delivery-info').hover()
    await expect(page.locator('#delivery-tip')).toBeVisible()
    await page.getByRole('button', { name: 'Connection status' }).hover()
    await expect(page.getByRole('tooltip', { name: 'Server information' })).toBeVisible()
  })
}
