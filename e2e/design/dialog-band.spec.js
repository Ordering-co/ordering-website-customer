import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// implementation notes and the close (and a bottom sheet's handle) own the top of the popup. Whatever the
// body has scrolled to, no field or option is painted or hit-tested under them, and the controls just below
// the band answer at their centre. Real pieces, three themes, the viewports of the issues.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/dialog-band.fixture.jsx')
})

const open = async (browser, viewport, themeId, kind, hideClose = false) => {
  const ctx = await browser.newContext({ viewport, hasTouch: true, isMobile: viewport.width < 600, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, k, h]) => window.mountScene(id, k, h), [themeId, kind, hideClose])
  await page.locator(hideClose ? '[data-slot=sheet-content]' : '[data-slot=dialog-close-button]').waitFor()
  await page.waitForTimeout(100)
  return { page, ctx }
}

// At each scroll position: what answers in the band (under the close, and across the handle), and what at the
// centre of every control that is whole below it.
const sweep = (page, controls) => page.evaluate(async (selector) => {
  const popup = document.querySelector('[data-slot=dialog-content],[data-slot=sheet-content]')
  const scroller = [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto')
  const close = popup.querySelector('[data-slot=dialog-close-button]')
  const pop = popup.getBoundingClientRect()
  const out = { band: [], below: [], close: null }
  const zone = parseFloat(getComputedStyle(scroller).scrollPaddingTop)
  for (let top = 0; top <= scroller.scrollHeight - scroller.clientHeight; top += 9) {
    scroller.scrollTop = top
    // the scroll event and the state it sets land a frame later
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const bandBottom = pop.top + zone
    const cb = close.getBoundingClientRect()
    // every point of the band, across the popup (the close's own box included)
    // at rest the title shares the band with the close (the header reserves its room): only a scrolled body is clipped
    for (let y = top > 0 ? pop.top + 2 : bandBottom; y < bandBottom - 1; y += 6) {
      for (let x = pop.left + 4; x < pop.right - 4; x += 12) {
        const hit = document.elementFromPoint(x, y)
        if (hit && scroller.contains(hit) && hit !== scroller) out.band.push({ top, x, y, hit: hit.tagName + (hit.id ? '#' + hit.id : '') })
      }
    }
    for (const el of scroller.querySelectorAll(selector)) {
      const r = el.getBoundingClientRect()
      if (r.top >= bandBottom + 1 && r.bottom <= pop.bottom - 1) {
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        if (!(hit === el || el.contains(hit) || (hit && hit.contains(el)))) out.below.push({ top, el: el.id || el.dataset.row, hit: hit && hit.tagName })
      }
    }
    const hitClose = document.elementFromPoint(cb.left + cb.width / 2, cb.top + cb.height / 2)
    if (!close.contains(hitClose)) out.close = { top, hit: hitClose && hitClose.tagName }
    if (cb.top < pop.top || cb.right > innerWidth || cb.bottom > innerHeight) out.close = { top, box: [cb.top, cb.right, cb.bottom] }
  }
  out.zone = zone
  return out
}, controls)

const CASES = [
  ['dialog', 382, 330], ['dialog', 360, 400], ['dialog', 390, 844], ['dialog', 1440, 900],
  ['sheet', 390, 844], ['sheet', 320, 650]
]
for (const themeId of ['defaults', 'grill']) {
  for (const [kind, width, height] of CASES) {
    test(`${themeId}: ${kind} ${width} × ${height}: nothing under the close, the controls below answer`, async ({ browser }) => {
      const { page, ctx } = await open(browser, { width, height }, themeId, kind)
      const result = await sweep(page, kind === 'sheet' ? '[data-row]' : 'input')
      expect(result.zone, 'the band the close owns').toBeGreaterThan(40)
      expect(result.band.slice(0, 3), 'what answers in the band').toEqual([])
      expect(result.below.slice(0, 3), 'the controls below the band').toEqual([])
      expect(result.close, 'the close at its centre').toBeNull()
      await ctx.close()
    })
  }
}

test('the close ends the layer it belongs to, and a field below the band takes focus', async ({ browser }) => {
  const { page, ctx } = await open(browser, { width: 382, height: 330 }, 'defaults', 'dialog')
  await page.evaluate(() => { document.querySelector('[data-slot=dialog-content]').children[1].scrollTop = 200 })
  const box = await page.locator('#f5').boundingBox()
  const zoneEdge = await page.evaluate(() => document.querySelector('[data-slot=dialog-content]').getBoundingClientRect().top + parseFloat(getComputedStyle(document.querySelector('[data-slot=dialog-content]').children[1]).scrollPaddingTop))
  if (box.y > zoneEdge) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    expect(await page.evaluate(() => document.activeElement.id)).toBe('f5')
  }
  await page.locator('[data-slot=dialog-close-button]').click()
  await expect(page.locator('[data-slot=dialog-content]')).toHaveCount(0)
  await ctx.close()
})

