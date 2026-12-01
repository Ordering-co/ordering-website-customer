import { describe, expect, it } from 'vitest'
import { isOn, isPhoneOtpRequired, isUserVerifyRequired } from '../userVerification'

const on = (...keys) => Object.fromEntries(keys.map((key) => [key, { value: '1' }]))
const account = { id: 1, email_verified: false, phone_verified: false }
const guest = { id: 2, guest_id: 'abc', email_verified: false, phone_verified: false }

describe('isOn', () => {
  it('reads a setting that is on as the API sends it: 1, \'1\' or true', () => {
    for (const value of [1, '1', true]) expect(isOn({ key: { value } }, 'key')).toBe(true)
    for (const value of [0, '0', false, '', null, undefined, 'true']) expect(isOn({ key: { value } }, 'key')).toBe(false)
    expect(isOn({}, 'key')).toBe(false)
    expect(isOn(undefined, 'key')).toBe(false)
  })
})

describe('isUserVerifyRequired', () => {
  it('asks an unverified account when the email or the phone verification is on', () => {
    expect(isUserVerifyRequired({ auth: true, user: account, configs: on('verification_email_required') })).toBe(true)
    expect(isUserVerifyRequired({ auth: true, user: account, configs: on('verification_phone_required') })).toBe(true)
  })

  it('does not ask a guest, whatever the project requires', () => {
    expect(isUserVerifyRequired({ auth: true, user: guest, configs: on('verification_email_required') })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: guest, configs: on('verification_phone_required') })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: guest, configs: on('verification_email_required', 'verification_phone_required') })).toBe(false)
  })

  it('does not ask a verified account of the setting that is on', () => {
    expect(isUserVerifyRequired({ auth: true, user: { ...account, email_verified: true }, configs: on('verification_email_required') })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: { ...account, phone_verified: true }, configs: on('verification_phone_required') })).toBe(false)
    // verified by email, but the phone is required too
    expect(isUserVerifyRequired({ auth: true, user: { ...account, email_verified: true }, configs: on('verification_email_required', 'verification_phone_required') })).toBe(true)
  })

  it('does not ask without a session, in the kiosk or with the settings off or absent', () => {
    expect(isUserVerifyRequired({ auth: false, user: null, configs: on('verification_email_required') })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: account, configs: on('verification_email_required'), isKioskApp: true })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: account, configs: { verification_email_required: { value: '0' } } })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: account, configs: {} })).toBe(false)
    expect(isUserVerifyRequired({ auth: true, user: account })).toBe(false)
    expect(isUserVerifyRequired()).toBe(false)
  })
})

// a guest saves the phone without the SMS code; an account follows the project's rule
describe('isPhoneOtpRequired', () => {
  it('asks an account for the code when the phone verification is on', () => {
    expect(isPhoneOtpRequired({ user: account, configs: on('verification_phone_required') })).toBe(true)
  })

  it('does not ask a guest, whatever the project requires', () => {
    expect(isPhoneOtpRequired({ user: guest, configs: on('verification_phone_required') })).toBe(false)
    expect(isPhoneOtpRequired({ user: guest, configs: on('verification_email_required', 'verification_phone_required') })).toBe(false)
  })

  it('does not ask when the setting is off or absent', () => {
    expect(isPhoneOtpRequired({ user: account, configs: { verification_phone_required: { value: '0' } } })).toBe(false)
    expect(isPhoneOtpRequired({ user: account, configs: {} })).toBe(false)
    expect(isPhoneOtpRequired({ user: account, configs: on('verification_email_required') })).toBe(false)
    expect(isPhoneOtpRequired()).toBe(false)
  })
})
