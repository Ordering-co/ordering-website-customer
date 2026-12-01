import { describe, expect, it } from 'vitest'
import { getPreorderSlotInterval, getPreorderValues, isCateringOrderType, isPreorderAvailable, readPreorderValue } from '../preorder'

const settings = {
  on: { preorder_status_enabled: { value: '1' } },
  off: { preorder_status_enabled: { value: '0' } },
  absent: {}
}
const TYPES = [1, 2, 3, 4, 5, 6, 7, 8, 9]
const isCatering = (type) => type === 7 || type === 8

describe('isCateringOrderType', () => {
  it('is true for the types 7 and 8, as a number or a string', () => {
    expect([7, 8, '7', '8'].map(isCateringOrderType)).toEqual([true, true, true, true])
  })

  it('is false for any other type and for no type', () => {
    expect([1, 2, 6, 9, '1', '', ' ', null, undefined, true, [], {}].map(isCateringOrderType)).toEqual(Array(12).fill(false))
  })
})

describe('isPreorderAvailable', () => {
  it.each(TYPES)('order type %i: the setting decides, except catering (always) ', (type) => {
    expect(isPreorderAvailable({ configs: settings.on, orderType: type })).toBe(true)
    expect(isPreorderAvailable({ configs: settings.off, orderType: type })).toBe(isCatering(type))
    expect(isPreorderAvailable({ configs: settings.absent, orderType: type })).toBe(isCatering(type))
    expect(isPreorderAvailable({ configs: undefined, orderType: type })).toBe(isCatering(type))
  })

  it.each(TYPES)('order type %i: a professional is available whatever the setting says', (type) => {
    Object.values(settings).forEach((configs) => {
      expect(isPreorderAvailable({ configs, orderType: type, isProfessional: true })).toBe(true)
    })
  })

  it('catering as a string behaves like the number', () => {
    expect(isPreorderAvailable({ configs: settings.off, orderType: '7' })).toBe(true)
    expect(isPreorderAvailable({ configs: settings.off, orderType: '1' })).toBe(false)
  })

  it('an absent setting is off, as in api-core (default_value 0); only 1 enables it', () => {
    expect(isPreorderAvailable({ configs: {}, orderType: 1 })).toBe(false)
    expect(isPreorderAvailable({ configs: { preorder_status_enabled: {} }, orderType: 1 })).toBe(false)
    expect(isPreorderAvailable({ configs: { preorder_status_enabled: { value: 'true' } }, orderType: 1 })).toBe(false)
    expect(isPreorderAvailable({ configs: { preorder_status_enabled: { value: 1 } }, orderType: 1 })).toBe(true)
  })

  it('with no type and no professional, only the setting counts; no arguments is off', () => {
    expect(isPreorderAvailable({ configs: settings.on })).toBe(true)
    expect(isPreorderAvailable({ configs: settings.off })).toBe(false)
    expect(isPreorderAvailable()).toBe(false)
  })
})

// the format api-core stores each timing setting in
const API_FORMAT = (n) => `delivery,${n}|pickup,${n + 5}|eatin,${n}|curbside,${n}|driver_thru,${n}|seat_delivery,${n}|catering_delivery,${n + 1}|catering_pickup,${n + 2}`
const cfg = (key, value) => ({ [key]: { value } })

