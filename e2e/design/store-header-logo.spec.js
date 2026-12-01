import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'
import { expectNoOverlap } from './geometry.helper.js'

// in Single Restaurant the header's logo is always visible on the store's page — from the load, with
// no gap beside the menu, with the store's name in the row, and on a phone (under 576px) with the order context chip
// the scroll brings: the chip yields (its icon only, same accessible name), the store's name is not repeated in the
// row, and the logo is whole — and the header neither changes height nor moves.
let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/store-header-logo.fixture.jsx')
})

for (const [themeId, rtl] of [['defaults', false], ['grill', false], ['defaults', true]]) {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    test(`1764: the logo is in the header from the load and stays once the store's name comes in · ${themeId} ${width}${rtl ? ' rtl' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.route(/^https?:/, route => route.abort())
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate(([id, right]) => window.mountStoreHeader(id, { rtl: right }), [themeId, rtl])
      const header = page.locator('[data-app-header]')
      const logo = page.locator('[data-header-logo]')
      const menu = page.getByRole('button', { name: 'Menu' })
      await expect(logo).toBeVisible()
      const before = await header.boundingBox()
      const logoBefore = await logo.boundingBox()
      const menuBox = await menu.boundingBox()
      // no gap beside the menu: the logo starts where the menu ends (on the right in RTL)
      const beside = rtl ? menuBox.x - (logoBefore.x + logoBefore.width) : logoBefore.x - (menuBox.x + menuBox.width)
      expect(Math.abs(beside), 'the logo starts at the menu').toBeLessThanOrEqual(1)
      await expect(page.locator('[data-header-store-slot]')).toBeHidden()

      await page.evaluate(() => window.scrollTo(0, innerHeight))
      const name = page.locator('[data-header-store-slot] p')
      await expect(logo).toBeVisible()
      if (width >= 576) {
        await expect(name).toBeVisible()
        await expectNoOverlap({ menu, logo, name }, { what: `store header ${themeId} ${width}` })
      } else {
        await expect(page.locator('[data-header-store-slot]')).toBeHidden()
      }
      const after = await header.boundingBox()
      const logoAfter = await logo.boundingBox()
      expect(after.height, 'the header keeps its height').toBeCloseTo(before.height, 0)
      expect(after.y, 'the header stays at the top').toBeCloseTo(before.y, 0)
      expect(logoAfter.x, 'the logo does not move').toBeCloseTo(logoBefore.x, 0)
      expect(logoAfter.width, 'the logo keeps its width').toBeCloseTo(logoBefore.width, 0)
    })
  }
}

// the phone's row with the chip: menu, logo, chip and the right side's language select and cart
for (const [themeId, rtl] of [['defaults', false], ['grill', false], ['defaults', true]]) {
  for (const width of [390, 360]) {
    for (const [brand, back] of [['image', false], ['text', false], ['image', true], ['text', true]]) {
      test(`1764: the logo is whole beside the chip · ${themeId} ${width} ${brand}${back ? ' + back arrow' : ''}${rtl ? ' rtl' : ''}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 844 })
        await page.route(/^https?:/, route => route.abort())
        await page.setContent('<!doctype html><html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        // the image brand has the language select (the site that shows its isotype), the text brand does not
        await page.evaluate(([id, right, kind, arrow]) => window.mountStoreHeader(id, { rtl: right, brand: kind, language: kind === 'image', back: arrow }), [themeId, rtl, brand, back])
        const header = page.locator('[data-app-header]')
        const logo = page.locator('[data-header-logo]')
        await expect(logo).toBeVisible()
        const before = await header.boundingBox()
        await page.evaluate(() => window.scrollTo(0, innerHeight))
        const chip = page.getByRole('button', { name: 'Your order: ASAP' })
        await expect(chip).toBeVisible()
        await expect(logo).toBeVisible()
        // the chip keeps its icon and its accessible name; the label is there for assistive tech only
        await expect(chip.locator('svg').first()).toBeVisible()
        await expect(chip).toHaveAttribute('title', 'ASAP')
        const chipBox = await chip.boundingBox()
        expect(chipBox.width, 'the chip is a 44px target at least').toBeGreaterThanOrEqual(44)
        const logoBox = await logo.boundingBox()
        expect(logoBox.width, 'the logo has a box').toBeGreaterThan(0)
        if (brand === 'image') {
          // not cropped, not squeezed: the image keeps its own size
          const size = await logo.locator('img').evaluate(img => ({ w: img.clientWidth, h: img.clientHeight, natural: img.naturalWidth }))
          expect(size.natural, 'the image loaded').toBeGreaterThan(0)
          expect(size.w, 'the image keeps its width').toBeGreaterThanOrEqual(45)
          expect(size.h, 'the image keeps its height').toBeGreaterThanOrEqual(45)
        } else {
          // a name is cut with an ellipsis at its end, never hidden
          const name = logo.locator('span')
          await expect(name).toBeVisible()
          expect((await name.boundingBox()).width, 'some of the name shows').toBeGreaterThan(40)
        }
        const controls = { menu: page.getByRole('button', { name: 'Menu' }), logo, chip, cart: page.getByRole('button', { name: 'Cart' }) }
        if (brand === 'image') controls.language = page.getByRole('button', { name: 'Language' })
        // the slot keeps the back arrow (the page's way back), never the store's name
        const slot = page.locator('[data-header-store-slot]')
        await expect(page.locator('[data-header-store-slot] p')).toBeHidden()
        if (back) {
          const arrow = page.getByRole('link', { name: 'Back' })
          await expect(arrow).toBeVisible()
          await arrow.focus()
          await expect(arrow).toBeFocused()
          controls.arrow = arrow
        } else {
          await expect(slot).toBeHidden()
        }
        await expectNoOverlap(controls, { what: `store header with the chip ${themeId} ${width} ${brand}${back ? ' + back arrow' : ''}` })
        // the theme's gap stays between the logo and the chip
        const logoNow = await logo.boundingBox()
        const apart = rtl ? logoNow.x - (chipBox.x + chipBox.width) : chipBox.x - (logoNow.x + logoNow.width)
        expect(apart, 'the logo and the chip are apart').toBeGreaterThan(0)
        const after = await header.boundingBox()
        expect(after.height, 'the header keeps its height').toBeCloseTo(before.height, 0)
        expect(after.y, 'the header stays at the top').toBeCloseTo(before.y, 0)
      })
    }
  }
}

