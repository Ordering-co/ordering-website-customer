import { describe, expect, it, vi } from 'vitest'
import { getCateringValues } from '~ui/utils'

// ~ui/utils is the real one
vi.unmock('~ui/utils')

// a business's preorder values never reach MomentOption as NaN
const configs = {
  preorder_slot_interval: { value: 'delivery,15|pickup,10|catering_delivery,20|catering_pickup,25' },
  preorder_lead_time: { value: 'catering_delivery,60|catering_pickup,90' },
  preorder_time_range: { value: 'catering_delivery,30|catering_pickup,45' },
  preorder_maximum_days: { value: 'catering_delivery,10|catering_pickup,12' },
  preorder_minimum_days: { value: 'catering_delivery,1|catering_pickup,2' }
}

describe('getCateringValues', () => {
  it('reads the five values of the catering type, not those of pickup', () => {
    expect(getCateringValues('catering_pickup', configs)).toEqual({
      preorderSlotInterval: 25,
      preorderLeadTime: 90,
      preorderTimeRange: 45,
      preorderMaximumDays: 12,
      preorderMinimumDays: 2
    })
  })

  it('gives undefined, not NaN, without a type or when the type is not in the text', () => {
    for (const values of [getCateringValues(null, configs), getCateringValues('catering_delivery', {}), getCateringValues('catering_pickup', { preorder_slot_interval: { value: 'delivery,15' } })]) {
      for (const value of Object.values(values)) expect(Number.isNaN(value)).toBe(false)
    }
    expect(getCateringValues(null, configs).preorderSlotInterval).toBeUndefined()
  })

  it('applies a plain number of an older project to every type', () => {
    expect(getCateringValues('catering_delivery', { preorder_slot_interval: { value: '20' } }).preorderSlotInterval).toBe(20)
  })
})
