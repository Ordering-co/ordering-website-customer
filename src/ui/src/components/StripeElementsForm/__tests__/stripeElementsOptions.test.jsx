import { describe, expect, it, vi } from 'vitest'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { themeForAppearance } from '~/utils/appTheme'
import { stripeElementsOptions } from '../index'

vi.mock('@stripe/stripe-js/pure', () => ({ loadStripe: vi.fn() }))
vi.mock('@stripe/react-stripe-js', () => ({ Elements: ({ children }) => children }))

describe('stripeElementsOptions', () => {
  it('loads the body font of the theme in the card fields', () => {
    const options = stripeElementsOptions(themeWithValues())
    expect(options.fonts[0].cssSrc).toMatch(/^https:\/\/fonts\.googleapis\.com\/css2\?family=/)
  })

  it('passes the active theme colors to Elements', () => {
    const theme = themeWithValues((values) => {
      values.components.theme.base.appearance = 'auto'
    })
    const light = stripeElementsOptions(themeForAppearance(theme, 'light')).appearance.variables
    const dark = stripeElementsOptions(themeForAppearance(theme, 'dark')).appearance.variables
    expect(light).toMatchObject({
      colorText: theme.css.components.input.base.text_color,
      colorBackground: theme.css.components.input.base.background
    })
    expect(dark).toMatchObject({
      colorText: theme.dark.css.components.input.base.text_color,
      colorBackground: theme.dark.css.components.input.base.background
    })
    expect(dark.colorText).not.toBe(light.colorText)
    expect(dark.colorBackground).not.toBe(light.colorBackground)
  })

  it('loads no font without one in the theme', () => {
    expect(stripeElementsOptions({})).toBeUndefined()
  })
})
