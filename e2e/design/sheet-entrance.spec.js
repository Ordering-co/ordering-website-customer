import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// the cart drawer enters with the same transition (property, duration, easing) when the header's icon
// opens it and when a product add does, and nothing slides its clipped viewport sideways while it enters: the add
// makes the cart scroll itself into view meanwhile, which used to throw the drawer in and back. With reduced motion
// neither route animates.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/sheet-entrance.fixture.jsx')
})

// The sheet's entrance, frame by frame, for the 450 ms after the click that opens it.
const enter = async (page, route) => {
  await page.evaluate(() => {
    window.__entrance = { scrollLeft: 0, animations: null, frames: 0 }
    const start = performance.now()
    const tick = () => {
      const popup = document.querySelector('[data-slot=sheet-content]')
      if (popup) {
        window.__entrance.scrollLeft = Math.max(window.__entrance.scrollLeft, popup.parentElement.scrollLeft)
        const [animation] = popup.getAnimations()
        if (animation && !window.__entrance.animations) {
          const { duration, easing } = animation.effect.getTiming()
          window.__entrance.animations = { property: animation.transitionProperty, duration, easing }
        }
      }
      window.__entrance.frames++
      if (performance.now() - start < 450) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
  await page.locator(`#${route}`).click()
  await page.locator('[data-slot=sheet-content]').waitFor()
  await page.waitForTimeout(500)
  return page.evaluate(() => window.__entrance)
}

const open = async (browser, width, height, reducedMotion) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion })
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(() => window.mountScene('defaults'))
  return { ctx, page }
}

for (const [width, height] of [[390, 844], [1440, 900]]) {
  test(`${width} × ${height}: the icon and a product add enter with the same transition, the viewport never slides`, async ({ browser }) => {
    const { ctx, page } = await open(browser, width, height, 'no-preference')
    const byRoute = {}
    for (const route of ['icon', 'add']) {
      byRoute[route] = await enter(page, route)
      await page.keyboard.press('Escape')
      await page.locator('[data-slot=sheet-content]').waitFor({ state: 'detached' })
    }
    expect(byRoute.icon.animations, 'the icon route animates').toMatchObject({ property: 'translate' })
    expect(byRoute.icon.animations.duration).toBeGreaterThan(0)
    expect(byRoute.add.animations, 'the add route has the same transition').toEqual(byRoute.icon.animations)
    expect(byRoute.icon.scrollLeft).toBe(0)
    expect(byRoute.add.scrollLeft, 'the add route scrolled the clipped viewport').toBe(0)
    await ctx.close()
  })
}

test('with reduced motion neither route animates', async ({ browser }) => {
  const { ctx, page } = await open(browser, 1440, 900, 'reduce')
  for (const route of ['icon', 'add']) {
    const entrance = await enter(page, route)
    expect(entrance.animations, `${route} route`).toBeNull()
    await page.keyboard.press('Escape')
    await page.locator('[data-slot=sheet-content]').waitFor({ state: 'detached' })
  }
  await ctx.close()
})
