import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the help page (`/help`) is drawn.
export const HELP = 'help'

// `topics`: today's list refined: each topic is a row that says what is inside and opens on its own page (`/help/:topic`).
// `center`: one page with a search, the last order first, the topics as an accordion and the contact (the default).
export const HELP_TEMPLATE_TOPICS = 'topics'
export const HELP_TEMPLATE_CENTER = 'center'

const TEMPLATES = [HELP_TEMPLATE_TOPICS, HELP_TEMPLATE_CENTER]

// The design of the help page, by `components.help.base.template`. A theme without it, or with a value this code does
// not know, is `center`, the schema's default.
export const helpTemplate = (theme) => {
  // Development only: `?help_template=<value>` forces a design to compare them without publishing a theme. The condition
  // is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('help_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, HELP, 'base.template')
  return TEMPLATES.includes(template) ? template : HELP_TEMPLATE_CENTER
}
