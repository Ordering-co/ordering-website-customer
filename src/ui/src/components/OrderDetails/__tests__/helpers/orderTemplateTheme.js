import { themeWithValues as baseThemeWithValues } from '~ui/src/styles/__tests__/themeTestUtils'

// The tests of the order page's cards were written when `classic` was the only design: the theme they read is
// the defaults with `components.order_details.base.template` = `classic` (the schema's default is `receipt`).
export const withOrderTemplate = (template, mutate) => baseThemeWithValues((values) => {
  values.components.order_details.base.template = template
  return mutate ? (mutate(values) ?? values) : values
})

/** `themeWithValues` of the theme helpers, on the classic cards. */
export const themeWithValues = (mutate) => withOrderTemplate('classic', mutate)

/** The defaults, on the classic cards. */
export const classicOrderTheme = () => withOrderTemplate('classic')
