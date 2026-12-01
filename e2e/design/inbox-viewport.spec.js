import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/inbox-viewport.fixture.jsx')
})

for (const theme of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`V06: the inbox title stays put and the composer stays above navigation · ${theme} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate(id => window.mountInbox(id), theme)
      const heading = page.getByRole('heading', { name: 'Messages', level: 1 })
      const initial = await heading.boundingBox()
      const order = page.getByRole('button', { name: 'Order 1' })
      await order.click({ timeout: 3000 })
      const chat = page.locator('#chat')
      await expect(chat).toBeVisible()
      const open = await heading.boundingBox()
      const navigation = width < 576 ? await page.getByText('Navigation', { exact: true }).boundingBox() : null
      const limit = navigation?.y ?? height
      const composer = await page.getByRole('button', { name: 'Send message' }).boundingBox()
      expect.soft(Math.abs(open.y - initial.y)).toBeLessThanOrEqual(1)
      expect.soft(open.y + open.height).toBeLessThanOrEqual(limit)
      expect(composer.y + composer.height).toBeLessThanOrEqual(limit)
      const scroll = await chat.evaluate(el => {
        el.scrollTop = el.scrollHeight
        return el.scrollTop
      })
      expect(scroll).toBeGreaterThan(0)
      await order.click({ timeout: 3000 })
      expect(await heading.boundingBox()).toEqual(initial)
    })
  }
}
