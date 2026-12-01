import { describe, expect, it } from 'vitest'
import { safeInternalPath } from '../safeInternalPath'

describe('safeInternalPath', () => {
  it('keeps a path of the site as it is, with its query and hash', () => {
    expect(safeInternalPath('/')).toBe('/')
    expect(safeInternalPath('/checkout')).toBe('/checkout')
    expect(safeInternalPath('/store/docs-kitchen?menu=1#top')).toBe('/store/docs-kitchen?menu=1#top')
  })

  it('reads the location object of a router', () => {
    expect(safeInternalPath({ pathname: '/checkout', search: '?step=2', hash: '#pay' })).toBe('/checkout?step=2#pay')
    expect(safeInternalPath({ pathname: '/orders' })).toBe('/orders')
    expect(safeInternalPath({ pathname: '/orders', search: null, hash: undefined })).toBe('/orders')
  })

  it.each([
    ['https://evil.example'],
    ['http://evil.example/x'],
    ['evil.example'],
    ['checkout'],
    ['//evil.example'],
    ['//evil.example/phish'],
    ['\\evil.example'],
    ['/\\evil.example'],
    ['/store\\..\\x'],
    ['/\t/evil.example'],
    ['/\n/evil.example'],
    ['/%5Cevil.example'],
    ['/%5cevil.example'],
    ['/%2F/evil.example'],
    ['/%09/evil.example'],
    ['/%76erify'],
    ['/%76erify?x=1'],
    ['/%E0%A4%A'],
    ['javascript:alert(1)'],
    ['']
  ])('rejects %j', (value) => {
    expect(safeInternalPath(value)).toBeNull()
  })

  it('keeps an encoded path that stays on the site', () => {
    expect(safeInternalPath('/store/caf%C3%A9?q=a%20b')).toBe('/store/caf%C3%A9?q=a%20b')
  })

  it('rejects a location object that leaves the site', () => {
    expect(safeInternalPath({ pathname: '//evil.example', search: '', hash: '' })).toBeNull()
    expect(safeInternalPath({ pathname: '/\\evil.example' })).toBeNull()
    expect(safeInternalPath({ pathname: 'checkout' })).toBeNull()
  })

  it('rejects the verification page, which would send the customer round in a circle', () => {
    expect(safeInternalPath('/verify')).toBeNull()
    expect(safeInternalPath('/verify?next=1')).toBeNull()
    expect(safeInternalPath('/verify/')).toBeNull()
    expect(safeInternalPath('/VERIFY')).toBeNull()
    expect(safeInternalPath({ pathname: '/verify', search: '?x=1' })).toBeNull()
    // only that page: a path that merely starts with the same letters is a different page
    expect(safeInternalPath('/verification-help')).toBe('/verification-help')
  })

  it.each([[undefined], [null], [42], [true], [{}], [{ pathname: 5 }], [['/checkout']]])('rejects what is not a path: %j', (value) => {
    expect(safeInternalPath(value)).toBeNull()
  })
})
