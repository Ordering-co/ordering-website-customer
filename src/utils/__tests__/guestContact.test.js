import { describe, expect, it } from 'vitest'
import { guestCellphone, guestContact, guestEmail } from '../guestContact'

// Checkout and MultiCheckout read the contact a guest saved the same way
describe('guestContact', () => {
  it('reads the guest alias first', () => {
    const user = { guest_email: 'guest@example.com', email: 'old@example.com', guest_cellphone: '7700900123', cellphone: '111' }
    expect(guestEmail(user)).toBe('guest@example.com')
    expect(guestCellphone(user)).toBe('7700900123')
    expect(guestContact(user)).toEqual({ email: 'guest@example.com', cellphone: '7700900123' })
  })

  it('falls back to the canonical fields for a row that predates the alias, and for an empty alias', () => {
    expect(guestContact({ email: 'old@example.com', cellphone: '111' })).toEqual({ email: 'old@example.com', cellphone: '111' })
    expect(guestContact({ guest_email: null, email: 'old@example.com', guest_cellphone: '', cellphone: '111' })).toEqual({ email: 'old@example.com', cellphone: '111' })
  })

  it('is empty when the user has nothing saved, or there is no user', () => {
    expect(guestContact({ id: 1 })).toEqual({ email: '', cellphone: '' })
    expect(guestContact(null)).toEqual({ email: '', cellphone: '' })
    expect(guestContact(undefined)).toEqual({ email: '', cellphone: '' })
  })
})
