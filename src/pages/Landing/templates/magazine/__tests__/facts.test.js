import { describe, expect, it } from 'vitest'
import { FONT_WIDTHS } from '../fontWidths'
import { fontWidths } from '../fontWidthsCodec'
import {
  addressLines, cityOf, clip, coverDishes, dishName, fitName, headingFont, isNativeOnly, kitchenSections, lineEm, menuCounts, nativeLang, scheduleFacts, splitAbout, splitGallery,
  splitNative, tickerDishes, titleCase, trackingEm, usableDescription
} from '../facts'

const dish = (id, name, price) => ({ id, name, price, description: null, image: null })

describe('names', () => {
  it('splits the Latin part from the native one, which the real stores type after it', () => {
    expect(splitNative('Demo Kitchen 一鍋')).toEqual({ latin: 'Demo Kitchen', native: '一鍋' })
    expect(splitNative('DONBURI 丼飯')).toEqual({ latin: 'DONBURI', native: '丼飯' })
    expect(splitNative('UDON & NOODLES 烏冬 & 面')).toEqual({ latin: 'UDON & NOODLES', native: '烏冬 & 面' })
    expect(splitNative('Example Restaurant')).toEqual({ latin: 'Example Restaurant', native: '' })
    expect(splitNative('一鍋')).toEqual({ latin: '一鍋', native: '' })
    expect(splitNative('一鍋 Nabe')).toEqual({ latin: 'Nabe', native: '一鍋' })
  })

  it('takes the brackets and signs that joined the two parts off both, ASCII or full-width', () => {
    expect(splitNative('Beef Don (牛丼)')).toEqual({ latin: 'Beef Don', native: '牛丼' })
    expect(splitNative('Demo Kitchen（一鍋）')).toEqual({ latin: 'Demo Kitchen', native: '一鍋' })
    expect(splitNative('Demo Kitchen - 一鍋 -')).toEqual({ latin: 'Demo Kitchen', native: '一鍋' })
    expect(splitNative('Ramen / ラーメン')).toEqual({ latin: 'Ramen', native: 'ラーメン' })
  })

  it('knows a name that is only native', () => {
    expect(isNativeOnly('丼飯屋')).toBe(true)
    expect(isNativeOnly('Demo Kitchen')).toBe(false)
    expect(isNativeOnly('Nabe 一鍋')).toBe(false)
    expect(isNativeOnly('')).toBe(false)
  })

  it('a dish name has its title, the clause in parentheses and the native part apart', () => {
    expect(dishName('Oyakodon (Chicken and Egg Donburi) 親子丼')).toEqual({ title: 'Oyakodon', sub: 'Chicken and Egg Donburi', native: '親子丼' })
    expect(dishName('Salt & Pepper Corn 椒鹽粟米')).toEqual({ title: 'Salt & Pepper Corn', sub: '', native: '椒鹽粟米' })
  })

  it('names the language of the native part only when it can be told', () => {
    expect(nativeLang('ラーメン')).toBe('ja')
    expect(nativeLang('김치')).toBe('ko')
    // Han characters alone are Chinese or Japanese: the app's language decides, else none is claimed
    expect(nativeLang('一鍋')).toBe('')
    expect(nativeLang('一鍋', 'en')).toBe('')
    expect(nativeLang('一鍋', 'zh-TW')).toBe('zh')
    expect(nativeLang('一鍋', 'ja')).toBe('ja')
    expect(nativeLang('Nabe', 'zh')).toBe('')
  })

  it('title-cases a name typed in capitals and leaves mixed case alone', () => {
    expect(titleCase('UDON & NOODLES')).toBe('Udon & Noodles')
    expect(titleCase('Black Curry')).toBe('Black Curry')
  })
})

describe('text', () => {
  it('tidies the typography of a description and drops the ones that are notices', () => {
    expect(usableDescription('Our Sanuki Udon --with its perfect chewy texture')).toBe('Our Sanuki Udon – with its perfect chewy texture.')
    expect(usableDescription('**Long delivery times may cause the ramen to soften')).toBe('')
    expect(usableDescription('1.5oz')).toBe('')
  })

  it('cuts a long sentence at a word', () => {
    expect(clip('Short.', 20)).toBe('Short.')
    expect(clip('Chewy udon noodles with tender tofu puff and vegetables', 30)).toBe('Chewy udon noodles with tender…')
  })

  it('splits the about into its first sentence and the rest', () => {
    expect(splitAbout('Handmade tortillas and slow-cooked birria. Casual and welcoming.\nOpen late.')).toEqual({ lead: 'Handmade tortillas and slow-cooked birria.', rest: ['Casual and welcoming.', 'Open late.'] })
    expect(splitAbout('Just one line')).toEqual({ lead: 'Just one line', rest: [] })
    expect(splitAbout(null)).toEqual({ lead: '', rest: [] })
  })
})

