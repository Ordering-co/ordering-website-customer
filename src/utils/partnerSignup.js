const SETTINGS = {
  business: 'business_signup_allow',
  driver: 'driver_signup_allow'
}

/**
 * Whether the project lets visitors sign up as a business or as a driver
 * (`business_signup_allow` / `driver_signup_allow`). Absent means no.
 * api-core reads the same settings as '1'.
 */
export const isPartnerSignupAllowed = (configs, kind) => {
  const value = configs?.[SETTINGS[kind]]?.value
  return value === '1' || value === 1
}
