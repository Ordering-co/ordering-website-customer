import { defaultTheme, renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'

// The default design of sign in and sign up is the access page (`components.auth_page.base.template` = `page`): the
// places that ask for an account go to /acceso. A test that opens the window sets the theme's other design, `classic`.
const classic = (values) => {
  values.components.auth_page.base.template = 'classic'
  return values
}

export const classicAuthTheme = () => themeWithValues(classic)

/**
 * `theme` (the schema's defaults without one) with the window as the design of sign in and sign up. Only that value
 * changes: what else the test gave its theme (`rtl`, a css of its own) stays.
 */
export const withClassicAuth = (theme = defaultTheme) => ({
  ...theme,
  values: {
    ...theme.values,
    components: {
      ...theme.values.components,
      auth_page: { ...theme.values.components.auth_page, base: { ...theme.values.components.auth_page?.base, template: 'classic' } }
    }
  }
})

/** `renderWithProviders` for the tests of the window: the same options, the theme's design `classic`. */
export const renderWithClassicAuth = (ui, options = {}) => renderWithProviders(ui, { ...options, theme: withClassicAuth(options.theme) })