describe('fitName with the font of the theme', () => {
  // width of 'n' and 'W' at 100px in Chromium (canvas measureText), the table never under them and at most a step over
  const MEASURED = { montserrat: { 700: { n: 0.691, W: 1.163 } }, roboto: { 400: { n: 0.552, W: 0.887 } }, playfair_display: { 900: { n: 0.625, W: 1.01 } } }

  it.each(Object.entries(MEASURED).flatMap(([id, weights]) => Object.entries(weights).map(([weight, chars]) => [id, Number(weight), chars])))('%s %i: each character is not under what the font draws, and at most a step (1/64 em) over', (id, weight, chars) => {
    const widths = fontWidths(FONT_WIDTHS, id, weight)
    Object.entries(chars).forEach(([char, measured]) => {
      expect(widths.get(char)).toBeGreaterThanOrEqual(measured - 1e-9)
      expect(widths.get(char)).toBeLessThanOrEqual(measured + 1 / 64 + 1e-9)
    })
  })

  it('the nearest weight the font has is used (the heavier on a tie from 600, the lighter below it)', () => {
    expect(fontWidths(FONT_WIDTHS, 'lato', 600)).toBe(fontWidths(FONT_WIDTHS, 'lato', 700))
    expect(fontWidths(FONT_WIDTHS, 'lato', 500)).toBe(fontWidths(FONT_WIDTHS, 'lato', 400))
    expect(fontWidths(FONT_WIDTHS, 'lato', 200)).toBe(fontWidths(FONT_WIDTHS, 'lato', 100))
    expect(fontWidths(FONT_WIDTHS, 'not_a_font', 400)).toBeNull()
  })

  it('a narrow font fills the container: its name is set larger than the widest font of the catalog would allow, a wide one is not', () => {
    const envelope = fitName('Demo Kitchen', 0.03)
    const narrow = fitName('Demo Kitchen', 0.03, undefined, { id: 'roboto', weight: 400 })
    const wide = fitName('Demo Kitchen', 0.03, undefined, { id: 'montserrat', weight: 900 })
    expect(narrow.wide.k).toBeGreaterThan(envelope.wide.k * 1.15)
    expect(wide.wide.k).toBeGreaterThanOrEqual(envelope.wide.k)
    expect(narrow.wide.k).toBeGreaterThan(wide.wide.k)
    // it never passes the container: the widest line at the font's size is at most the whole measure
    expect(lineEm('Demo Kitchen', 0.03, fontWidths(FONT_WIDTHS, 'roboto', 400)) * narrow.wide.k).toBeLessThanOrEqual(100)
  })

  it('the breaks are the design\'s, the same in every font; a font the table lacks sets the name as without one', () => {
    ;['Example Restaurant', 'Casa del Sabor Auténtico de Manchester', 'Wagamama'].forEach((name) => {
      const base = fitName(name, 0.03)
      ;[{ id: 'roboto', weight: 400 }, { id: 'montserrat', weight: 900 }, { id: 'playfair_display', weight: 400 }].forEach((font) => {
        const fitted = fitName(name, 0.03, undefined, font)
        expect(fitted.wide.breaks).toEqual(base.wide.breaks)
        expect(fitted.narrow.breaks).toEqual(base.narrow.breaks)
      })
      expect(fitName(name, 0.03, undefined, { id: 'comic_sans', weight: 400 })).toEqual(base)
    })
  })

  it('reads the font and weight of the big titles from the theme', () => {
    const theme = { values: { tokens: { typography: { display: { family: undefined } } } }, css: { fonts: { heading: { id: 'poppins' } }, tokens: { typography: { display: { weight: 700 } } } } }
    expect(headingFont(theme)).toEqual({ id: 'poppins', weight: 700 })
    theme.values.tokens.typography.display.family = 'inter'
    expect(headingFont(theme)).toEqual({ id: 'inter', weight: 700 })
  })
})

