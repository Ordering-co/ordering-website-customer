import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the results of the store search are drawn.
export const BUSINESS_SEARCH = 'business_search'

// `classic`: today's search, refined: each store with the dishes that match underneath. `dishes`: a grid of dishes and
// the stores in rows, with chips to see everything, only dishes or only stores (the default).
export const BUSINESS_SEARCH_TEMPLATE_CLASSIC = 'classic'
export const BUSINESS_SEARCH_TEMPLATE_DISHES = 'dishes'

const TEMPLATES = [BUSINESS_SEARCH_TEMPLATE_CLASSIC, BUSINESS_SEARCH_TEMPLATE_DISHES]

// The design of the search results, by `components.business_search.base.template`. A theme without it, or with a value
// this code does not know, is `dishes`, the schema's default.
export const businessSearchTemplate = (theme) => {
  // Development only: `?business_search_template=<value>` forces a design to compare them without publishing a theme.
  // The condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('business_search_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, BUSINESS_SEARCH, 'base.template')
  return TEMPLATES.includes(template) ? template : BUSINESS_SEARCH_TEMPLATE_DISHES
}
