import { describe, expect, it } from 'vitest'
import { MULTI_CHECKOUT_UNASKED_FIELDS, cardZipcodeMissing, checkoutFieldsStatus, multiCheckoutField } from '../multiCheckoutFields'

const field = (code, extra = {}) => ({ order_type_id: 1, enabled: true, required: true, required_with_guest: false, validation_field: { code }, ...extra })
const stripeCard = (card) => ({ paymethod: { gateway: 'stripe' }, paymethod_data: { id: 'pm_1', card } })

// implementation notes
describe('multiCheckoutField', () => {
  it('finds the fields the page asks, by order type', () => {
    const fields = [field('coupon'), field('zipcode', { order_type_id: 2 })]
    expect(multiCheckoutField(fields, 1, 'coupon')).toBe(fields[0])
    expect(multiCheckoutField(fields, 1, 'zipcode')).toBeUndefined()
  })

  it('never returns a field the page does not ask: the comments, whatever the order type says', () => {
    expect(MULTI_CHECKOUT_UNASKED_FIELDS).toEqual(['comments'])
    expect(multiCheckoutField([field('comments')], 1, 'comments')).toBeUndefined()
  })
})

describe('cardZipcodeMissing', () => {
  const required = field('zipcode')

  it('is missing when the type requires the zipcode and the chosen Stripe card has none', () => {
    expect(cardZipcodeMissing({ field: required, isGuest: false, paymethodSelected: stripeCard({ brand: 'visa', last4: '4242' }) })).toBe(true)
  })

  it('is not missing when the card has it, there is no card yet, or the method is not a Stripe card', () => {
    expect(cardZipcodeMissing({ field: required, isGuest: false, paymethodSelected: stripeCard({ last4: '4242', zipcode: '10001' }) })).toBe(false)
    expect(cardZipcodeMissing({ field: required, isGuest: false, paymethodSelected: { paymethod: { gateway: 'stripe' } } })).toBe(false)
    expect(cardZipcodeMissing({ field: required, isGuest: false, paymethodSelected: { paymethod: { gateway: 'cash' }, paymethod_data: { card: { last4: '1' } } } })).toBe(false)
  })

  it('an account reads required, a guest required_with_guest; a field that is off or absent requires nothing', () => {
    const card = stripeCard({ last4: '4242' })
    expect(cardZipcodeMissing({ field: field('zipcode', { required: false, required_with_guest: true }), isGuest: false, paymethodSelected: card })).toBe(false)
    expect(cardZipcodeMissing({ field: field('zipcode', { required: false, required_with_guest: true }), isGuest: true, paymethodSelected: card })).toBe(true)
    expect(cardZipcodeMissing({ field: field('zipcode', { enabled: false }), isGuest: false, paymethodSelected: card })).toBe(false)
    expect(cardZipcodeMissing({ field: undefined, isGuest: false, paymethodSelected: card })).toBe(false)
  })
})

describe('checkoutFieldsStatus', () => {
  it('is pending while loading and before the first read', () => {
    expect(checkoutFieldsStatus({ loading: true, fields: [], loaded: false })).toEqual({ pending: true, failed: false, ready: false })
    expect(checkoutFieldsStatus({ loading: false, fields: [], error: null, loaded: false })).toEqual({ pending: true, failed: false, ready: false })
  })

  it('is failed after a failed read, and ready once loaded', () => {
    expect(checkoutFieldsStatus({ loading: false, fields: [], error: ['x'], loaded: false })).toEqual({ pending: false, failed: true, ready: false })
    expect(checkoutFieldsStatus({ loading: false, fields: [], error: ['Unavailable'], loaded: false }).failed).toBe(true)
    // the read failed and the API gave no message: `failed` says so, it is not "under way"
    expect(checkoutFieldsStatus({ loading: false, fields: [], error: undefined, loaded: false, failed: true })).toEqual({ pending: false, failed: true, ready: false })
    expect(checkoutFieldsStatus({ loading: true, fields: [], error: null, loaded: false, failed: false }).pending).toBe(true)
    expect(checkoutFieldsStatus({ loading: false, fields: [], error: null, loaded: true })).toEqual({ pending: false, failed: false, ready: true })
  })

  it('a consumer that does not report loaded is judged by loading, error and fields', () => {
    expect(checkoutFieldsStatus({ loading: false, fields: [] }).ready).toBe(true)
    expect(checkoutFieldsStatus({ loading: true, fields: [] }).pending).toBe(true)
    expect(checkoutFieldsStatus({ loading: false, error: ['x'], fields: [] }).failed).toBe(true)
    expect(checkoutFieldsStatus({ loading: false, fields: undefined }).failed).toBe(true)
    expect(checkoutFieldsStatus(undefined).failed).toBe(true)
  })
})
