import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// with a coarse pointer, the quantity of a product, the cart's stepper and the fields of
// the profile and address forms answer in at least 44 x 44 px, with the painted box unchanged and no
// neighbor taking the ends of the area.
test.use({ hasTouch: true, isMobile: true })

let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/touch-areas.fixture.jsx') })

const mount = async (page, options, width = 390) => {
  await page.setViewportSize({ width, height: 900 })
  await page.setContent('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(options => window.mountTouchAreas(options), options)
  if (options.surface === 'cart') {
    // the cart's lines are in the accordion that clips: open it
    const toggle = page.locator('[data-doc-control=business-cart-accordion] button[aria-expanded]').first()
    await toggle.waitFor()
    if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  }
}

// The area that answers for `selector`: from its painted center, how far (px) the element, or what is
// in it (a pseudo-element), is the one under the pointer, up, down, left and right; and who is at the
// four edges of a 44 x 44 box around that center.
const reach = (page, selector) => page.locator(`${selector}:visible`).first().evaluate((el) => {
  el.scrollIntoView({ block: 'center', inline: 'center' })
  const box = el.getBoundingClientRect()
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  // the field's strip is its wrapper's (a tap on it focuses the field)
  const mine = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && (el.contains(found) || (found === el.parentElement && el.matches('input')) || found === el.closest('[data-slot=input-group]')) }
  const run = (dx, dy) => { let n = 0; while (n < 60 && mine(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
  const label = (x, y) => { const found = document.elementFromPoint(x, y); return found ? `${found.tagName.toLowerCase()}${found.getAttribute('aria-label') ? `[${found.getAttribute('aria-label')}]` : ''}` : null }
  const edges = [[-21, 0], [21, 0], [0, -21], [0, 21], [0, 0]].map(([dx, dy]) => [dx, dy, mine(cx + dx, cy + dy), label(cx + dx, cy + dy)])
  return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1), box: { width: box.width, height: box.height }, edges }
})

const SPOTS = {
  cart: [
    ['the cart line\'s decrement', 'button[data-doc-control=cart-product-decrement], button[data-doc-control=cart-product-delete]'],
    ['the cart line\'s increment', 'button[data-doc-control=cart-product-increment]'],
    // implementation notes P3: the Edit link and the Edit / Remove pair of a narrow row, each in a lane of its own
    ['the cart line\'s Edit link', 'button[data-doc-control=cart-product-edit]:not([aria-label])'],
    ['the cart line\'s Edit icon', 'button[data-doc-control=cart-product-edit][aria-label]']
  ],
  quantity: [
    ['the product\'s Quantity field', '[data-doc-control=q-input]'],
    ['the product\'s decrement', '[data-doc-control=q-dec]'],
    ['the product\'s increment', '[data-doc-control=q-inc]']
  ],
  fields: [
    ['a text field', '[data-doc-control=f-1]'],
    ['a date field', '[data-doc-control=f-2]'],
    ['a phone field', '[data-doc-control=f-3]']
  ]
}

for (const themeId of ['defaults', 'grill', 'cafe']) {
  for (const rtl of [false, true]) {
    for (const surface of Object.keys(SPOTS)) {
      test(`${surface}: every control answers in 44 x 44 px (${themeId}, rtl=${rtl})`, async ({ page }) => {
        await mount(page, { surface, themeId, rtl })
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'the pointer is coarse').toBe(true)
        for (const [name, selector] of SPOTS[surface]) {
          const found = await reach(page, selector)
          // the painted box is the theme's: a field is 40 px (its strip is behind it), a stepper's buttons their own
          if (surface === 'fields') expect.soft(found.box.height, `${name}: painted height`).toBe(40)
          expect.soft(found.width, `${name}: width (its box is ${found.box.width}px)`).toBeGreaterThanOrEqual(44)
          expect.soft(found.height, `${name}: height (its box is ${found.box.height}px)`).toBeGreaterThanOrEqual(44)
        }
      })
    }
  }
}

test('a tap on the strip above or below a field focuses it, and off touch the field has no wrapper box', async ({ page, browser }) => {
  await mount(page, { surface: 'fields' })
  const field = page.locator('[data-doc-control=f-1]')
  const box = await field.boundingBox()
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height + 1)
  await expect(field).toBeFocused()
  await field.blur()
  await page.touchscreen.tap(box.x + box.width / 2, box.y - 1)
  await expect(field).toBeFocused()
  const mouse = await browser.newContext({ viewport: { width: 1440, height: 900 }, hasTouch: false, isMobile: false })
  const desktop = await mouse.newPage()
  await mount(desktop, { surface: 'fields' }, 1440)
  expect(await desktop.locator('[data-slot=input-touch]').first().evaluate(node => getComputedStyle(node).display)).toBe('contents')
  expect(await desktop.locator('[data-doc-control=f-1]').evaluate(node => node.getBoundingClientRect().height)).toBe(40)
  await mouse.close()
})

// implementation notes P5: the store's Back arrow points to the start of the line, in Arabic too (390 and 1440 px)
for (const themeId of ['defaults', 'grill', 'cafe']) {
  for (const width of [390, 1440]) {
    for (const rtl of [false, true]) {
      test(`the Back arrow points to the start of the line (${themeId}, ${width}px, rtl=${rtl})`, async ({ page }) => {
        await mount(page, { surface: 'back', themeId, rtl }, width)
        const link = page.locator('#back-arrow')
        await expect(link.locator('svg')).toHaveClass(rtl ? /lucide-arrow-right/ : /lucide-arrow-left/)
        // the link sits at the start of the line, and the glyph's tip is the farthest point toward it
        const box = await link.boundingBox()
        expect(rtl ? box.x > width / 2 : box.x < width / 2).toBe(true)
        const tip = await link.locator('svg').evaluate(svg => {
          const rect = svg.getBoundingClientRect()
          const head = [...svg.querySelectorAll('path')].map(path => path.getBoundingClientRect()).sort((a, b) => a.left - b.left)
          return { left: head[0].left - rect.left, right: rect.right - head.at(-1).right }
        })
        expect(rtl ? tip.right <= tip.left : tip.left <= tip.right).toBe(true)
      })
    }
  }
}
