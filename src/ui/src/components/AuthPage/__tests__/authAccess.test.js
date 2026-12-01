import { describe, expect, it } from 'vitest'
import { AUTH_TEMPLATE_CLASSIC, AUTH_TEMPLATE_PAGE, authPageLocation, authTemplate, safeReturnPath } from '../authAccess'

const theme = (template) => ({ values: { components: { auth_page: { base: { template } } } } })

describe('authTemplate', () => {
  it('is page without a value, with an unknown one or without a theme', () => {
    expect(authTemplate(theme(undefined))).toBe(AUTH_TEMPLATE_PAGE)
    expect(authTemplate(theme('other'))).toBe(AUTH_TEMPLATE_PAGE)
    expect(authTemplate(undefined)).toBe(AUTH_TEMPLATE_PAGE)
  })
  it('keeps classic', () => {
    expect(authTemplate(theme('classic'))).toBe(AUTH_TEMPLATE_CLASSIC)
  })
})

describe('safeReturnPath (open-redirect guard)', () => {
  it.each([
    ['/checkout/abc?x=1#pay', '/checkout/abc?x=1#pay'],
    ['/store/dono-s-pizza', '/store/dono-s-pizza'],
    ['/a/../b', '/b']
  ])('keeps the internal path %s', (value, expected) => {
    expect(safeReturnPath(value)).toBe(expected)
  })
  it.each([
    'https://evil.example/x', '//evil.example', '/\\evil.example', '\\\\evil.example', 'javascript:alert(1)',
    'evil.example', '', ' /x', '/\t/evil.example', '/acceso', '/acceso?volver=/x', '/acceso/registro', '/ACCESO', null, undefined, 42,
    '/.//evil.example', '/a/..//evil.example', '/..//evil.example', '/%2e%2e//evil.example', '/%5Cevil.example', '/%5C%5Cevil.example', '/%E0%A4%A'
  ])('sends %s to /', (value) => {
    expect(safeReturnPath(value)).toBe('/')
  })
})

describe('authPageLocation', () => {
  it('builds the access page with its query', () => {
    expect(authPageLocation()).toBe('/acceso')
    expect(authPageLocation({ volver: '/checkout/1', paso: 'registro', correo: 'a@b.co' }))
      .toBe('/acceso?paso=registro&correo=a%40b.co&volver=%2Fcheckout%2F1')
    expect(authPageLocation({ volver: 'https://evil.example' })).toBe('/acceso?volver=%2F')
  })
})
