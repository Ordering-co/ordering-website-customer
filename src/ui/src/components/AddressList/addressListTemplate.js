import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the full list of saved addresses is drawn (the profile's addresses page
// and its "Saved places" view). The address picker of the header, the checkout and the product window keep their own,
// compact list.
export const ADDRESS_LIST = 'address_list'

// `classic`: the list of today, refined: one way to choose (the circle), Edit and Delete in words, a window to add or edit
// (the default). `map_list`: a map beside the list with a pin for each address; adding and editing happen in the same
// column, in two steps, with no window.
export const ADDRESS_LIST_TEMPLATE_CLASSIC = 'classic'
export const ADDRESS_LIST_TEMPLATE_MAP_LIST = 'map_list'

const TEMPLATES = [ADDRESS_LIST_TEMPLATE_CLASSIC, ADDRESS_LIST_TEMPLATE_MAP_LIST]

// The design of the full address list, by `components.address_list.base.template`. A theme without it, or with a value
// this code does not know, is `classic`, the schema's default. (`base.layout` is another thing: where the addresses open.)
export const addressListTemplate = (theme) => {
  // Development only: `?address_list_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('address_list_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, ADDRESS_LIST, 'base.template')
  return TEMPLATES.includes(template) ? template : ADDRESS_LIST_TEMPLATE_CLASSIC
}
