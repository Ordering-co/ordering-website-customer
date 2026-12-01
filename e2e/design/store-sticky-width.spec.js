import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/store-sticky-width.fixture.jsx')
})

for (const theme of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [412, 915], [430, 932], [1440, 900]]) {
    test(`V01 / the docked store name and time fit (a phone: the time on the menu's row) · ${theme} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.route(/^https?:/, route => route.abort())
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate(id => window.mountStickyStore(id), theme)
      await expect(page.locator('#business_name')).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, innerHeight))
      const name = page.locator('[data-header-store-slot] p')
      if (width >= 576) await expect(name).toBeVisible()
      const fits = el => {
        const range = document.createRange()
        range.selectNodeContents(el)
        const box = el.getBoundingClientRect()
        const text = [...range.getClientRects()].map(rect => ({
          left: rect.left - box.left,
          right: rect.right - box.left,
          top: rect.top - box.top,
          bottom: rect.bottom - box.top
        }))
        return {
          box: { width: box.width, height: box.height },
          text,
          fits: text.every(rect =>
            rect.left >= -1 && rect.right <= box.width + 1 &&
            rect.top >= -1 && rect.bottom <= box.height + 1
          )
        }
      }
      const time = page.getByRole('button', { name: 'Your order: ASAP' })
      await expect(time.locator('svg')).toBeVisible()
      const label = time.getByText('ASAP')
      await expect(label).toBeVisible()
      expect.soft(await label.evaluate(fits)).toMatchObject({ fits: true })
      if (width < 576) {
        // on a phone the name yields and the time is on the menu's row, never alone on a second one
        const middle = el => { const box = el.getBoundingClientRect(); return (box.top + box.bottom) / 2 }
        const menu = page.getByRole('button', { name: 'Menu' })
        expect(Math.abs((await time.evaluate(middle)) - (await menu.evaluate(middle)))).toBeLessThanOrEqual(2)
      } else {
        expect(await name.evaluate(fits)).toMatchObject({ fits: true })
      }
      await time.focus()
      await expect(time).toBeFocused()
    })
  }
}
