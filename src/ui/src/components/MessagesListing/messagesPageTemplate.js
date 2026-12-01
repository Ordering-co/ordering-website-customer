import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how the customer's messages page (`/messages`) is drawn: the list of
// conversations, the chat and, in `context`, the order beside it.
export const MESSAGES_PAGE = 'messages_page'

// `classic`: the inbox of today, refined: one row per order, the store and the driver chosen inside the chat.
// `context` (the default): one row per person (the store and the driver apart), the order's state pinned in the
// chat and, on a wide screen, the order in a third column.
export const MESSAGES_PAGE_TEMPLATE_CLASSIC = 'classic'
export const MESSAGES_PAGE_TEMPLATE_CONTEXT = 'context'

const TEMPLATES = [MESSAGES_PAGE_TEMPLATE_CLASSIC, MESSAGES_PAGE_TEMPLATE_CONTEXT]

// The design of the messages page, by `components.messages_page.base.template`. A theme without it, or with a value
// this code does not know, is `context`, the schema's default.
export const messagesPageTemplate = (theme) => {
  // Development only: `?messages_page_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('messages_page_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, MESSAGES_PAGE, 'base.template')
  return TEMPLATES.includes(template) ? template : MESSAGES_PAGE_TEMPLATE_CONTEXT
}
