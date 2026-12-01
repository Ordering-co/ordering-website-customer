// What both designs of the wallet page read from the wallets of the API, as plain functions.

// The wallets a customer can have, in the order the page lists them (cash first)
export const WALLET_TYPES = ['cash', 'credit_point']

// The `?wallet=` value that goes to the gift cards (the checkout of a gift card lands there)
export const GIFT_CARD = 'gift_card'

// The movements the page shows at first and each time "Show more" is pressed
export const MOVEMENTS_PAGE = 10

// The `?wallet=` of the URL, only a value the page knows
export const walletParam = (search) => {
  const value = new URLSearchParams(search).get('wallet')
  return value === GIFT_CARD || WALLET_TYPES.includes(value) ? value : null
}

// The wallet that is shown: the one the URL names if the project has it, else the first the project has
export const selectedWallet = (urlWallet, available) => (available.includes(urlWallet) ? urlWallet : available[0] || null)

// What a point is worth in money, only if the plan of the wallet says so (`redemption_rate`: points for one unit of the
// currency, as the checkout reads it). Null without it, so the page shows the points alone.
export const pointsValue = (wallet) => {
  const rate = Number(wallet?.redemption_rate)
  const balance = Number(wallet?.balance)
  return rate > 0 && balance > 0 ? balance / rate : null
}

// A whole or decimal number of points with the separators of the language
export const formatPoints = (value, language) => {
  const number = Number(value) || 0
  try {
    return new Intl.NumberFormat(language || undefined).format(number)
  } catch (error) {
    return String(number)
  }
}

// The movements of a wallet, newest first as the API sends them, in groups by month. `monthOf(date)` is the month's key
// and `labelOf(date)` its name (the page passes the store's date formatter, the tests a stand-in). Each movement keeps
// its position in the list, so a focus can go to the first one a "Show more" reveals.
export const groupByMonth = (movements, monthOf, labelOf) => {
  const groups = []
  movements.forEach((movement, index) => {
    const key = monthOf(movement.created_at)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push({ movement, index })
    else groups.push({ key, label: labelOf(movement.created_at), items: [{ movement, index }] })
  })
  return groups
}
