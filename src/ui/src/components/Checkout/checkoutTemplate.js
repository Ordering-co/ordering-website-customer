import { themeValue } from '~/utils/themeTokens'
import { CHECKOUT } from './checkoutTheme'

// `classic`: the checkout of today, in two steps (your details, then payment), refined (the default). `single_page`:
// when, who and how to pay as blocks of one page, with the place order button and its amount always in view.
// `steps`: one question per screen and a review with a Change on every line.
export const CHECKOUT_TEMPLATE_CLASSIC = 'classic'
export const CHECKOUT_TEMPLATE_SINGLE_PAGE = 'single_page'
export const CHECKOUT_TEMPLATE_STEPS = 'steps'

const TEMPLATES = [CHECKOUT_TEMPLATE_CLASSIC, CHECKOUT_TEMPLATE_SINGLE_PAGE, CHECKOUT_TEMPLATE_STEPS]

// The checkout's design, by `components.checkout.base.template`. A theme without it, or with a value this code
// does not know, is `classic`, the schema's default.
export const checkoutTemplate = (theme) => {
  // Development only: `?checkout_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('checkout_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, CHECKOUT, 'base.template')
  return TEMPLATES.includes(template) ? template : CHECKOUT_TEMPLATE_CLASSIC
}