// Outside the store's own page (the checkout, say) Single Restaurant's header keeps the chip as it was: its label shows on a
// phone, the store page's rule (icon only) does not apply there
for (const [themeId, rtl] of [['defaults', false], ['grill', false], ['defaults', true]]) {
  for (const [page_, checkout] of [['the store page', false], ['the checkout', true]]) {
    test(`1764: the chip yields to the logo only on the store's own page · ${themeId} 390 ${page_}${rtl ? ' rtl' : ''}`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.route(/^https?:/, route => route.abort())
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate(([id, right, other]) => window.mountStoreHeader(id, { rtl: right, brand: 'image', language: true, checkout: other }), [themeId, rtl, checkout])
      await expect(page.locator('[data-header-logo]')).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, innerHeight))
      const chip = page.getByRole('button', { name: 'Your order: ASAP' })
      await expect(chip).toBeVisible()
      const label = await chip.getByText('ASAP', { exact: true }).boundingBox()
      if (checkout) expect(label.width, 'the label of the chip shows, as before').toBeGreaterThan(8)
      else expect(label.width, 'the label is for assistive tech only').toBeLessThanOrEqual(1)
    })
  }
}

// a first visit with no cached logo: the site's name first, the image once the store's logo arrives
for (const themeId of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`1764: the header keeps its height when the logo image replaces the name · ${themeId} ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 })
      await page.route(/^https?:/, route => route.abort())
      await page.setContent('<!doctype html><html><body></body></html>')
      await page.addStyleTag({ content: fixture.css })
      await page.addScriptTag({ content: fixture.js })
      await page.evaluate((id) => window.mountStoreHeader(id, { brand: 'text', language: true }), themeId)
      const header = page.locator('[data-app-header]')
      const logo = page.locator('[data-header-logo]')
      await expect(logo).toBeVisible()
      const named = { header: await header.boundingBox(), logo: await logo.boundingBox() }
      await page.evaluate(() => window.swapBrand('image'))
      await expect(logo.locator('img')).toBeVisible()
      const imaged = { header: await header.boundingBox(), logo: await logo.boundingBox() }
      // the change of width is expected (a name, then an image); the header's height and place are not
      expect(imaged.header.height, 'the header keeps its height').toBeCloseTo(named.header.height, 0)
      expect(imaged.header.y, 'the header stays at the top').toBeCloseTo(named.header.y, 0)
      expect(imaged.logo.y + imaged.logo.height / 2, 'the logo stays on the row\'s middle').toBeCloseTo(named.logo.y + named.logo.height / 2, 0)
    })
  }
}

// the logo that is only the store's name is not repeated by the slot's title (the logo stays)
for (const [width, sameName] of [[1440, true], [576, true], [1440, false]]) {
  test(`1764: the slot's title ${sameName ? 'is not painted when the text logo is the same name' : 'is painted when the name differs'} · ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.route(/^https?:/, route => route.abort())
    await page.setContent('<!doctype html><html><body></body></html>')
    await page.addStyleTag({ content: fixture.css })
    await page.addScriptTag({ content: fixture.js })
    await page.evaluate(([same]) => window.mountStoreHeader('defaults', { brand: 'text', sameName: same }), [sameName])
    await page.evaluate(() => window.scrollTo(0, innerHeight))
    await expect(page.locator('[data-header-logo]')).toBeVisible()
    // case and spaces do not count
    if (sameName) await expect(page.locator('[data-header-store-slot] p')).toHaveCount(0)
    else await expect(page.locator('[data-header-store-slot] p')).toBeVisible()
  })
}

// a revealing header: while it shows, the bar under it does not paint the same logo a second time; once it is out, the bar keeps it
test('1764: with a revealing header the bar\'s logo is not shown while the header is', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route(/^https?:/, route => route.abort())
  await page.setContent('<!doctype html><html><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(() => window.mountStoreHeader('defaults', { brand: 'image', behavior: 'reveal' }))
  const bar = page.locator('#business_name_bar')
  await bar.evaluate(node => node.classList.add('fixed-name'))
  const barLogo = bar.locator('img')
  const opacity = () => barLogo.evaluate(img => Number(getComputedStyle(img).opacity))
  const header = page.locator('[data-app-header]')
  await header.evaluate(node => node.setAttribute('data-scroll-state', 'scrolled'))
  await expect.poll(opacity, 'the header is showing').toBe(0)
  await header.evaluate(node => node.setAttribute('data-scroll-state', 'hidden'))
  await expect.poll(opacity, 'the header is out').toBe(1)
  expect((await barLogo.boundingBox()).width, 'the logo keeps its box').toBeGreaterThan(0)
})
