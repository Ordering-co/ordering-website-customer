import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the new-password page (/password/reset) is drawn. Its hero (background, color,
// text) and the page's sections (pages.reset_password) belong to `classic`.
export const RESET_PASSWORD = 'reset_password'

// `classic`: the page of today, refined: the hero of the theme, a form with its rule in view and a way to show what is
// typed, the expired link and the success in the form's place. `link_check` (the default): a panel that checks the link
// when the customer arrives, says it expired before anything is typed and lets them ask for another one there; it draws no
// hero and no sections (they stay saved and come back with `classic`).
export const RESET_PASSWORD_TEMPLATE_CLASSIC = 'classic'
export const RESET_PASSWORD_TEMPLATE_LINK_CHECK = 'link_check'

const TEMPLATES = [RESET_PASSWORD_TEMPLATE_CLASSIC, RESET_PASSWORD_TEMPLATE_LINK_CHECK]

// The design of the page, by `components.reset_password.base.template`. A theme without it, or with a value this code does
// not know, is `link_check`, the schema's default (a theme stores only what it changes, so a site that never chose sees the
// default).
export const resetPasswordTemplate = (theme) => {
  // Development only: `?reset_password_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('reset_password_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, RESET_PASSWORD, 'base.template')
  return TEMPLATES.includes(template) ? template : RESET_PASSWORD_TEMPLATE_LINK_CHECK
}
