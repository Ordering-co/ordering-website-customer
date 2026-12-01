import { themeValue } from '~/utils/themeTokens'

// `classic`: the profile of today, refined: one form with a label on every field, one Save button and the account tabs
// on top. `record`: the account as one sheet (the default): each detail is a row that is changed in place, and what is
// missing to order is shown on top.
export const PROFILE_TEMPLATE_CLASSIC = 'classic'
export const PROFILE_TEMPLATE_RECORD = 'record'

const TEMPLATES = [PROFILE_TEMPLATE_CLASSIC, PROFILE_TEMPLATE_RECORD]

// The profile's design, by `components.profile.base.template`. A theme without it, or with a value this code does
// not know, is `record`, the schema's default.
export const profileTemplate = (theme) => {
  // Development only: `?profile_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('profile_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, 'profile', 'base.template')
  return TEMPLATES.includes(template) ? template : PROFILE_TEMPLATE_RECORD
}
