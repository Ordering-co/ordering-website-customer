import { expect } from '@playwright/test'

// the geometry of controls that share a row, measured in a real Chromium (viewport boxes, so a transform
// or a scrolled ancestor does not fool it). A spec passes the controls as `{ name: locator }`, all in one page.
//
//   await expectRowAligned({ field, button }, { what: 'hero 1440' })   // same top, same bottom, same height
//   await expectNoOverlap({ field, button }, { what: 'hero 1440' })    // no two boxes cover each other
//
// `tolerance` is in px (default 1: sub-pixel rounding of a fractional layout, not a visible difference).

const measure = async (controls, what) => {
  const entries = Object.entries(controls)
  expect(entries.length, `${what}: a row has two controls or more`).toBeGreaterThanOrEqual(2)
  return Promise.all(entries.map(async ([name, locator]) => {
    const box = await locator.boundingBox()
    expect(box, `${what}: "${name}" is drawn`).not.toBeNull()
    return { name, ...box, bottom: box.y + box.height, right: box.x + box.width }
  }))
}

const table = (boxes) => boxes.map((box) => `${box.name} y ${box.y.toFixed(1)}..${box.bottom.toFixed(1)} (h ${box.height.toFixed(1)})`).join(', ')

/** The controls of one row start at the same line, end at the same line and are as tall as each other. */
export const expectRowAligned = async (controls, { tolerance = 1, what = 'row' } = {}) => {
  const boxes = await measure(controls, what)
  const [first, ...rest] = boxes
  for (const box of rest) {
    const where = `${what}: "${first.name}" and "${box.name}" (${table(boxes)})`
    expect(Math.abs(box.y - first.y), `${where} start at the same line`).toBeLessThanOrEqual(tolerance)
    expect(Math.abs(box.bottom - first.bottom), `${where} end at the same line`).toBeLessThanOrEqual(tolerance)
    expect(Math.abs(box.height - first.height), `${where} are the same height`).toBeLessThanOrEqual(tolerance)
  }
  return boxes
}

/** No two controls cover each other by more than `tolerance` px in both directions. */
export const expectNoOverlap = async (controls, { tolerance = 1, what = 'row' } = {}) => {
  const boxes = await measure(controls, what)
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const [a, b] = [boxes[i], boxes[j]]
      const across = Math.min(a.right, b.right) - Math.max(a.x, b.x)
      const down = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y)
      expect(across > tolerance && down > tolerance, `${what}: "${a.name}" and "${b.name}" overlap by ${across.toFixed(1)} x ${down.toFixed(1)} px`).toBe(false)
    }
  }
  return boxes
}