test('the close has a touch area of at least 44 × 44', async ({ browser }) => {
  for (const [width, height] of [[390, 844], [1440, 900]]) {
    const { page, ctx } = await open(browser, { width, height }, 'defaults', 'dialog')
    const area = await page.evaluate(() => {
      const el = document.querySelector('[data-slot=dialog-close-button]')
      const box = el.getBoundingClientRect()
      const after = getComputedStyle(el, '::after')
      const grow = (side) => Math.max(0, -parseFloat(after[side]) || 0)
      // a hit just outside the box, inside the pseudo-element's reach, still belongs to the close
      const reach = (dx, dy) => el.contains(document.elementFromPoint(box.left + box.width / 2 + dx, box.top + box.height / 2 + dy))
      return { w: box.width, h: box.height, grow: [grow('top'), grow('bottom')], r22: reach(21, 0) && reach(0, 21) && reach(-21, 0) && reach(0, -21) }
    })
    expect(area.r22 || (area.w >= 44 && area.h >= 44), JSON.stringify(area)).toBe(true)
    await ctx.close()
  }
})

test('at rest, the sheet\'s first content starts below the handle\'s grab zone, and a row there takes the tap', async ({ browser }) => {
  for (const [width, height] of [[390, 844], [320, 650]]) {
    const { page, ctx } = await open(browser, { width, height }, 'defaults', 'sheet')
    const info = await page.evaluate(() => {
      const handle = document.querySelector('[data-slot=sheet-handle]')
      const scroller = document.querySelector('[data-slot=sheet-content]').querySelector('[data-row]').parentElement
      const grab = getComputedStyle(handle, '::after')
      const first = scroller.firstElementChild.getBoundingClientRect()
      const popTop = document.querySelector('[data-slot=sheet-content]').getBoundingClientRect().top
      return { grabMin: parseFloat(grab.minHeight), firstTop: first.top - popTop }
    })
    expect(info.firstTop, JSON.stringify(info)).toBeGreaterThanOrEqual(info.grabMin)
    // scroll a row to the handle's height: its centre is the row's, not the handle's (implementation notes's case)
    const hit = await page.evaluate(async () => {
      const row = document.querySelector('[data-row="6"]')
      const scroller = row.parentElement
      const pop = document.querySelector('[data-slot=sheet-content]').getBoundingClientRect()
      scroller.scrollTop += row.getBoundingClientRect().top - (pop.top + 22)
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const r = row.getBoundingClientRect()
      const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      return { handle: !!el.closest('[data-slot=sheet-handle]'), row: el === row, top: r.top - pop.top }
    })
    expect(hit.handle, JSON.stringify(hit)).toBe(false)
    await ctx.close()
  }
})

