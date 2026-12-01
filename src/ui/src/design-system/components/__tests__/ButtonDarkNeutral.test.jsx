import { describe, expect, it } from 'vitest'
import { THEME_DEFAULTS, buildAppTheme, themeForAppearance } from '~/utils/appTheme'
import { componentVars } from '../../lib/componentVars'

// the relative luminance of a #RRGGBB (0 black, 1 white)
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

describe('Button: neutral and a neutral secondary in the dark theme', () => {
  const light = buildAppTheme(null, null)
  const dark = themeForAppearance(light, 'dark')
  const surface = dark.values.tokens.color.background

  it.each(['tonal', 'solid'])('a %s neutral button is a dark surface over the dark page, with light text', (appearance) => {
    const vars = componentVars(dark, 'button', { color: 'neutral', appearance })
    const background = vars['--ui-button-background']
    const color = vars['--ui-button-color']
    expect(luminance(background)).toBeLessThan(0.25)
    expect(luminance(color)).toBeGreaterThan(0.5)
    // and not the page itself: it is a surface above it
    expect(background.toLowerCase()).not.toBe(surface.toLowerCase())
  })

  // the default secondary is a near-white gray: in the dark theme a button of it is a dark gray surface, not a light slab on the page
  it.each(['solid', 'tonal'])('a %s secondary button, when the brand secondary is a neutral gray, is dark with light text', (appearance) => {
    const vars = componentVars(dark, 'button', { color: 'secondary', appearance })
    expect(luminance(vars['--ui-button-background'])).toBeLessThan(0.25)
    expect(luminance(vars['--ui-button-color'])).toBeGreaterThan(0.5)
  })

  it('has its own tokens: the tonal neutral of the light theme is a light surface with dark text', () => {
    const vars = componentVars(light, 'button', { color: 'neutral', appearance: 'tonal' })
    expect(luminance(vars['--ui-button-background'])).toBeGreaterThan(0.6)
    expect(luminance(vars['--ui-button-color'])).toBeLessThan(0.25)
    expect(THEME_DEFAULTS.tokens.color.text).toBeTruthy()
  })
})
