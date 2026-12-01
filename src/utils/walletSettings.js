const isOn = (configs, key) => {
  const value = configs?.[key]?.value
  return value === '1' || value === 1 || value === true
}

/**
 * What the project's wallet settings allow, the way api-core reads them
 * (`Config::getWalletSettings`): `wallet_enabled` is the master switch, and
 * the cash wallet and the loyalty points need it and their own setting
 * (`wallet_cash_enabled`, `wallet_credit_point_enabled`).
 * - `cash`: the cash wallet;
 * - `points`: loyalty points and levels (the points wallet);
 * - `giftCards`: a gift card credits the wallet of its type, so it needs one of
 *   the two on and, unless `platform_store_giftcard_enabled` is explicitly off,
 *   the platform's gift cards.
 * The `cash_wallet` feature of the plan is checked by the caller.
 */
export const walletSettings = (configs) => {
  const master = isOn(configs, 'wallet_enabled')
  const cash = master && isOn(configs, 'wallet_cash_enabled')
  const points = master && isOn(configs, 'wallet_credit_point_enabled')
  const giftCardsOff = ['0', 0, false].includes(configs?.platform_store_giftcard_enabled?.value)
  return {
    cash,
    points,
    giftCards: (cash || points) && !giftCardsOff,
    any: cash || points
  }
}
