import { describe, expect, it } from 'vitest'
import { resolve } from '@orderingco/ordering-theme-engine'
import { contrast, isLight } from '@orderingco/ordering-theme-engine/colors'
import SCHEMA from '../../../product.schema.json'
import DARK_MAP from '../../theme.dark-map.json'
import { buildDarkMap } from '../../../scripts/design/dark-map.mjs'
import { buildAppTheme, isDarkTheme, themeForAppearance } from '../appTheme'
import { composite, darkColors, deriveDarkBases, readableOverlay, remapColors } from '../darkPalette.mjs'
import { themeColor } from '../themeColors'
import { getThemeCss } from '../themeCss'
import { THEME_ENVELOPES } from '~ui/src/design-system/preview/themes'

const envelope = (values) => ({ version: 2, values })
const light = resolve(SCHEMA, {}).tokens.color
const resolved = (values) => envelope(resolve(SCHEMA, values))

describe('darkColors: the tonal OKLCH palette', () => {
  const dark = darkColors(light, undefined, DARK_MAP.derive)

  it('turns a light theme dark and derives the rest exactly as the engine does over those bases', () => {
    expect(isLight(dark.background)).toBe(false)
    expect(dark).toEqual(resolve(SCHEMA, { tokens: { color: deriveDarkBases(light) } }).tokens.color)
  })

  it('keeps a theme that is already dark as it is', () => {
    const grill = THEME_ENVELOPES.grill.values.tokens.color
    expect(darkColors(grill, {}, DARK_MAP.derive)).toEqual(grill)
  })

  it('puts a color of modes.dark.color in place of the derived one, and derives from it', () => {
    const own = darkColors(light, { primary: '#FFAA00', text: '#EEEEEE' }, DARK_MAP.derive)
    expect(own.primary).toBe('#FFAA00')
    expect(own.text).toBe('#EEEEEE')
    expect(own.background).toBe(dark.background)
    expect(own.primary_subtle).not.toBe(dark.primary_subtle)
    // a derived color the theme sets is not derived over it
    expect(darkColors(light, { primary_text: '#ABCDEF' }, DARK_MAP.derive).primary_text).toBe('#ABCDEF')
  })

  it.each(['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'inverse_surface'])('an override of %s alone keeps the text on it readable', (fill) => {
    const on = fill === 'inverse_surface' ? 'on_inverse' : `on_${fill}`
    for (const color of ['#1A237E', '#7A0019', '#FFF3B0']) {
      const own = darkColors(light, { [fill]: color }, DARK_MAP.derive)
      expect(contrast(own[on], own[fill]), color).toBeGreaterThanOrEqual(4.5)
      // the theme's own text wins, readable or not
      expect(darkColors(light, { [fill]: color, [on]: color }, DARK_MAP.derive)[on]).toBe(color)
    }
  })

  it('the override also applies to a theme that is already dark', () => {
    const grill = THEME_ENVELOPES.grill.values.tokens.color
    const own = darkColors(grill, { danger: '#FF8080' }, DARK_MAP.derive)
    expect(own.danger).toBe('#FF8080')
    expect(own.danger_subtle).not.toBe(grill.danger_subtle)
    expect(own.primary_text).toBe(grill.primary_text)
  })
})

