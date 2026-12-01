// Presentation helpers for the names a store's menu arrives with: capitals ("UDON & NOODLES 麵") and a suffix in
// another script. Nothing here changes what the store saved; it only reads better on the page.

import { homeMenu } from '../../landingReads.js'

const CJK = /[\u3001-\u30ff\u3400-\u9fff\uf900-\ufaff]+/g

/** "UDON & NOODLES" → "Udon & noodles"; a name with any lowercase letter stays as it is. */
export const sentenceCase = (name) => {
  const text = String(name || '').trim()
  return text && text === text.toUpperCase() && text !== text.toLowerCase() ? text.charAt(0) + text.slice(1).toLowerCase() : text
}

/** A category name for running text: without its suffix in another script, in lower case when it came in capitals. */
export const inLine = (name) => {
  const text = String(name || '').replace(CJK, '').replace(/[\s&/,-]+$/, '').replace(/\s{2,}/g, ' ').trim()
  return text === text.toUpperCase() ? text.toLowerCase() : text
}

/** "A, B and C" in the page's language. */
export const joinList = (items, language) => {
  try {
    return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(items)
  } catch {
    return items.join(', ')
  }
}

/**
 * A phrase that starts with a capital: only its first letter changes, in the page's language (`toLocaleUpperCase`:
 * "i" is "İ" in Turkish), and what follows stays as it came. An empty phrase stays empty.
 */
export const capitalizeFirst = (text, locale) => {
  const value = String(text || '')
  const [first] = value
  if (!first) return value
  let upper
  try {
    upper = first.toLocaleUpperCase(locale)
  } catch {
    upper = first.toUpperCase()
  }
  return upper + value.slice(first.length)
}

/**
 * The kind of food, read from the menu (`useStoreLanding`'s `menu.data`): its first four categories as a phrase in the
 * page's language, starting with a capital ("Donburi, black curry, udon & noodles and nabe"). Empty without categories.
 */
export const cuisineLine = (menu, language) => {
  const names = menu ? homeMenu(menu, 0).map((category) => inLine(category.name)).filter(Boolean).slice(0, 4) : []
  return names.length ? capitalizeFirst(joinList(names, language), language) : ''
}

/**
 * The contents of a combo from its description: "A complete meal with 1 Donburi + 1 Side(3pcs) + 1 Drink" →
 * ["1 Donburi", "1 Side (3pcs)", "1 Drink"]; null when the description does not list parts.
 */
export const dealParts = (description) => {
  const text = String(description || '').trim()
  if (!/\+/.test(text)) return null
  const parts = text.replace(/^.*?\bwith\s+/i, '').split(/\s*\+\s*/).map((part) => part.replace(/(\S)\(/, '$1 (').trim()).filter(Boolean)
  return parts.length > 1 ? parts : null
}

/**
 * The ways to order the store has (`useStoreLanding`'s `services.data`), in the order the page tells them: each
 * `{ key, label, icon, help, time }` (`time`: minutes or null; `help`: the way's own line). Translated here, so
 * the hero, the information strip and Visit say the same. None: an empty list.
 * @param {{ delivery: object, pickup: object, eatin: object }|null} services
 * @param {Function} t the language's translator
 */
export const orderWays = (services, t) => (services
  ? [
      services.delivery.enabled && { key: 'delivery', label: t('DELIVERY', 'Delivery'), icon: 'truckDelivery', help: t('ORDERTYPE_DESCRIPTION_DELIVERY', 'We bring your order to your door'), time: services.delivery.time },
      services.pickup.enabled && { key: 'pickup', label: t('PICKUP', 'Pickup'), icon: 'bag', help: t('ORDERTYPE_DESCRIPTION_PICKUP', 'Order ahead and pick it up at the store'), time: services.pickup.time },
      services.eatin.enabled && { key: 'eatin', label: t('EAT_IN', 'Eat in'), icon: 'locationFood', help: t('ORDERTYPE_DESCRIPTION_EATIN', 'Order ahead and enjoy it at the restaurant'), time: null }
    ].filter(Boolean)
  : [])

/** "About 30 min" for a way's time in minutes. */
export const aboutTime = (minutes, t) => t('LANDING_ABOUT_TIME', 'About _time_').replace('_time_', t('LANDING_MINUTES_SHORT', '_minutes_ min').replace('_minutes_', minutes))

/**
 * The state of the store as the page tells it ("Open now until 01:45", "Closed, opens 12:00"): `text` is the state and `rest`
 * what follows it with its joint (a space after an open state, a comma after a closed one).
 */
export const statusParts = (status) => ({ text: status.text, rest: status.detail ? `${status.open ? ' ' : ', '}${status.detail}` : '' })
