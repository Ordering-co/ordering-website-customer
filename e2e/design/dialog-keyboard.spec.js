import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// implementation notes / with the on-screen keyboard up (it covers the layout viewport on iOS Safari and Chrome for
// Android), a dialog or a sheet keeps its size and its place; its body pads what the keyboard covers
// (`--keyboard-inset`, one global state, useKeyboardOpen) so the field in focus and the action scroll above it. Before
// 1566 each layer resized itself to the visual viewport, which made it jump and left a blank strip.
// A fake `visualViewport` stands for the keyboard: the page cannot open one.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/dialog-band.fixture.jsx')
})

const CASES = [[360, 640, 260], [382, 700, 280], [390, 844, 330], [412, 760, 300], [740, 360, 190]]
for (const kind of ['dialog', 'sheet-fields']) {
  for (const [width, height, keyboard] of CASES) {
    test(`${kind} ${width} × ${height}, keyboard ${keyboard}: same size and place, the field and the action scroll above the keyboard`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
      const page = await ctx.newPage()
      const fakeVisualViewport = () => {
        const visual = Object.assign(new EventTarget(), { width: innerWidth, height: innerHeight, offsetTop: 0, offsetLeft: 0, scale: 1 })
        Object.defineProperty(window, 'visualViewport', { value: visual, configurable: true })
        window.__keyboard = (px, offsetTop = 0) => { visual.height = innerHeight - px; visual.offsetTop = offsetTop; visual.dispatchEvent(new Event('resize')) }
      }
      await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
      await page.evaluate(fakeVisualViewport)
      await page.addScriptTag({ content: bundle.js })
      await page.evaluate((k) => window.mountScene('defaults', k), kind)
      await page.locator('#cta').waitFor({ state: 'attached' })
      const edges = () => page.evaluate(() => {
        const popup = document.querySelector('[data-slot=dialog-content],[data-slot=sheet-content]')
        const scroller = [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto')
        const rect = popup.getBoundingClientRect()
        const band = parseFloat(getComputedStyle(scroller).scrollPaddingTop) || 0
        return { popupTop: rect.top, popupBottom: rect.bottom, popupHeight: rect.height, band: rect.top + band, scroll: scroller.scrollTop }
      })
      const boxOf = (selector) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom } }, selector)
      const before = await edges()
      const last = page.locator('#f23')
      await last.scrollIntoViewIfNeeded()
      await last.focus()
      await page.evaluate((px) => window.__keyboard(px), keyboard)
      await expect(page.locator('html')).toHaveAttribute('data-keyboard-open', '')
      const keyboardTop = height - keyboard
      // the scroller waits for the visual viewport to rest, then brings the field whole between the band and the keyboard
      await expect.poll(async () => (await boxOf('#f23')).bottom, { message: 'the field above the keyboard' }).toBeLessThanOrEqual(keyboardTop + 0.5)
      const up = await edges()
      expect(up.popupHeight, 'the layer keeps its height').toBeCloseTo(before.popupHeight, 0)
      expect(up.popupTop, 'and its place').toBeCloseTo(before.popupTop, 0)
      expect((await boxOf('#f23')).top, 'the field is under the band').toBeGreaterThanOrEqual(up.band - 0.5)
      // the body can scroll to its end above the keyboard: the action is reached
      await page.evaluate(() => { const popup = document.querySelector('[data-slot=dialog-content],[data-slot=sheet-content]'); [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto').scrollTop = 1e6 })
      expect((await boxOf('#cta')).bottom, 'the action above the keyboard').toBeLessThanOrEqual(keyboardTop + 0.5)
      expect((await boxOf('#cta')).top, 'and not above the layer').toBeGreaterThanOrEqual(up.popupTop)
      // iOS pans the visual viewport down the page while it scrolls the focus: the field is still seen whole
      await page.evaluate((px) => window.__keyboard(px, 40), keyboard)
      await page.locator('#f12').focus()
      await expect.poll(async () => { const box = await boxOf('#f12'); return box.top >= 40 - 0.5 && box.bottom <= keyboardTop + 40 + 0.5 }, { message: 'the field is whole in the panned box' }).toBe(true)
      expect((await edges()).popupHeight).toBeCloseTo(before.popupHeight, 0)
      await page.evaluate(() => { document.activeElement.blur(); window.__keyboard(0) })
      await expect(page.locator('html')).not.toHaveAttribute('data-keyboard-open')
      const after = await edges()
      expect(after.popupBottom).toBeCloseTo(before.popupBottom, 0)
      expect(after.popupTop).toBeCloseTo(before.popupTop, 0)
      await ctx.close()
    })
  }
}
