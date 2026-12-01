import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes B1: the order types of the bar docked under the checkout's header show their whole name between 576
// and 768px (each segment keeps at least its icon, its label and the gap between them), in a real Chromium.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/order-context.fixture.jsx') })

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    for (const width of [390, 576, 640, 768]) {
      for (const options of [{ address: true, moment: true }, { address: false, moment: false }, { address: true, moment: true, types: '1|2|3' }]) {
        test(`B1: the types keep their whole label · ${themeId} ${rtl ? 'RTL' : 'LTR'} ${width}px ${JSON.stringify(options)}`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 })
          await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
          await page.addStyleTag({ content: fixture.css })
          await page.addScriptTag({ content: fixture.js })
          await page.evaluate((opts) => window.mountOrderContext(opts), { themeId, rtl, ...options })
          // with three types the second segment is the select of its group
          await expect(page.locator('[data-slot=radio], [data-slot=select-trigger]')).toHaveCount(2)
          const m = await page.evaluate(() => ({
            doc: document.documentElement.scrollWidth,
            view: document.documentElement.clientWidth,
            radios: [...document.querySelectorAll('[data-slot=radio], [data-slot=select-trigger]')].map((radio) => {
              const label = radio.dataset.slot === 'radio' ? [...radio.querySelectorAll('span')].pop() : radio
              const bounds = radio.getBoundingClientRect()
              return { name: label.textContent, fits: label.scrollWidth <= label.clientWidth, text: label.scrollWidth, room: label.clientWidth, left: bounds.left, right: bounds.right }
            })
          }))
          for (const radio of m.radios) expect(radio.fits, `${radio.name}: needs ${radio.text}px, has ${radio.room}px`).toBe(true)
          expect(m.doc, 'the page does not scroll sideways').toBeLessThanOrEqual(m.view)
          for (const radio of m.radios) {
            expect(radio.left).toBeGreaterThanOrEqual(0)
            expect(radio.right).toBeLessThanOrEqual(m.view)
          }
        })
      }
    }
  }
}

// in Pickup, with ASAP and no address, the moment sits alone on the capsule's second row. Its
// content is centered on the row, as the order types' halves are on theirs (it hugged the start edge at 382-412px).
for (const themeId of ['defaults', 'grill']) {
  for (const width of [360, 382, 390, 412]) {
    test(`1482: ASAP alone on the second row is centered · ${themeId} ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate((opts) => window.mountOrderContext(opts), { themeId, orderType: 2, address: false, moment: true })
      await expect(page.locator('[data-doc-control=order-moment-open]')).toBeVisible()
      await expect(page.locator('[data-doc-control=order-address-open]')).toHaveCount(0)
      const m = await page.evaluate(() => {
        const bounds = (el) => el.getBoundingClientRect()
        const capsule = bounds(document.querySelector('[role=group]'))
        const moment = document.querySelector('[data-doc-control=order-moment-open]')
        // the clock, the label and the chevron: what the eye reads as the moment
        const parts = [...moment.querySelectorAll('svg, span')].map(bounds)
        const left = Math.min(...parts.map((part) => part.left))
        const right = Math.max(...parts.map((part) => part.right))
        return { capsuleCenter: (capsule.left + capsule.right) / 2, contentCenter: (left + right) / 2, contentLeft: left, capsuleLeft: capsule.left }
      })
      expect(Math.abs(m.contentCenter - m.capsuleCenter), 'the moment is centered on the capsule').toBeLessThanOrEqual(2)
      expect(m.contentLeft - m.capsuleLeft, 'not pegged to the start edge').toBeGreaterThan(40)
    })
  }
}
