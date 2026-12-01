import { describe, expect, it } from 'vitest'
import { participantCondition } from '../programConditions'

const t = (_key, fallback) => fallback
const parsePrice = (value) => `Q ${Number(value).toFixed(2)}`

const activeProgram = {
  invitee: {
    reward_type: 'discount',
    value: 5,
    value_kind: 'amount',
    minimum_subtotal: 0,
    eligibility: 'no_prior_valid_order',
    delivery_event: 'checkout',
    expires_in_days: 14
  },
  inviter: {
    reward_type: 'coupon',
    value: 20,
    value_kind: 'amount',
    minimum_subtotal: null,
    eligibility: null,
    delivery_event: 'order_completed',
    expires_in_days: 14
  }
}

describe('participantCondition', () => {
  it('prints the active program amounts, minimum and expiry from the payload', () => {
    expect(participantCondition(activeProgram.invitee, 'Give', t, parsePrice)).toBe(
      'Give: Q 5.00 off. Minimum Q 0.00. Expires in 14 days.'
    )
    expect(participantCondition(activeProgram.inviter, 'Get', t, parsePrice)).toBe(
      'Get: Q 20.00 off. No minimum. Expires in 14 days.'
    )
  })

  it('prints a percent and a one-day expiry from the payload', () => {
    expect(participantCondition({
      value: 2,
      value_kind: 'percentage',
      minimum_subtotal: 15,
      expires_in_days: 1
    }, 'Give', t, parsePrice)).toBe('Give: 2% off. Minimum Q 15.00. Expires in 1 day.')
  })
})
