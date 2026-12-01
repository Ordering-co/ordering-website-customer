import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'

import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~ui/src/design-system/components/Tabs'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { BalanceCard, useBalanceText, useWalletName } from '../parts/Balance'
import { GIFT_CARDS_ID, MineBlock, giftCardRenderers } from '../parts/GiftCards'
import { GiftCardsNotice } from '../parts/GiftCardsNotice'
import { WalletMovements } from '../parts/WalletMovements'
import { WalletsProblem } from '../parts/WalletsProblem'
import { useWalletFormat } from '../parts/useWalletFormat'
import { useWalletsView } from '../parts/useWalletsView'
import { BackRow, GiftColumn, Page, Stack, TabsSpace, Title } from '../parts/styles'

// "Tabs" (classic): the wallets of today, refined. One tab for each wallet (a real tablist, with the amount in it, only when
// the project has two), the balance in money and how it is used, and the movements by month. The gift cards keep their own
// view (`?wallet=gift_card`), with a link to it from the wallet and a way back.
const ClassicWallets = ({ wallets, level, giftCards, problem }) => {
  const { t } = useWalletFormat()
  const theme = useTheme()
  // the arrows of a right-to-left store point the other way
  const [back, forward] = theme.rtl ? ['chevronRight', 'chevronLeft'] : ['chevronLeft', 'chevronRight']
  const name = useWalletName()
  const text = useBalanceText()
  const { width } = useWindowSize()
  const { render } = usePageSections('wallets')
  const available = wallets.map((wallet) => wallet.type)
  const view = useWalletsView({ available, giftCards })
  // a wallet is loaded when it is first chosen and kept after, so coming back to it asks for nothing
  const [visited, setVisited] = useState(() => [view.selected])
  useEffect(() => {
    if (view.selected && !visited.includes(view.selected)) setVisited([...visited, view.selected])
  }, [view.selected])

  // no wallet to show (the customer has none or they did not load) and the gift cards, which do not need one, take the page
  const alone = wallets.length === 0
  if (view.toGiftCards || alone) {
    return (
      <Page data-doc-section='wallets' data-doc-wallet-type='gift_card' data-doc-state={alone ? (problem?.failed ? 'error' : 'empty') : 'results'}>
        {!alone && (
          <BackRow>
            <Button type='button' appearance='ghost' color='neutral' size='sm' onClick={view.leaveGiftCards}>
              <Icon name={back} />{t('WALLET', 'Wallet')}
            </Button>
          </BackRow>
        )}
        <Title>{alone ? t('WALLET', 'Wallet') : t('GIFT_CARDS', 'Gift cards')}</Title>
        {alone && <GiftCardsNotice />}
        {problem && <WalletsProblem {...problem} />}
        <GiftColumn id={GIFT_CARDS_ID}>
          {render(giftCardRenderers({ fold: false, open: true }), { group: 'gift_card' })}
          <MineBlock />
        </GiftColumn>
      </Page>
    )
  }

  const panel = (wallet) => (
    <Stack data-doc-section={wallet.type === 'cash' ? 'cash-wallet' : 'credit-points-wallet'}>
      {render({
        balance: () => (
          <>
            <BalanceCard wallet={wallet} level={level} />
            {giftCards && (
              <div>
                <Button type='button' appearance='link' onClick={view.openGiftCards}>
                  {t('WALLET_GIFT_LINK', 'Have a gift card? Redeem it or give one')}<Icon name={forward} />
                </Button>
              </div>
            )}
          </>
        ),
        transactions: () => (
          <WalletMovements
            walletType={wallet.type}
            title={t('WALLET_MOVEMENTS', 'Movements')}
            attempt={view.attempts[wallet.type]}
            onRetry={() => view.restart(wallet.type)}
          />
        )
      }, { group: 'wallet' })}
    </Stack>
  )

  return (
    <Page data-doc-section='wallets' data-doc-wallet-type={view.selected} data-doc-state='results' data-doc-mobile={width < MOBILE_WEB_MAX_WIDTH ? 'true' : 'false'}>
      <Title>{t('WALLET', 'Wallet')}</Title>
      {giftCards && <GiftCardsNotice />}
      {problem && <WalletsProblem {...problem} />}
      {wallets.length > 1
        ? (
          <Tabs layout='scroll' value={view.selected} onValueChange={view.choose}>
            <TabsSpace>
              <TabsList aria-label={t('WALLET', 'Wallet')} activateOnFocus>
                {wallets.map((wallet) => (
                  <TabsTrigger key={wallet.type} value={wallet.type}>{`${name(wallet.type)} · ${text.amount(wallet)}`}</TabsTrigger>
                ))}
              </TabsList>
            </TabsSpace>
            {wallets.map((wallet) => (
              <TabsContent key={wallet.type} value={wallet.type} keepMounted>
                {visited.includes(wallet.type) && panel(wallet)}
              </TabsContent>
            ))}
          </Tabs>
          )
        : panel(wallets[0])}
    </Page>
  )
}

export default ClassicWallets
