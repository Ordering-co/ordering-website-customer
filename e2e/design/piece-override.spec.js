import fs from 'node:fs'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// no container rewrites a base piece. In a real Chromium: the cart footer keeps its three layouts
// now that its slots (and not `button { ... }` rules) size the Buttons, and a Button that fills a box that clips
// draws its keyboard ring inside its edge (`focusInset`).
let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/piece-override.fixture.jsx')
})

const mount = async (page, options, width) => {
  await page.setViewportSize({ width, height: 900 })
  await page.setContent('<html><body></body></html>')
  await page.addStyleTag({ content: bundle.css })
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(options => window.mountOverride(options), options)
  await page.locator('#stage button, #stage input').first().waitFor()
}

const box = (locator) => locator.evaluate(node => {
  const r = node.getBoundingClientRect()
  return { x: Math.round(r.x * 10) / 10, y: Math.round(r.y * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }
})

const LAYOUTS = { total: {}, alone: { upselling: true }, group: { upselling: true, group: true } }

for (const [name, props] of Object.entries(LAYOUTS)) {
  for (const width of [390, 1440]) {
    for (const themeId of ['defaults', 'cafe']) {
      test(`the cart footer, ${name}, ${themeId} at ${width}px`, async ({ page }) => {
        await mount(page, { scene: 'footer', themeId, ...props }, width)
        const footer = page.locator('[data-doc-section=cart-handoff]')
        const checkout = footer.locator('[data-doc-control=cart-checkout]')
        const add = footer.getByRole('button', { name: 'Add more products' })
        const f = await box(footer)
        const c = await box(checkout)
        const a = (await add.count()) ? await box(add) : null
        // (the geometry before and after a change is compared by running the same spec on both trees)
        if (process.env.GEOMETRY_OUT) fs.appendFileSync(process.env.GEOMETRY_OUT, `${JSON.stringify({ key: `${name}/${themeId}/${width}`, footer: f, checkout: c, add: a })}\n`)
        // no horizontal overflow, the touch area of 44px stays reachable
        expect(c.x).toBeGreaterThanOrEqual(f.x - 1)
        expect(c.x + c.w).toBeLessThanOrEqual(f.x + f.w + 1)
        if (name === 'alone') {
          // a cart alone: Checkout over Add more, both at the footer's width
          expect(Math.abs(c.w - f.w)).toBeLessThanOrEqual(1)
          expect(Math.abs(a.w - f.w)).toBeLessThanOrEqual(1)
          expect(c.y).toBeLessThan(a.y)
        }
        if (name === 'group') {
          if (width > 768) {
            // side by side, equal halves (the outline Button's two borders may take a pixel or two of its half)
            expect(Math.abs(c.w - a.w)).toBeLessThanOrEqual(2)
            expect(Math.abs(c.y - a.y)).toBeLessThanOrEqual(1)
          } else {
            // under 768px: one under the other, Checkout first, whole width
            expect(Math.abs(c.w - f.w)).toBeLessThanOrEqual(1)
            expect(c.y).toBeLessThan(a.y)
          }
        }
        if (name === 'total') expect(c.w).toBeLessThanOrEqual(f.w * 0.7 + 1)
      })
    }
  }
}

for (const themeId of ['defaults', 'grill']) {
  test(`focusInset: the keyboard ring is inside the edge of a Button in a box that clips, ${themeId}`, async ({ page }) => {
    await mount(page, { scene: 'clipped', themeId }, 390)
    const button = page.locator('#stage button')
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    const ring = await button.evaluate(node => {
      const s = getComputedStyle(node)
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), offset: parseFloat(s.outlineOffset) }
    })
    expect(ring.style).not.toBe('none')
    expect(ring.width).toBeGreaterThan(0)
    // inside: the offset is minus the ring's own width, so the ring is not cut by the box
    expect(ring.offset).toBe(-ring.width)
    const stage = await box(page.locator('#stage'))
    const b = await box(button)
    expect(b.x - ring.width).toBeGreaterThanOrEqual(stage.x - 1)
  })
}
