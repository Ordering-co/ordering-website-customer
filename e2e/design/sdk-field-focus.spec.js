import { chromium, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle'

// the field around an SDK's iframe shows the focus the SDK reports (its own focus event, not the page's
// `:focus-within`, which Safari does not give for an iframe), and an invalid box keeps its error border while it does.
let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/field-focus.fixture.jsx')
})

const launch = (name) => (name === 'webkit' ? webkit.launch() : chromium.launch())

const look = (box) => box.evaluate((el) => {
  const css = getComputedStyle(el)
  return {
    focused: el.hasAttribute('data-focused'),
    ring: css.outlineStyle !== 'none' && css.outlineWidth !== '0px',
    border: css.borderBottomWidth + ' ' + css.borderBottomStyle + ' ' + css.borderBottomColor
  }
})

for (const name of ['chromium', 'webkit']) {
  for (const width of [390, 1440]) {
    for (const invalid of [false, true]) {
      for (const focusBorder of [false, true]) {
        test(`the SDK's focus shows on its field · ${name} · ${width} · ${invalid ? 'invalid' : 'valid'} · ${focusBorder ? 'theme focus border' : 'ring'}`, async () => {
          const browser = await launch(name)
          try {
            const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
            await page.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
            await page.addStyleTag({ content: fixture.css })
            await page.addScriptTag({ content: fixture.js })
            await page.evaluate((options) => window.mountField(options), { scene: 'sdk', themeId: 'cafe', invalid, focusBorder })
            const box = page.locator('[data-slot=sdk-field-box]')
            await expect(box).toBeVisible()
            const resting = await look(box)
            expect(resting.focused).toBe(false)
            expect(resting.ring).toBe(false)

            await page.frameLocator('iframe').getByRole('textbox').click()
            await expect(box).toHaveAttribute('data-focused', '')
            const focused = await look(box)
            // the ring is the indicator unless the theme's own focus border is, and that one does not show on an error
            expect(focused.ring, 'the focus indicator').toBe(!focusBorder || invalid)
            if (invalid) expect(focused.border, 'the error border stays').toBe(resting.border)
            else if (focusBorder) expect(focused.border, 'the theme focus border').not.toBe(resting.border)
            else expect(focused.border).toBe(resting.border)

            await page.locator('#before').focus()
            await expect(box).not.toHaveAttribute('data-focused')
            expect(await look(box)).toEqual(resting)
          } finally {
            await browser.close()
          }
        })
      }
    }
  }
}
