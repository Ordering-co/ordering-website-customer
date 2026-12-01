import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the orders page (/profile/orders) is drawn. The orders embedded in the store
// search ("Previously ordered") keep their own list.
export const ORDERS_PAGE = 'orders_page'

// `classic`: the page of today, refined: cards by group (upcoming, active, past) with the status in words, the dishes and
// the actions named, and tabs with counts only when there is more than one thing to show. `timeline` (the default):
// "Now" on top with the steps of every order in progress, "Order again" with the dishes of always and a history that can
// be searched and filtered by store.
export const ORDERS_PAGE_TEMPLATE_CLASSIC = 'classic'
export const ORDERS_PAGE_TEMPLATE_TIMELINE = 'timeline'

const TEMPLATES = [ORDERS_PAGE_TEMPLATE_CLASSIC, ORDERS_PAGE_TEMPLATE_TIMELINE]

// The design of the orders page, by `components.orders_page.base.template`. A theme without it, or with a value this code
// does not know, is `timeline`, the schema's default.
export const ordersPageTemplate = (theme) => {
  // Development only: `?orders_page_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('orders_page_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, ORDERS_PAGE, 'base.template')
  return TEMPLATES.includes(template) ? template : ORDERS_PAGE_TEMPLATE_TIMELINE
}
