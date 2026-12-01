import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the page of sessions (`/sessions`) is drawn.
export const SESSIONS = 'sessions'

// `list`: the list of before, refined: this device first, Sign out in words, "Sign out the others" as the main action.
// `device` (This device and the others, the default): this device in its own card and the others below, grouped by when
// they signed in, with a help for a device the customer does not recognize.
export const SESSIONS_TEMPLATE_LIST = 'list'
export const SESSIONS_TEMPLATE_DEVICE = 'device'

const TEMPLATES = [SESSIONS_TEMPLATE_LIST, SESSIONS_TEMPLATE_DEVICE]

// The design of the sessions, by `components.sessions.base.template`. A theme without it, or with a value this code does
// not know, is `device`, the schema's default.
export const sessionsTemplate = (theme) => {
  // Development only: `?sessions_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('sessions_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, SESSIONS, 'base.template')
  return TEMPLATES.includes(template) ? template : SESSIONS_TEMPLATE_DEVICE
}