describe('readPreorderValue', () => {
  it('reads the value of the order type, by id or by name', () => {
    const configs = cfg('preorder_slot_interval', 'delivery,15|pickup,10|catering_pickup,20')
    expect(readPreorderValue(configs, 'preorder_slot_interval', 1)).toBe(15)
    expect(readPreorderValue(configs, 'preorder_slot_interval', '2')).toBe(10)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'pickup')).toBe(10)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 8)).toBe(20)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'catering_pickup')).toBe(20)
  })

  it('does not mix pickup with catering pickup', () => {
    const configs = cfg('preorder_slot_interval', 'catering_pickup,20|pickup,10')
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'pickup')).toBe(10)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'catering_pickup')).toBe(20)
    expect(readPreorderValue(cfg('preorder_slot_interval', 'catering_pickup,20'), 'preorder_slot_interval', 2)).toBeUndefined()
  })

  it('matches the names the API and the web spell alike (driver_thru, drivethru)', () => {
    const configs = cfg('preorder_slot_interval', 'driver_thru,5|seat_delivery,6')
    expect(readPreorderValue(configs, 'preorder_slot_interval', 5)).toBe(5)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'drivethru')).toBe(5)
    expect(readPreorderValue(configs, 'preorder_slot_interval', 'seatdelivery')).toBe(6)
  })

  it('takes a plain number for every type', () => {
    expect(readPreorderValue(cfg('k', '20'), 'k', 3)).toBe(20)
    expect(readPreorderValue(cfg('k', 20), 'k', undefined)).toBe(20)
    expect(readPreorderValue(cfg('k', ' 0 '), 'k', 1)).toBe(0)
  })

  it('reads the array shape of the configs', () => {
    expect(readPreorderValue([{ key: 'k', value: 'pickup,7' }], 'k', 2)).toBe(7)
  })

  it.each([
    ['no configs', undefined],
    ['no setting', {}],
    ['an empty value', cfg('k', '')],
    ['a null value', cfg('k', null)],
    ['text', cfg('k', 'soon')],
    ['NaN', cfg('k', NaN)],
    ['a negative number', cfg('k', '-5')],
    ['a decimal', cfg('k', '1.5')],
    ['a type without a number', cfg('k', 'pickup,')],
    ['a broken pair', cfg('k', 'pickup')]
  ])('is undefined with %s', (_name, configs) => {
    expect(readPreorderValue(configs, 'k', 2)).toBeUndefined()
  })

  it('is undefined for a type the setting does not list or an unknown type', () => {
    const configs = cfg('k', 'delivery,15')
    expect(readPreorderValue(configs, 'k', 2)).toBeUndefined()
    expect(readPreorderValue(configs, 'k', 99)).toBeUndefined()
    expect(readPreorderValue(configs, 'k', null)).toBeUndefined()
    expect(readPreorderValue(configs, 'k', '')).toBeUndefined()
  })
})

describe('getPreorderValues', () => {
  it('reads the five values of an order type in the API format', () => {
    const configs = {
      ...cfg('preorder_slot_interval', API_FORMAT(15)),
      ...cfg('preorder_lead_time', API_FORMAT(0)),
      ...cfg('preorder_time_range', API_FORMAT(30)),
      ...cfg('preorder_maximum_days', API_FORMAT(10)),
      ...cfg('preorder_minimum_days', API_FORMAT(1))
    }
    expect(getPreorderValues({ configs, orderType: 2 })).toEqual({
      preorderSlotInterval: 20,
      preorderLeadTime: 5,
      preorderTimeRange: 35,
      preorderMaximumDays: 15,
      preorderMinimumDays: 6
    })
    expect(getPreorderValues({ configs, orderType: 'catering_delivery' })).toEqual({
      preorderSlotInterval: 16,
      preorderLeadTime: 1,
      preorderTimeRange: 31,
      preorderMaximumDays: 11,
      preorderMinimumDays: 2
    })
  })

  it('is undefined (never NaN) for each value that is missing or not valid', () => {
    expect(getPreorderValues({ configs: {}, orderType: 1 })).toEqual({
      preorderSlotInterval: undefined,
      preorderLeadTime: undefined,
      preorderTimeRange: undefined,
      preorderMaximumDays: undefined,
      preorderMinimumDays: undefined
    })
    expect(getPreorderValues()).toEqual(getPreorderValues({ configs: {} }))
  })

  it('keeps a zero lead time and day count, but not a zero interval or range', () => {
    const configs = {
      ...cfg('preorder_slot_interval', 'pickup,0'),
      ...cfg('preorder_lead_time', 'pickup,0'),
      ...cfg('preorder_time_range', 'pickup,0'),
      ...cfg('preorder_minimum_days', 'pickup,0')
    }
    expect(getPreorderValues({ configs, orderType: 2 })).toMatchObject({
      preorderSlotInterval: undefined,
      preorderLeadTime: 0,
      preorderTimeRange: undefined,
      preorderMinimumDays: 0
    })
  })
})

describe('getPreorderSlotInterval', () => {
  it('is the value of the order type', () => {
    expect(getPreorderSlotInterval({ configs: cfg('preorder_slot_interval', 'delivery,15|pickup,10'), orderType: 2 })).toBe(10)
  })

  it('is 30 when there is no valid value', () => {
    expect(getPreorderSlotInterval({ configs: cfg('preorder_slot_interval', 'delivery,15'), orderType: 2 })).toBe(30)
    expect(getPreorderSlotInterval({ configs: cfg('preorder_slot_interval', 'pickup,x'), orderType: 2 })).toBe(30)
    expect(getPreorderSlotInterval({})).toBe(30)
  })
})
