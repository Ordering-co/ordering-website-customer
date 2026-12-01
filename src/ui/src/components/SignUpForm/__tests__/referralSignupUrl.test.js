import { describe, expect, it } from 'vitest'
import { searchWithoutReferralCode } from '../referralSignupUrl'

describe('searchWithoutReferralCode', () => {
  it('drops only the referral code and keeps the other parameters', () => {
    expect(searchWithoutReferralCode('?referral_code=859E5ED7&store=sixty')).toBe('?store=sixty')
  })

  it('leaves an empty search when the code was the only parameter', () => {
    expect(searchWithoutReferralCode('?referral_code=859E5ED7')).toBe('')
  })

  it('does nothing when the address has no referral code', () => {
    expect(searchWithoutReferralCode('?store=sixty')).toBeNull()
    expect(searchWithoutReferralCode('')).toBeNull()
  })
})
