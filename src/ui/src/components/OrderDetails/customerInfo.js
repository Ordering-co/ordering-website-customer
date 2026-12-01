import { guestCellphone, guestEmail } from '~/utils/guestContact'
import { toLangKey } from './layouts/Tracking/trackingUtils'

// What an order's page says about who ordered. The page of a guest's order opens from a link that can be
// shared, so the contact data is shown in part: the name is whole (it is what is said at the counter), the
// phone shows its last four digits and the email its first letter and its domain.

const MASK = '•••'

/** `•••• 4567`: only the last four digits of a phone number. Empty when it has fewer than four digits. */
export const maskPhone = (phone) => {
  const digits = String(phone ?? '').replace(/\D/g, '')
  return digits.length < 4 ? '' : `•••• ${digits.slice(-4)}`
}

/** `a•••@gmail.com`: the first letter of the user and the domain. Empty when it is not an email address. */
export const maskEmail = (email) => {
  const value = String(email ?? '').trim()
  const at = value.lastIndexOf('@')
  if (at < 1 || at === value.length - 1) return ''
  const [first] = Array.from(value.slice(0, at))
  return `${first}${MASK}${value.slice(at)}`
}

const text = (value) => (typeof value === 'string' ? value.trim() : '')

/**
 * What the page shows of the person who ordered, from the order's `customer` (its name, lastname, cellphone or
 * phone, email, address and address notes), the business' name and address and the order's comment. Each value
 * is a string, empty when the order has none; `hide` (the theme's `confirmation.customer.*` visibility) removes
 * the ones a store hides. The name is never hidden.
 */
export const orderCustomerInfo = (order, { hideEmail = false, hidePhone = false, hideAddress = false } = {}) => {
  const customer = order?.customer ?? {}
  const name = [text(customer.name), text(customer.lastname)].filter(Boolean).join(' ')
  const delivery = [1, 7].includes(order?.delivery_type)
  return {
    name,
    phone: hidePhone ? '' : maskPhone(guestCellphone(customer) || customer.phone),
    email: hideEmail ? '' : maskEmail(guestEmail(customer)),
    // the delivery address is the customer's, whole as the page always showed it
    address: delivery && !hideAddress ? text(customer.address) : '',
    addressNotes: delivery && !hideAddress ? text(customer.address_notes) : '',
    pickupName: delivery ? '' : name,
    pickupPoint: delivery ? '' : text(order?.business?.address),
    storeName: text(order?.business?.name),
    comment: text(order?.comment)
  }
}

/**
 * How the order was paid, from its `paymethod`, `paymethod_data` (a card's brand and last four digits) or, last,
 * its first payment event's gateway. `name` is the key-ready name for the language lookup.
 */
export const orderPayment = (order) => {
  const data = order?.paymethod_data ?? {}
  const brand = text(data.card?.brand || data.brand)
  const last4 = text(String(data.card?.last4 || data.last4 || ''))
  const name = text(order?.paymethod?.name) || text(data.name)
  // a method with no name of its own: its gateway, as the bill names it (its key in the language, else the
  // gateway's words capitalized)
  const gateway = text(order?.payment_events?.find?.((event) => event?.paymethod?.gateway)?.paymethod?.gateway)
  if (name) return { brand, last4, label: name, key: toLangKey(name) }
  const words = gateway.replace(/_/g, ' ').toLowerCase()
  return { brand, last4, label: words.charAt(0).toUpperCase() + words.slice(1), key: gateway.toUpperCase() }
}