describe('fitName', () => {
  it('breaks a name by the width of its characters, one line on a desktop and two on a phone', () => {
    const fit = fitName('Sample Noodles', 0.03)
    expect(fit.words).toEqual(['Sample', 'Noodles'])
    expect(fit.wide.breaks).toEqual([])
    expect(fit.narrow.breaks).toEqual([0])
  })

  // The widest the ten fonts of the theme's catalog draw each name (em, at any of their weights from 400 to 900), measured in
  // Chromium with canvas measureText: the estimate must never be under it, and not far over it (a name too small is a miss too)
  const MEASURED = {
    丼飯屋: 3.012,
    一鍋: 2.008,
    ラーメン屋: 5.004,
    한식당: 2.997,
    Wagamama: 6.652,
    'Momo Wow': 6.451,
    'BBQ Mmm Mmm': 9.062,
    Pseudopseudohypoparathyroidism: 19.052,
    WAGAMAMA: 7.057,
    'Café Ñandú': 6.308
  }

  it.each(Object.entries(MEASURED))('the estimate of %s is not under the widest font that can draw it (%f em)', (name, measured) => {
    const estimate = lineEm(name, 0)
    expect(estimate).toBeGreaterThanOrEqual(measured)
    expect(estimate).toBeLessThanOrEqual(measured * 1.4)
  })

  it.each(Object.keys(MEASURED))('%s fits the container at its font size, in both layouts, with the letter spacing', (name) => {
    const tracking = 0.03
    const fit = fitName(name, tracking)
    ;['wide', 'narrow'].forEach((layout) => {
      const lines = []
      let from = 0
      ;[...fit[layout].breaks, fit.words.length - 1].forEach((end) => { lines.push(fit.words.slice(from, end + 1).join(' ')); from = end + 1 })
      // the widest line as the real fonts draw it: the measured width of each line, less the tighter letters
      const realWidest = Math.max(...lines.map((line) => (line === name ? MEASURED[name] : lineEm(line, 0) / 1.03) - tracking * Array.from(line).length))
      expect(realWidest * fit[layout].k, `${name} (${layout}) at ${fit[layout].k} cqi`).toBeLessThanOrEqual(100)
      expect(fit[layout].k).toBeGreaterThan(0)
    })
  })

  it('a native name is as wide as it is tall, a character per em', () => {
    expect(lineEm('丼飯屋', 0)).toBeGreaterThanOrEqual(3)
    expect(lineEm('一鍋', 0)).toBeGreaterThanOrEqual(2)
  })

  it('a longer name takes more lines, up to the limit, and a line cap is kept', () => {
    const long = fitName('Casa del Sabor Auténtico de Manchester', 0.03)
    expect(long.wide.breaks.length).toBeGreaterThan(0)
    expect(long.narrow.breaks.length).toBeGreaterThanOrEqual(long.wide.breaks.length)
    expect(fitName('12:00 – 01:45', 0.03, 1).narrow.breaks).toEqual([])
  })

  it('is deterministic: the same name and tracking give the same layout (server and browser agree)', () => {
    expect(fitName('Demo Kitchen', 0.03)).toEqual(fitName('Demo Kitchen', 0.03))
    expect(fitName('', 0)).toEqual({ words: [], wide: { breaks: [], k: 0 }, narrow: { breaks: [], k: 0 } })
  })

  it('reads the letter spacing setting as em, never below zero', () => {
    expect(trackingEm(3)).toBe(0.03)
    expect(trackingEm(0)).toBe(0)
    expect(trackingEm('x')).toBe(0)
  })
})

