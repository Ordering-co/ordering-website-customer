// After a successful signup the invitation was already sent with the account.
// The query stays in the address bar until it is removed here.
export const searchWithoutReferralCode = (search) => {
  const raw = String(search || '')
  const params = new URLSearchParams(raw.startsWith('?') ? raw.slice(1) : raw)
  if (!params.has('referral_code')) return null
  params.delete('referral_code')
  const next = params.toString()
  return next ? `?${next}` : ''
}
