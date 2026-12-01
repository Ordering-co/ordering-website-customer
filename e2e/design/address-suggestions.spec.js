import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes review B1: the Mapbox suggestions read as a column. The pin sits at the start of each row and the
// address starts at the same point whatever its length (a short one is not pushed to the far edge), left to
// right and right to left, at the theme's gap.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/address-suggestions.fixture.jsx') })

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    for (const width of [390, 1280]) {
      test(`B1: the address starts at the same point in every row · ${themeId} ${rtl ? 'RTL' : 'LTR'} ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 })
        await page.setContent('<html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate(opts => window.mountSuggestions(opts), { themeId, rtl })
        const rows = page.getByRole('group', { name: 'Address suggestions' }).getByRole('button')
        await expect(rows).toHaveCount(3)
        const measured = await rows.evaluateAll(buttons => buttons.map(button => {
          const row = button.getBoundingClientRect()
          const pin = button.querySelector('svg').getBoundingClientRect()
          const range = document.createRange()
          range.selectNodeContents([...button.querySelectorAll('*')].find(el => el.textContent.trim() && !el.querySelector('svg') && el.children.length === 0))
          const words = range.getBoundingClientRect()
          return { row: { left: row.left, right: row.right }, pin: { left: pin.left, right: pin.right, width: pin.width }, text: { left: words.left, right: words.right } }
        }))
        const start = rtl ? (box) => box.right : (box) => box.left
        const sign = rtl ? -1 : 1
        // the pin is at the inline start of every row, the same distance from the edge
        const pinOffsets = measured.map(m => sign * (start(m.pin) - start(m.row)))
        for (const offset of pinOffsets) expect(offset).toBeCloseTo(pinOffsets[0], 0)
        // the address starts at the same point in every row, after the pin and the theme's gap
        const textOffsets = measured.map(m => sign * (start(m.text) - start(m.row)))
        for (const offset of textOffsets) expect(offset).toBeCloseTo(textOffsets[0], 0)
        // the pin and the address are the theme's gap apart (space.sm)
        const sm = await page.evaluate(() => { const probe = document.body.appendChild(document.createElement('i')); probe.style.cssText = 'display: block; width: var(--ot-space-sm)'; const width = probe.getBoundingClientRect().width; probe.remove(); return width })
        expect(sm).toBeGreaterThan(0)
        for (const m of measured) expect(sign * (start(m.text) - (rtl ? m.pin.left : m.pin.right))).toBeCloseTo(sm, 0)
      })
    }
  }
}
