import { describe, expect, it } from 'vitest'
import { driverTipAppliesToOrderType, findCheckoutField, isCheckoutFieldEnabled, isCheckoutFieldRequired, isCustomerDetailRequirement, normalizeCheckoutField, normalizeCheckoutFieldsState } from '../checkoutFields'

const projectField = (enabled, required) => ({ code: 'name', enabled, required })

describe('normalizeCheckoutField', () => {
  it('an order type field left unset (null, as the API creates it) takes the project field', () => {
    const field = normalizeCheckoutField({ enabled: null, required: null, validation_field: projectField(true, true) })
    expect(field).toMatchObject({ enabled: true, required: true })
  })

  it('what the order type sets wins, false included', () => {
    const field = normalizeCheckoutField({ enabled: false, required: true, validation_field: projectField(true, false) })
    expect(field).toMatchObject({ enabled: false, required: true })
  })

  it('without either: disabled and optional', () => {
    expect(normalizeCheckoutField({ enabled: null, required: null })).toMatchObject({ enabled: false, required: false })
  })
})

describe('normalizeCheckoutFieldsState', () => {
  it('normalizes its fields and keeps the rest', () => {
    const state = normalizeCheckoutFieldsState({ loading: false, fields: [{ enabled: null, validation_field: projectField(true, false) }] })
    expect(state.loading).toBe(false)
    expect(state.fields[0]).toMatchObject({ enabled: true, required: false })
  })

  it('a state without fields stays', () => {
    const state = { loading: true, fields: undefined }
    expect(normalizeCheckoutFieldsState(state)).toBe(state)
  })
})

describe('isCustomerDetailRequirement', () => {
  it('keeps the fields the details form can show and store', () => {
    expect(isCustomerDetailRequirement('name')).toBe(true)
    expect(isCustomerDetailRequirement('email')).toBe(true)
    expect(isCustomerDetailRequirement('birthdate')).toBe(true)
  })

  it('drops a required project field the form never draws', () => {
    expect(isCustomerDetailRequirement('runscope')).toBe(false)
    expect(isCustomerDetailRequirement('address')).toBe(false)
  })
})

describe('findCheckoutField', () => {
  const fields = [
    { order_type_id: 1, validation_field: { code: 'coupon' }, enabled: true },
    { order_type_id: 2, validation_field: { code: 'coupon' }, enabled: false },
    { order_type_id: 1, validation_field: { code: 'comments' }, enabled: false }
  ]

  it('the field of that order type and code', () => {
    expect(findCheckoutField(fields, 1, 'coupon')).toBe(fields[0])
    expect(findCheckoutField(fields, 2, 'coupon')).toBe(fields[1])
    expect(findCheckoutField(fields, 1, 'comments')).toBe(fields[2])
  })

  it('none for an order type or code it lacks, or without fields', () => {
    expect(findCheckoutField(fields, 3, 'coupon')).toBeUndefined()
    expect(findCheckoutField(fields, 2, 'comments')).toBeUndefined()
    expect(findCheckoutField(null, 1, 'coupon')).toBeUndefined()
    expect(findCheckoutField(undefined, 1, 'coupon')).toBeUndefined()
  })
})

describe('isCheckoutFieldEnabled', () => {
  it('reads enabled', () => {
    expect(isCheckoutFieldEnabled({ enabled: true })).toBe(true)
    expect(isCheckoutFieldEnabled({ enabled: false })).toBe(false)
    expect(isCheckoutFieldEnabled(undefined)).toBe(false)
  })
})

describe('isCheckoutFieldRequired', () => {
  const field = (enabled, required, requiredWithGuest) => ({ enabled, required, required_with_guest: requiredWithGuest })

  it('an account reads required and a guest required_with_guest', () => {
    expect(isCheckoutFieldRequired(field(true, true, false), false)).toBe(true)
    expect(isCheckoutFieldRequired(field(true, true, false), true)).toBe(false)
    expect(isCheckoutFieldRequired(field(true, false, true), false)).toBe(false)
    expect(isCheckoutFieldRequired(field(true, false, true), true)).toBe(true)
  })

  it('a field that is not enabled is never required; no field either', () => {
    expect(isCheckoutFieldRequired(field(false, true, true), false)).toBe(false)
    expect(isCheckoutFieldRequired(field(false, true, true), true)).toBe(false)
    expect(isCheckoutFieldRequired(undefined, true)).toBe(false)
  })
})

describe('driverTipAppliesToOrderType', () => {
  const pickupSetting = (value) => (value === undefined ? {} : { driver_tip_allowed_at_pickup: { value } })

  it('delivery and catering delivery take a tip whatever the pickup setting says', () => {
    ;['1', '0', undefined].forEach((value) => {
      expect(driverTipAppliesToOrderType(1, pickupSetting(value))).toBe(true)
      expect(driverTipAppliesToOrderType(7, pickupSetting(value))).toBe(true)
    })
  })

  it('pickup and catering pickup only when the setting is "1"', () => {
    expect(driverTipAppliesToOrderType(2, pickupSetting('1'))).toBe(true)
    expect(driverTipAppliesToOrderType(8, pickupSetting('1'))).toBe(true)
    ;['0', undefined].forEach((value) => {
      expect(driverTipAppliesToOrderType(2, pickupSetting(value))).toBe(false)
      expect(driverTipAppliesToOrderType(8, pickupSetting(value))).toBe(false)
    })
  })

  it('any other order type never does (eat in, curbside, driver thru…)', () => {
    ;['1', '0', undefined].forEach((value) => {
      expect(driverTipAppliesToOrderType(3, pickupSetting(value))).toBe(false)
    })
    expect(driverTipAppliesToOrderType(undefined, pickupSetting('1'))).toBe(false)
  })

  it('without configs: only delivery types', () => {
    expect(driverTipAppliesToOrderType(1, undefined)).toBe(true)
    expect(driverTipAppliesToOrderType(2, undefined)).toBe(false)
  })
})
