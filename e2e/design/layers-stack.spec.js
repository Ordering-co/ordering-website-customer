import { chromium, expect, test, webkit } from '@playwright/test'
import { bundleFixture } from './bundle'

// layers that are siblings. Two dialogs opened together hand the focus to the one that is left and,
// the last one, to what opened them (also in Safari, where a click does not focus a button); and what is in front
// for the interaction is in front for the eye (the global alert over the side cart).
let fixture
test.beforeAll(async () => {
  test.setTimeout(180000)
  fixture = await bundleFixture('e2e/design/layers-stack.fixture.jsx')
})

const launch = (name) => (name === 'webkit' ? webkit.launch() : chromium.launch())

const mount = async (browser, scene, { width = 390, themeId = 'defaults' } = {}) => {
  const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce' })
  await page.setContent('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(([s, t]) => window.mountScene(s, t), [scene, themeId])
  return page
}

const active = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName)

// What the eye sees at a point of an element: its colour with everything else in the page as it is, and
// with the other layers' portals hidden. Equal colours: nothing painted over it.
const pixelAt = async (page, box) => {
  const png = await page.screenshot({ clip: { x: Math.floor(box.x + 6), y: Math.floor(box.y + box.height / 2), width: 1, height: 1 } })
  return page.evaluate(async (base64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${base64}`
    await img.decode()
    const context = document.createElement('canvas').getContext('2d')
    context.drawImage(img, 0, 0)
    return Array.from(context.getImageData(0, 0, 1, 1).data)
  }, png.toString('base64'))
}

const seenOnTop = async (page, target, covering) => {
  // a layer slides in: measure it once it is in the viewport and has stopped
  let previous
  await expect.poll(async () => {
    const now = await target.boundingBox()
    const still = !!now && !!previous && now.x === previous.x && now.y === previous.y
    previous = now
    return still && now.y >= 0 && now.y + now.height <= page.viewportSize().height
  }, { intervals: [60] }).toBe(true)
  const box = await target.boundingBox()
  const hit = await target.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === el
  })
  const painted = await pixelAt(page, box)
  await covering.evaluate((el) => { el.style.visibility = 'hidden' })
  const alone = await pixelAt(page, box)
  await covering.evaluate((el) => { el.style.visibility = '' })
  return { hit, painted, alone }
}

for (const name of ['chromium', 'webkit']) {
  for (const scene of ['siblings', 'siblings-bare']) {
    test(`two dialogs opened together: the focus goes to the one that is left, then to the opener · ${scene} · ${name}`, async () => {
      const browser = await launch(name)
      try {
        const page = await mount(browser, scene)
        await page.locator('#open-both').click()
        await expect(page.locator('#two')).toBeVisible()
        // an Escape before the focus is inside the front dialog reaches both dialogs' document listeners and closes both
        await expect.poll(() => page.evaluate(() => document.querySelector('#two')?.contains(document.activeElement)), 'the focus is in the front dialog').toBe(true)
        expect(await page.evaluate(() => [document.querySelector('#one').closest('[inert]') !== null, document.querySelector('#two').closest('[inert]') !== null])).toEqual([true, false])
        await page.keyboard.press('Escape')
        await expect(page.locator('#two')).toHaveCount(0)
        await expect.poll(() => active(page), 'after the first Escape').toBe('one')
        expect(await page.evaluate(() => document.querySelector('main').closest('[inert]') !== null)).toBe(true)
        await page.keyboard.press('Tab')
        expect(await page.evaluate(() => document.querySelector('#one').contains(document.activeElement)), 'Tab goes round the layer that is left').toBe(true)
        await page.keyboard.press('Escape')
        await expect(page.locator('#one')).toHaveCount(0)
        await expect.poll(() => active(page), 'after the last Escape').toBe('open-both')
        expect(await page.evaluate(() => document.querySelector('main').closest('[inert]') !== null)).toBe(false)
      } finally {
        await browser.close()
      }
    })
  }

  for (const [width, themeId] of [[390, 'defaults'], [1440, 'grill']]) {
    test(`the alert over the side cart is seen and answers; closed, the cart and the focus are back · ${width} · ${themeId} · ${name}`, async () => {
      const browser = await launch(name)
      try {
        const page = await mount(browser, 'cart', { width, themeId })
        await page.locator('#open-cart').click()
        await expect(page.locator('#quantity')).toBeVisible()
        await page.locator('#quantity').click()
        const accept = page.getByRole('button', { name: 'Accept' })
        await expect(accept).toBeVisible()
        // the sheet (20601) opened first, the alert (20002) after: the alert is the one in front
        const sheet = page.locator('[data-slot=sheet-content]').locator('xpath=ancestor::*[@data-base-ui-portal][1]')
        const seen = await seenOnTop(page, accept, sheet)
        expect(seen.hit, 'the alert control is what a point on it reaches').toBe(true)
        expect(seen.painted, 'and what is painted there').toEqual(seen.alone)
        await accept.click()
        await expect(accept).toHaveCount(0)
        await expect.poll(() => page.evaluate(() => document.querySelector('[data-slot=sheet-content]').contains(document.activeElement)), 'the focus is back in the cart').toBe(true)
        expect(await page.evaluate(() => document.querySelector('[data-slot=sheet-content]').closest('[inert]') !== null)).toBe(false)
        await page.locator('#checkout').click()
        expect(await active(page)).not.toBe('BODY')
      } finally {
        await browser.close()
      }
    })
  }

  test(`a sheet nested in a dialog stays over it, and each Escape goes back one step · ${name}`, async () => {
    const browser = await launch(name)
    try {
      const page = await mount(browser, 'nested')
      await page.locator('#open-dialog').click()
      await page.locator('#open-sheet').click()
      const action = page.locator('#sheet-action')
      await expect(action).toBeVisible()
      // the sheet's portal is inside the dialog's: its own green is what must be painted
      const seen = await seenOnTop(page, action, page.locator('#before'))
      expect(seen.hit).toBe(true)
      expect(seen.painted).toEqual([0, 255, 0, 255])
      await page.keyboard.press('Escape')
      await expect(action).toHaveCount(0)
      await expect.poll(() => active(page), 'the sheet closed: back to its trigger in the dialog').toBe('open-sheet')
      await page.keyboard.press('Escape')
      await expect(page.locator('#dialog')).toHaveCount(0)
      await expect.poll(() => active(page), 'the dialog closed: back to its trigger').toBe('open-dialog')
    } finally {
      await browser.close()
    }
  })
}
