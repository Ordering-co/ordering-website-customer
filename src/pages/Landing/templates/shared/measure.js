// The width of a block of text, in characters. `ch` is the width of a "0" in the font that draws the text, so a block sized in
// it is another width when the theme's web font replaces the fallback the server's markup is painted in, and its lines break
// somewhere else (a jump of everything under it). An em is the text's own size, the same with either font: `measure(n)` is n
// characters of the default theme's body font (1ch = 0.58em there), `measure(n, HEADING_EM_PER_CH)` of its heading font (0.66em).
export const EM_PER_CH = 0.58
export const HEADING_EM_PER_CH = 0.66

export const measure = (chars, emPerCh = EM_PER_CH) => `${Math.round(chars * emPerCh * 100) / 100}em`
