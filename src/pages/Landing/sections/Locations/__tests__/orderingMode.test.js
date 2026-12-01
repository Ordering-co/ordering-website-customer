import { describe, expect, it } from 'vitest'
import { acceptsOnlineOrders, callHref } from '../orderingMode'

describe('acceptsOnlineOrders', () => {
  it('only an explicit online_ordering: false is a store of phone orders; a store without the field takes online orders', () => {
    expect(acceptsOnlineOrders({ id: 1, online_ordering: false })).toBe(false)
    expect(acceptsOnlineOrders({ id: 1, online_ordering: true })).toBe(true)
    expect(acceptsOnlineOrders({ id: 1 })).toBe(true)
    expect(acceptsOnlineOrders({ id: 1, online_ordering: null })).toBe(true)
    expect(acceptsOnlineOrders(null)).toBe(true)
  })
})

describe('callHref', () => {
  it.each([
    ['(281) 555-0142', 'tel:2815550142'],
    ['+1 281-555-0142', 'tel:+12815550142'],
    ['  713.555.0100 ', 'tel:7135550100']
  ])('dials %j as %j', (phone, href) => expect(callHref({ phone })).toBe(href))

  it.each([[''], ['   '], ['call us'], [null], [undefined]])('has nothing to dial for %j', (phone) => expect(callHref({ phone })).toBeNull())
  it('has nothing to dial for no store', () => expect(callHref(null)).toBeNull())
})
