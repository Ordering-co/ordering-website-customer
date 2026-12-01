export const isCheckoutCouponEnabled = (catalogEnabled, orderTypeEnabled) => (
  Boolean(catalogEnabled) && Boolean(orderTypeEnabled)
)

export const orderTypeCouponEnabled = (rows, orderType) => (
  (rows || []).find(row => row?.order_type_id === orderType && row?.validation_field?.code === 'coupon')?.enabled
)

const rewardExpired = (reward) => {
  if (!reward?.expires_at) return false
  const date = new Date(reward.expires_at)
  return !Number.isNaN(date.getTime()) && date < new Date()
}

export const availableReferralDiscounts = (benefits) => (
  (benefits || []).filter(reward => (
    reward?.reward_type === 'discount' &&
    reward.status === 'pending' &&
    reward.reserved !== true &&
    reward.awaiting_verification !== true &&
    !rewardExpired(reward)
  ))
)

// quote.rewardId is cart.referral.reward_id: the one inviter discount the cart charges.
// The API sends it only while the referral line is applied. Without it, nothing is current.
export const appliedReferralDiscount = (discounts, quote) => {
  const rewardId = quote?.rewardId
  if (rewardId == null || rewardId === '') return null
  return (discounts || []).find(reward => String(reward?.id) === String(rewardId)) || null
}

export const referralCouponCodes = (coupons) => new Set(
  (coupons || []).map(reward => String(reward?.coupon_code || '').trim().toLowerCase()).filter(Boolean)
)

// One referral reward on the cart: the inviter discount or one referral coupon, not both and not two of either.
export const referralBenefitInUse = (appliedDiscount, appliedCodes, couponCodes) => {
  if (appliedDiscount) return true
  const codes = couponCodes instanceof Set ? couponCodes : referralCouponCodes(couponCodes)
  return [...(appliedCodes || [])].some(code => codes.has(String(code || '').trim().toLowerCase()))
}

export const referralDiscountKey = (reward, index) => (
  reward?.id != null && reward.id !== ''
    ? `discount-${reward.id}`
    : `discount-${reward?.expires_at || 'open'}-${reward?.value ?? ''}-${index}`
)

export const availableStoreReferralCoupons = (benefits, businessName) => {
  const name = String(businessName || '').trim().toLowerCase()
  if (!name) return []
  return (benefits || []).filter(reward => (
    reward?.reward_type === 'coupon' &&
    reward.coupon_used !== true &&
    reward.coupon_code &&
    !rewardExpired(reward) &&
    String(reward.business_name || '').trim().toLowerCase() === name
  ))
}
