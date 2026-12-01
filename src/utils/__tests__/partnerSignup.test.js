import { describe, expect, it } from 'vitest'
import { isPartnerSignupAllowed } from '../partnerSignup'

describe('isPartnerSignupAllowed', () => {
  it('reads each kind from its own setting', () => {
    const configs = { business_signup_allow: { value: '1' }, driver_signup_allow: { value: '0' } }
    expect(isPartnerSignupAllowed(configs, 'business')).toBe(true)
    expect(isPartnerSignupAllowed(configs, 'driver')).toBe(false)
  })

  it('accepts the number 1 and nothing else but \'1\'', () => {
    expect(isPartnerSignupAllowed({ driver_signup_allow: { value: 1 } }, 'driver')).toBe(true)
    expect(isPartnerSignupAllowed({ driver_signup_allow: { value: 'true' } }, 'driver')).toBe(false)
    expect(isPartnerSignupAllowed({ driver_signup_allow: { value: '' } }, 'driver')).toBe(false)
  })

  it('is off when the setting is absent, the configs are empty or the kind is unknown', () => {
    expect(isPartnerSignupAllowed({}, 'business')).toBe(false)
    expect(isPartnerSignupAllowed(undefined, 'business')).toBe(false)
    expect(isPartnerSignupAllowed({ business_signup_allow: { value: '1' } }, 'professional')).toBe(false)
  })
})
