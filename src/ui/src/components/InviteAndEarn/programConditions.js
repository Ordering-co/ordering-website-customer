export const money = (value, parsePrice) => {
  const amount = Number(value)
  if (!Number.isFinite(amount) || typeof parsePrice !== 'function') return ''
  return parsePrice(amount)
}

export const rewardPhrase = (participant, t, parsePrice) => {
  if (participant?.value == null || participant.value === '') return t('REFERRAL_A_REWARD', 'a reward')
  const value = participant.value_kind === 'percentage'
    ? `${participant.value}%`
    : money(participant.value, parsePrice)
  return t('REFERRAL_OFF', '_value_ off').replace('_value_', value)
}

export const minimumText = (participant, t, parsePrice) => {
  const minimum = participant?.minimum_subtotal
  if (minimum == null || minimum === '') return t('REFERRAL_NO_MINIMUM', 'No minimum')
  return t('REFERRAL_MINIMUM_ORDER', 'Minimum _amount_').replace('_amount_', money(minimum, parsePrice))
}

export const expiryDaysText = (participant, t) => {
  const days = participant?.expires_in_days
  if (days == null || days === '') return t('REFERRAL_NO_EXPIRY', 'No expiration date')
  const count = Number(days)
  if (!Number.isFinite(count)) return t('REFERRAL_NO_EXPIRY', 'No expiration date')
  const label = count === 1 ? t('REFERRAL_DAY', 'day') : t('REFERRAL_DAYS', 'days')
  return t('REFERRAL_EXPIRES_IN_DAYS', 'Expires in _count_ _days_')
    .replace('_count_', String(count))
    .replace('_days_', label)
}

export const participantCondition = (participant, who, t, parsePrice) => (
  t('REFERRAL_PARTICIPANT_CONDITIONS', '_who_: _reward_. _minimum_. _expiry_.')
    .replace('_who_', who)
    .replace('_reward_', rewardPhrase(participant, t, parsePrice))
    .replace('_minimum_', minimumText(participant, t, parsePrice))
    .replace('_expiry_', expiryDaysText(participant, t))
)
