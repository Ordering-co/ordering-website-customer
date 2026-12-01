import { describe, expect, it } from 'vitest'
import { mosaicLayout } from '../mosaic'

// every cell of a grid has a photo: with a lead (2 × 2) the cells are shown + 3, else shown
const cells = ({ shown, lead }) => shown + (lead ? 3 : 0)

describe('mosaicLayout', () => {
  it('7 photos are one large and six on five columns (the design\'s mosaic), on a phone one across and two rows of three', () => {
    expect(mosaicLayout(7)).toEqual({ shown: 7, cols: 5, lead: true, lone: false, phoneCols: 3, phoneLead: true })
  })

  it('8 photos are two whole rows of four, and on a phone four rows of two', () => {
    expect(mosaicLayout(8)).toEqual({ shown: 8, cols: 4, lead: false, lone: false, phoneCols: 2, phoneLead: false })
  })

  it('no photos: nothing to draw', () => {
    expect(mosaicLayout(0).shown).toBe(0)
  })

  it('one photo is drawn wide on its own, not as a column of the page\'s width', () => {
    expect(mosaicLayout(1)).toEqual({ shown: 1, cols: 1, lead: false, lone: true, phoneCols: 1, phoneLead: true })
  })

  it('11 photos are the layout of 10, five columns', () => {
    expect(mosaicLayout(11)).toMatchObject({ shown: 10, cols: 5 })
  })

  it.each(Array.from({ length: 12 }, (_, index) => index + 1))('%i photos leave no hole, on a wide screen and on a phone', (count) => {
    const layout = mosaicLayout(count)
    expect(layout.shown).toBeGreaterThan(0)
    expect(layout.shown).toBeLessThanOrEqual(count)
    // at most the photos that do not fit are left out (never more than one)
    expect(count - layout.shown).toBeLessThanOrEqual(1)
    // a wide screen: two columns or more, but for the lone photo
    if (count === 1) expect(layout.lone).toBe(true)
    else {
      expect(layout.lone).toBe(false)
      expect(layout.cols).toBeGreaterThanOrEqual(2)
      expect(cells(layout) % layout.cols).toBe(0)
      if (layout.lead) expect(cells(layout) / layout.cols).toBeGreaterThanOrEqual(2)
    }
    // a phone: columns of three or two, and the photo across the width when the rows leave one over
    expect(layout.phoneCols).toBeGreaterThanOrEqual(layout.lone ? 1 : 2)
    expect((layout.shown - (layout.phoneLead ? 1 : 0)) % layout.phoneCols).toBe(0)
  })
})
