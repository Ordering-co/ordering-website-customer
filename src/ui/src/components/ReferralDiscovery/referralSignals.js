export const REFERRAL_MODAL_EVENT = 'ordering:referral-modal'
export const OPEN_REFERRAL_INPUT_KEY = 'ordering.openReferralInput'
export const REFERRAL_HOME_BANNER_CLOSED_KEY = 'ordering.referralHomeBannerClosed'

export const isReferralHomeBannerClosed = () => {
  try {
    return window.localStorage.getItem(REFERRAL_HOME_BANNER_CLOSED_KEY) === '1'
  } catch {
    return false
  }
}

export const closeReferralHomeBanner = () => {
  try {
    window.localStorage.setItem(REFERRAL_HOME_BANNER_CLOSED_KEY, '1')
  } catch {
    // The banner still hides for this visit; the next one may show it again.
  }
}

export const openReferralModal = () => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(REFERRAL_MODAL_EVENT))
}

export const requestSignupReferralInput = () => {
  try {
    sessionStorage.setItem(OPEN_REFERRAL_INPUT_KEY, '1')
  } catch {
    // The signup field still opens; it just will not focus the code input.
  }
}

export const consumeSignupReferralInput = () => {
  try {
    const open = sessionStorage.getItem(OPEN_REFERRAL_INPUT_KEY) === '1'
    if (open) sessionStorage.removeItem(OPEN_REFERRAL_INPUT_KEY)
    return open
  } catch {
    return false
  }
}

export const rewardOff = (participant, fallback, parsePrice) => {
  if (participant?.value == null || participant.value === '') return fallback
  if (participant.value_kind === 'percentage') return `${participant.value}% off`
  const formatted = moneyOff(participant.value, parsePrice)
  return formatted ? `${formatted} off` : fallback
}

const moneyOff = (value, parsePrice) => {
  const amount = Number(value)
  if (!Number.isFinite(amount) || typeof parsePrice !== 'function') return ''
  return parsePrice(amount)
}
