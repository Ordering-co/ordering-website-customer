import { menuTiles } from '../editorial/text'

// What the "Mosaic" home reads from the main store's data . Pure: no React, no window.

/** The most squares the menu's mosaic has: one row of four. */
export const MAX_SQUARES = 4

/**
 * The squares of "Explore our menu": the first categories of the menu's grid (the home's order, the biggest first; a category
 * with no photo or that the catering band shows does not enter, as in the editorial's tiles), up to four, each with the photo of
 * its lead dish. There is no fixed grouping (Subs, Pizza…): the project's own categories decide.
 * @param {Array} grid `useCatering().grid`
 */
export const squaresOf = (grid) => menuTiles(grid).slice(0, MAX_SQUARES)
