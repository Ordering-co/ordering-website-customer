import parsePhoneNumber from 'libphonenumber-js'
import { formatPhoneNumber } from 'react-phone-number-input'

// The sign-up form's own email pattern and the characters it strips, so the page accepts what the window accepts
export const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i
export const PASSWORD_MIN = 8
export const CODE_LENGTH_OTP = 6
export const CODE_LENGTH_TWILIO = 4

export const cleanEmail = (value) => String(value ?? '').toLowerCase().replace(/[&,()%";:ç?<>{}\\[\]\s]/g, '')

/** What is wrong with an email, in the words the customer needs: nothing, empty, or what is missing. */
export const emailProblem = (value) => {
  const email = String(value ?? '').trim()
  if (!email) return 'empty'
  if (EMAIL_PATTERN.test(email)) return null
  if (!email.includes('@')) return 'at'
  if (/@$/.test(email)) return 'after'
  return 'ending'
}

export const emailMessage = (t, problem) => {
  switch (problem) {
    case 'empty': return t('ACCESS_EMAIL_REQUIRED', 'Enter your email')
    case 'at': return t('ACCESS_EMAIL_MISSING_AT', 'That email does not look complete: it is missing the @')
    case 'after': return t('ACCESS_EMAIL_MISSING_AFTER_AT', 'That email does not look complete: it is missing what goes after the @')
    case 'ending': return t('ACCESS_EMAIL_MISSING_ENDING', 'That email does not look complete: it is missing the ending, for example .com')
    default: return ''
  }
}

export const passwordProblem = (value, { creating = false } = {}) => {
  const password = String(value ?? '')
  if (!password) return 'empty'
  if (creating && password.length < PASSWORD_MIN) return 'short'
  return null
}

export const passwordMessage = (t, problem, { creating = false } = {}) => {
  if (problem === 'short') return t('ACCESS_PASSWORD_SHORT', 'Use at least 8 characters')
  if (problem === 'empty') {
    return creating
      ? t('ACCESS_PASSWORD_CREATE', 'Create a password of at least 8 characters')
      : t('ACCESS_PASSWORD_REQUIRED', 'Enter your password to sign in')
  }
  return ''
}

/** A phone as the page keeps it (E.164) -> what the controllers send: `{ cellphone, country_phone_code }`, or null. */
export const splitPhone = (number) => {
  if (!number) return null
  try {
    const parsed = parsePhoneNumber(number)
    if (!parsed?.nationalNumber) return null
    return { cellphone: parsed.nationalNumber, country_phone_code: Number(parsed.countryCallingCode), country: parsed.country }
  } catch {
    return null
  }
}

/** The phone as the sign-up controller takes it (the window's rule: with `validation_phone_number_lib` at 0 the number is kept as typed). */
export const signupPhone = (number, configs) => {
  const parts = splitPhone(number)
  if (!parts) return null
  let { cellphone } = parts
  if (!parseInt(configs?.validation_phone_number_lib?.value ?? 1, 10)) cellphone = formatPhoneNumber(number)?.replace?.(/\s/g, '') || cellphone
  return { cellphone, country_phone_code: String(parts.country_phone_code) }
}

/** Whether the phone is valid by the project's rule (`validation_phone_number_lib`: 0 accepts any number). */
export const phoneIsValid = (number, configs) => {
  if (!number) return false
  if (!parseInt(configs?.validation_phone_number_lib?.value ?? 1, 10)) return true
  try {
    return !!parsePhoneNumber(number)?.isValid()
  } catch {
    return false
  }
}

export const phoneMessage = (t, number) => number
  ? t('ACCESS_PHONE_INVALID', 'That phone number looks incomplete. Check the digits and the country')
  : t('ACCESS_PHONE_REQUIRED', 'Enter your phone')

/** The name as the store will see it, from the parts the sign-up asks for. */
export const fullName = (values) => ['name', 'middle_name', 'lastname', 'second_lastname']
  .map((key) => String(values?.[key] ?? '').trim())
  .filter(Boolean)
  .join(' ')

/** The duplicate-account answers, neutral by design: never says that the account exists . */
export const takenMessage = (t, field) => field === 'cellphone'
  ? t('ACCESS_TAKEN_PHONE', 'We could not create the account with this phone number. If you already have one, sign in or recover your password.')
  : t('ACCESS_TAKEN_EMAIL', 'We could not create the account with this email. If you already have one, sign in or recover your password.')
