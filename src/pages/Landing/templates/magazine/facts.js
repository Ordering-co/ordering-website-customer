import { pickLeadDish } from '../../landingReads'
import { FONT_WIDTHS } from './fontWidths'
import { fontWidths } from './fontWidthsCodec'

// Pure helpers of the magazine design: names split into their Latin and native parts, the fit of a name to its line, the
// four dishes of the cover and the facts the page writes when the store has no text of its own. No React, no window: the
// browser and the Worker's render share them, so both paint the same words and the same sizes.

// ---- names ----------------------------------------------------------------

// Han, kana and hangul; a run also takes the spaces and signs between them ("烏冬 & 面") and the brackets around it,
// ASCII or full-width ("(牛丼)", "（一鍋）")
const SCRIPT = '\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff\\uac00-\\ud7af'
const OPEN = '(（「『【\\[［'
const CLOSE = ')）」』】\\]］'
const NATIVE_RUN = new RegExp(`[${OPEN}]?[${SCRIPT}][${SCRIPT}\\s&·・、，,.\\-–—]*[${CLOSE}]?`, 'g')
const EDGES = new RegExp(`^[\\s${OPEN}${CLOSE}&·・、，,.\\-–—/|]+|[\\s${OPEN}${CLOSE}&·・、，,.\\-–—/|]+$`, 'g')
const LATIN_EDGES = /^[\s\-–—/|·・、，]+|[\s\-–—/|·・、，]+$/g
const EMPTY_BRACKETS = new RegExp(`[${OPEN}]\\s*[${CLOSE}]`, 'g')
const KANA = /[\u3040-\u30ff]/
const HANGUL = /[\uac00-\ud7af]/

/**
 * The language of a text in another script, when it can be told: kana is Japanese, hangul Korean. Han characters alone
 * are Chinese or Japanese, so they take the app's language when it is one of them and nothing otherwise (a wrong
 * `lang` picks the wrong glyphs; none leaves the browser's choice). '' when there is nothing to say.
 * @param {string} text
 * @param {string} [appLanguage] the app's language code
 */
export const nativeLang = (text, appLanguage = '') => {
  const value = String(text || '')
  if (KANA.test(value)) return 'ja'
  if (HANGUL.test(value)) return 'ko'
  if (!new RegExp(`[${SCRIPT}]`).test(value)) return ''
  const language = String(appLanguage).toLowerCase().split(/[-_]/)[0]
  return language === 'zh' || language === 'ja' ? language : ''
}

