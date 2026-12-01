// What an offer says, as text, from the fields the API gives it. No React: both designs of the offers page read the same
// facts, and every line here is something the offer's own data proves (nothing is promised that the data does not say).

const DAY_MS = 24 * 60 * 60 * 1000

// Lowercase and without accents, so "cafe" finds "Café"
export const normalize = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()

// The code a customer types (a coupon offer), or '' (an offer that applies by itself)
export const offerCode = (offer) => (offer?.type === 2 && offer?.coupon ? String(offer.coupon) : '')

export const businessesOf = (offer) => (Array.isArray(offer?.businesses) ? offer.businesses.filter(Boolean) : [])

/**
 * The offers whose name, or the name of a store they serve, has the text. Where the page belongs to one store
 * (`withStores` false) only the offer's name counts: every offer is that store's.
 */
export const filterOffers = (offers, query, { withStores = true } = {}) => {
  const needle = normalize(query)
  if (!needle) return offers
  return offers.filter((offer) => (
    normalize(offer?.name).includes(needle) ||
    (withStores && businessesOf(offer).some((business) => normalize(business?.name).includes(needle)))
  ))
}

// The API sends UTC as `YYYY-MM-DD HH:mm:ss` (as UtilsContext.parseDate reads it)
export const parseOfferDate = (value) => {
  if (!value) return null
  const text = String(value)
  const date = new Date(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(text) ? `${text.replace(' ', 'T')}Z` : text)
  return Number.isNaN(date.getTime()) ? null : date
}

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())

/**
 * When the offer ends, counted in the customer's calendar days: `{ kind: 'today' | 'tomorrow' | 'days' | 'date' |
 * 'ended', days, date }`, or null for an offer with no end. `days` is the count up to 14; farther than that the date says it.
 */
export const endsIn = (end, now = new Date()) => {
  const date = parseOfferDate(end)
  if (!date) return null
  if (date.getTime() < now.getTime()) return { kind: 'ended', days: 0, date }
  const days = Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS)
  if (days === 0) return { kind: 'today', days, date }
  if (days === 1) return { kind: 'tomorrow', days, date }
  return { kind: days <= 14 ? 'days' : 'date', days, date }
}

// An offer that ends today or tomorrow is the one to hurry for
export const isUrgent = (ends) => ends?.kind === 'today' || ends?.kind === 'tomorrow'

export const endsText = (ends, { t, parseDate, end }) => {
  if (!ends) return ''
  if (ends.kind === 'ended') return t('PROMO_ENDED', 'Ended')
  if (ends.kind === 'today') return t('PROMO_ENDS_TODAY', 'Ends today')
  if (ends.kind === 'tomorrow') return t('PROMO_ENDS_TOMORROW', 'Ends tomorrow')
  if (ends.kind === 'days') return t('PROMO_ENDS_IN_DAYS', 'Ends in _count_ days').replace('_count_', String(ends.days))
  return t('PROMO_ENDS_ON', 'Until _date_').replace('_date_', parseDate(end, { outputFormat: 'MMM DD, YYYY' }))
}

// The offer's value first: "30%", "$5.00" or "Free delivery", and what it comes off of
export const offerValue = (offer, { t, parsePrice }) => {
  const rate = Number(offer?.rate)
  const percent = Number(offer?.rate_type) === 1
  const free = Number(offer?.target) === 2 && percent && rate === 100
  if (free) return { text: t('PROMO_FREE_DELIVERY', 'Free delivery'), note: '', free: true }
  const text = percent ? `${rate}%` : parsePrice(rate)
  const note = Number(offer?.target) === 2
    ? t('PROMO_OFF_DELIVERY', 'off delivery')
    : Number(offer?.target) === 3
      ? t('PROMO_OFF_SERVICE_FEE', 'off the service fee')
      : t('PROMO_OFF_ORDER', 'off your order')
  return { text, note, free: false }
}

const targetName = (offer, t) => (
  Number(offer?.target) === 1
    ? t('SUBTOTAL', 'Subtotal')
    : Number(offer?.target) === 2
      ? t('DELIVERY_FEE', 'Delivery fee')
      : t('SERVICE_FEE', 'Service fee')
)

/**
 * The conditions that are true of this offer, one line each: what it applies to, its minimum, its cap and its limit per
 * customer. A condition the data does not state is not written ("or while stocks last" is never one).
 */
export const conditionLines = (offer, { t, parsePrice }) => {
  const lines = [{ key: 'target', text: `${t('APPLIES_TO', 'Applies to')}: ${targetName(offer, t)}` }]
  if (Number(offer?.minimum) > 0) lines.push({ key: 'minimum', text: `${t('PROMO_MINIMUM_ORDER', 'Minimum order')}: ${parsePrice(offer.minimum)}` })
  if (Number(offer?.max_discount) > 0) lines.push({ key: 'max', text: `${t('MAX_DISCOUNT_ALLOWED', 'Max discount allowed')}: ${parsePrice(offer.max_discount)}` })
  const perUser = Number(offer?.limit_per_user)
  if (perUser > 0) {
    lines.push({
      key: 'limit',
      text: perUser === 1
        ? t('PROMO_LIMIT_ONE_PER_CUSTOMER', '1 use per customer')
        : t('PROMO_LIMIT_PER_CUSTOMER', '_count_ uses per customer').replace('_count_', String(perUser))
    })
  }
  return lines
}

// "Valid until Dec 1, 2026" or, for an offer that has not started, "Valid from … until …"
export const validityText = (offer, { t, parseDate, now = new Date() }) => {
  if (!parseOfferDate(offer?.end)) return ''
  const format = { outputFormat: 'MMM DD, YYYY' }
  const start = parseOfferDate(offer?.start)
  return start && start.getTime() > now.getTime()
    ? t('PROMO_VALID_FROM_UNTIL', 'Valid from _start_ until _end_').replace('_start_', parseDate(offer.start, format)).replace('_end_', parseDate(offer.end, format))
    : t('PROMO_VALID_UNTIL', 'Valid until _date_').replace('_date_', parseDate(offer.end, format))
}

// Where it works, in one line: "Only at Fast Bite", "Fast Bite and Pizza Hut", "Fast Bite and 9 more stores"
export const storesText = (offer, { t }) => {
  const stores = businessesOf(offer)
  if (!stores.length) return ''
  if (stores.length === 1) return t('PROMO_ONLY_AT', 'Only at _store_').replace('_store_', stores[0].name)
  if (stores.length === 2) return t('PROMO_STORES_TWO', '_first_ and _second_').replace('_first_', stores[0].name).replace('_second_', stores[1].name)
  return t('PROMO_STORES_MORE', '_store_ and _count_ more stores').replace('_store_', stores[0].name).replace('_count_', String(stores.length - 1))
}

// The chip filters of the coupon design: all, the ones that apply by themselves and the ones with a code
export const OFFER_FILTERS = ['all', 'auto', 'code']
export const filterByKind = (offers, kind) => (
  kind === 'code' ? offers.filter((offer) => offerCode(offer)) : kind === 'auto' ? offers.filter((offer) => !offerCode(offer)) : offers
)
export const kindCounts = (offers) => ({
  all: offers.length,
  auto: filterByKind(offers, 'auto').length,
  code: filterByKind(offers, 'code').length
})
