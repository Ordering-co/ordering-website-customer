import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// in Favorites the first tab read "Busine…" on a phone: every label is whole at the phone widths (the
// iPhone Duo's cover screen is 382px), the selected tab changes on a tap and a bar too narrow for its labels scrolls
// inside itself without widening the page.
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/favorites-tabs.fixture.jsx') })

const labelsOf = (page) => page.evaluate(() => ({
  doc: document.documentElement.scrollWidth,
  view: document.documentElement.clientWidth,
  labels: [...document.querySelectorAll('[data-doc-control=favorites-tab] > span:first-child')].map((label) => ({ text: label.textContent, fits: label.scrollWidth <= label.clientWidth, need: label.scrollWidth, room: label.clientWidth }))
}))

const mount = async (page, width, options) => {
  await page.setViewportSize({ width, height: 800 })
  await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate((opts) => window.mountFavoriteTabs(opts), options)
  await expect(page.locator('[data-doc-control=favorites-tab]').first()).toBeVisible()
}

for (const themeId of ['defaults', 'grill']) {
  for (const width of [360, 382, 390, 412, 669, 951]) {
    test(`1521: the three tabs show their whole label · ${themeId} ${width}px`, async ({ page }) => {
      await mount(page, width, { themeId })
      const m = await labelsOf(page)
      expect(m.labels.map((label) => label.text)).toEqual(['Businesses', 'Products', 'Orders'])
      for (const label of m.labels) expect(label.fits, `${label.text} needs ${label.need}px and has ${label.room}px`).toBe(true)
      expect(m.doc).toBeLessThanOrEqual(m.view)
    })
  }

  test(`1521: tapping a tab selects it and keeps every label whole · ${themeId} 382px`, async ({ page }) => {
    await mount(page, 382, { themeId })
    for (const name of ['Products', 'Orders', 'Businesses']) {
      await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
      await expect(page.getByRole('tab', { name: new RegExp(`^${name}`) })).toHaveAttribute('aria-selected', 'true')
      for (const label of (await labelsOf(page)).labels) expect(label.fits, `${label.text} stays whole`).toBe(true)
    }
  })

  test(`1521: labels too long for the bar scroll inside it, the page does not widen · ${themeId} 360px`, async ({ page }) => {
    await mount(page, 360, { themeId, names: ['Businesses', 'Products', 'Orders', 'Professionals', 'Appointments'] })
    const m = await labelsOf(page)
    for (const label of m.labels) expect(label.fits, `${label.text} stays whole`).toBe(true)
    expect(m.doc).toBeLessThanOrEqual(m.view)
    const scrolls = await page.evaluate(() => { const area = document.querySelector('[data-slot=tabs-list]'); return area.scrollWidth > area.clientWidth })
    expect(scrolls, 'the scroll area scrolls').toBe(true)
  })
}