describe('buildAppTheme: the dark mode', () => {
  const theme = buildAppTheme(null, null)
  const dark = themeForAppearance(theme, 'dark')

  it('is the theme themeColor and getThemeCss answer from', () => {
    expect(themeColor(theme, 'background')).toBe('#FFFFFF')
    expect(isLight(themeColor(dark, 'background'))).toBe(false)
    expect(getThemeCss(theme, 'button').variants.primary.solid.background).toBe(themeColor(theme, 'primary'))
    expect(getThemeCss(dark, 'button').variants.primary.solid.background).toBe(themeColor(dark, 'primary'))
    expect(getThemeCss(dark, 'modal').base.overlay).toBe(themeColor(dark, 'overlay'))
  })

  it('is the theme itself in light, without a mode, or without a dark mode', () => {
    expect(themeForAppearance(theme, 'light')).toBe(theme)
    expect(themeForAppearance(theme, null)).toBe(theme)
    expect(themeForAppearance(dark, 'dark')).toBe(dark)
  })

  it('identifies the dark mode even when the store palette is already dark', () => {
    const grill = buildAppTheme(null, THEME_ENVELOPES.grill)
    expect(isDarkTheme(grill)).toBe(false)
    expect(isDarkTheme(themeForAppearance(grill, 'dark'))).toBe(true)
    expect(isDarkTheme(undefined)).toBe(false)
  })

  it.each(['both', 'dark', 'light'])('appearance %s', (appearance) => {
    const own = buildAppTheme(null, resolved({ components: { theme: { base: { appearance } } } }))
    expect('dark' in own).toBe(appearance !== 'light')
  })

  it('takes modes.dark.color from the served theme', () => {
    const own = buildAppTheme(null, envelope({ modes: { dark: { color: { surface: '#101828' } } } }))
    expect(themeColor(own.dark, 'surface')).toBe('#101828')
    expect(themeColor(own, 'surface')).toBe('#FFFFFF')
    expect(getThemeCss(own.dark, 'modal').base.background).toBe('#101828')
  })

  it.each(['cafe', 'grocery'])('%s: no component of the store keeps its light surface or text', (name) => {
    const store = buildAppTheme(null, THEME_ENVELOPES[name])
    const kept = []
    remapColors(store.values, store.values.tokens.color, store.dark.values.tokens.color, DARK_MAP.follow, kept)
    expect(kept).toEqual([])
    const { surface, text } = store.dark.values.tokens.color
    expect(getThemeCss(store.dark, 'modal').base.background).toBe(surface)
    expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('remapColors: a color that is the theme\'s own', () => {
  const from = { surface: '#FFFFFF', background: '#FFFFFF', surface_alt: '#EEEEEE', text: '#000000', on_primary: '#FFFFFF' }
  const to = { surface: '#222222', background: '#111111', surface_alt: '#333333', text: '#EEEEEE', on_primary: '#000000' }
  const run = (base) => {
    const kept = []
    const out = remapColors({ tokens: {}, components: { card: { base } }, pages: {}, platforms: {} }, from, to, {}, kept)
    return { base: out.components.card.base, kept }
  }

  it('moves when its role names one color', () => {
    expect(run({ background: '#EEEEEE', color: '#000000' }).base).toEqual({ background: '#333333', color: '#EEEEEE' })
  })

  it('is kept, and listed, when two tokens of its role would move it apart, or none has it', () => {
    const { base, kept } = run({ color: '#FFFFFF', hover_color: '#123456', title: '#000000' })
    const two = { ...from, on_overlay: '#FFFFFF' }
    expect(remapColors({ tokens: {}, components: { card: { base: { color: '#FFFFFF' } } }, pages: {}, platforms: {} }, two, { ...to, on_overlay: '#FFFFFF' }, {}).components.card.base.color).toBe('#FFFFFF')
    expect(base).toEqual({ color: '#000000', hover_color: '#123456', title: '#000000' })
    expect(kept).toEqual(['components.card.base.hover_color', 'components.card.base.title'])
  })

  it('between neutral surfaces of one light color takes surface, then surface_alt, then background', () => {
    expect(run({ background: '#FFFFFF' })).toEqual({ base: { background: '#222222' }, kept: [] })
    const move = (light) => remapColors({ tokens: {}, components: { card: { base: { background: '#FFFFFF' } } }, pages: {}, platforms: {} }, light, to, {}).components.card.base.background
    expect(move({ surface_alt: '#FFFFFF', background: '#FFFFFF' })).toBe('#333333')
    expect(move({ background: '#FFFFFF' })).toBe('#111111')
    // an accent among them is a doubt
    expect(move({ surface: '#FFFFFF', primary: '#FFFFFF' })).toBe('#FFFFFF')
  })

  it('a background of a line color follows the line, and two lines that part it keep it', () => {
    const move = (light, dark) => remapColors({ tokens: {}, components: { card: { base: { background: '#E9ECEF' } } }, pages: {}, platforms: {} }, light, dark, {}).components.card.base.background
    expect(move({ border: '#E9ECEF' }, { border: '#444444' })).toBe('#444444')
    expect(move({ border: '#E9ECEF', border_strong: '#E9ECEF' }, { border: '#444444', border_strong: '#777777' })).toBe('#E9ECEF')
    // a fill token of that value comes first
    expect(move({ disabled: '#E9ECEF', border: '#E9ECEF' }, { disabled: '#555555', border: '#444444' })).toBe('#555555')
  })

  const storeWith = (color) => buildAppTheme(null, resolved({
    tokens: { color: { background: '#FFFFFF', surface: '#FFFFFF', ...color } },
    components: {
      tabs: { variants: { pill: { background: '{color.surface}' } } },
      menu: { base: { background: '{color.surface_alt}' } },
      modal: { base: { background: '{color.border}' } }
    }
  })).dark.values

  it('a store\'s own surface on a background that follows another token reads in dark, with background == surface', () => {
    const { tokens, components } = storeWith({ surface_alt: '#F3F5F7' })
    const { text, surface, surface_alt: surfaceAlt, border } = tokens.color
    const painted = [components.tabs.variants.pill.background, components.menu.base.background, components.modal.base.background]
    expect(painted).toEqual([surface, surfaceAlt, border])
    painted.forEach((background) => expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5))
  })

  it('moves a menu that follows surface_alt when a nearly achromatic subtle shares its light value', () => {
    const { components, tokens } = storeWith({})
    expect(components.menu.base.background).toBe(tokens.color.surface_alt)
    expect(contrast(tokens.color.text, components.menu.base.background)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps a surface that shares its color with a chromatic subtle', () => {
    const color = '#E7EEEA'
    const light = { surface_alt: color, secondary_subtle: color }
    const dark = { surface_alt: '#333333', secondary_subtle: '#444444' }
    const values = { tokens: {}, components: { card: { base: { background: color } } } }
    expect(remapColors(values, light, dark, {}).components.card.base.background).toBe(color)
  })

  it('moves the colors a tab, a check or a radio paints by the role of their name', () => {
    const light = { secondary: '#303994', on_secondary: '#FFFFFF', text: '#1A1A1F', border_strong: '#909090', background: '#FAFAFA' }
    const dark = { secondary: '#FFFFFF', on_secondary: '#0B0B0D', text: '#FFFFFF', border_strong: '#606060', background: '#0B0B0D' }
    const values = {
      tokens: {},
      components: {
        tabs: { variants: { pill: { active: '#FFFFFF', inactive: '#1A1A1F' }, underline: { indicator: '#303994' } } },
        checkbox: { base: { checked: '#303994' } },
        radio: { base: { unchecked: '#909090' } }
      }
    }
    const kept = []
    const { components } = remapColors(values, light, dark, {}, kept)
    expect(components.tabs.variants.pill).toEqual({ active: '#0B0B0D', inactive: '#FFFFFF' })
    expect(components.tabs.variants.underline.indicator).toBe('#FFFFFF')
    expect(components.checkbox.base.checked).toBe('#FFFFFF')
    expect(components.radio.base.unchecked).toBe('#606060')
    expect(kept).toEqual([])
  })

  it('never moves a shadow, a veil over a photo or a transparent color', () => {
    const base = { shadow: { color: '#000000' }, overlay: '#000000', background: 'transparent' }
    expect(run(base)).toEqual({ base, kept: [] })
  })
})

describe('readableOverlay', () => {
  it('darkens a veil only as far as the text on it needs', () => {
    expect(readableOverlay('rgba(0,0,0,0.4)', '#FFFFFF', '#FFFFFF')).toBe('rgba(0,0,0,0.54)')
    expect(contrast('#FFFFFF', composite('rgba(0,0,0,0.53)', '#FFFFFF'))).toBeLessThan(4.5)
    expect(readableOverlay('rgba(0,0,0,0.6)', '#FFFFFF', '#FFFFFF')).toBe('rgba(0,0,0,0.6)')
  })

  it('leaves a pair no alpha can fix, and a veil that paints nothing', () => {
    expect(readableOverlay('rgba(255,255,255,0.4)', '#FFFFFF', '#FFFFFF')).toBe('rgba(255,255,255,0.4)')
    expect(readableOverlay('transparent', '#FFFFFF', '#FFFFFF')).toBe('transparent')
    expect(readableOverlay('rgba(0,0,0,0)', '#FFFFFF', '#FFFFFF')).toBe('rgba(0,0,0,0)')
  })

  it('reaches the components that follow the veil, and leaves the schema\'s default as it is', () => {
    const store = buildAppTheme(null, THEME_ENVELOPES.cafe)
    expect(themeColor(store, 'overlay')).not.toBe(THEME_ENVELOPES.cafe.values.tokens.color.overlay)
    expect(getThemeCss(store, 'modal').base.overlay).toBe(themeColor(store, 'overlay'))
    expect(themeColor(buildAppTheme(null, null), 'overlay')).toBe(SCHEMA.tokens.color.overlay.$value)
  })
})

describe('src/theme.dark-map.json', () => {
  it('is what the schema gives (pnpm theme:compile)', () => {
    expect(buildDarkMap(SCHEMA)).toEqual(DARK_MAP)
  })
})
