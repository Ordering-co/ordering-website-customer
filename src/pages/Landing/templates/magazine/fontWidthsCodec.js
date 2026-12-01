// How fontWidths.js stores a width (see fontWidths.measure.mjs): one character, its code less 32 times UNIT em.
export const UNIT = 1 / 64

// The characters measured: ASCII, and the signs a name or hours use outside it. A letter with an accent is its base letter.
export const CHARSET = Array.from({ length: 95 }, (_, index) => String.fromCharCode(32 + index)).join('') + '–—‘’“”…·•€£¥×'

// font id → weight → the width of each character of CHARSET, decoded once
const decoded = new Map()
const widthsOf = (code) => {
  if (!decoded.has(code)) decoded.set(code, new Map(Array.from(CHARSET, (char, index) => [char, (code.charCodeAt(index) - 32) * UNIT])))
  return decoded.get(code)
}

/**
 * The widths (em) of a font at a weight, as a Map from character to width: the nearest weight the table has (on a tie
 * the heavier from 600, the lighter below, as the engine's snapWeight). Null for a font the table does not have.
 * @param {object} table FONT_WIDTHS
 */
export const fontWidths = (table, id, weight) => {
  const weights = table?.[id]
  if (!weights) return null
  const wanted = Number(weight)
  const available = Object.keys(weights).map(Number)
  const nearest = Number.isFinite(wanted)
    ? available.reduce((best, candidate) => {
      const distance = Math.abs(candidate - wanted) - Math.abs(best - wanted)
      if (distance !== 0) return distance < 0 ? candidate : best
      return wanted >= 600 ? Math.max(best, candidate) : Math.min(best, candidate)
    })
    : 400
  return widthsOf(weights[nearest] ?? weights[available[0]])
}