describe('the four dishes', () => {
  it('opens with a main dish: the lead is at or above the median price, never the list\'s first side', () => {
    const list = [dish(1, 'Salt & Pepper Corn', 2.33), dish(2, 'Prawn Katsu with Udon', 8.88), dish(3, 'Crispy Chicken Wings', 2.97), dish(4, 'Teriyaki Eggplant', 2.88), dish(5, 'Beef Donburi', 8.88)]
    const picked = coverDishes(list)
    expect(picked[0].name).toBe('Prawn Katsu with Udon')
    expect(picked.map((item) => item.name)).toEqual(['Prawn Katsu with Udon', 'Salt & Pepper Corn', 'Crispy Chicken Wings', 'Teriyaki Eggplant'])
  })

  it('names appear once, at most four, and an empty list has none', () => {
    const picked = coverDishes([dish(1, 'A', 9), dish(2, 'A', 9), dish(3, 'B', 1), dish(4, 'C', 1), dish(5, 'D', 1), dish(6, 'E', 1)])
    expect(picked.map((item) => item.name)).toEqual(['A', 'B', 'C', 'D'])
    expect(coverDishes([])).toEqual([])
    expect(coverDishes(null)).toEqual([])
  })
})

describe('the strip', () => {
  const menu = [
    { id: 1, name: 'Donburi', count: 2, dishes: [dish(1, 'A', 1), dish(2, 'B', 1)] },
    { id: 2, name: 'Curry', count: 2, dishes: [dish(3, 'C', 1), dish(4, 'D', 1)] }
  ]

  it('takes one dish of each section in turn', () => {
    expect(tickerDishes(menu, []).map((item) => item.name)).toEqual(['A', 'C', 'B', 'D'])
  })

  it('falls back to the featured dishes while the menu loads, and has none when there are too few', () => {
    expect(tickerDishes(null, [dish(1, 'A', 1), dish(2, 'B', 1), dish(3, 'C', 1), dish(4, 'D', 1)])).toHaveLength(4)
    expect(tickerDishes(null, [dish(1, 'A', 1)])).toEqual([])
  })
})

describe('facts', () => {
  const menu = [
    { name: 'Featured items', count: 9 }, { name: 'SIDE DISHES 小吃', count: 5 }, { name: 'BLACK CURRY 黑咖喱', count: 4 },
    { name: 'DONBURI 丼飯', count: 5 }, { name: 'NABE 鍋物', count: 1 }, { name: 'APPETIZER 前菜', count: 3 }
  ]

  it('counts the dishes and the sections of the menu', () => {
    expect(menuCounts(menu)).toEqual({ dishes: 27, sections: 6 })
    expect(menuCounts(null)).toEqual({ dishes: 0, sections: 0 })
  })

  it('what the kitchen cooks leaves the curated lists and the generic courses out, in Latin and lowercase', () => {
    expect(kitchenSections(menu)).toEqual(['black curry', 'donburi', 'nabe'])
  })

  it('finds the city of an address in whichever order it comes', () => {
    expect(cityOf('M12 6DA, United Kingdom, Manchester, Higher Ardwick, Kitchen 6B', 'M12 6DA')).toBe('Manchester')
    // a US address: the state's code is not the city
    expect(cityOf('14277 Kuykendahl Rd, Tomball, TX 77375', '77375')).toBe('Tomball')
    expect(cityOf('', '')).toBe('')
    expect(addressLines('a, b, c, d, e')).toEqual(['a, b', 'c', 'd, e'])
  })

  it('tells whether the week is one range every day', () => {
    const every = [{ days: 'every day', hours: '12:00 – 01:45', indexes: [1, 2, 3, 4, 5, 6, 0] }]
    expect(scheduleFacts(every, 'Closed')).toEqual({ everyDay: true, single: ['12:00', '01:45'], openDays: 7 })
    const week = [{ days: 'Mon – Fri', hours: '09:00 – 17:00', indexes: [1, 2, 3, 4, 5] }, { days: 'Sat – Sun', hours: 'Closed', indexes: [6, 0] }]
    expect(scheduleFacts(week, 'Closed')).toEqual({ everyDay: false, single: null, openDays: 5 })
    expect(scheduleFacts([], 'Closed')).toEqual({ everyDay: false, single: null, openDays: 0 })
  })

  it('the last photo goes with the presentation only when there is no logo and at least three photos', () => {
    expect(splitGallery(['a', 'b', 'c'], { logo: null, aboutShown: true })).toEqual({ story: 'c', gallery: ['a', 'b'] })
    expect(splitGallery(['a', 'b', 'c'], { logo: 'x.png', aboutShown: true }).story).toBeNull()
    expect(splitGallery(['a', 'b'], { logo: null, aboutShown: true }).story).toBeNull()
    expect(splitGallery(['a', 'b', 'c'], { logo: null, aboutShown: false }).gallery).toHaveLength(3)
  })
})
