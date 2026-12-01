import React, { Suspense, lazy, useRef } from 'react'
import { useTheme } from 'styled-components'

import { WalletList } from '~components/components/WalletList'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { walletSettings } from '~/utils/walletSettings'
import { lazyRetry } from '../../../../components/LazyRetry'
import { WALLET_TYPES } from './walletsData'
import { WALLETS_TEMPLATE_CLASSIC, walletsTemplate } from './walletsTemplate'
import { WalletsSkeleton } from './parts/WalletsSkeleton'
import { Page } from './parts/styles'

// The two designs of the wallet page load when the theme asks for one (they bring the tabs or the cards, the movements and
// the gift cards with them); while one loads, the page's skeleton.
const ClassicWallets = lazy(() => lazyRetry(() => import('./layouts/ClassicWallets')))
const SinglePageWallets = lazy(() => lazyRetry(() => import('./layouts/SinglePageWallets')))

const WalletsUI = (props) => {
  const { walletList, userLoyaltyLevel, getWallets, settings } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const template = walletsTemplate(theme)

  // the wallets the project has turned on and the customer has, cash first
  const wallets = WALLET_TYPES
    .filter((type) => (type === 'cash' ? settings.cash : settings.points))
    .map((type) => walletList.wallets?.find((wallet) => wallet.type === type))
    .filter(Boolean)
  // the last balances the page had: a gift card redeemed reloads the wallets, and if that fails the page keeps what it showed
  const lastWallets = useRef([])
  if (wallets.length) lastWallets.current = wallets
  const skeleton = <WalletsSkeleton template={template} two={settings.cash && settings.points} giftCards={settings.giftCards} />

  if (walletList.loading || userLoyaltyLevel.loading) return skeleton

  const failed = !!walletList.error
  const shown = wallets.length || !failed ? wallets : lastWallets.current
  if (shown.length === 0 && !settings.giftCards) {
    return (
      <Page data-doc-section='wallets' data-doc-state={failed ? 'error' : 'empty'}>
        {/* the empty state of the app (the theme's empty.not_found): the page's only content, its h1 */}
        <NotFoundSource
          variant={failed ? 'notFound' : 'empty'}
          headingLevel='h1'
          icon='wallet'
          content={failed
            ? t('ERROR_NOT_FOUND_WALLETS', 'Sorry, an error has occurred')
            : t('NOT_FOUND_WALLETS', 'No wallets to show at this time.')}
          btnTitle={failed ? t('RETRY', 'Retry') : undefined}
          onClickButton={failed ? getWallets : undefined}
        />
      </Page>
    )
  }

  // With gift cards the page is more than the wallets: an empty list or a failed load is said beside the gift cards (to
  // redeem one, to give one, the ones bought), or above the balances the page had.
  const problem = failed || shown.length === 0 ? { failed, onRetry: getWallets, refresh: shown.length > 0 } : null
  const Design = template === WALLETS_TEMPLATE_CLASSIC ? ClassicWallets : SinglePageWallets
  return (
    <Suspense fallback={skeleton}>
      <Design wallets={shown} level={userLoyaltyLevel.loyaltyLevel} giftCards={settings.giftCards} problem={problem} />
    </Suspense>
  )
}

export const Wallets = (props) => {
  const [{ configs }] = useConfig()
  // each setting the way api-core reads it (the master switch, the cash wallet, the points, the gift cards)
  const settings = walletSettings(configs)
  return (
    <WalletList
      {...props}
      UIComponent={WalletsUI}
      settings={settings}
      isWalletCashEnabled={settings.cash}
      isWalletPointsEnabled={settings.points}
      notFetchTransactionsInWallets
    />
  )
}
