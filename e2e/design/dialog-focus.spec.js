import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// with a dialog open, Tab and Shift+Tab never put the focus on the page behind it, not even
// when the keys come faster than Base UI's focus guards redirect (a frame), and the background is inert.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/dialog-focus.fixture.jsx')
})

for (const themeId of ['defaults', 'grill']) {
  for (const [width, height] of [[360, 400], [390, 844], [1440, 900]]) {
    for (const key of ['Tab', 'Shift+Tab']) {
      test(`${themeId} ${width} × ${height}: ${key} stays in the dialog, held down`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
        const page = await ctx.newPage()
        await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${bundle.css}</style></head><body></body></html>`)
        await page.addScriptTag({ content: bundle.js })
        await page.evaluate((id) => window.mountScene(id), themeId)
        await page.locator('[role=dialog]').waitFor()
        const seen = []
        for (let i = 0; i < 30; i++) {
          await page.keyboard.press(key)
          seen.push(await page.evaluate(() => document.activeElement.id || document.activeElement.tagName))
        }
        expect(seen.filter((id) => ['open-menu', 'home', 'page-button'].includes(id)), seen.join(',')).toEqual([])
        expect(await page.evaluate(() => ['open-menu', 'home', 'page-button'].every((id) => document.getElementById(id).closest('[inert]')))).toBe(true)
        // the dialog is still open, and Escape closes it and gives the page back
        expect(await page.locator('[role=dialog]').count()).toBe(1)
        await page.keyboard.press('Escape')
        await expect(page.locator('[role=dialog]')).toHaveCount(0)
        expect(await page.evaluate(() => document.querySelectorAll('[inert]').length)).toBe(0)
        await ctx.close()
      })
    }
  }
}
