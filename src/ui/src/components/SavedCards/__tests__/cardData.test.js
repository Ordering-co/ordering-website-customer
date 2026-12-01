import { describe, expect, it } from 'vitest'
import { normalizeCard } from '../cardData'
import { sentence } from '../parts'

const NOW = new Date(2026, 10, 25)

describe('normalizeCard', () => {
  it('never keeps more than the last 4 digits, whatever the gateway sent', () => {
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '4111111111111881' }, NOW).last4).toBe('1881')
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1881' }, NOW).last4).toBe('1881')
    expect(normalizeCard({ id: 1, brand: 'visa' }, NOW).last4).toBe('')
  })

  it('says its expiry and status only when the gateway sent them', () => {
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1', exp_month: 8, exp_year: 27 }, NOW)).toMatchObject({ expiry: '08/27', status: 'ok' })
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1', expiration_date: '12/2026' }, NOW)).toMatchObject({ expiry: '12/26', status: 'soon' })
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1', expiry: '2026-09' }, NOW)).toMatchObject({ expiry: '09/26', status: 'expired' })
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1', exp_month: 13, exp_year: 2027 }, NOW)).toMatchObject({ expiry: null, status: null })
    expect(normalizeCard({ id: 1, brand: 'visa', last4: '1' }, NOW)).toMatchObject({ expiry: null, status: null, isDefault: false })
  })
})

describe('sentence', () => {
  it('puts a value in as it is, also when it has the characters replace() reads ($&, $1)', () => {
    expect(sentence('Remove _CARD_?', { CARD: 'Visa $& $1 $$' })).toBe('Remove Visa $& $1 $$?')
  })
})
