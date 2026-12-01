export const isOn = (configs, key) => {
  const value = configs?.[key]?.value
  return value === true || value === 1 || value === '1'
}

/**
 * Whether the visitor has to verify the email or the phone (the /verify page)
 * before using the site. It applies to accounts only: a guest (a session with
 * `guest_id`) is never asked to verify to buy. Whether a guest may check out
 * at all is decided elsewhere (`isGuestCheckoutAllowed`). The kiosk never asks.
 */
export const isUserVerifyRequired = ({ auth, user, configs, isKioskApp } = {}) => {
  if (!auth || isKioskApp || user?.guest_id) return false
  const emailPending = isOn(configs, 'verification_email_required') && !user?.email_verified
  const phonePending = isOn(configs, 'verification_phone_required') && !user?.phone_verified
  return emailPending || phonePending
}

/**
 * Whether saving a new phone number asks for the SMS code (OTP) first: the
 * project requires the phone to be verified and the user is an account. A
 * guest saves the contact without a code, as the API accepts it, and is never
 * asked to verify to buy (see `isUserVerifyRequired`); the phone is still
 * required to be captured, which is decided apart.
 */
export const isPhoneOtpRequired = ({ user, configs } = {}) => (
  isOn(configs, 'verification_phone_required') && !user?.guest_id
)
