import { describe, expect, it } from 'vitest'
import {
  SEAT_DELIVERY_OFFERED,
  ORDER_TYPES,
  ORDER_TYPE_GROUPS,
  SUPPORTED_ORDER_TYPES,
  filterAllowedOrderTypes,
  isOrderTypeSupported,
  isDeliveryOrderType,
  isPickupOrderType,
  orderTypeDefinitions,
  orderTypeDescription,
  orderTypeName,
  orderTypesAllowedFromConfigs,
  parseOrderTypesAllowed
} from '../orderTypes'

// the default of a missing translation is its English fallback; a translated one is marked
const t = (_key, fallback) => fallback
const withSeat = { seatDelivery: true }
const translated = (key, fallback) => `${key}:${fallback}`

describe('parseOrderTypesAllowed', () => {
  it('reads the "|" separated ids in the config order', () => {
    expect(parseOrderTypesAllowed('1|2|6|7|8', withSeat)).toEqual([1, 2, 6, 7, 8])
    expect(parseOrderTypesAllowed('8|2')).toEqual([8, 2])
    expect(parseOrderTypesAllowed('2')).toEqual([2])
  })

  it('a missing or empty value is no type, never an error', () => {
    for (const value of [undefined, null, '', ' ', '|', false]) {
      expect(parseOrderTypesAllowed(value)).toEqual([])
    }
  })

  it('leaves no NaN: a part that is no number is dropped, spaces and repeats too', () => {
    expect(parseOrderTypesAllowed('1| 2 |x|3||2|4.5')).toEqual([1, 2, 3])
    expect(parseOrderTypesAllowed('delivery|pickup')).toEqual([])
    expect(parseOrderTypesAllowed(6, withSeat)).toEqual([6])
  })

  it('reads them from the configs of the config context', () => {
    expect(orderTypesAllowedFromConfigs({ order_types_allowed: { value: '1|6' } }, withSeat)).toEqual([1, 6])
    expect(orderTypesAllowedFromConfigs({ order_types_allowed: {} })).toEqual([])
    expect(orderTypesAllowedFromConfigs({})).toEqual([])
    expect(orderTypesAllowedFromConfigs(undefined)).toEqual([])
  })
})

describe('seat delivery is not offered yet (SEAT_DELIVERY_OFFERED)', () => {
  it('is off: the checkout cannot complete it', () => {
    expect(SEAT_DELIVERY_OFFERED).toBe(false)
  })

  it('the parse drops the 6 even when the site allows it; the others stay', () => {
    expect(parseOrderTypesAllowed('1|2|6|7|8')).toEqual([1, 2, 7, 8])
    expect(parseOrderTypesAllowed('6')).toEqual([])
    expect(orderTypesAllowedFromConfigs({ order_types_allowed: { value: '2|6' } })).toEqual([2])
  })

  it('the filter drops the 6 even when it is allowed, or when nothing is filtered (null); the option brings it back', () => {
    const definitions = orderTypeDefinitions(t)
    expect(filterAllowedOrderTypes(definitions, [1, 2, 6, 7, 8]).map((type) => type.value)).toEqual([1, 2, 7, 8])
    expect(filterAllowedOrderTypes(definitions, null).map((type) => type.value)).toEqual([1, 2, 3, 4, 5, 7, 8, 9])
    expect(filterAllowedOrderTypes(definitions, [1, 6], withSeat).map((type) => type.value)).toEqual([1, 6])
  })
})

