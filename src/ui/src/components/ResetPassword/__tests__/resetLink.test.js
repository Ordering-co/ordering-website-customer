import { describe, expect, it } from 'vitest'
import { isBadLinkResult, parseLinkCheck, passwordStrength, signInHref } from '../resetLink'

const answer = (body, status = 200) => ({ status, content: body })

describe('parseLinkCheck: what the API says about the link', () => {
  it('a valid link brings its email', () => {
    expect(parseLinkCheck(answer({ error: false, result: { status: 'valid', email: 'ana@example.com' } }))).toEqual({ status: 'valid', email: 'ana@example.com' })
  })

  it('an expired or invalid link has no email, even if the answer carried one', () => {
    expect(parseLinkCheck(answer({ error: false, result: { status: 'expired', email: null } }))).toEqual({ status: 'expired', email: null })
    expect(parseLinkCheck(answer({ error: false, result: { status: 'invalid', email: 'ana@example.com' } }))).toEqual({ status: 'invalid', email: null })
  })

  it('a valid link without an email is still valid', () => {
    expect(parseLinkCheck(answer({ error: false, result: { status: 'valid', email: null } }))).toEqual({ status: 'valid', email: null })
    expect(parseLinkCheck(answer({ error: false, result: { status: 'valid' } }))).toEqual({ status: 'valid', email: null })
  })

  it.each([
    ['a 404', answer({ error: true, result: ['Invalid JSON response'] }, 404)],
    ['a 429', answer({ error: true, result: ['Too many'] }, 429)],
    ['an error body', answer({ error: true, result: ['x'] })],
    ['a status it does not know', answer({ error: false, result: { status: 'maybe' } })],
    ['no result', answer({ error: false })],
    ['no content', { status: 200 }],
    ['no response', undefined]
  ])('%s is no answer', (_name, response) => {
    expect(parseLinkCheck(response)).toBeNull()
  })
})

describe('isBadLinkResult: the API refused the password because of the link', () => {
  it('reads ERROR_RESET_ERROR in the codes or in the result', () => {
    expect(isBadLinkResult({ error: true, error_codes: ['ERROR_RESET_ERROR'], result: [] })).toBe(true)
    expect(isBadLinkResult({ error: true, result: ['ERROR_RESET_ERROR'] })).toBe(true)
    expect(isBadLinkResult({ error: true, result: 'ERROR_RESET_ERROR' })).toBe(true)
  })

  it('other failures and successes are not', () => {
    expect(isBadLinkResult({ error: true, error_codes: ['password.min'], result: ['x'] })).toBe(false)
    expect(isBadLinkResult({ error: true, result: 'Network Error' })).toBe(false)
    expect(isBadLinkResult({ error: false, result: ['ERROR_RESET_ERROR'] })).toBe(false)
    expect(isBadLinkResult(null)).toBe(false)
  })
})

describe('signInHref: where Sign in goes once the password is saved', () => {
  it('carries the email of the link and the home when there is nowhere to come back to', () => {
    expect(signInHref({ email: 'ana@example.com' })).toBe('/acceso?correo=ana%40example.com&volver=%2F')
  })

  it('comes back to the page the customer came from', () => {
    expect(signInHref({ email: 'ana@example.com', from: '/checkout' })).toBe('/acceso?correo=ana%40example.com&volver=%2Fcheckout')
  })

  // the router's `location.state.from` is a location object, not a string
  it('comes back to the location the customer came from, with its query and hash', () => {
    expect(signInHref({ email: 'ana@example.com', from: { pathname: '/checkout', search: '?step=2', hash: '#pay' } }))
      .toBe('/acceso?correo=ana%40example.com&volver=%2Fcheckout%3Fstep%3D2%23pay')
    expect(signInHref({ from: { pathname: '/search' } })).toBe('/acceso?volver=%2Fsearch')
  })

  it('without an email there is no correo', () => {
    expect(signInHref({ from: '/search' })).toBe('/acceso?volver=%2Fsearch')
    expect(signInHref()).toBe('/acceso?volver=%2F')
  })

  it('never sends the customer off the site', () => {
    expect(signInHref({ email: 'a@b.co', from: '//evil.example' })).toBe('/acceso?correo=a%40b.co&volver=%2F')
    expect(signInHref({ from: 'https://evil.example' })).toBe('/acceso?volver=%2F')
    expect(signInHref({ from: { pathname: '//evil.example' } })).toBe('/acceso?volver=%2F')
    expect(signInHref({ from: '/\\evil.example' })).toBe('/acceso?volver=%2F')
  })

  it('does not come back to the verification page', () => {
    expect(signInHref({ from: { pathname: '/verify', search: '' } })).toBe('/acceso?volver=%2F')
  })
})

describe('passwordStrength: a hint, never a rule', () => {
  it.each([
    ['', 0],
    ['abc', 1],
    ['1234567', 1],
    ['abcdefgh', 2],
    ['abcdefghijkl', 2],
    ['abcdefghijk1', 3],
    ['abcdefghijkl1', 3],
    ['Abcdefghijkl', 3],
    ['correct horse battery', 3]
  ])('%j is level %i', (password, level) => {
    expect(passwordStrength(password)).toBe(level)
  })

  it('anything that is not text is empty', () => {
    expect(passwordStrength(undefined)).toBe(0)
    expect(passwordStrength(42)).toBe(0)
  })
})
