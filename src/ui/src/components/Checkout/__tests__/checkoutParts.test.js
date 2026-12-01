import { describe, expect, it, vi } from 'vitest'
import { formatCustomerPhone, labelWithAmount, savedCustomerPhone } from '../checkoutParts'

// the real phone formatter, not the setup's identity
vi.unmock('react-phone-number-input')

describe('formatCustomerPhone', () => {
  it('reads a number as the store will: international, with its spaces', () => {
    expect(formatCustomerPhone('+12125550148')).toBe('+1 212 555 0148')
  })

  it('shows what is written while the number is incomplete, and nothing when nothing is', () => {
    expect(formatCustomerPhone('+1212')).toBe('+1 212')
    expect(formatCustomerPhone('')).toBe('')
    expect(formatCustomerPhone(null)).toBe('')
  })
})

describe('savedCustomerPhone', () => {
  it('joins the country code and the number of a guest or a customer', () => {
    expect(savedCustomerPhone({ guest_id: 'g', guest_cellphone: '2125550148', country_phone_code: '1' })).toBe('+1 212 555 0148')
    expect(savedCustomerPhone({ cellphone: '(212) 555-0148', country_phone_code: '+1' })).toBe('+1 212 555 0148')
  })

  it('a number with no country code is shown as it is; none is empty', () => {
    expect(savedCustomerPhone({ cellphone: '555 0148' })).toBe('555 0148')
    expect(savedCustomerPhone({})).toBe('')
  })
})

describe('labelWithAmount', () => {
  it('puts the words first and the amount after a dot, as e2e and docs find the button', () => {
    expect(labelWithAmount('Place Order', '$24.50')).toBe('Place Order · $24.50')
    expect(labelWithAmount('Continue to payment', '$24.50')).toMatch(/^Continue to payment/)
  })

  it('has no dot without an amount', () => {
    expect(labelWithAmount('Place Order', '')).toBe('Place Order')
  })
})
