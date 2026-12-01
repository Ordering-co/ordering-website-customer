import { describe, expect, it } from 'vitest'
import { isGuestCheckoutAllowed } from '../guestCheckout'

const configs = (enabled, types) => ({
  guest_checkout_enabled: { value: enabled },
  allowed_order_types_guest_checkout: { value: types }
})

describe('guest checkout permission', () => {
  it.each([undefined, '0', 0, false, 'false'])('denies disabled or missing flag %s', enabled => {
    expect(isGuestCheckoutAllowed(configs(enabled, 'delivery'), 1)).toBe(false)
  })

  it.each(['1', 1, true])('accepts enabled flag %s from effective configs', enabled => {
    expect(isGuestCheckoutAllowed(configs(enabled, 'delivery'), 1)).toBe(true)
  })

  it.each(['delivery|pickup', 'delivery, pickup', ['delivery', 'pickup']])('accepts supported type lists %s', types => {
    expect(isGuestCheckoutAllowed(configs('1', types), 2)).toBe(true)
  })

  it('matches complete tokens and includes catering types', () => {
    const settings = configs('1', 'seatdelivery|catering_delivery|catering_pickup')
    expect(isGuestCheckoutAllowed(settings, 1)).toBe(false)
    expect(isGuestCheckoutAllowed(settings, 6)).toBe(true)
    expect(isGuestCheckoutAllowed(settings, 7)).toBe(true)
    expect(isGuestCheckoutAllowed(settings, 8)).toBe(true)
  })

  it('does not implicitly authorize missing, malformed or unknown types', () => {
    expect(isGuestCheckoutAllowed(configs('1'), 1)).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', {}), 1)).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', 'delivery'), undefined)).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', 'delivery'), 10)).toBe(false)
  })

  // a reservation is one more guest order type
  it('a reservation (9) is allowed only when the settings list it', () => {
    expect(isGuestCheckoutAllowed(configs('1', 'delivery|reservation'), 9)).toBe(true)
    expect(isGuestCheckoutAllowed(configs('1', ['reservation']), 9)).toBe(true)
    expect(isGuestCheckoutAllowed(configs('1', 'delivery|pickup'), 9)).toBe(false)
    expect(isGuestCheckoutAllowed(configs('0', 'reservation'), 9)).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', 'reservation'), 1)).toBe(false)
  })

  // One store and the entry store no longer skip the settings
  it('the settings rule on every site: a third argument (the old guestStore option) changes nothing', () => {
    expect(isGuestCheckoutAllowed(configs(false, ''), 1, { guestStore: true })).toBe(false)
    expect(isGuestCheckoutAllowed(configs('0', {}), undefined, { guestStore: true })).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', 'pickup'), 1, { guestStore: true })).toBe(false)
    expect(isGuestCheckoutAllowed(configs('1', 'delivery'), 1, { guestStore: false })).toBe(true)
    expect(isGuestCheckoutAllowed(configs('1', 'delivery'), 1)).toBe(true)
    expect(isGuestCheckoutAllowed(configs(false, ''), 1)).toBe(false)
  })
})
