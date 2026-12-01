import { devices, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes review M1: the free delivery tooltip of the cart is seen over the cart wherever it lives
// (inline, in the Dialog of the mobile navigation, in the Sheet of the cart drawer), by keyboard.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/cart-tooltip.fixture.jsx') })

const mount = async (page, options, viewport = { width: 390, height: 800 }) => {
  await page.setViewportSize(viewport)
  await page.setContent('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(opts => window.mountCart(opts), options)
}

// the icon is the only way to read this note. A touch must
// open it directly, even inside a modal, without any preceding hover.
for (const [host, themeId] of [['inline', 'defaults'], ['dialog', 'grill'], ['sheet', 'defaults']]) {
  test(`one iPhone tap opens and the next dismisses free delivery information · ${host}`, async () => {
    const browser = await webkit.launch()
    try {
      const page = await browser.newPage({ ...devices['iPhone 13'], reducedMotion: 'reduce' })
      await mount(page, { host, themeId })
      const trigger = page.getByRole('button', { name: 'More information' })
      const tip = page.getByRole('tooltip')
      await expect(tip).toBeHidden()
      await trigger.tap()
      await expect(tip).toBeVisible()
      await expect(tip).toContainText('Free delivery')
      await expect(trigger).toHaveAttribute('aria-expanded', 'true')
      await trigger.tap()
      await expect(tip).toBeHidden()
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      if (host !== 'inline') await expect(page.getByRole('dialog')).toBeVisible()
    } finally {
      await browser.close()
    }
  })

  test(`desktop hover still opens free delivery information · ${host}`, async ({ page }) => {
    await mount(page, { host, themeId }, { width: 1440, height: 900 })
    await page.getByRole('button', { name: 'More information' }).hover()
    await expect(page.getByRole('tooltip')).toContainText('Free delivery')
  })
}

for (const host of ['inline', 'dialog', 'sheet']) {
  for (const rtl of [false, true]) {
    test(`M1: the free delivery tooltip is on top of the cart, by keyboard · ${host} ${rtl ? 'RTL' : 'LTR'}`, async ({ page }) => {
      await mount(page, { host, rtl })
      const trigger = page.getByRole('button', { name: 'More information' })
      await expect(trigger).toBeVisible()
      // a layer takes the focus in when it has opened: wait for it, then Tab from where it left it
      if (host === 'inline') await page.locator('#before').focus()
      else await expect(page.locator('[role=dialog]:focus-within')).toBeVisible()
      // Tab until the trigger has the focus: the tooltip opens with it
      for (let i = 0; i < 12 && !(await trigger.evaluate(el => el === document.activeElement)); i++) {
        await page.keyboard.press('Tab')
        await page.waitForTimeout(50)
      }
      await expect(trigger).toBeFocused()
      const tip = page.getByRole('tooltip')
      await expect(tip).toBeVisible()
      // placed: its box has stopped moving (the layer's own entrance and the tip's positioning are done)
      let last = ''
      await expect.poll(async () => { const now = JSON.stringify(await tip.boundingBox()); const still = now === last; last = now; return still }, { intervals: [120] }).toBe(true)
      await expect(tip).toContainText('Free delivery')
      // seen for real: what is at the middle of each line of the tip is the tip, not the cart over it
      const covered = await tip.evaluate(el => {
        const box = el.getBoundingClientRect()
        const points = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5]].map(([x, y]) => [box.left + box.width * x, box.top + box.height * y])
        return points.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y))).length
      })
      expect(covered).toBe(0)
      await page.keyboard.press('Escape')
      await expect(tip).toHaveCount(0)
      // in a layer, Escape closes only the tip: the cart stays
      if (host !== 'inline') await expect(page.getByRole('dialog')).toBeVisible()
    })
  }
}
