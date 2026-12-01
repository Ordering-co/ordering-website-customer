import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// the maps of the business listing and of the address form keep the height they had (250px and
// 170px), at the real width of their boxes, with fluid units: a ratio and a share of the screen's height.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/m9-maps.fixture.jsx') })

const HEIGHT = { list: 250, form: 170, info: 140 }
// a short window (a phone with its browser bars, a landscape phone) cannot squeeze a map under a floor of the media scale
// (4xl, 2xl and lg: 200, 165 and 140 px); the form or the dialog scrolls instead
const FLOOR = { list: 200, form: 165, info: 140 }

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    for (const surface of ['list', 'form', 'info']) {
      test(`the ${surface} map is about ${HEIGHT[surface]}px high · ${theme} ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.setContent('<html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate(options => window.mountMaps(options), { themeId: theme, surface })
        const map = page.getByTestId('map')
        await expect(map).toBeVisible()
        // the box the map fills: the wrapper's child on the listing (it is narrower than the wrapper), the wrapper in the form
        const box = surface === 'list' ? map.locator('> div') : map
        await expect.poll(async () => Math.round((await box.boundingBox()).height)).toBeGreaterThanOrEqual(HEIGHT[surface] - 6)
        await expect.poll(async () => Math.round((await box.boundingBox()).height)).toBeLessThanOrEqual(HEIGHT[surface] + 6)
      })
    }
  }
}

// implementation notes M4: in a short window the maps keep a floor and the form or dialog scrolls
for (const theme of ['defaults', 'grill']) {
  for (const height of [650, 568, 420]) {
    for (const surface of ['list', 'form', 'info']) {
      test(`the ${surface} map keeps at least ${FLOOR[surface]}px in a ${height}px high window · ${theme} 390px`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height })
        await page.setContent('<html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate(options => window.mountMaps(options), { themeId: theme, surface })
        const map = page.getByTestId('map')
        await expect(map).toBeVisible()
        const box = surface === 'list' ? map.locator('> div') : map
        await expect.poll(async () => Math.round((await box.boundingBox()).height)).toBeGreaterThanOrEqual(FLOOR[surface] - 1)
        // the window does not clip it: the page or the dialog scrolls to reach it
        await map.scrollIntoViewIfNeeded()
        const { top, bottom } = await box.evaluate(el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom } })
        expect(top).toBeGreaterThanOrEqual(0)
        expect(bottom).toBeLessThanOrEqual(height + 1)
      })
    }
  }
}
