import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the verification page (/verify) is drawn.
export const USER_VERIFICATION = 'user_verification'

// `classic`: the page of today, refined: one column of 420 px with a box for each digit, the destination in full, when the
// code expires and when it can be sent again, and every error on the page. `checklist` (the default): the context of the
// order beside the list of what the site asks for, one row per thing, only the current one open, with a single code field.
export const USER_VERIFICATION_TEMPLATE_CLASSIC = 'classic'
export const USER_VERIFICATION_TEMPLATE_CHECKLIST = 'checklist'

const TEMPLATES = [USER_VERIFICATION_TEMPLATE_CLASSIC, USER_VERIFICATION_TEMPLATE_CHECKLIST]

// The design of the verification page, by `components.user_verification.base.template`. A theme without it, or with a
// value this code does not know, is `checklist`, the schema's default (a theme stores only what it changes, so a site that
// never chose sees the default).
export const userVerificationTemplate = (theme) => {
  // Development only: `?user_verification_template=<value>` forces a design to compare them without publishing a theme.
  // The condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('user_verification_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, USER_VERIFICATION, 'base.template')
  return TEMPLATES.includes(template) ? template : USER_VERIFICATION_TEMPLATE_CHECKLIST
}
