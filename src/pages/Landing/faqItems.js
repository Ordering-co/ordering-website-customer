// The questions of the home page's FAQ (docs/FULL_WEBSITE.md "FAQ"): the owner's when there are any, else the default
// ones written from the store's data. A default question without its data is left out: never a gap or a guess.
import { homeMenu } from './landingReads'
import { directionsUrl } from './sections/Visit'
import { aboutTime, capitalizeFirst, inLine, joinList, orderWays, sentenceCase } from './templates/menu/text'

const MAX_QUESTIONS = 6
const MAX_SECTIONS = 6
const MAX_DISHES = 3
const MAX_STORES = 5

const clean = (value) => String(value ?? '').trim()

/** The owner's questions that have both texts. */
const ownQuestions = (items) => (Array.isArray(items) ? items : [])
  .map((item) => ({ question: clean(item?.question), answer: clean(item?.answer) }))
  .filter((item) => item.question && item.answer)

// t(key, fallback) with its `_name_` parameters filled in (a function replacement: a value with `$` stays as it is)
const filler = (t) => (key, fallback, params = {}) => Object.entries(params)
  .reduce((text, [name, value]) => text.replace(`_${name}_`, () => String(value)), t(key, fallback))

const waysAnswer = (services, t, language) => {
  const ways = orderWays(services, t)
  if (!ways.length) return null
  const list = joinList(ways.map((way) => {
    const time = way.time ? aboutTime(way.time, t) : ''
    return time ? `${way.label} (${time.charAt(0).toLocaleLowerCase(language) + time.slice(1)})` : way.label
  }), language)
  const delivers = !!services.delivery.enabled
  return {
    away: delivers || !!services.pickup.enabled,
    text: [
      t('LANDING_FAQ_WAYS_ANSWER', 'Ways to order: _ways_.', { ways: list }),
      delivers ? t('LANDING_FAQ_WAYS_DELIVERY_NOTE', 'Enter your address when you order to check that delivery reaches you.') : ''
    ].filter(Boolean).join(' ')
  }
}

// one store's questions, and a franchise's (`stores`: its list; the dishes, ways and hours are the main store's)
const storeQuestions = ({ name, business, featured, services, menu, hoursRows, stores, locationsHref, menuPath, t: translate, language }) => {
  if (!business || !name) return []
  const t = filler(translate)
  const franchise = Array.isArray(stores) && stores.length > 1
  const menuLink = { label: t('LANDING_FAQ_SEE_MENU', 'See the menu'), href: menuPath }
  const locationsLink = { label: t('LANDING_FAQ_SEE_LOCATIONS', 'See our locations'), href: locationsHref }
  const items = []
  const add = (question, answer, links = []) => items.push({ question, answer, links })

  const sections = homeMenu(menu || [], 0).map((category) => capitalizeFirst(inLine(category.name), language)).filter(Boolean)
  if (sections.length) {
    const list = joinList(sections.slice(0, MAX_SECTIONS), language)
    add(t('LANDING_FAQ_SERVE_QUESTION', 'What does _name_ serve?', { name }),
      sections.length > MAX_SECTIONS
        ? t('LANDING_FAQ_SERVE_ANSWER_MORE', 'The menu includes _list_, among other sections.', { list })
        : t('LANDING_FAQ_SERVE_ANSWER', 'The menu includes _list_.', { list }),
      [menuLink])
  }

  const dishes = (featured || []).map((dish) => sentenceCase(dish?.name)).filter(Boolean).slice(0, MAX_DISHES)
  if (dishes.length) {
    add(t('LANDING_FAQ_TRY_QUESTION', 'Which dishes should I try at _name_?', { name }),
      t('LANDING_FAQ_TRY_ANSWER', 'Dishes to try include _list_.', { list: joinList(dishes, language) }),
      [menuLink])
  }

  const ways = services ? waysAnswer(services, t, language) : null
  if (ways) {
    add(ways.away
      ? t('LANDING_FAQ_WAYS_QUESTION', 'Does _name_ offer delivery or pickup?', { name })
      : t('LANDING_FAQ_WAYS_QUESTION_OTHER', 'How can I order from _name_?', { name }),
    franchise ? `${ways.text} ${t('LANDING_FAQ_WAYS_VARY', 'Options can vary by location.')}` : ways.text)
  }

  if (franchise) {
    const named = stores.filter((store) => clean(store?.name))
    const list = named.slice(0, MAX_STORES).map((store) => [clean(store.name), clean(store.address)].filter(Boolean).join(', ')).join('; ')
    if (list) {
      const params = { name, count: named.length, list }
      add(t('LANDING_FAQ_WHERE_QUESTION', 'Where is _name_ located?', { name }),
        named.length > MAX_STORES
          ? t('LANDING_FAQ_WHERE_MANY_ANSWER_MORE', '_name_ has _count_ locations, among them: _list_.', params)
          : t('LANDING_FAQ_WHERE_MANY_ANSWER', '_name_ has _count_ locations: _list_.', params),
        [locationsLink])
    }
    add(t('LANDING_FAQ_HOURS_QUESTION', 'What are the opening hours of _name_?', { name }),
      t('LANDING_FAQ_HOURS_VARY_ANSWER', 'Opening hours vary by location. Check the one you want before you order.'),
      [locationsLink])
  } else {
    const address = clean(business.address)
    if (address) {
      add(t('LANDING_FAQ_WHERE_QUESTION', 'Where is _name_ located?', { name }),
        t('LANDING_FAQ_WHERE_ANSWER', '_name_ is at _address_.', { name, address }),
        [{ label: t('GET_DIRECTIONS', 'Get Directions'), href: directionsUrl(business) }])
    }
    if (hoursRows?.length) {
      const week = hoursRows.map((row) => `${capitalizeFirst(row.days, language)}: ${row.hours}`).join('; ')
      add(t('LANDING_FAQ_HOURS_QUESTION', 'What are the opening hours of _name_?', { name }),
        t('LANDING_FAQ_HOURS_ANSWER', 'In the restaurant’s local time: _hours_.', { hours: week }))
    }
  }

  const phone = franchise ? '' : clean(business.phone || business.cellphone)
  add(t('LANDING_FAQ_ORDER_QUESTION', 'How do I order online from _name_?', { name }),
    [
      franchise
        ? t('LANDING_FAQ_ORDER_FRANCHISE_ANSWER', 'Order on this website: choose your location, add your dishes and check out.')
        : t('LANDING_FAQ_ORDER_ANSWER', 'Order on this website: add your dishes, choose how to get them and check out.'),
      phone ? t('LANDING_FAQ_ORDER_PHONE', 'You can also call _phone_.', { phone }) : ''
    ].filter(Boolean).join(' '),
    [
      { label: t('ORDER_NOW', 'Order now'), href: menuPath },
      ...(phone ? [{ label: t('LANDING_CALL', 'Call _phone_', { phone }), href: `tel:${phone.replace(/[^\d+]/g, '')}` }] : [])
    ])
  return items
}

