import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

// no control of the address form sits on another one. The address field (with its focus ring) kept no space
// from the map under it, and the labels came after a hole unlike the form's rhythm. Every item of the form (the field, the map,
// the unit and the floor, the notes, the labels, the save) is a box of its own, the focus ring of the field included, and
// the space between the field and the map, and between the notes and the labels, is the one between two fields (the
// theme's `components.field.gap`). Left to right and right to left, at 390 and 1440, in three themes (the cafe one puts
// the labels above the fields: the other two keep them as placeholders).
let fixture
test.beforeAll(async () => { fixture = await bundleFixture('e2e/design/address-form-spacing.fixture.jsx') })

const THEMES = [{ themeId: 'defaults' }, { themeId: 'cafe', labelsAbove: true }, { themeId: 'grill' }]
const PROBES = ['address', 'map', 'unit', 'floor', 'notes', 'labels-title', 'labels', 'save']

for (const { themeId, labelsAbove } of THEMES) {
  for (const rtl of [false, true]) {
    for (const width of [390, 1440]) {
      test(`no control of the address form overlaps another · ${themeId} ${rtl ? 'RTL' : 'LTR'} ${width}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 1400 })
        await page.setContent('<html><body></body></html>')
        await page.addStyleTag({ content: fixture.css })
        await page.addScriptTag({ content: fixture.js })
        await page.evaluate((opts) => window.mountAddressForm(opts), { themeId, rtl, labelsAbove })
        const address = page.locator('[data-probe=address]')
        await expect(address).toBeVisible()
        // the keyboard focus on the field: its ring is part of what must not touch the map
        await address.focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        await expect(address).toBeFocused()

        const measured = await page.evaluate((names) => {
          // the item of the form a control belongs to: the child of the fieldset that holds it (its group and margins)
          const item = (el) => { let node = el; while (node.parentElement && node.parentElement.tagName !== 'FIELDSET') node = node.parentElement; return node }
          const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom } }
          const probe = (name) => document.querySelector(`[data-probe=${name}]`)
          const input = probe('address')
          const ring = getComputedStyle(input)
          const reach = parseFloat(ring.outlineWidth) + parseFloat(ring.outlineOffset)
          const field = box(input)
          const items = Object.fromEntries(names.map((name) => [name, box(item(probe(name)))]))
          return {
            items,
            reach,
            outline: ring.outlineStyle,
            ringBox: { left: field.left - reach, right: field.right + reach, top: field.top - reach, bottom: field.bottom + reach }
          }
        }, PROBES)
        expect(measured.outline, 'the field shows its focus ring').not.toBe('none')
        expect(measured.reach, 'the focus ring reaches out of the field').toBeGreaterThan(0)

        const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
        const boxes = { ...measured.items, 'focus ring of the address': measured.ringBox }
        const names = Object.keys(boxes)
        for (let i = 0; i < names.length; i++) {
          for (let j = i + 1; j < names.length; j++) {
            // the ring is inside the item of its own field
            if (names[i] === 'address' && names[j] === 'focus ring of the address') continue
            expect(hit(boxes[names[i]], boxes[names[j]]), `${names[i]} and ${names[j]} do not overlap`).toBe(false)
          }
        }

        // the form's rhythm (the space between two fields) is the space under the address and before the labels
        const { items } = measured
        const rhythm = items.notes.top - Math.max(items.unit.bottom, items.floor.bottom)
        expect(rhythm, 'the space between two fields').toBeGreaterThan(measured.reach)
        // (the map is at least a field's distance from the address, ring included: with the labels above, two groups' margins
        // collapse into one, a map's do not)
        expect(items.map.top - items.address.bottom, 'the space between the address and its map').toBeGreaterThanOrEqual(rhythm - 0.5)
        expect(items['labels-title'].top - items.notes.bottom, 'the space between the notes and the labels').toBeCloseTo(rhythm, 0)
      })
    }
  }
}
