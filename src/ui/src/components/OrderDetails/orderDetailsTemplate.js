import { themeValue } from '~/utils/themeTokens'
import { ORDER_DETAILS } from '~/utils/orderTheme'

// `receipt`: the status band, the timeline with the time of each step, where to pick up and the receipt with
// photos (the default). `classic`: the cards of the order's page, with the status in plain words and four named
// steps. `live`: the map on top and a sheet over it with the time, the steps and the driver.
export const ORDER_TEMPLATE_RECEIPT = 'receipt'
export const ORDER_TEMPLATE_CLASSIC = 'classic'
export const ORDER_TEMPLATE_LIVE = 'live'

const TEMPLATES = [ORDER_TEMPLATE_RECEIPT, ORDER_TEMPLATE_CLASSIC, ORDER_TEMPLATE_LIVE]

// The order page's design, by `components.order_details.base.template`. A theme without it, or with a value this
// code does not know, is `receipt`, the schema's default.
export const orderDetailsTemplate = (theme) => {
  // Development only: `?order_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('order_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, ORDER_DETAILS, 'base.template')
  return TEMPLATES.includes(template) ? template : ORDER_TEMPLATE_RECEIPT
}
