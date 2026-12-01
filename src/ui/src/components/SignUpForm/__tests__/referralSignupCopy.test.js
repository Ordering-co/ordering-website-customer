import { describe, expect, it } from 'vitest'
import { inviteeFirstOrderLine, rewardName } from '../referralSignupCopy'

const t = (_key, fallback) => fallback
const parsePrice = (value) => `$${Number(value).toFixed(2)}`

describe('inviteeFirstOrderLine', () => {
  it('says a discount arrives on the first order, and keeps a known amount or percent', () => {
    expect(inviteeFirstOrderLine({ reward_type: 'discount' }, t, parsePrice)).toBe(
      'You will get this discount when you complete your first order.'
    )
    expect(inviteeFirstOrderLine({ reward_type: 'discount', value: 5, value_kind: 'amount' }, t, parsePrice)).toBe(
      'You will get $5.00 off when you complete your first order.'
    )
    expect(inviteeFirstOrderLine({ reward_type: 'discount', value: 10, value_kind: 'percentage' }, t, parsePrice)).toBe(
      'You will get 10% off when you complete your first order.'
    )
  })

  it('names wallet credits, cashback and a coupon, and does not say they arrive at sign-up', () => {
    expect(inviteeFirstOrderLine({ reward_type: 'credit_point', value: 3, value_kind: 'amount' }, t, parsePrice)).toBe(
      'You will get $3.00 wallet credits when you complete your first order.'
    )
    expect(inviteeFirstOrderLine({ reward_type: 'cash', value: 2, value_kind: 'amount' }, t, parsePrice)).toBe(
      'You will get $2.00 cashback when you complete your first order.'
    )
    expect(inviteeFirstOrderLine({ reward_type: 'coupon', value: 4, value_kind: 'amount' }, t, parsePrice)).toBe(
      'You will get a $4.00 coupon when you complete your first order.'
    )
    expect(inviteeFirstOrderLine({ reward_type: 'coupon' }, t, parsePrice)).toBe(
      'You will get a coupon when you complete your first order.'
    )
    const cash = inviteeFirstOrderLine({ reward_type: 'cash' }, t, parsePrice)
    expect(cash).toMatch(/first order/i)
    expect(cash).not.toMatch(/sign up/i)
  })

  it('always uses the REFERRAL_SIGNUP_TO_GET key, never the legacy unlock keys', () => {
    const keys = []
    const spy = (key, fallback) => { keys.push(key); return fallback }
    inviteeFirstOrderLine({ reward_type: 'discount' }, spy, parsePrice)
    expect(keys).toContain('REFERRAL_SIGNUP_TO_GET')
    expect(keys).not.toContain('REFERRAL_WILL_UNLOCK')
    expect(keys).not.toContain('REFERRAL_UNLOCK_GUEST')
  })
})

describe('rewardName', () => {
  it('does not interpolate a non numeric percentage', () => {
    expect(rewardName({ reward_type: 'discount', value: '<b>x</b>', value_kind: 'percentage' }, t, parsePrice)).toBe('this discount')
    expect(rewardName({ reward_type: 'discount', value: '10', value_kind: 'percentage' }, t, parsePrice)).toBe('10% off')
  })
})
