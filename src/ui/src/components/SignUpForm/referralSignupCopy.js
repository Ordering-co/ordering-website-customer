const rewardAmount = (participant, parsePrice) => {
  if (participant?.value == null || participant.value === '') return ''
  const amount = Number(participant.value)
  if (participant.value_kind === 'percentage') return Number.isFinite(amount) ? `${participant.value}%` : ''
  if (!Number.isFinite(amount) || typeof parsePrice !== 'function') return ''
  return parsePrice(amount)
}

// The name of the invitee's reward, with the amount or percentage when the program already states it.
export const rewardName = (participant, t, parsePrice) => {
  const type = participant?.reward_type || 'discount'
  const amount = rewardAmount(participant, parsePrice)
  if (type === 'cash') {
    return amount
      ? t('REFERRAL_CASHBACK_NAME', '_value_ cashback').replace('_value_', amount)
      : t('REFERRAL_CASHBACK_WORD', 'cashback')
  }
  if (type === 'credit_point') {
    return amount
      ? t('REFERRAL_WALLET_NAME', '_value_ wallet credits').replace('_value_', amount)
      : t('REFERRAL_WALLET_WORD', 'wallet credits')
  }
  if (type === 'coupon') {
    return amount
      ? t('REFERRAL_COUPON_NAME', 'a _value_ coupon').replace('_value_', amount)
      : t('REFERRAL_COUPON_WORD', 'a coupon')
  }
  if (!amount) return t('REFERRAL_THIS_DISCOUNT', 'this discount')
  return t('REFERRAL_OFF', '_value_ off').replace('_value_', amount)
}

/**
 * What the invitee reads on the sign-up field: the reward arrives when the first order is completed.
 */
export const inviteeFirstOrderLine = (participant, t, parsePrice) => {
  if (!participant) return ''
  return t('REFERRAL_SIGNUP_TO_GET', 'You will get _reward_ when you complete your first order.').replace('_reward_', rewardName(participant, t, parsePrice))
}
