import { describe, expect, it } from 'vitest'
import { appliedReferralDiscount, availableReferralDiscounts, referralBenefitInUse, referralCouponCodes } from '../checkoutCouponEnabled'

const soon = {
  id: 11,
  reward_type: 'discount',
  status: 'pending',
  value: 20,
  value_kind: 'amount',
  expires_at: '2026-12-12T04:02:18.000000Z',
  reserved: false,
  awaiting_verification: false
}
const later = {
  ...soon,
  id: 22,
  value: 15,
  expires_at: '2026-12-12T13:24:53.000000Z'
}

describe('appliedReferralDiscount', () => {
  it('keeps a reserved or unverified discount out of the list', () => {
    const open = availableReferralDiscounts([
      soon,
      { ...later, reserved: true },
      { ...later, id: 33, awaiting_verification: true, reserved: false }
    ])
    expect(open.map(reward => reward.id)).toEqual([11])
  })

  it('shows the later discount when cart.referral.reward_id names it', () => {
    expect(appliedReferralDiscount([soon, later], { rewardId: '22' })).toBe(later)
    expect(appliedReferralDiscount([later, soon], { rewardId: 22 })).toBe(later)
  })

  it('shows nothing current when the cart sends no reward id', () => {
    expect(appliedReferralDiscount([soon, later], { rewardId: null })).toBeNull()
    expect(appliedReferralDiscount([soon, later], { rewardId: '' })).toBeNull()
    expect(appliedReferralDiscount([soon, later], undefined)).toBeNull()
  })

  it('shows nothing current when the reward id is not in the list', () => {
    expect(appliedReferralDiscount([soon, later], { rewardId: 99 })).toBeNull()
  })
})

describe('referralBenefitInUse', () => {
  const codes = referralCouponCodes([{ coupon_code: 'REF-20' }, { coupon_code: ' ref-15 ' }])

  it('is on when the referral discount is applied or a referral coupon code is already on the cart', () => {
    expect(referralBenefitInUse(soon, [], codes)).toBe(true)
    expect(referralBenefitInUse(null, ['ref-15'], codes)).toBe(true)
    expect(referralBenefitInUse(null, ['save10'], codes)).toBe(false)
    expect(referralBenefitInUse(null, [], codes)).toBe(false)
  })
})
