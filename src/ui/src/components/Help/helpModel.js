import { themeValue } from '~/utils/themeTokens'
// themePages reads only the `pages` block: ~/utils/themeSchema would pull the whole schema into the entry chunk
import { pageSections } from '~/utils/themePages'
import { HELP } from './helpTemplate'

/**
 * The three topics of the help page. Each one is a page of the site's CMS (`slug`); `n` is the number the documentation's
 * controls have always used (`help-topic-1`). The names and descriptions are the interface's, not the CMS's.
 */
export const TOPICS = [
  { id: 'order', n: 1, slug: 'helpOrder', icon: 'receipt' },
  { id: 'account', n: 2, slug: 'helpAccountAndPayment', icon: 'creditCard' },
  { id: 'guide', n: 3, slug: 'helpOrderingGuide', icon: 'book' }
]

export const topicById = (id) => TOPICS.find((topic) => topic.id === id)

export const topicName = (t, topic) => ({
  order: t('HELP_WITH_AN_ORDER', 'Help with an order'),
  account: t('ACCOUNT_AND_PAYMENT_OPTIONS', 'Account and Payment Options'),
  guide: t('GUIDE_TO_ORDERING', 'Guide to Ordering')
}[topic.id])

export const topicDescription = (t, topic) => ({
  order: t('HELP_TOPIC_ORDER_DESC', 'A late or missing order, or something you want to change'),
  account: t('HELP_TOPIC_ACCOUNT_DESC', 'Your account, saved cards and payment methods'),
  guide: t('HELP_TOPIC_GUIDE_DESC', 'How to place an order, step by step')
}[topic.id])

/** `_name_` placeholders of a translated sentence. */
export const fill = (text, values = {}) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, value), text)

/**
 * The contact of the help page, from `components.help.base` of the theme (`contact_phone`, `contact_email`,
 * `contact_hours`): each one trimmed, '' when empty.
 */
export const helpContact = (theme) => {
  const read = (key) => {
    const value = themeValue(theme, HELP, `base.${key}`)
    return typeof value === 'string' ? value.trim() : ''
  }
  return { phone: read('contact_phone'), email: read('contact_email'), hours: read('contact_hours') }
}

/** The contact section hides when the phone, the email and the hours are all empty. */
export const hasContact = (contact) => !!(contact.phone || contact.email || contact.hours)

/** `tel:` of a phone as the customer wrote it (spaces, dashes and brackets out). */
export const phoneHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** The order the help center paints its sections in when the theme saved none of its own: the customer's order first. */
export const CENTER_ORDER = ['last_order', 'help_topics', 'contact']

const sameSections = (a, b) => a.length === b.length && a.every((section, i) => section?.key === b[i].key && section?.visible === b[i].visible)

/**
 * Whether the theme keeps an order or a visibility of its own for the sections of `pages.help` (what the builder saves). The
 * theme's values come complete (a theme that saved nothing has the schema's list), so a list that differs from the schema's
 * is what was saved; one equal to it reads as the default, which shows the same sections.
 */
export const savedHelpSections = (theme) => {
  const defaults = pageSections(null, 'help')
  return [theme?.values?.pages?.help?.sections, theme?.values?.platforms?.mobile_web?.pages?.help?.sections]
    .some((list) => Array.isArray(list) && !sameSections(list, defaults))
}