// a marketplace has no store of its own: its name and description, the project's order types, its apps and its sign-up
const marketplaceQuestions = ({ name, description, orderTypes, appStores, partnerHref, menuPath, t: translate, language }) => {
  if (!name) return []
  const t = filler(translate)
  const items = []
  const add = (question, answer, links = []) => items.push({ question, answer, links })
  const storesLink = { label: t('LANDING_SEE_STORES', 'See stores'), href: menuPath }

  if (clean(description)) add(t('LANDING_FAQ_MARKET_ABOUT_QUESTION', 'What is _name_?', { name }), clean(description))
  add(t('LANDING_FAQ_MARKET_ORDER_QUESTION', 'How do I order on _name_?', { name }),
    t('LANDING_FAQ_MARKET_ORDER_ANSWER', 'Enter your address, choose a store, add what you want and check out online.'),
    [storesLink])
  const types = [
    orderTypes?.includes(1) && t('DELIVERY', 'Delivery'),
    orderTypes?.includes(2) && t('PICKUP', 'Pickup'),
    orderTypes?.includes(3) && t('EAT_IN', 'Eat in')
  ].filter(Boolean)
  if (types.length) {
    add(t('LANDING_FAQ_MARKET_WAYS_QUESTION', 'How can I get my order?'),
      t('LANDING_FAQ_MARKET_WAYS_ANSWER', 'Ways to order: _ways_. Each store offers its own.', { ways: joinList(types, language) }))
  }
  add(t('LANDING_FAQ_MARKET_STORES_QUESTION', 'Which stores can I order from?'),
    t('LANDING_FAQ_MARKET_STORES_ANSWER', 'It depends on where you are: enter your address to see the stores available to you.'),
    [storesLink])
  if (appStores?.length) {
    add(t('LANDING_FAQ_MARKET_APP_QUESTION', 'Is there a _name_ app?', { name }),
      t('LANDING_FAQ_MARKET_APP_ANSWER', 'Yes. You can download the app and order from your phone.'),
      appStores)
  }
  if (partnerHref) {
    add(t('LANDING_FAQ_MARKET_PARTNER_QUESTION', 'Can my business join _name_?', { name }),
      t('LANDING_FAQ_MARKET_PARTNER_ANSWER', 'Yes. Send your business details through the sign-up form.'),
      [{ label: t('LANDING_PARTNER_CTA', 'Partner with us'), href: partnerHref }])
  }
  return items
}

/**
 * The questions the FAQ paints.
 * @param {object} data what the page knows: `{ mode, name, menuPath, t, language }` plus, for a store or a franchise,
 *   `{ business, featured, services, menu, hoursRows, stores, locationsHref }` and, for a marketplace,
 *   `{ description, orderTypes, appStores, partnerHref }`
 * @param {{ question: string, answer: string }[]} [ownerItems] the owner's, already in the page's language; empty or
 *   absent: the defaults
 * @returns {{ question: string, answer: string, links?: { label: string, href: string }[] }[]}
 */
export const getFaqItems = (data, ownerItems) => {
  const own = ownQuestions(ownerItems)
  if (own.length) return own
  const build = data?.mode === 'marketplace' ? marketplaceQuestions : storeQuestions
  return build(data || {}).slice(0, MAX_QUESTIONS)
}
