import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// the cart (its count badge included) ends at the page's side, as the menu starts at it, and both are
// centered on the row, at the phone widths and with or without a count or a language select, in a real Chromium.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/header-row.fixture.jsx') })

const mount = async (page, width, options) => {
  await page.setViewportSize({ width, height: 800 })
  await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate((opts) => window.mountHeaderRow(opts), options)
  await expect(page.locator('[data-doc-control=cart-open]')).toBeVisible()
}

for (const themeId of ['defaults', 'grill']) {
  for (const width of [360, 382, 390, 412]) {
    for (const [count, language] of [[0, false], [1, false], [3, false], [120, false], [0, true], [1, true], [3, true], [120, true]]) {
      test(`1478: the menu starts and the cart ends at the page's side · ${themeId} ${width}px count ${count}${language ? ' + language select' : ''}`, async ({ page }) => {
        await mount(page, width, { themeId, count, language })
        const m = await page.evaluate(() => {
          const bounds = (el) => el.getBoundingClientRect()
          const cart = document.querySelector('[data-doc-control=cart-open]')
          const badge = cart.querySelector('span[aria-hidden=true]')
          const menu = document.querySelector('[data-test=menu]')
          const group = document.querySelector('#right-side > div')
          const language = document.querySelector('[data-test=language]')
          const middle = (el) => (bounds(el).top + bounds(el).bottom) / 2
          const view = document.documentElement.clientWidth
          return {
            side: parseFloat(getComputedStyle(group).marginRight),
            // each edge on its own, not the widest of the group: it is the cart's that counts
            menuStart: bounds(menu).left,
            cartEnd: view - bounds(cart).right,
            badgeEnd: badge ? view - bounds(badge).right : null,
            languageBeforeCart: language ? bounds(language).right <= bounds(cart).left : true,
            cartMiddle: middle(cart),
            menuMiddle: middle(menu),
            scroll: document.documentElement.scrollWidth
          }
        })
        expect(m.side).toBeGreaterThan(0)
        expect(Math.abs(m.menuStart - m.side), `the menu starts ${m.menuStart}px in, the page's side is ${m.side}px`).toBeLessThanOrEqual(0.5)
        expect(Math.abs(m.cartEnd - m.side), `the cart ends ${m.cartEnd}px from the edge, the page's side is ${m.side}px`).toBeLessThanOrEqual(0.5)
        if (m.badgeEnd !== null) expect(m.badgeEnd, 'the badge does not hang past the cart').toBeGreaterThanOrEqual(m.cartEnd - 0.5)
        expect(m.languageBeforeCart, 'the language select is before the cart').toBe(true)
        expect(Math.abs(m.cartMiddle - m.menuMiddle), 'the menu and the cart share the row\'s center').toBeLessThanOrEqual(1)
        expect(m.scroll).toBeLessThanOrEqual(width)
      })
    }
  }
}

// in the installed web app on iOS the status area draws over the page (the Duo's indicator covered the
// cart). With the safe area emulated (Chromium's `Emulation.setSafeAreaInsetsOverride`), the row starts under it and
// the header's background fills it; with no inset the header is as tall as before.
for (const themeId of ['defaults', 'grill']) {
  for (const width of [360, 382, 390, 412]) {
    for (const inset of [0, 47, 59]) {
      test(`1528: the cart is under the status area · ${themeId} ${width}px inset ${inset}`, async ({ page }) => {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: inset, left: 0, bottom: 0, right: 0 } })
        await page.setViewportSize({ width, height: 800 })
        await page.setContent('<html><head><meta name="viewport" content="width=device-width, viewport-fit=cover"></head><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate((opts) => window.mountHeaderRow(opts), { themeId, count: 3 })
        await expect(page.locator('[data-doc-control=cart-open]')).toBeVisible()
        const m = await page.evaluate(() => {
          const bounds = (el) => el.getBoundingClientRect()
          const cart = document.querySelector('[data-doc-control=cart-open]')
          return { header: bounds(document.querySelector('[data-app-header]')).height, cartTop: bounds(cart).top, badgeTop: bounds(cart.querySelector('span[aria-hidden=true]')).top, menuTop: bounds(document.querySelector('[data-test=menu]')).top }
        })
        // the row is 70px with the default header height: what the safe area adds is exactly the inset
        expect(m.header - inset, 'the header is its own height plus the inset').toBeGreaterThan(0)
        expect(m.cartTop, 'the cart starts under the status area').toBeGreaterThanOrEqual(inset)
        expect(m.badgeTop, 'so does its count').toBeGreaterThanOrEqual(inset)
        expect(m.menuTop).toBeGreaterThanOrEqual(inset)
      })
    }
  }
}