describe('orderTypeDefinitions', () => {
  it('lists the nine types, seat delivery and the catering ones among them, each with a name and a description', () => {
    const definitions = orderTypeDefinitions(t)
    expect(definitions.map((type) => type.value)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(Object.fromEntries(definitions.map((type) => [type.value, type.text]))).toEqual({
      1: 'Delivery',
      2: 'Pickup',
      3: 'Eat in',
      4: 'Curbside',
      5: 'Drive thru',
      6: 'Seat delivery',
      7: 'Catering Delivery',
      8: 'Catering Pickup',
      9: 'Reservation'
    })
    definitions.forEach((type) => expect(type.description).toBeTruthy())
    expect(orderTypeDescription(t, 6)).toBe('We bring your order to your seat')
  })

  it('every name and description goes through the translation function with its own key', () => {
    const definitions = orderTypeDefinitions(translated)
    expect(definitions.find((type) => type.value === 6)).toEqual({
      value: 6,
      text: 'SEAT_DELIVERY:Seat delivery',
      description: 'ORDERTYPE_DESCRIPTION_SEAT_DELIVERY:We bring your order to your seat'
    })
    expect(orderTypeName(translated, 7)).toBe('CATERING_DELIVERY:Catering Delivery')
    expect(orderTypeName(translated, 8)).toBe('CATERING_PICKUP:Catering Pickup')
    expect(new Set(definitions.map((type) => type.text)).size).toBe(9)
  })

  it('a type the platform does not know has no name', () => {
    expect(orderTypeName(t, 10)).toBeUndefined()
    expect(orderTypeName(t, undefined)).toBeUndefined()
    expect(orderTypeDescription(t, null)).toBeUndefined()
  })
})

describe('the groups', () => {
  it('seat delivery is in the group of the types with no delivery address, not the delivery one', () => {
    expect(isDeliveryOrderType(ORDER_TYPES.SEAT_DELIVERY)).toBe(false)
    expect(isPickupOrderType(ORDER_TYPES.SEAT_DELIVERY)).toBe(true)
    expect(ORDER_TYPE_GROUPS[1]).toContain(6)
  })

  it('delivery and catering delivery are the delivery group; every other known type is the other one, exactly once', () => {
    expect(ORDER_TYPE_GROUPS[0]).toEqual([1, 7])
    const all = orderTypeDefinitions(t).map((type) => type.value)
    all.forEach((type) => expect(ORDER_TYPE_GROUPS.filter((group) => group.includes(type))).toHaveLength(1))
    expect(all.filter(isPickupOrderType)).toEqual([2, 3, 4, 5, 6, 8, 9])
    expect(isPickupOrderType(undefined)).toBe(false)
    expect(isDeliveryOrderType(undefined)).toBe(false)
  })
})

describe('filterAllowedOrderTypes', () => {
  const definitions = orderTypeDefinitions(t)

  it('keeps the types the config allows, in the list order and not the config one', () => {
    expect(filterAllowedOrderTypes(definitions, [8, 6, 1, 7, 2], withSeat).map((type) => type.value)).toEqual([1, 2, 6, 7, 8])
  })

  it('a type that is not allowed is not offered', () => {
    const offered = filterAllowedOrderTypes(definitions, [1, 2, 6, 7, 8], withSeat).map((type) => type.value)
    expect(offered).not.toContain(3)
    expect(offered).not.toContain(9)
    expect(filterAllowedOrderTypes(definitions, [2]).map((type) => type.value)).toEqual([2])
  })

  it('no allowed type is no type; an unknown list (null) filters nothing out; no list is no type', () => {
    expect(filterAllowedOrderTypes(definitions, [])).toEqual([])
    expect(filterAllowedOrderTypes(definitions, null, withSeat)).toBe(definitions)
    expect(filterAllowedOrderTypes(undefined, [1])).toEqual([])
  })
})

describe('isOrderTypeSupported / SUPPORTED_ORDER_TYPES ', () => {
  it('seat delivery is out while it is not offered, every other known type is in', () => {
    expect(SEAT_DELIVERY_OFFERED).toBe(false)
    expect(isOrderTypeSupported(ORDER_TYPES.SEAT_DELIVERY)).toBe(false)
    expect(isOrderTypeSupported(ORDER_TYPES.SEAT_DELIVERY, withSeat)).toBe(true)
    expect(SUPPORTED_ORDER_TYPES).toEqual([1, 2, 3, 4, 5, 7, 8, 9])
  })

  it('the selectors and the supported list drop the same type', () => {
    const configured = parseOrderTypesAllowed('6|2')
    expect(configured).toEqual([2])
    expect(configured.every((type) => SUPPORTED_ORDER_TYPES.includes(type))).toBe(true)
    // what App.js reads for the URL's order_type and the entry type: 6 never applies
    expect(orderTypesAllowedFromConfigs({ order_types_allowed: { value: '6|2' } }).includes(6)).toBe(false)
  })
})