// names typed in capitals read as a shout in running text: title-case them, keep mixed case as typed
export const titleCase = (text) => {
  const value = String(text || '')
  return /[a-z]/.test(value) ? value : value.toLowerCase().replace(/(^|[\s(/-])(\p{L})/gu, (match, before, letter) => before + letter.toUpperCase())
}

/**
 * A name as the store types it ("DONBURI 丼飯", "Demo Kitchen 一鍋", "Beef Don（牛丼）") as its Latin part and its native
 * one, apart, each without the signs that joined them. A name in one script only is all `latin` (see `isNativeOnly`).
 * @returns {{ latin: string, native: string }}
 */
export const splitNative = (name) => {
  const text = String(name || '').replace(/\s+/g, ' ').trim()
  const runs = text.match(NATIVE_RUN)
  if (!runs) return { latin: text, native: '' }
  const latin = text.replace(NATIVE_RUN, ' ').replace(EMPTY_BRACKETS, '').replace(/\s+/g, ' ').replace(LATIN_EDGES, '')
  const native = runs.map((run) => run.replace(EDGES, '')).filter(Boolean).join(' ')
  return latin ? { latin, native } : { latin: text, native: '' }
}

/** Whether a text has no Latin letters and does have characters of another script: a name that is only native ("丼飯屋"). */
export const isNativeOnly = (text) => !/\p{Script=Latin}/u.test(String(text || '')) && new RegExp(`[${SCRIPT}]`).test(String(text || ''))

/** "Oyakodon (Chicken and Egg Donburi)" → its title and the clause in parentheses; the native part apart. */
export const dishName = (name) => {
  const { latin, native } = splitNative(name)
  const match = /^(.*?)\s*\((.+)\)\s*$/.exec(latin)
  return match && match[1] ? { title: match[1], sub: match[2], native } : { title: latin, sub: '', native }
}

// typographic tidy of the store's own text when it is shown (the data is not changed)
export const tidy = (text) => String(text || '').replace(/\s+/g, ' ').trim()
  .replace(/\s*--\s*/g, ' – ').replace(/\.(?=\p{Lu})/gu, '. ').replace(/\s+([,.])/g, '$1')

/** A description that reads as one: long enough, not a notice ("**Long delivery times…"), ended with a stop. '' otherwise. */
export const usableDescription = (text) => {
  const value = tidy(text)
  if (value.length < 24 || value.startsWith('*')) return ''
  return /[.!?]$/.test(value) ? value : `${value}.`
}

/** The store's "about" as its first sentence (set large) and the paragraphs that follow. */
export const splitAbout = (about) => {
  const paragraphs = String(about || '').split(/\n+/).map(tidy).filter(Boolean)
  if (!paragraphs.length) return { lead: '', rest: [] }
  const [first, ...others] = paragraphs
  const cut = first.search(/[.!?](\s|$)/)
  const lead = cut > 0 ? first.slice(0, cut + 1) : first
  const tail = cut > 0 ? first.slice(cut + 1).trim() : ''
  return { lead, rest: [tail, ...others].filter(Boolean) }
}

// ---- the name set across the page, fitted with CSS alone ----------------------

// The width of each character, in em. A font of the theme's catalog has its own measured widths (fontWidths.js, at the
// weight the name is set in), so the name fills the container whichever font the theme chose; without them (a font the
// catalog lacks) each character takes what the widest of the ten fonts of the catalog (archivo, inter, lato, montserrat,
// nunito, open_sans, playfair_display, poppins, raleway, roboto) draws at 400, 600, 700, 800 and 900, measured in Chromium at
// 100px and rounded up: a line fitted to the widest possible font fits whichever the theme chose and however bold.
const WIDTHS = [
  [0.30, ' '], [0.34, 'ij'], [0.36, 'l'], [0.38, '\',.:'], [0.40, ';'], [0.42, 'I|'], [0.44, 'f'], [0.46, '!t'], [0.50, '()r'],
  [0.52, '{}'], [0.54, '[]'], [0.60, '-`z'], [0.62, '*?s'], [0.64, '"'], [0.68, '$12356789FJLaceovxy'], [0.70, '+<>bpqu'],
  [0.72, '04dghkn~'], [0.74, '=ESTZ'], [0.76, 'P^'], [0.78, '/BCRY'], [0.80, 'VX_'], [0.82, 'A'], [0.84, 'DGHKNU'], [0.86, 'OQ'],
  [0.88, '\\'], [0.94, '#&'], [0.98, 'Mw'], [1.06, '%'], [1.08, 'm'], [1.14, '@'], [1.22, 'W']
]
const EM = new Map(WIDTHS.flatMap(([width, chars]) => Array.from(chars, (char) => [char, width])))
// a character of another script (Han, kana, hangul) is as wide as it is tall
const FULL_EM = 1.01
// `widths`: the font's own (fontWidths), else the widest of the catalog's
const charEm = (char, widths) => {
  const known = widths ?? EM
  if (known.has(char)) return known.get(char)
  // an accented letter is as wide as its base letter
  const base = char.normalize('NFD').charAt(0)
  return base !== char && known.has(base) ? known.get(base) : FULL_EM
}
// room for the browser's own rounding and hinting (the widths of a font are exact and rounded up; the envelope is not)
const FIT_MARGIN = 1.015
const FIT_MARGIN_ENVELOPE = 1.03
// the widest a line may be, in em: a desktop name goes on one line while it is as wide as this, a phone's breaks sooner
const WIDE_LINE_EM = 10
const NARROW_LINE_EM = 7
const MAX_LINES = 4

/** The width of a line in em: its characters at their estimate, each drawn closer by `tracking` (em, positive). */
export const lineEm = (line, tracking = 0, widths) => Array.from(String(line)).reduce((sum, char) => sum + charEm(char, widths) - tracking, 0)

// the lines of a name broken after the words at `breaks`
const linesOf = (words, breaks) => {
  const lines = []
  let from = 0
  ;[...breaks, words.length - 1].forEach((end) => { lines.push(words.slice(from, end + 1).join(' ')); from = end + 1 })
  return lines
}

// the breaks (indexes after which a line ends) that give `count` lines whose widest is the narrowest
const bestBreaks = (words, count, tracking) => {
  const gaps = words.length - 1
  let best = { breaks: [], widest: Infinity }
  for (let mask = 0; mask < 2 ** gaps; mask++) {
    const breaks = []
    for (let gap = 0; gap < gaps; gap++) if (mask & (1 << gap)) breaks.push(gap)
    if (breaks.length !== count - 1) continue
    const widest = Math.max(...linesOf(words, breaks).map((line) => lineEm(line, tracking)))
    if (widest < best.widest) best = { breaks, widest }
  }
  return best
}

// words per name are few; a name of many words is cut to the first it can break
const MAX_WORDS = 12

// The breaks are the page's design, the same in every font (they are chosen with the widest font's widths, so a name breaks
// where it always did); the size is the font's: the widest line, as the font draws it, fills the container.
const layout = (words, maxEm, tracking, maxLines, widths) => {
  const limit = Math.min(maxLines, words.length)
  let chosen = bestBreaks(words, 1, tracking)
  for (let count = 2; chosen.widest > maxEm && count <= limit; count++) chosen = bestBreaks(words, count, tracking)
  const widest = widths ? Math.max(...linesOf(words, chosen.breaks).map((line) => lineEm(line, tracking, widths))) : chosen.widest
  // size in container-query width units: the whole measure is 100, the widest line fills it
  return { breaks: chosen.breaks, k: Math.floor((100 / (widest * (widths ? FIT_MARGIN : FIT_MARGIN_ENVELOPE))) * 100) / 100 }
}

/**
 * How to set a name across a measure of the page with CSS alone (no measuring in the browser): its words, where each
 * layout breaks it (`wide`: a desktop's, `narrow`: a phone's) and `k`, the font size in `cqi` (1% of the container's
 * width) at which its widest line fills the container. Both come from the characters and the letter spacing, so the
 * render on the server and the one in the browser agree and the name never moves when the page loads.
 * @param {string} name
 * @param {number} [tracking] the letter spacing drawn closer, in em (positive: 0.03 is -0.03em)
 * @param {number} [maxLines] the most lines it may take (the poster's hours keep to one)
 * @param {{ id: string, weight: number }} [font] the font and weight the name is set in (`headingFont`): its own measured
 *   widths fill the container; without it, or with a font the table lacks, the widest font of the catalog's
 * @returns {{ words: string[], wide: { breaks: number[], k: number }, narrow: { breaks: number[], k: number } }}
 */
export const fitName = (name, tracking = 0, maxLines = MAX_LINES, font) => {
  const words = String(name || '').split(/\s+/).filter(Boolean).slice(0, MAX_WORDS)
  if (!words.length) return { words: [], wide: { breaks: [], k: 0 }, narrow: { breaks: [], k: 0 } }
  const widths = font ? fontWidths(FONT_WIDTHS, font.id, font.weight) : null
  return { words, wide: layout(words, WIDE_LINE_EM, tracking, maxLines, widths), narrow: layout(words, NARROW_LINE_EM, tracking, maxLines, widths) }
}

/** The font and weight the theme sets the big titles in (`display`): `{ id, weight }` for `fitName`. */
export const headingFont = (theme) => ({
  id: theme.values.tokens.typography.display.family || theme.css.fonts.heading.id,
  weight: theme.css.tokens.typography.display.weight
})

/** The theme's letter-spacing setting (`magazine_letter_spacing`: 0 to 10, 3 is -0.03em) as em, positive. */
export const trackingEm = (setting) => (Number.isFinite(Number(setting)) ? Math.max(0, Number(setting)) / 100 : 0)

// ---- the four dishes ---------------------------------------------------------

export const COVER_DISHES = 4

/**
 * The dishes the cover announces and the features tell, in one order: the first is a main dish (`pickLeadDish`, never a
 * side), then the others as the store's featured list gives them, each name once.
 * @param {Array} dishes `featured.data`
 */
export const coverDishes = (dishes) => {
  const list = Array.isArray(dishes) ? dishes.filter((dish) => dish?.name) : []
  const lead = pickLeadDish(list)
  if (!lead) return []
  const seen = new Set([lead.name])
  const rest = list.filter((dish) => dish !== lead && !seen.has(dish.name) && seen.add(dish.name))
  return [lead, ...rest].slice(0, COVER_DISHES)
}

const TICKER_MAX = 14
const TICKER_MIN = 4

/**
 * The dishes of the strip: one of each section in turn, so it reads like the whole menu (the menu's, or the featured
 * dishes while it loads); none when there are too few for a strip.
 * @param {Array} menu `menu.data` ([{ id, name, count, dishes }])
 * @param {Array} featured `featured.data`
 */
export const tickerDishes = (menu, featured) => {
  const lists = (Array.isArray(menu) ? menu : []).map((category) => (category.dishes || []).filter((dish) => dish?.name))
  const picked = []
  const seen = new Set()
  const add = (dish) => { if (picked.length < TICKER_MAX && !seen.has(dish.name)) { seen.add(dish.name); picked.push(dish) } }
  for (let round = 0; round < TICKER_MAX && picked.length < TICKER_MAX; round++) lists.forEach((list) => list[round] && add(list[round]))
  if (picked.length < TICKER_MIN) (Array.isArray(featured) ? featured : []).filter((dish) => dish?.name).forEach(add)
  return picked.length >= TICKER_MIN ? picked : []
}

// ---- facts ---------------------------------------------------------------------

// categories the store made to curate, not to describe its food; courses every menu has
const CURATED = /featured|popular|best|deal|offer|combo|special|save on/i
const GENERIC = /^(sides?|side dishes|appeti[sz]ers?|starters?|desserts?|sauces?|extras?|add[- ]?ons?|drinks?|beverages?|snacks?)$/i
const COUNTRY = /^(uk|united kingdom|great britain|england|scotland|wales|ireland|usa?|united states|canada|españa|spain|méxico|mexico|france|deutschland|germany)$/i

/** The dishes and sections of a menu (`menu.data`). */
export const menuCounts = (menu) => {
  const categories = Array.isArray(menu) ? menu : []
  return { dishes: categories.reduce((sum, category) => sum + (category.count || 0), 0), sections: categories.length }
}

/** What the kitchen cooks: its own sections in menu order, without curated lists or generic courses, as lowercase Latin names (at most 4). */
export const kitchenSections = (menu) => (Array.isArray(menu) ? menu : [])
  .map((category) => splitNative(category.name).latin)
  .filter((name) => name && !CURATED.test(name) && !GENERIC.test(name))
  .slice(0, 4)
  .map((name) => titleCase(name).toLowerCase())

// a state or province code on its own ("TX", "CA") is not a city
const REGION_CODE = /^[A-Z]{2}$/

/** The city of an address, from the part that holds the postcode or, failing that, the nearest part that is only words (never a country or a state code). '' when none. */
export const cityOf = (address, zipcode) => {
  const parts = String(address || '').split(',').map((part) => part.trim()).filter(Boolean)
  const zipAt = zipcode ? parts.findIndex((part) => part.includes(zipcode)) : -1
  const own = zipAt >= 0 ? parts[zipAt].replace(zipcode, '').trim() : ''
  if (own && !REGION_CODE.test(own)) return own
  const near = zipAt >= 0 ? zipAt : parts.findIndex((part) => COUNTRY.test(part))
  if (near < 0) return ''
  const words = parts
    .map((part, index) => ({ part, distance: Math.abs(index - near) }))
    .filter(({ part }) => !/\d/.test(part) && !COUNTRY.test(part) && !REGION_CODE.test(part))
  words.sort((a, b) => a.distance - b.distance)
  return words.length ? words[0].part : ''
}

/** A sentence cut to `max` characters at a word, with an ellipsis when it was cut. */
export const clip = (text, max) => {
  const value = String(text || '')
  if (value.length <= max) return value
  const head = value.slice(0, max)
  // a word cut in the middle goes whole; one that ends at the limit stays
  const cut = (/\s/.test(value[max]) ? head : head.replace(/\s+\S*$/, '')).replace(/[\s,;:.–—-]+$/, '')
  return `${cut || value.slice(0, max)}…`
}

/** An address as lines for a poster: the street, the city and the country on their own lines. */
export const addressLines = (address) => {
  const parts = String(address || '').split(',').map((part) => part.trim()).filter(Boolean)
  return parts.length > 3 ? [`${parts[0]}, ${parts[1]}`, ...parts.slice(2, -2), `${parts[parts.length - 2]}, ${parts[parts.length - 1]}`] : parts
}

/**
 * What the schedule says in a few words, from `hoursRows` (storeHours.js): whether it is one range every day (`single`:
 * `[from, to]`), and on how many days it opens.
 * @param {Array<{ days: string, hours: string, indexes: number[] }>} rows
 * @param {string} closed the text of a closed row
 */
export const scheduleFacts = (rows, closed) => {
  const list = Array.isArray(rows) ? rows : []
  const everyDay = list.length === 1 && list[0].indexes.length === 7
  const single = list.length === 1 && !list[0].hours.includes(',') && list[0].hours !== closed ? list[0].hours.split(' – ') : null
  const openDays = list.reduce((sum, row) => sum + (row.hours === closed ? 0 : row.indexes.length), 0)
  return { everyDay, single: single?.length === 2 ? single : null, openDays }
}

/**
 * The photos of the store's gallery split between the presentation and the gallery: when the store has no logo (the
 * presentation's picture) and at least three photos, the last one goes with the presentation and the rest make the
 * gallery. `photos`: the gallery's image URLs.
 */
export const splitGallery = (photos, { logo, aboutShown }) => {
  const list = Array.isArray(photos) ? photos : []
  return !logo && aboutShown && list.length >= 3 ? { story: list[list.length - 1], gallery: list.slice(0, -1) } : { story: null, gallery: list }
}
