import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the favorites page (stores, dishes and orders to repeat) is drawn.
export const FAVORITES = 'favorites'

// `classic`: today's page, refined: real tabs with a count, one list at a time. `sections`: one page with a section for
// each kind (the default), an index on desktop and a way to reorder from it.
export const FAVORITES_TEMPLATE_CLASSIC = 'classic'
export const FAVORITES_TEMPLATE_SECTIONS = 'sections'

const TEMPLATES = [FAVORITES_TEMPLATE_CLASSIC, FAVORITES_TEMPLATE_SECTIONS]

// The design of the favorites page, by `components.favorites.base.template`. A theme without it, or with a value this
// code does not know, is `sections`, the schema's default.
export const favoritesTemplate = (theme) => {
  // Development only: `?favorites_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('favorites_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, FAVORITES, 'base.template')
  return TEMPLATES.includes(template) ? template : FAVORITES_TEMPLATE_SECTIONS
}
