import { chromium, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle'

// closing the side menu with a real click outside puts the focus back on its button. The native
// action of the pointer (focus goes to the body when the target takes none) comes after the mousedown that
// closes the panel, so a focus() made in that handler is lost: only a real mouse click shows it.
let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/sidebar-focus.fixture.jsx')
})

for (const name of ['chromium', 'webkit']) {
  for (const themeId of ['defaults', 'grill']) {
    test(`1440: a real click outside the menu returns the focus to «Open menu» · ${name} · ${themeId}`, async () => {
      const browser = await (name === 'webkit' ? webkit.launch() : chromium.launch())
      try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
        await page.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate((id) => window.mountSidebar(id), themeId)
        const menu = page.getByRole('button', { name: 'Open menu' })
        await menu.focus()
        await page.keyboard.press('Enter')
        await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused()
        // the page behind the panel: right of it, where the backdrop is
        await page.mouse.click(1380, 450)
        await expect(menu).toHaveAttribute('aria-expanded', 'false')
        // the focus comes back in the next frame; a cold WebKit can take longer than a fixed wait
        await expect(menu).toBeFocused()
      } finally {
        await browser.close()
      }
    })
  }
}
