import { describe, expect, it, vi } from 'vitest'
import { labelFromApi, readableName, toLangKey } from '../labelFromApi'

// the checkout showed the bare key "DELIVERY_TAX" (the name the API sends when its
// dictionary has no entry for it). One rule: the dictionary text for the key, else a readable name.
describe('labelFromApi', () => {
  const fallbackOnly = (_key, fallback) => fallback

  it('turns a bare key into a readable name, never into the key', () => {
    expect(labelFromApi(fallbackOnly, 'DELIVERY_TAX')).toBe('Delivery tax')
    expect(labelFromApi(fallbackOnly, 'DISCOUNT_BY_CART_GROUP_NAME_VALUE')).toBe('Discount by cart group name value')
    expect(labelFromApi(fallbackOnly, 'extra_value_tip')).toBe('Extra value tip')
  })

  it('keeps a name that is already text', () => {
    expect(labelFromApi(fallbackOnly, 'Sales Tax')).toBe('Sales Tax')
    expect(labelFromApi(fallbackOnly, 'VAT')).toBe('VAT')
    expect(labelFromApi(fallbackOnly, 'IVA 21%')).toBe('IVA 21%')
  })

  it('asks the dictionary by the normalized key and shows its text when it has one', () => {
    const t = vi.fn((key, fallback) => (key === 'DELIVERY_TAX' ? 'Impuesto de entrega' : fallback))
    expect(labelFromApi(t, 'DELIVERY_TAX')).toBe('Impuesto de entrega')
    expect(t).toHaveBeenCalledWith('DELIVERY_TAX', 'Delivery tax')
    // "Delivery tax" and "DELIVERY_TAX" are the same key
    expect(labelFromApi(t, 'Delivery tax')).toBe('Impuesto de entrega')
    expect(labelFromApi(t, 'Pago Póst-venta')).toBe('Pago Póst-venta')
    expect(t).toHaveBeenLastCalledWith('PAGO_POST_VENTA', 'Pago Póst-venta')
  })

  it('looks up by another key when the caller has one (gateway, prefix) and keeps the name as the fallback', () => {
    const t = vi.fn(fallbackOnly)
    expect(labelFromApi(t, 'Stripe', 'stripe_direct')).toBe('Stripe')
    expect(t).toHaveBeenCalledWith('STRIPE_DIRECT', 'Stripe')
    labelFromApi(t, 'Food & Drink', 'BUSINESS_TYPE_Food & Drink')
    expect(t).toHaveBeenLastCalledWith('BUSINESS_TYPE_FOOD_DRINK', 'Food & Drink')
  })

  it('returns an empty text for no name, and the name when it has no key characters', () => {
    const t = vi.fn(fallbackOnly)
    expect(labelFromApi(t, undefined)).toBe('')
    expect(labelFromApi(t, '   ')).toBe('')
    expect(labelFromApi(t, null, 'KEY')).toBe('')
    expect(labelFromApi(t, '%%')).toBe('%%')
    expect(t).not.toHaveBeenCalled()
  })

  it('readableName and toLangKey', () => {
    expect(readableName('DELIVERY_TAX')).toBe('Delivery tax')
    expect(readableName(' Service fee ')).toBe('Service fee')
    expect(readableName(5)).toBe('')
    expect(toLangKey('Pago Póst-venta')).toBe('PAGO_POST_VENTA')
    expect(toLangKey(undefined)).toBeUndefined()
  })
})
