// The photo mosaic of the gallery, always whole: every cell of the grid has a photo.
//
// On a wide screen the grid has `cols` columns (always two or more, but for one photo, which is drawn wide on its
// own). With a `lead`, the first photo takes two columns by two rows and the others the rest, so the cells are
// `shown + 3`, a whole number of rows of at least two; without one, `shown` is a whole number of rows. The layout
// prefers a lead and the most columns it can fill; a count that fits none of them loses photos from the end until one
// fits (11 photos are the layout of 10).
// On a phone the grid has three columns when the photos fill them (or all but one: that one opens the grid across the
// width), else two on the same rule. So a phone, too, has no hole: the number of photos is a whole number of rows, or
// one more, which is the photo across the width.
const LEAD_COLUMNS = [5, 4, 3]
const PLAIN_COLUMNS = [4, 5, 3, 6, 2]
const PHONE_COLUMNS = [3, 2]

const wideLayout = (shown) => {
  const lead = LEAD_COLUMNS.find((cols) => (shown + 3) % cols === 0 && (shown + 3) / cols >= 2)
  if (lead) return { cols: lead, lead: true }
  const plain = PLAIN_COLUMNS.find((cols) => shown % cols === 0)
  return plain ? { cols: plain, lead: false } : null
}

// three columns when `shown` is a whole number of rows of them or one more; else two
const phoneLayout = (shown) => {
  const phoneCols = PHONE_COLUMNS.find((cols) => shown % cols <= 1 && shown >= cols) ?? 1
  return { phoneCols, phoneLead: phoneCols === 1 || shown % phoneCols === 1 }
}

/**
 * @param {number} count photos the store has
 * @returns {{ shown: number, cols: number, lead: boolean, lone: boolean, phoneCols: number, phoneLead: boolean }} how
 *   many of them to draw and the grid's shape; `shown` is 0 for no photos; `lone` is the single photo (drawn wide,
 *   not as a column of the page's width)
 */
export const mosaicLayout = (count) => {
  for (let shown = Math.max(0, Math.floor(count)); shown > 0; shown--) {
    if (shown === 1) return { shown, cols: 1, lead: false, lone: true, phoneCols: 1, phoneLead: true }
    const layout = wideLayout(shown)
    if (layout) return { shown, ...layout, lone: false, ...phoneLayout(shown) }
  }
  return { shown: 0, cols: 1, lead: false, lone: false, phoneCols: 1, phoneLead: false }
}
