import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the page of saved cards (`/profile/cards`) is drawn.
export const SAVED_CARDS = 'saved_cards'

// `list` (Clear list, the default): the list of before, refined: each card with its brand drawn, its last 4 digits, its
// expiry when the gateway gives it and Remove in words. `wallet`: each card drawn as a card, with its details beside it
// (a sheet on a phone) and an expired card flagged on top.
export const SAVED_CARDS_TEMPLATE_LIST = 'list'
export const SAVED_CARDS_TEMPLATE_WALLET = 'wallet'

const TEMPLATES = [SAVED_CARDS_TEMPLATE_LIST, SAVED_CARDS_TEMPLATE_WALLET]

// The design of the saved cards, by `components.saved_cards.base.template`. A theme without it, or with a value this
// code does not know, is `list`, the schema's default.
export const savedCardsTemplate = (theme) => {
  // Development only: `?saved_cards_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('saved_cards_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, SAVED_CARDS, 'base.template')
  return TEMPLATES.includes(template) ? template : SAVED_CARDS_TEMPLATE_LIST
}
