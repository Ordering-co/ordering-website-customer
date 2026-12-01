import { describe, expect, it, vi } from 'vitest'
import { cleanEmail, emailProblem, fullName, passwordProblem, phoneIsValid, signupPhone, splitPhone, takenMessage } from '../validation'

vi.mock('libphonenumber-js', async (importOriginal) => importOriginal())

describe('emailProblem', () => {
  it.each([
    ['', 'empty'],
    ['ana', 'at'],
    ['ana@', 'after'],
    ['ana@example', 'ending'],
    ['ana@example.com', null]
  ])('%j -> %s', (value, problem) => expect(emailProblem(value)).toBe(problem))

  it('the field keeps what the window kept: lowercase, no spaces or symbols', () => {
    expect(cleanEmail(' Ana@Example.COM ')).toBe('ana@example.com')
    expect(cleanEmail('a(b)@x.co')).toBe('ab@x.co')
  })
})

describe('passwordProblem', () => {
  it('asks for 8 characters only when creating', () => {
    expect(passwordProblem('abc')).toBeNull()
    expect(passwordProblem('abc', { creating: true })).toBe('short')
    expect(passwordProblem('', { creating: true })).toBe('empty')
    expect(passwordProblem('12345678', { creating: true })).toBeNull()
  })
})

describe('the phone', () => {
  it('is split into what the controllers send', () => {
    expect(splitPhone('+12125550148')).toMatchObject({ cellphone: '2125550148', country_phone_code: 1 })
    expect(signupPhone('+12125550148', {})).toEqual({ cellphone: '2125550148', country_phone_code: '1' })
    expect(splitPhone('')).toBeNull()
    expect(splitPhone('nope')).toBeNull()
  })

  it('is valid by the project rule: with the library off any number passes', () => {
    expect(phoneIsValid('+12125550148', {})).toBe(true)
    expect(phoneIsValid('+1212', {})).toBe(false)
    expect(phoneIsValid('+1212', { validation_phone_number_lib: { value: '0' } })).toBe(true)
    expect(phoneIsValid('', { validation_phone_number_lib: { value: '0' } })).toBe(false)
  })
})

describe('fullName', () => {
  it('joins the parts the store sees, skipping the empty ones', () => {
    expect(fullName({ name: ' Ana ', middle_name: '', lastname: 'Pérez', second_lastname: undefined })).toBe('Ana Pérez')
    expect(fullName({})).toBe('')
  })
})

describe('takenMessage', () => {
  const t = (_key, fallback) => fallback
  it('never says that the account exists', () => {
    ;['email', 'cellphone'].forEach((field) => expect(takenMessage(t, field)).not.toMatch(/already been taken|already exists|already in use|in use/i))
  })
})
