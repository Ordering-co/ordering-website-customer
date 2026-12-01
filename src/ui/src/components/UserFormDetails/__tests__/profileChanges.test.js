import { describe, expect, it } from 'vitest'
import { changedFields, savedValue } from '../profileChanges'

describe('profileChanges: what a guest has saved', () => {
  it('reads a guest\'s email and phone from the guest_* fields', () => {
    const guest = { guest_id: 'g1', guest_email: 'g@example.com', guest_cellphone: '2025550100', email: 'old@example.com' }
    expect(savedValue(guest, 'email')).toBe('g@example.com')
    expect(savedValue(guest, 'cellphone')).toBe('2025550100')
  })

  it('an empty alias does not hide the canonical field', () => {
    const guest = { guest_id: 'g1', guest_email: '', guest_cellphone: '', email: 'a@example.com', cellphone: '2025550111' }
    expect(savedValue(guest, 'email')).toBe('a@example.com')
    expect(savedValue(guest, 'cellphone')).toBe('2025550111')
    // so retyping what is saved is not a change
    expect(changedFields({ email: 'a@example.com' }, guest, ['email'])).toEqual([])
    expect(changedFields({ email: 'b@example.com' }, guest, ['email'])).toEqual(['email'])
  })

  it('a missing value is an empty string, and the other fields and accounts read their own key', () => {
    expect(savedValue({ guest_id: 'g1' }, 'email')).toBe('')
    expect(savedValue({ guest_id: 'g1', guest_email: 'x@example.com', name: 'Ana' }, 'name')).toBe('Ana')
    expect(savedValue({ guest_email: 'x@example.com', email: 'acc@example.com' }, 'email')).toBe('acc@example.com')
  })
})
