import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// implementation notes / implementation notes in a real Chromium, with the real OrderContextUI and AddressOrderType:
// - the order type selector offers exactly the types of `order_types_allowed` (catering included; seat delivery,
//   6, stays hidden), also inside the groups' dropdowns;
// - the moment control follows the one preorder rule: catering (7 and 8) always, any other type the setting.
// Under 1024px the bar is docked under the header; from 1024px the header's row has those controls and the docked
// bar renders nothing, so at 1440px the same bar is the one the header chip opens (isSheet).
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/order-types-moment.fixture.jsx') })

const SHOTS = process.env.DESIGN_SHOT_DIR
const NAMES = { 1: 'Delivery', 2: 'Pickup', 3: 'Eat in', 6: 'Seat delivery', 7: 'Catering Delivery', 8: 'Catering Pickup' }
const MOMENT = '[data-doc-control=order-moment-open]'

const mount = async (page, width, options) => {
  await page.setViewportSize({ width, height: 900 })
  await page.setContent('<html><head><meta name="viewport" content="width=device-width"></head><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate((opts) => window.mountOrderTypesMoment(opts), { surface: width >= 1024 ? 'sheet' : 'docked', ...options })
  await expect(page.locator('[data-doc-section=header-order-types]')).toBeVisible()
}

// What the bar sizes: it never scrolls the page sideways, stays in the view and no label of it is cut
const layout = (page) => page.evaluate(() => {
  const view = document.documentElement.clientWidth
  const capsule = document.querySelector('[aria-label="Your order"]').getBoundingClientRect()
  const labels = [...document.querySelectorAll('#bar-root [data-slot=radio] span, #bar-root [data-slot=select-trigger] span, #bar-root [data-doc-control=order-moment-open] span')]
  return {
    doc: document.documentElement.scrollWidth,
    view,
    capsuleLeft: capsule.left,
    capsuleRight: capsule.right,
    cut: labels.filter((label) => label.children.length === 0 && label.textContent.trim() && label.scrollWidth > label.clientWidth).map((label) => label.textContent)
  }
})
const expectFits = async (page, what) => {
  const m = await layout(page)
  expect(m.doc, `${what}: the page does not scroll sideways`).toBeLessThanOrEqual(m.view)
  expect(m.capsuleLeft, `${what}: the capsule starts in the view`).toBeGreaterThanOrEqual(0)
  expect(m.capsuleRight, `${what}: the capsule ends in the view`).toBeLessThanOrEqual(m.view)
  expect(m.cut, `${what}: no label is cut`).toEqual([])
}

// The types the selector offers: the single radios and the options of each group's dropdown, which it opens one by one
const offeredTypes = async (page, width) => {
  const bar = page.locator('#bar-root')
  const names = []
  for (const radio of await bar.locator('[data-slot=radio]').all()) names.push((await radio.getAttribute('title')) || (await radio.innerText()).trim())
  for (const trigger of await bar.locator('[data-slot=select-trigger]').all()) {
    await trigger.click()
    const listbox = page.getByRole('listbox')
    await expect(listbox).toBeVisible()
    // the option's name is the first line of its text block (a description is the second)
    names.push(...await listbox.evaluate((box) => [...box.querySelectorAll('[role=option]')].map((option) => {
      const description = option.querySelector('[data-slot=select-item-description]')
      return (description ? description.parentElement.firstElementChild : option).textContent.trim()
    })))
    // the options fit the view and none is cut
    const popup = await page.evaluate(() => {
      const view = document.documentElement.clientWidth
      const box = document.querySelector('[role=listbox]').getBoundingClientRect()
      const cut = [...document.querySelectorAll('[role=listbox] [role=option] *')].filter((el) => el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth).map((el) => el.textContent)
      return { left: box.left, right: box.right, view, cut, doc: document.documentElement.scrollWidth }
    })
    expect(popup.left, `the dropdown starts in the ${width}px view`).toBeGreaterThanOrEqual(0)
    expect(popup.right, `the dropdown ends in the ${width}px view`).toBeLessThanOrEqual(popup.view)
    expect(popup.cut, 'no option is cut').toEqual([])
    if (SHOTS && width === 390) await page.screenshot({ path: `${SHOTS}/types-open-${width}-${names.length}.png` })
    await page.keyboard.press('Escape')
    await expect(listbox).toHaveCount(0)
  }
  return names
}

const TYPE_CASES = [
  { allowed: '1|2|7|8', expected: ['Delivery', 'Pickup', 'Catering Delivery', 'Catering Pickup'] },
  { allowed: '1|2|3|6|7|8', expected: ['Delivery', 'Pickup', 'Eat in', 'Catering Delivery', 'Catering Pickup'] },
  { allowed: '2', expected: ['Pickup'] }
]

for (const themeId of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    for (const { allowed, expected } of TYPE_CASES) {
      test(`1688: order_types_allowed '${allowed}' offers ${expected.join(', ')} · ${themeId} ${width}px`, async ({ page }) => {
        await mount(page, width, { themeId, types: allowed, orderType: allowed === '2' ? 2 : 1 })
        const section = page.locator('[data-doc-section=header-order-types]')
        if (allowed === '2') {
          // one type: a fixed label, nothing to choose
          await expect(section).toContainText('Pickup')
          await expect(page.locator('#bar-root [data-slot=radio], #bar-root [data-slot=select-trigger]')).toHaveCount(0)
          await expect(page.getByRole('radiogroup')).toHaveCount(0)
          await expect(page.locator('#bar-root').getByText('Delivery')).toHaveCount(0)
          const label = await section.evaluate((el) => {
            const span = [...el.querySelectorAll('span')].find((s) => s.textContent.trim() === 'Pickup')
            return { fits: span.scrollWidth <= span.clientWidth, display: getComputedStyle(span).display, hidden: el.querySelector('svg') == null }
          })
          expect(label.fits, 'the fixed label is not cut').toBe(true)
          expect(label.display).not.toBe('none')
          expect(label.hidden, 'the label keeps its icon').toBe(false)
          await expectFits(page, 'one type')
          if (SHOTS) await page.screenshot({ path: `${SHOTS}/types-${allowed.replaceAll('|', '')}-${themeId}-${width}.png` })
          return
        }
        // the groups: delivery (1, 7) and the rest (2, 3, 8), as dropdowns when they have more than one type
        await expect(page.getByRole('radiogroup', { name: 'Order type' })).toBeVisible()
        await expect(page.locator('#bar-root [data-slot=select-trigger]')).toHaveCount(2)
        await expectFits(page, `${allowed} closed`)
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/types-${allowed.replaceAll('|', '')}-${themeId}-${width}.png` })
        const names = await offeredTypes(page, width)
        expect([...names].sort(), `the selector offers ${expected.join(', ')} and nothing else`).toEqual([...expected].sort())
        expect(names, 'seat delivery is never offered').not.toContain(NAMES[6])
        // no other label of the bar is a type the site did not allow
        const text = await page.locator('#bar-root').innerText()
        expect(text).not.toContain(NAMES[6])
      })
    }
  }
}

// type 7 and 8 schedule with the setting off; type 1 follows the setting
const MOMENT_CASES = [
  { type: 7, setting: false, shown: true },
  { type: 8, setting: false, shown: true },
  { type: 1, setting: false, shown: false },
  { type: 1, setting: true, shown: true }
]

for (const themeId of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    for (const { type, setting, shown } of MOMENT_CASES) {
      test(`1690: type ${type}, preorder_status_enabled ${setting ? 'on' : 'off'} ${shown ? 'shows' : 'hides'} the moment · ${themeId} ${width}px`, async ({ page }) => {
        await mount(page, width, { themeId, types: '1|2|7|8', moment: setting, orderType: type })
        const moment = page.locator(MOMENT)
        // the selected type is what the trigger shows (a catering type in its group)
        await expect(page.locator('#bar-root [data-slot=select-trigger]').first()).toContainText(type === 7 ? 'Catering Delivery' : 'Delivery')
        if (type === 8) await expect(page.locator('#bar-root [data-slot=select-trigger]').nth(1)).toContainText('Catering Pickup')
        if (!shown) {
          await expect(moment).toHaveCount(0)
          await expect(page.getByRole('button', { name: /ASAP/ })).toHaveCount(0)
          // the bar keeps its order types and has no empty hole
          await expect(page.locator('#bar-root [data-slot=select-trigger]')).toHaveCount(2)
          await expectFits(page, 'no moment')
        } else {
          await expect(moment).toHaveCount(1)
          await expect(moment).toBeVisible()
          await expect(page.getByRole('button', { name: /ASAP/ })).toBeVisible()
          await expect(moment).toHaveAttribute('aria-haspopup', 'dialog')
          const m = await moment.evaluate((el) => {
            const box = el.getBoundingClientRect()
            const style = getComputedStyle(el)
            const view = document.documentElement.clientWidth
            const label = el.querySelector('span')
            return {
              display: style.display,
              visibility: style.visibility,
              width: box.width,
              height: box.height,
              inView: box.left >= 0 && box.right <= view,
              clock: el.querySelector('svg') != null,
              chevron: el.querySelectorAll('svg').length >= 2,
              labelFits: label.scrollWidth <= label.clientWidth,
              label: label.textContent
            }
          })
          expect(m.display).not.toBe('none')
          expect(m.visibility).toBe('visible')
          expect(m.width).toBeGreaterThan(24)
          expect(m.height).toBeGreaterThan(20)
          expect(m.inView, 'the moment is inside the view').toBe(true)
          expect(m.clock, 'the moment keeps its clock').toBe(true)
          expect(m.chevron, 'and its chevron').toBe(true)
          expect(m.label).toBe('ASAP')
          expect(m.labelFits, 'ASAP is not cut').toBe(true)
          await expectFits(page, 'moment')
        }
        if (SHOTS) await page.screenshot({ path: `${SHOTS}/moment-t${type}-${setting ? 'on' : 'off'}-${themeId}-${width}.png` })
      })
    }
  }
}
