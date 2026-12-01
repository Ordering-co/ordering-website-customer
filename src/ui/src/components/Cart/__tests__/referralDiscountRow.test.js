import { describe, expect, it } from 'vitest'
import { discountRowLabel, isReferralDiscountRow, isReferralOrderDiscount, orderDiscountRowLabel } from '../referralDiscountRow'

const t = (key, fallback) => (key === 'REFERRAL_DISCOUNT' ? 'Referral discount' : fallback)

describe('referral discount row', () => {
  it('names the referral reduction and leaves a store discount or coupon alone', () => {
    const referral = {
      discount: 5,
      offers: [],
      referral: { applied: true, amount: 5, total_reduction: 5 }
    }
    expect(isReferralDiscountRow(referral)).toBe(true)
    expect(discountRowLabel(referral, t)).toBe('Referral discount')

    const storeDiscount = { discount: 5, discount_type: 1, offers: [], referral: { applied: false, amount: 0 } }
    expect(discountRowLabel(storeDiscount, t)).toBe('Discount')

    const coupon = {
      discount: 5,
      offers: [{ id: 1, name: 'Summer', target: 1 }],
      referral: { applied: true, amount: 5 }
    }
    expect(isReferralDiscountRow(coupon)).toBe(false)
    expect(discountRowLabel(coupon, t)).toBe('Discount')
  })
})

describe('referral discount row on an order', () => {
  const referralOrder = {
    summary: { discount: 5, referral: { name: 'Referral', role: 'invitee', amount: 5, applied: true } },
    offers: []
  }

  it('names the referral discount when it is the only discount on the order', () => {
    expect(isReferralOrderDiscount(referralOrder)).toBe(true)
    expect(orderDiscountRowLabel(referralOrder, t)).toBe('Referral discount')
    const inviter = { summary: { discount: 5, referral: { role: 'inviter', amount: 5, applied: true } } }
    expect(orderDiscountRowLabel(inviter, t)).toBe('Referral discount')
  })

  it('keeps Discount when an offer exists or the amount differs', () => {
    expect(orderDiscountRowLabel({ ...referralOrder, offers: [{ id: 1, target: 1 }] }, t)).toBe('Discount')
    expect(orderDiscountRowLabel({ ...referralOrder, summary: { ...referralOrder.summary, discount: 7 } }, t)).toBe('Discount')
    const notApplied = { ...referralOrder, summary: { discount: 5, referral: { amount: 5, applied: false } } }
    expect(orderDiscountRowLabel(notApplied, t)).toBe('Discount')
  })

  it('keeps Discount without summary.referral', () => {
    expect(orderDiscountRowLabel({ summary: { discount: 5 }, offers: [] }, t)).toBe('Discount')
    expect(orderDiscountRowLabel(undefined, t)).toBe('Discount')
  })
})
