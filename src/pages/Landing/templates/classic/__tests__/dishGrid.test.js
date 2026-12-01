import { describe, expect, it } from 'vitest'
import { FEATURED_COLUMNS, featuredGrid, featuredLayouts } from '../dishGrid'

// An independent count of the grid: the cells the items cover against the cells of the rows they fill. The lead is
// `big` (2 × 2), one cell, or across a phone's width; the card takes `tile` cells of the last row.
const cellsCovered = (dishes, { big, tile }, { full = false, cols }) => (full ? cols : big ? 4 : 1) + (dishes - 1) + tile

describe('featuredGrid', () => {
  it('eight dishes on four columns: the lead two by two and the card one cell (the design\'s grid)', () => {
    expect(featuredGrid(8, 4)).toEqual({ big: true, tile: 1 })
  })

  it.each([1, 2, 3, 4, 5, 6, 7, 8])('%i dishes leave no empty cell on a wide screen, a tablet and a phone', (dishes) => {
    const layouts = featuredLayouts(dishes)
    for (const [width, cols] of Object.entries(FEATURED_COLUMNS)) {
      const layout = layouts[width]
      expect(layout.tile, `${width}: the card takes at least a cell`).toBeGreaterThanOrEqual(1)
      expect(layout.tile, `${width}: and at most a row`).toBeLessThanOrEqual(cols)
      // the cells covered fill whole rows
      expect(cellsCovered(dishes, layout, { full: width === 'phone', cols }) % cols, `${dishes} dishes on ${width}`).toBe(0)
      // a lead of two rows needs the dishes beside it to fill them (and a phone's lead is never two rows)
      if (layout.big) expect(width).not.toBe('phone')
    }
  })

  it('a lone dish is not drawn two by two (the cells under it would be empty)', () => {
    expect(featuredGrid(1, 4).big).toBe(false)
    expect(featuredGrid(2, 4).big).toBe(false)
  })
})
