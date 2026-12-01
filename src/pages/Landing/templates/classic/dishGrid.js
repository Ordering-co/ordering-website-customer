// The grid of the featured dishes, always whole: no cell is left empty, whatever number of dishes the store has (1 to 8).
//
// The items, in order, are the lead dish, the other dishes (one cell each) and the card to the whole menu. The lead is
// as large as the room allows: two columns by two rows (`big`), or one cell. The card takes the cells that are left
// from where the dishes end to the end of its row (all the row when the dishes fill the one before: a band across
// the grid), so the last row is full. Two rows of lead beside too few dishes would leave the cells under them empty:
// then the lead is one cell. A phone's grid has the lead across the whole width instead (`full`).

// where the next item goes: the first cell in row order where it fits, with every cell it covers free
const place = (rows, cols, at, width, height) => {
  let { row, col } = at
  for (;;) {
    if (col + width > cols) {
      row += 1
      col = 0
    } else if (Array.from({ length: height }, (_, i) => i).every((i) => (rows[row + i] || []).slice(col, col + width).every((used) => !used))) {
      for (let i = 0; i < height; i++) {
        rows[row + i] = rows[row + i] || Array(cols).fill(false)
        rows[row + i].fill(true, col, col + width)
      }
      return { row, col: col + width }
    } else col += 1
  }
}

// the free cells from `at` to the end of its row, stopping at one that is taken
const roomLeft = (rows, cols, at) => {
  let { row, col } = at
  for (;;) {
    if (col >= cols) return roomLeft(rows, cols, { row: row + 1, col: 0 })
    if (!(rows[row] || [])[col]) break
    col += 1
  }
  let room = 0
  while (col + room < cols && !(rows[row] || [])[col + room]) room += 1
  return room
}

const holes = (rows, cols) => rows.some((row) => Array.from({ length: cols }, (_, col) => !(row || [])[col]).some(Boolean))

const arrange = (dishes, cols, leadWidth, leadHeight) => {
  const rows = []
  let at = place(rows, cols, { row: 0, col: 0 }, leadWidth, leadHeight)
  for (let i = 1; i < dishes; i++) at = place(rows, cols, at, 1, 1)
  const tile = roomLeft(rows, cols, at)
  place(rows, cols, at, tile, 1)
  return { rows, tile }
}

/**
 * @param {number} dishes how many dishes (the lead included)
 * @param {number} cols the grid's columns
 * @param {{ full?: boolean }} [options] `full`: the lead takes the whole row (a phone), one row high
 * @returns {{ big: boolean, tile: number }} whether the lead is two by two, and how many columns the card of the menu spans
 */
export const featuredGrid = (dishes, cols, { full = false } = {}) => {
  if (full) return { big: false, tile: arrange(dishes, cols, cols, 1).tile }
  if (cols >= 3) {
    const { rows, tile } = arrange(dishes, cols, 2, 2)
    if (!holes(rows, cols)) return { big: true, tile }
  }
  return { big: false, tile: arrange(dishes, cols, 1, 1).tile }
}

// the columns of each width: a wide screen, a tablet, a phone
export const FEATURED_COLUMNS = { wide: 4, tablet: 3, phone: 2 }

/** The grid for each width. */
export const featuredLayouts = (dishes) => ({
  wide: featuredGrid(dishes, FEATURED_COLUMNS.wide),
  tablet: featuredGrid(dishes, FEATURED_COLUMNS.tablet),
  phone: featuredGrid(dishes, FEATURED_COLUMNS.phone, { full: true })
})
