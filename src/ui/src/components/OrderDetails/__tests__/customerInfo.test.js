import { describe, expect, it } from 'vitest'
import { maskEmail, maskPhone, orderCustomerInfo, orderPayment } from '../customerInfo'
import { customerHasContent } from '../OrderCustomerCard'

describe('maskPhone', () => {
  it('shows only the last four digits', () => {
    expect(maskPhone('2025554567')).toBe('•••• 4567')
    expect(maskPhone('+1 (202) 555-4567')).toBe('•••• 4567')
    expect(maskPhone(447911123456)).toBe('•••• 3456')
  })

  it('never shows the digits of a short number', () => {
    expect(maskPhone('123')).toBe('')
    expect(maskPhone('')).toBe('')
    expect(maskPhone(null)).toBe('')
    expect(maskPhone(undefined)).toBe('')
    expect(maskPhone('ext.')).toBe('')
  })

  it('does not leak the rest of the number', () => {
    expect(maskPhone('2025554567')).not.toMatch(/202|555/)
  })
})

describe('maskEmail', () => {
  it('keeps the first letter of the user and the domain', () => {
    expect(maskEmail('ana.perez@example.test')).toBe('a•••@example.test')
    expect(maskEmail('  Bob@Example.co.uk ')).toBe('B•••@Example.co.uk')
  })

  it('hides a one-letter user the same way', () => {
    expect(maskEmail('a@b.co')).toBe('a•••@b.co')
  })

  it('takes the first letter whole, not half of a character', () => {
    expect(maskEmail('😀fan@example.com')).toBe('😀•••@example.com')
  })

  it('does not mask what is not an email address', () => {
    expect(maskEmail('not-an-email')).toBe('')
    expect(maskEmail('@example.test')).toBe('')
    expect(maskEmail('ana@')).toBe('')
    expect(maskEmail('')).toBe('')
    expect(maskEmail(null)).toBe('')
  })

  it('does not leak the rest of the user', () => {
    expect(maskEmail('ana.perez@example.test')).not.toContain('na.perez')
  })
})

const delivery = {
  delivery_type: 1,
  comment: ' No onions ',
  business: { name: 'Demo Kitchen', address: '100 Example Street, Austin' },
  customer: { name: 'Ana', lastname: 'Pérez', cellphone: '2025554567', email: 'ana@example.test', address: '18 Chorlton St', address_notes: 'Floor 3, ring twice' }
}

describe('orderCustomerInfo', () => {
  it('a guest keeps its email and phone in guest_* fields: they are masked, and an empty alias falls back to the canonical field', () => {
    const guest = orderCustomerInfo({ delivery_type: 1, customer: { name: 'Ana', guest_email: 'ana@example.test', guest_cellphone: '2025554567' } })
    expect(guest.email).toBe('a•••@example.test')
    expect(guest.phone).toBe('•••• 4567')
    const emptyAlias = orderCustomerInfo({ delivery_type: 1, customer: { name: 'Ana', guest_email: '', email: 'bob@example.test', guest_cellphone: '', cellphone: '2025551234' } })
    expect(emptyAlias.email).toBe('b•••@example.test')
    expect(emptyAlias.phone).toBe('•••• 1234')
  })

  it('a delivery shows the whole name, the masked contact, the address and its notes', () => {
    expect(orderCustomerInfo(delivery)).toEqual({
      name: 'Ana Pérez',
      phone: '•••• 4567',
      email: 'a•••@example.test',
      address: '18 Chorlton St',
      addressNotes: 'Floor 3, ring twice',
      pickupName: '',
      pickupPoint: '',
      storeName: 'Demo Kitchen',
      comment: 'No onions'
    })
  })

  it('a pickup shows the name it is picked up under and the store\'s address, not the customer\'s', () => {
    const info = orderCustomerInfo({ ...delivery, delivery_type: 2 })
    expect(info.pickupName).toBe('Ana Pérez')
    expect(info.pickupPoint).toBe('100 Example Street, Austin')
    expect(info.address).toBe('')
    expect(info.addressNotes).toBe('')
  })

  it('falls to the phone when there is no cellphone', () => {
    expect(orderCustomerInfo({ ...delivery, customer: { name: 'Ana', phone: '5550001234' } }).phone).toBe('•••• 1234')
  })

  it('the contact the theme hides is not there, the name always is', () => {
    const info = orderCustomerInfo(delivery, { hideEmail: true, hidePhone: true, hideAddress: true })
    expect(info.email).toBe('')
    expect(info.phone).toBe('')
    expect(info.address).toBe('')
    expect(info.addressNotes).toBe('')
    expect(info.name).toBe('Ana Pérez')
  })

  it('an order without a customer says nothing and does not fail', () => {
    expect(orderCustomerInfo({ delivery_type: 1 }).name).toBe('')
    expect(orderCustomerInfo(null).phone).toBe('')
    expect(orderCustomerInfo(undefined).comment).toBe('')
  })

  it('never carries the full phone or email', () => {
    const info = JSON.stringify(orderCustomerInfo(delivery))
    expect(info).not.toContain('2025554567')
    expect(info).not.toContain('ana@example.test')
  })
})

describe('orderPayment', () => {
  it('reads a card\'s brand and last four digits', () => {
    expect(orderPayment({ paymethod: { name: 'Stripe' }, paymethod_data: { card: { brand: 'visa', last4: '4242' } } })).toMatchObject({ brand: 'visa', last4: '4242', label: 'Stripe' })
  })

  it('reads the method\'s name, then a payment event\'s gateway', () => {
    expect(orderPayment({ paymethod: { name: 'Cash' } })).toMatchObject({ label: 'Cash', key: 'CASH' })
    expect(orderPayment({ payment_events: [{ paymethod: { gateway: 'cash_on_delivery' } }] })).toMatchObject({ label: 'Cash on delivery', key: 'CASH_ON_DELIVERY' })
  })

  it('says nothing for an order that has no payment data', () => {
    expect(orderPayment({})).toEqual({ brand: '', last4: '', label: '', key: '' })
    expect(orderPayment(null).label).toBe('')
  })
})

describe('customerHasContent', () => {
  const info = orderCustomerInfo({ delivery_type: 1, customer: { name: 'Ana' } })
  const none = { brand: '', last4: '', label: '', key: '' }

  it('the name alone is content, unless the card does not show the name', () => {
    expect(customerHasContent(info, none)).toBe(true)
    expect(customerHasContent(info, none, false)).toBe(false)
  })

  it('a detail is content with or without the name', () => {
    expect(customerHasContent(info, { ...none, label: 'Cash' }, false)).toBe(true)
  })
})
