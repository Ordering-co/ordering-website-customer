import { describe, expect, it } from 'vitest'
import { awaitsVerification, isAvailableReward, rewardVerificationAsk, rewardVerifyLabel } from '../rewardAccess'

describe('reward access while verification is missing', () => {
  it('keeps a held discount in the available list and leaves a spent discount out', () => {
    const held = {
      reward_type: 'discount',
      status: 'pending',
      participant: 'inviter',
      awaiting_verification: true
    }
    expect(awaitsVerification(held)).toBe(true)
    expect(isAvailableReward(held)).toBe(true)

    expect(isAvailableReward({
      reward_type: 'discount',
      status: 'pending',
      awaiting_verification: false
    })).toBe(true)
    expect(isAvailableReward({ reward_type: 'discount', status: 'used' })).toBe(false)
    expect(awaitsVerification({ reward_type: 'discount', status: 'pending' })).toBe(false)
  })

  it('shows a held wallet or coupon reward before it can be spent', () => {
    expect(isAvailableReward({
      reward_type: 'credit_point',
      status: 'pending',
      awaiting_verification: true
    })).toBe(true)
    expect(isAvailableReward({
      reward_type: 'credit_point',
      status: 'delivered'
    })).toBe(false)
    expect(isAvailableReward({
      reward_type: 'coupon',
      status: 'pending',
      awaiting_verification: true
    })).toBe(true)
  })

  it('asks for the contact the account already has, and for a phone when it has neither', () => {
    expect(rewardVerificationAsk({ email: 'a@b.co', email_verified: false, cellphone: '555', country_phone_code: '58', phone_verified: false })).toEqual({
      askEmail: true,
      askPhone: true,
      action: 'either'
    })
    expect(rewardVerifyLabel({ action: 'either' }, (key) => key)).toBe('REFERRAL_VERIFY_EITHER_NOW')
    expect(rewardVerificationAsk({ email: 'a@b.co', email_verified: false })).toEqual({
      askEmail: true,
      askPhone: false,
      action: 'email'
    })
    expect(rewardVerificationAsk({ cellphone: '555', country_phone_code: '58', phone_verified: false })).toEqual({
      askEmail: false,
      askPhone: true,
      action: 'phone'
    })
    expect(rewardVerificationAsk({ email_verified: false, phone_verified: false })).toEqual({
      askEmail: false,
      askPhone: true,
      action: 'phone'
    })
  })
})
