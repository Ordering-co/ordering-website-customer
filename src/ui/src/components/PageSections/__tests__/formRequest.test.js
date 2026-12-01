import { describe, expect, it } from 'vitest'
import { readFormFields } from '../formRequest'

const data = (values) => {
  const result = new FormData()
  for (const [key, value] of Object.entries(values)) result.set(key, value)
  return result
}
const common = { name: ' Ana ', email: 'ana@example.com', message: ' Hello ' }

describe('public site form fields', () => {
  it('only sends the contact fields and trims optional text', () => {
    expect(readFormFields('contact', data({ ...common, phone: ' +1 555 0100 ', guests: '1' }))).toEqual({
      fields: { ...common, name: 'Ana', message: 'Hello', phone: '+1 555 0100' },
      errors: {}
    })
  })

  it('sends a JSON number and an explicit boolean for events', () => {
    const fields = { ...common, date: '2028-02-29', guests: '100000', phone: 'omitted' }
    expect(readFormFields('event', data(fields))).toEqual({
      fields: { name: 'Ana', email: common.email, message: 'Hello', date: fields.date, guests: 100000, needs_catering: false },
      errors: {}
    })
    expect(readFormFields('event', data({ ...fields, needs_catering: 'on' })).fields.needs_catering).toBe(true)
    expect(readFormFields('catering', data({ ...fields, needs_catering: 'on' })).fields).not.toHaveProperty('needs_catering')
  })

  it('checks real calendar dates, whole guest counts, required fields and character limits', () => {
    expect(readFormFields('event', data({
      name: ' ', email: 'ana@@example.com', message: '🍴'.repeat(5001), date: '2027-02-29', guests: '100001'
    })).errors).toEqual({ name: 'required', email: 'email', message: 'length', date: 'date', guests: 'guests' })
    expect(readFormFields('contact', data({ ...common, name: 'é'.repeat(120), message: '🍴'.repeat(5000) })).errors).toEqual({})
  })
})
