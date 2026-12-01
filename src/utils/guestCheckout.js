const guestOrderTypes = {
  1: 'delivery',
  2: 'pickup',
  3: 'eatin',
  4: 'curbside',
  5: 'drivethru',
  6: 'seatdelivery',
  7: 'catering_delivery',
  8: 'catering_pickup',
  9: 'reservation'
}

export const isGuestCheckoutEnabled = (configs) => {
  const value = configs?.guest_checkout_enabled?.value
  return value === true || value === 1 || value === '1'
}

export const isGuestOrderTypeAllowed = (configs, orderType) => {
  const token = guestOrderTypes[orderType]
  const value = configs?.allowed_order_types_guest_checkout?.value
  const entries = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[|,]/) : []
  return !!token && entries.some(entry => typeof entry === 'string' && entry.trim() === token)
}

/**
 * Whether guest checkout is allowed: the project's settings say so for this
 * order type, on every site (One store or not) and whatever page the visitor
 * entered on.
 */
export const isGuestCheckoutAllowed = (configs, orderType) => (
  isGuestCheckoutEnabled(configs) && isGuestOrderTypeAllowed(configs, orderType)
)
