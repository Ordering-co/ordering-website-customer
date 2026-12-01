import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the offers page (/promotions) is drawn.
export const PROMOTIONS = 'promotions'

// `classic`: the cards of today, refined: the value first, where it works, when it ends and the code with a Copy button;
// the details in a dialog. `coupon` (the default): each offer is a coupon with its stub, filter chips, the details in
// place (a phone) or in a side panel (a computer) and, with a cart, the button that applies the offer to it.
export const PROMOTIONS_TEMPLATE_CLASSIC = 'classic'
export const PROMOTIONS_TEMPLATE_COUPON = 'coupon'

const TEMPLATES = [PROMOTIONS_TEMPLATE_CLASSIC, PROMOTIONS_TEMPLATE_COUPON]

// The design of the offers page, by `components.promotions.base.template`. A theme without it, or with a value this code
// does not know, is `coupon`, the schema's default (a theme stores only what it changes, so a site that never chose sees
// the default).
export const promotionsTemplate = (theme) => {
  // Development only: `?promotions_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('promotions_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, PROMOTIONS, 'base.template')
  return TEMPLATES.includes(template) ? template : PROMOTIONS_TEMPLATE_COUPON
}
