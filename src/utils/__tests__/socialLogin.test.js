import { describe, expect, it } from 'vitest'
import { isSocialLoginEnabled } from '../socialLogin'

const flag = (value) => ({ google_login_enabled: { value } })

describe('isSocialLoginEnabled', () => {
  it('reads the configs', () => {
    expect(isSocialLoginEnabled(flag('1'), undefined, 'google_login_enabled')).toBe(true)
    expect(isSocialLoginEnabled(flag('0'), undefined, 'google_login_enabled')).toBe(false)
  })

  it('the optimized load is an early value, only while the configs lack the setting', () => {
    expect(isSocialLoginEnabled({}, flag('1'), 'google_login_enabled')).toBe(true)
    expect(isSocialLoginEnabled(undefined, flag('1'), 'google_login_enabled')).toBe(true)
    expect(isSocialLoginEnabled(flag('0'), flag('1'), 'google_login_enabled')).toBe(false)
    expect(isSocialLoginEnabled(flag('1'), flag('0'), 'google_login_enabled')).toBe(true)
  })

  it('off when neither has it, or the value is not \'1\'', () => {
    expect(isSocialLoginEnabled({}, {}, 'google_login_enabled')).toBe(false)
    expect(isSocialLoginEnabled(undefined, undefined, 'google_login_enabled')).toBe(false)
    expect(isSocialLoginEnabled(flag('true'), undefined, 'google_login_enabled')).toBe(false)
    expect(isSocialLoginEnabled(flag(1), undefined, 'google_login_enabled')).toBe(false)
  })

  it('each key on its own', () => {
    const configs = { ...flag('1'), apple_login_enabled: { value: '0' } }
    expect(isSocialLoginEnabled(configs, undefined, 'apple_login_enabled')).toBe(false)
    expect(isSocialLoginEnabled(configs, undefined, 'facebook_login_enabled')).toBe(false)
  })
})
