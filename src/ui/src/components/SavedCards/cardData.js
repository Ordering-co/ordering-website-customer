// What a saved card says about itself. The card comes from the gateway's list: Braintree's rows carry their
// `type_data` ({ brand, last4, ... }, saved by the gateway's plugin), Stripe's the card as it is. Only brand and last 4
// are certain; the expiry and the default mark are shown when the gateway sends them and never guessed.

const BRAND_KEYS = {
  visa: 'visa',
  mastercard: 'mastercard',
  master: 'mastercard',
  mc: 'mastercard',
  amex: 'amex',
  americanexpress: 'amex',
  discover: 'discover',
  diners: 'diners',
  dinersclub: 'diners',
  jcb: 'jcb',
  unionpay: 'unionpay'
}

const BRAND_NAMES = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  discover: 'Discover',
  diners: 'Diners Club',
  jcb: 'JCB',
  unionpay: 'UnionPay'
}

// A card that expires within this many months (this one included) is "expiring soon"
const SOON_MONTHS = 2

const pick = (card, keys) => keys.map((key) => card?.[key]).find((value) => value !== undefined && value !== null && value !== '')

const whole = (value) => {
  const number = parseInt(value, 10)
  return Number.isFinite(number) ? number : null
}

// The expiry in the shapes gateways use: separate month and year, or a text (MM/YY, MM/YYYY, MM-YYYY, YYYY-MM)
const expiryOf = (card) => {
  let month = whole(pick(card, ['exp_month', 'expMonth', 'expiration_month', 'expirationMonth', 'expiry_month']))
  let year = whole(pick(card, ['exp_year', 'expYear', 'expiration_year', 'expirationYear', 'expiry_year']))
  if (!month || !year) {
    const text = String(pick(card, ['expiration_date', 'expirationDate', 'expiry_date', 'expiry', 'exp_date', 'expires']) ?? '').trim()
    const monthFirst = text.match(/^(\d{1,2})\s*[/-]\s*(\d{2}|\d{4})$/)
    const yearFirst = text.match(/^(\d{4})\s*[/-]\s*(\d{1,2})$/)
    if (monthFirst) [month, year] = [whole(monthFirst[1]), whole(monthFirst[2])]
    else if (yearFirst) [year, month] = [whole(yearFirst[1]), whole(yearFirst[2])]
  }
  if (year !== null && year < 100) year += 2000
  return month >= 1 && month <= 12 && year >= 2000 && year <= 2100 ? { month, year } : null
}

/** The brand key of a gateway's brand text: `visa`, `mastercard`, `amex`... or `generic`. */
export const brandKeyOf = (brand) => BRAND_KEYS[String(brand || '').toLowerCase().replace(/[^a-z]/g, '')] || 'generic'

/**
 * A saved card as the page draws it: `{ id, brand (key), brandName (null when the gateway sends none), last4, expiry
 * ('08/27' or null), status ('expired' | 'soon' | 'ok' | null when the expiry is unknown), isDefault, raw }`.
 */
export const normalizeCard = (card, now = new Date()) => {
  const brand = brandKeyOf(card?.brand)
  const rawBrand = String(card?.brand || '').trim()
  const brandName = BRAND_NAMES[brand] || (rawBrand ? rawBrand.charAt(0).toUpperCase() + rawBrand.slice(1) : null)
  const expiry = expiryOf(card)
  const monthsLeft = expiry ? expiry.year * 12 + expiry.month - (now.getFullYear() * 12 + now.getMonth() + 1) : null
  const status = monthsLeft === null ? null : monthsLeft < 0 ? 'expired' : monthsLeft <= SOON_MONTHS ? 'soon' : 'ok'
  return {
    id: card.id,
    brand,
    brandName,
    // never more than the last 4, whatever the gateway sent
    last4: String(card?.last4 ?? '').trim().slice(-4),
    expiry: expiry ? `${String(expiry.month).padStart(2, '0')}/${String(expiry.year % 100).padStart(2, '0')}` : null,
    status,
    isDefault: [true, 1, '1', 'true'].includes(pick(card, ['default', 'is_default', 'isDefault'])),
    raw: card
  }
}

/** The text that says which card it is: "Visa •••• 1881", or what is known of it. A line breaks before the dots, never between them and the digits (non-breaking space). */
export const cardLabel = (card, fallbackName) => {
  const name = card.brandName || fallbackName
  return card.last4 ? `${name} ••••\u00A0${card.last4}` : name
}

/** The API's text of a failed answer: the first one of a list, or the text. */
export const apiMessage = (result) => {
  const first = Array.isArray(result) ? result[0] : result
  const text = typeof first === 'string' ? first : first?.message
  return typeof text === 'string' ? text : ''
}
