import React, { useEffect, useState } from 'react'

import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Choice } from '~ui/src/design-system/components/Choice'
import { RadioGroup } from '~ui/src/design-system/components/Radio'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { BalanceCard, LoyaltyLevel, WalletIcon, useBalanceCaption, useBalanceText, useWalletName } from '../parts/Balance'
import { GIFT_CARDS_ID, MineBlock, giftCardRenderers } from '../parts/GiftCards'
import { GiftCardsNotice } from '../parts/GiftCardsNotice'
import { WalletMovements } from '../parts/WalletMovements'
import { WalletsProblem } from '../parts/WalletsProblem'
import { useWalletFormat } from '../parts/useWalletFormat'
import { useScrollToGiftCards, useWalletsView } from '../parts/useWalletsView'
import { CardFigure, CardsGrid, Caption, Columns, GiftColumn, Lede, Page, Stack, Title } from '../parts/styles'

// "All in one page" (single_page, the default): every balance, the movements of the one that is chosen and the gift cards on
// one page. The balance cards are the control that chooses the movements (a radiogroup, in the URL); the gift cards sit
// beside them on a wide screen and under them on a phone.
const SinglePageWallets = ({ wallets, level, giftCards, problem }) => {
  const { t, money, pointsText } = useWalletFormat()
  const name = useWalletName()
  const text = useBalanceText()
  const caption = useBalanceCaption()
  const { width } = useWindowSize()
  const { render } = usePageSections('wallets')
  const available = wallets.map((wallet) => wallet.type)
  const view = useWalletsView({ available, giftCards })
  const [visited, setVisited] = useState(() => [view.selected])
  useEffect(() => {
    if (view.selected && !visited.includes(view.selected)) setVisited([...visited, view.selected])
  }, [view.selected])
  useScrollToGiftCards(giftCards, true)

  const phone = width < MOBILE_WEB_MAX_WIDTH
  const two = wallets.length > 1
  // no wallet to show (the customer has none or they did not load): the gift cards, which do not need one, keep their column
  const alone = wallets.length === 0
  const cash = wallets.find((wallet) => wallet.type === 'cash')
  const points = wallets.find((wallet) => wallet.type === 'credit_point')

  // "You have $25.50 and 1,250 points for your orders."
  const summary = alone
    ? null
    : cash && points
      ? t('WALLET_SUMMARY_BOTH', 'You have _cash_ and _points_ for your orders.').replace('_cash_', money(cash.balance)).replace('_points_', pointsText(points.balance))
      : cash
        ? t('WALLET_SUMMARY_CASH', 'You have _cash_ for your orders.').replace('_cash_', money(cash.balance))
        : t('WALLET_SUMMARY_POINTS', 'You have _points_ for your orders.').replace('_points_', pointsText(points?.balance))

  const movementsTitle = (type) => (!two
    ? t('WALLET_MOVEMENTS', 'Movements')
    : type === 'cash'
      ? t('WALLET_CASH_MOVEMENTS', 'Cash movements')
      : t('WALLET_POINTS_MOVEMENTS', 'Points movements'))

  return (
    <Page data-doc-section='wallets' data-doc-wallet-type={view.selected} data-doc-state={alone ? (problem?.failed ? 'error' : 'empty') : 'results'}>
      <Title>{t('WALLET', 'Wallet')}</Title>
      {giftCards && <GiftCardsNotice />}
      {problem && !alone && <WalletsProblem {...problem} />}
      {!alone && <Lede>{summary}</Lede>}
      <Columns>
        <Stack>
          {alone && <WalletsProblem {...problem} />}
          {!alone && render({
            balance: () => (
              <Stack>
                {two
                  ? (
                    <CardsGrid
                      as={RadioGroup}
                      aria-label={t('WALLET_CHOOSE_MOVEMENTS', 'Choose which movements to see')}
                      value={view.selected}
                      onValueChange={view.choose}
                    >
                      {wallets.map((wallet) => (
                        <Choice
                          key={wallet.type}
                          value={wallet.type}
                          icon={<WalletIcon type={wallet.type} />}
                          title={name(wallet.type)}
                          secondary={caption(wallet)}
                          trailing={<CardFigure><bdi>{text.full(wallet)}</bdi></CardFigure>}
                          data-doc-section='wallet-balance'
                          data-doc-wallet-type={wallet.type}
                        />
                      ))}
                    </CardsGrid>
                    )
                  : <BalanceCard wallet={wallets[0]} level={level} />}
                <Caption>{t('WALLET_HOW_TO_PAY', 'At checkout, choose to pay with your wallet.')}</Caption>
                {two && points && <LoyaltyLevel level={level} />}
              </Stack>
            ),
            transactions: () => (
              <>
                {visited.map((type) => {
                  const wallet = wallets.find((entry) => entry.type === type)
                  return wallet && (
                    <div key={type} hidden={type !== view.selected}>
                      <WalletMovements
                        walletType={type}
                        title={movementsTitle(type)}
                        attempt={view.attempts[type]}
                        onRetry={() => view.restart(type)}
                      />
                    </div>
                  )
                })}
              </>
            )
          }, { group: 'wallet' })}
        </Stack>
        {giftCards && (
          <GiftColumn id={GIFT_CARDS_ID} data-doc-section='gift-cards'>
            {render(giftCardRenderers({ fold: phone, open: view.toGiftCards }), { group: 'gift_card' })}
            <MineBlock />
          </GiftColumn>
        )}
      </Columns>
    </Page>
  )
}

export default SinglePageWallets
