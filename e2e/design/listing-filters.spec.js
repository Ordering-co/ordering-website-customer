import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes M1: Tab and Shift+Tab through the filter row of the listing show each chip whole, with its ring and
// room for the arrows, in a real Chromium (the scroll and the arrows' layout are what jsdom cannot say).
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/listing-filters.fixture.jsx') })

const LABELS = ['Price', 'Delivery fee', 'Max delivery time', 'Max distance']

// what the focused chip's ring and the arrows leave of the row: the chip, the ring and the arrows' room must fit
const probe = (page, label) => page.getByTestId(label).evaluate((chip) => {
  let row = chip.parentElement
  while (getComputedStyle(row).overflowX !== 'auto') row = row.parentElement
  const bounds = row.getBoundingClientRect()
  const box = chip.getBoundingClientRect()
  const ring = Number.parseFloat(getComputedStyle(chip).outlineWidth) || 0
  const arrows = [...row.querySelectorAll('.left-autoscroll, .right-autoscroll')].filter((arrow) => arrow.offsetParent).map((arrow) => arrow.getBoundingClientRect())
  const hit = (x, y) => chip.contains(document.elementFromPoint(x, y))
  const points = [0.1, 0.5, 0.9].flatMap((fx) => [0.1, 0.5, 0.9].map((fy) => hit(box.left + box.width * fx, box.top + box.height * fy)))
  return { left: box.left, right: box.right, bounds: { left: bounds.left, right: bounds.right }, ring, arrows: arrows.map((a) => ({ left: a.left, right: a.right })), hits: points.filter(Boolean).length, focused: document.activeElement === chip, scroll: [row.scrollLeft, row.scrollWidth, row.clientWidth] }
})

// the arrows are buttons of the row, in the tab order: a press that lands on one goes on to the chip
const press = async (page, key, label) => {
  for (let step = 0; step < 3; step++) {
    await page.keyboard.press(key)
    if (await page.getByTestId(label).evaluate((chip) => document.activeElement === chip)) return
  }
}

const assertWhole = async (page, label) => {
  // (the row settles over a few frames: the arrows appear with the scroll)
  await page.evaluate(() => new Promise((resolve) => { let frames = 6; const tick = () => (--frames ? requestAnimationFrame(tick) : resolve()); requestAnimationFrame(tick) }))
  await expect.poll(async () => {
    const m = await probe(page, label)
    const whole = m.hits === 9 && m.left >= m.bounds.left && m.right <= m.bounds.right && m.arrows.every((a) => !(m.left < a.right && m.right > a.left))
    return whole ? 'whole' : `${label} ${JSON.stringify(m)}`
  }, { timeout: 3000 }).toBe('whole')
  const m = await probe(page, label)
  expect(m.focused, `${label} has the focus`).toBe(true)
  expect(m.hits, `${label}: its nine points respond`).toBe(9)
  expect(m.left, `${label} inside the row (start)`).toBeGreaterThanOrEqual(m.bounds.left)
  expect(m.right, `${label} inside the row (end)`).toBeLessThanOrEqual(m.bounds.right)
  for (const arrow of m.arrows) {
    const overlaps = m.left < arrow.right && m.right > arrow.left
    expect(overlaps, `${label} is not under an arrow`).toBe(false)
  }
}

for (const themeId of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    for (const [width, height] of [[390, 650], [1440, 900]]) {
      test(`M1: each filter shows whole on Tab and Shift+Tab · ${themeId} ${rtl ? 'RTL' : 'LTR'} ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.setContent('<html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate((opts) => window.mountFilters(opts), { themeId, rtl })
        await page.getByTestId('search').focus()
        // forward from the search... the chips come first in the DOM: start before the row
        await page.getByTestId('search').evaluate((input) => { input.parentElement.insertAdjacentHTML('afterbegin', '<input data-testid="before" aria-label="Before">') })
        await page.getByTestId('before').focus()
        for (const label of LABELS) {
          await press(page, 'Tab', label)
          await assertWhole(page, label)
        }
        for (const label of [...LABELS].reverse().slice(1)) {
          await press(page, 'Shift+Tab', label)
          await assertWhole(page, label)
        }
        // and from the end, backwards from the search
        await page.getByTestId('search').focus()
        await press(page, 'Shift+Tab', LABELS.at(-1))
        await assertWhole(page, LABELS.at(-1))
      })
    }
  }
}