// implementation notes (review of wave 1): a sheet with no X (`hideCloseDefault`) keeps the handle's band too. The clip and the
// scroll-padding used to read a variable that only exists with an X, so the handle took the tap on a scrolled option.
for (const themeId of ['defaults', 'grill']) {
  for (const [width, height] of [[390, 844], [360, 640], [412, 800]]) {
    test(`${themeId}: a sheet with no X ${width} × ${height}: the handle's band is kept clear of the options and the rest answer`, async ({ browser }) => {
      const { page, ctx } = await open(browser, { width, height }, themeId, 'sheet', true)
      const result = await page.evaluate(async () => {
        const popup = document.querySelector('[data-slot=sheet-content]')
        const scroller = popup.querySelector('[data-row]').parentElement
        const pop = popup.getBoundingClientRect()
        const target = parseFloat(getComputedStyle(popup).getPropertyValue('--sheet-handle-target'))
        const out = { target, zone: parseFloat(getComputedStyle(scroller).scrollPaddingTop), clip: null, band: [], below: [], close: !!popup.querySelector('[data-slot=dialog-close-button]'), selected: null }
        for (let top = 1; top <= scroller.scrollHeight - scroller.clientHeight; top += 9) {
          scroller.scrollTop = top
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          out.clip = getComputedStyle(scroller).clipPath
          for (let y = pop.top + 1; y < pop.top + out.zone - 1; y += 6) {
            for (let x = pop.left + 4; x < pop.right - 4; x += 12) {
              const hit = document.elementFromPoint(x, y)
              if (hit && scroller.contains(hit) && hit !== scroller) out.band.push({ top, x, y, hit: hit.dataset.row })
            }
          }
          for (const el of scroller.querySelectorAll('[data-row]')) {
            const r = el.getBoundingClientRect()
            if (r.top >= pop.top + out.zone + 1 && r.bottom <= pop.bottom - 1 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) !== el) out.below.push({ top, row: el.dataset.row })
          }
        }
        // a row that is whole just under the band takes the tap
        scroller.scrollTop = 200
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const row = [...scroller.querySelectorAll('[data-row]')].find((el) => el.getBoundingClientRect().top > pop.top + out.zone + 2)
        const r = row.getBoundingClientRect()
        out.row = { row: row.dataset.row, x: r.left + r.width / 2, y: r.top + r.height / 2 }
        return out
      })
      expect(result.close, 'no X on this sheet').toBe(false)
      expect(result.target, 'the handle\'s grab zone').toBe(44)
      expect(result.zone, 'the scroll-padding is the handle\'s zone').toBe(44)
      expect(result.clip, 'the scrolled body is clipped under the handle').toContain('44px')
      expect(result.band.slice(0, 3), 'what answers across the handle').toEqual([])
      expect(result.below.slice(0, 3), 'the options below the band').toEqual([])
      await page.mouse.click(result.row.x, result.row.y)
      expect(await page.locator(`[data-row="${result.row.row}"]`).getAttribute('aria-checked'), 'the option under the band edge is chosen by a tap').toBe('true')
      await ctx.close()
    })
  }
}

// The band the close and the handle own is the popup's surface once the body scrolls: its lower edge is the theme's
// divider line, drawn at the band's measure, across the popup, and only while scrolled (what goes by ends at a line).
for (const [kind, width, height] of [['dialog', 382, 330], ['sheet', 360, 640], ['sheet', 382, 640], ['sheet', 390, 844], ['sheet', 412, 800]]) {
  test(`the band's lower edge is drawn only while scrolled: ${kind} ${width} × ${height}`, async ({ browser }) => {
    const { page, ctx } = await open(browser, { width, height }, 'defaults', kind)
    const at = (top) => page.evaluate(async (to) => {
      const popup = document.querySelector('[data-slot=dialog-content],[data-slot=sheet-content]')
      const scroller = [...popup.children].find((el) => getComputedStyle(el).overflowY === 'auto')
      scroller.scrollTop = to
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const el = popup.querySelector('[data-slot=band-edge]')
      const style = getComputedStyle(el)
      const pop = popup.getBoundingClientRect()
      const box = el.getBoundingClientRect()
      return { display: style.display, line: style.borderTopWidth, y: box.top - pop.top, sides: [box.left - pop.left, pop.right - box.right], zone: parseFloat(getComputedStyle(scroller).scrollPaddingTop) }
    }, top)
    expect((await at(0)).display, 'at rest the edge is not drawn').toBe('none')
    const scrolled = await at(40)
    expect(scrolled.display, 'scrolled, the edge is drawn').toBe('block')
    expect(scrolled.line, 'with the theme\'s divider').not.toBe('0px')
    expect(scrolled.y, 'at the band\'s lower edge').toBeCloseTo(scrolled.zone, 0)
    expect(scrolled.sides, 'across the popup').toEqual([0, 0])
    expect((await at(0)).display, 'back at the top, it is not drawn').toBe('none')
    await ctx.close()
  })
}
