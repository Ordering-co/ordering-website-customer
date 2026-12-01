const isExpired = (reward, now = new Date()) => {
  if (!reward?.expires_at) return false
  const date = new Date(reward.expires_at)
  return !Number.isNaN(date.getTime()) && date < now
}

export const couponRedeemed = (reward) => reward?.reward_type === 'coupon' && reward.coupon_used === true

export { isExpired }

/** The reward is on the account, and checkout will not apply it until the account confirms an email or a phone. */
export const awaitsVerification = (reward) => reward?.awaiting_verification === true

/**
 * Which code the held reward can ask for with the same OTP as /verify.
 * One confirmed channel is enough. A missing email and phone asks for a phone,
 * which is where the profile adds the number.
 */
export const rewardVerificationAsk = (user) => {
  const email = !user?.email_verified && !!user?.email
  const phone = !user?.phone_verified && !!(user?.cellphone && user?.country_phone_code)
  if (!email && !phone) {
    return { askEmail: false, askPhone: true, action: 'phone' }
  }
  return {
    askEmail: email,
    askPhone: phone,
    action: email && phone ? 'either' : email ? 'email' : 'phone'
  }
}

export const rewardVerifyLabel = (ask, t) => {
  if (ask?.action === 'phone') return t('REFERRAL_VERIFY_PHONE_NOW', 'Verify phone')
  if (ask?.action === 'either') return t('REFERRAL_VERIFY_EITHER_NOW', 'Verify email or phone')
  return t('REFERRAL_VERIFY_EMAIL_NOW', 'Verify email')
}

export const isAvailableReward = (reward, now = new Date()) => {
  if (!reward || reward.status === 'used' || couponRedeemed(reward) || isExpired(reward, now)) return false
  if (awaitsVerification(reward)) return true
  if (reward.reward_type === 'discount' && reward.status === 'pending' && !reward.reserved) return true
  if (reward.reward_type === 'coupon') return true
  return false
}
