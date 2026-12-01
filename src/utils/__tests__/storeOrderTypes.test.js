import { describe, expect, it } from 'vitest'
import { narrowToStoreTypes, storeOrderTypesFromMenus } from '../orderTypes'
import { storeEntryOrderType, storePickupApplies } from '../singleStore'

const menu = (fields) => ({ id: 1, enabled: true, delivery: false, pickup: false, eatin: false, curbside: false, driver_thru: false, seat_delivery: false, ...fields })

// implementation notes
describe('storeOrderTypesFromMenus', () => {
  it('a type counts when an enabled menu offers it; catering and reservation are never narrowed', () => {
    expect(storeOrderTypesFromMenus([menu({ delivery: true }), menu({ pickup: true, eatin: true })])).toEqual([1, 2, 3, 7, 8, 9])
  })

  it('a disabled menu offers nothing', () => {
    expect(storeOrderTypesFromMenus([menu({ pickup: true }), menu({ enabled: false, curbside: true, driver_thru: true })])).toEqual([2, 7, 8, 9])
  })

  // the shape GET business/:id/menus answered for Demo Kitchen: its catalog has no curbside nor drive thru products
  it('a store whose only curbside and drive thru menu is disabled does not offer them', () => {
    const main = menu({ id: 1, enabled: false, delivery: true, pickup: true, eatin: true, curbside: true, driver_thru: true })
    const catalog = menu({ id: 2, delivery: true, pickup: true, eatin: true })
    expect(storeOrderTypesFromMenus([main, catalog])).toEqual([1, 2, 3, 7, 8, 9])
  })

  it('does not say without a list or without a menu offering one of the six', () => {
    expect(storeOrderTypesFromMenus(undefined)).toBeNull()
    expect(storeOrderTypesFromMenus([])).toBeNull()
    expect(storeOrderTypesFromMenus([menu({})])).toBeNull()
  })
})

describe('narrowToStoreTypes', () => {
  it("keeps the site's allowed types the store offers, in the site's order", () => {
    expect(narrowToStoreTypes([2, 1, 4, 5], [1, 2, 3, 7, 8, 9])).toEqual([2, 1])
  })

  it("is the site's types when the store does not say, or when it would leave none", () => {
    expect(narrowToStoreTypes([1, 2, 4], null)).toEqual([1, 2, 4])
    expect(narrowToStoreTypes([4, 5], [1, 2])).toEqual([4, 5])
    expect(narrowToStoreTypes(undefined, [1])).toBeUndefined()
  })
})

describe('the entry type follows the store menus', () => {
  const one = { singleStore: true, entry: false, configTypes: [2, 1, 4], configs: { store_entry_order_type: { value: 'pickup' } }, business: { id: 1 } }

  it('a store whose menus do not offer pickup is not entered in pickup, nor without an address for it', () => {
    expect(storeEntryOrderType({ ...one, storeTypes: [1, 4] })).toBe(1)
    expect(storePickupApplies({ ...one, storeTypes: [1, 4] })).toBe(false)
  })

  it('without the menus read, pickup is taken as offered (as before)', () => {
    expect(storeEntryOrderType({ ...one, storeTypes: null })).toBe(2)
    expect(storePickupApplies({ ...one, storeTypes: null })).toBe(true)
  })
})
