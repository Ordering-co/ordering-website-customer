import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// closing Login or Sign up opened from the checkout (X or Escape) puts the focus back on the
// link that opened it, keeps the draft, and the next Tab goes on from there, not from the top of the page.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/dialog-return-focus.fixture.jsx')
})

for (const [width, height] of [[360, 400], [390, 844], [1440, 900]]) {
  for (const kind of ['login', 'signup']) {
    for (const how of ['Escape', 'X']) {
      test(`${width} × ${height}: ${kind} closed by ${how} returns to its link, draft kept`, async ({ browser }) => {
        const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
        const page = await ctx.newPage()
        await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${bundle.css}</style></head><body></body></html>`)
        await page.addScriptTag({ content: bundle.js })
        await page.evaluate(() => window.mountScene('defaults'))
        await page.locator('#name').fill('Ana')
        await page.locator(`#${kind}`).focus()
        await page.keyboard.press('Enter')
        await page.locator('[role=dialog]').waitFor()
        if (how === 'Escape') await page.keyboard.press('Escape')
        else await page.locator('[data-slot=dialog-close-button]').press('Enter')
        await expect(page.locator('[role=dialog]')).toHaveCount(0)
        await page.waitForTimeout(100)
        expect(await page.evaluate(() => document.activeElement.id)).toBe(kind)
        expect(await page.locator('#name').inputValue()).toBe('Ana')
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => document.activeElement.id), 'the next Tab').toBe(kind === 'login' ? 'signup' : '')
        await ctx.close()
      })
    }
  }
}
