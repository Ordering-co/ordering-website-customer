import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the wallet page (`/wallets`) is drawn.
export const WALLETS = 'wallets'

// `classic`: the wallets of today, refined: one tab for each wallet, the amount in money, the movements by month, and the
// gift cards in a view of their own. `single_page` (the default): every balance on one page; the balance cards choose the
// movements below and the gift cards sit beside them (under them on a phone).
export const WALLETS_TEMPLATE_CLASSIC = 'classic'
export const WALLETS_TEMPLATE_SINGLE_PAGE = 'single_page'

const TEMPLATES = [WALLETS_TEMPLATE_CLASSIC, WALLETS_TEMPLATE_SINGLE_PAGE]

// The design of the wallet page, by `components.wallets.base.template`. A theme without it, or with a value this code does
// not know, is `single_page`, the schema's default.
export const walletsTemplate = (theme) => {
  // Development only: `?wallets_template=<value>` forces a design to compare them without publishing a theme. The condition
  // is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('wallets_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, WALLETS, 'base.template')
  return TEMPLATES.includes(template) ? template : WALLETS_TEMPLATE_SINGLE_PAGE
}
