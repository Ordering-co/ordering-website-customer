import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'

import { Icon } from '~ui/src/design-system/components/Icon'
import { themeImage, themeValue } from '~/utils/themeTokens'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { pointsValue } from '../walletsData'
import { useWalletFormat } from './useWalletFormat'
import { BalanceBox, BalanceTop, Caption, Figure, Level } from './styles'

// The name of a wallet, short: it is the label of a tab and the title of a card on a phone
export const useWalletName = () => {
  const { t } = useWalletFormat()
  return (type) => (type === 'cash' ? t('WALLET_CASH', 'Cash') : t('WALLET_POINTS', 'Points'))
}

// The glyph of a wallet, painted as components.wallet_balance says (its icon size and the color of each wallet's icon)
export const WalletIcon = ({ type }) => {
  const theme = useTheme()
  return (
    <Icon
      name={type === 'cash' ? 'walletCash' : 'walletLoyalty'}
      size={themeValue(theme, 'wallet_balance', 'base.icon_size')}
      style={{ color: themeValue(theme, 'wallet_balance', type === 'cash' ? 'base.cash_icon_color' : 'base.points_icon_color') }}
    />
  )
}

// The balance as money, or the points with their unit
export const useBalanceText = () => {
  const { money, count, pointsText, pointsUnit } = useWalletFormat()
  return {
    amount: (wallet) => (wallet?.type === 'cash' ? money(wallet?.balance) : count(wallet?.balance)),
    unit: (wallet) => (wallet?.type === 'cash' ? null : pointsUnit(wallet?.balance)),
    full: (wallet) => (wallet?.type === 'cash' ? money(wallet?.balance) : pointsText(wallet?.balance))
  }
}

// One line that says how the balance is used. The points say what they are worth only if the plan of the wallet says it
// (`redemption_rate`) and the theme shows it (visibility checkout.wallet.points_equivalence, off by default, the same key the
// checkout's wallet reads); the level's bar needs the minimum and the threshold of the next level, which the plan does not
// expose to the web today, so it is not drawn.
export const useBalanceCaption = () => {
  const { t, money } = useWalletFormat()
  const theme = useTheme()
  const hideEquivalence = themeHidden(theme, 'checkout.wallet.points_equivalence')
  return (wallet) => {
    if (wallet?.type === 'cash') return t('WALLET_CASH_CAPTION', 'Available for your orders')
    const value = hideEquivalence ? null : pointsValue(wallet)
    return value == null
      ? t('WALLET_POINTS_CAPTION', 'Use them to pay your orders')
      : t('WALLET_POINTS_WORTH', 'Worth _amount_ when you pay').replace('_amount_', money(value))
  }
}

// The loyalty level of the customer (its image or the trophy, and its name), a piece the theme may hide
// (visibility wallets.loyalty_level)
export const LoyaltyLevel = ({ level }) => {
  const theme = useTheme()
  const [failed, setFailed] = useState(false)
  const image = level?.image ?? themeImage(theme, 'placeholder.loyalty_level')
  // a new level (image) is not kept hidden by the load failure of the previous one
  useEffect(() => setFailed(false), [level?.image])
  if (!level?.name || !themeVisible(theme, 'wallets.loyalty_level')) return null
  return (
    <Level data-doc-section='wallet-loyalty'>
      <span className='mark' aria-hidden='true'>
        {image && !failed
          ? <img src={image} data-art-plate={(theme.light && level?.image == null) || undefined} alt='' onError={() => setFailed(true)} />
          : <Icon name='trophy' />}
      </span>
      <span className='loyalty_name'>{level.name}</span>
    </Level>
  )
}

// The balance of one wallet as a card (the classic design's panel)
export const BalanceCard = ({ wallet, level }) => {
  const name = useWalletName()
  const text = useBalanceText()
  const caption = useBalanceCaption()
  return (
    <BalanceBox aria-label={name(wallet.type)} data-doc-section='wallet-balance'>
      <BalanceTop>
        <span className='glyph' aria-hidden='true'><WalletIcon type={wallet.type} /></span>
        <div className='text'>
          <Figure>
            <bdi>{text.amount(wallet)}</bdi>{text.unit(wallet) && <> <span className='unit'>{text.unit(wallet)}</span></>}
          </Figure>
          <Caption>{caption(wallet)}</Caption>
        </div>
      </BalanceTop>
      {wallet.type === 'credit_point' && <LoyaltyLevel level={level} />}
    </BalanceBox>
  )
}
