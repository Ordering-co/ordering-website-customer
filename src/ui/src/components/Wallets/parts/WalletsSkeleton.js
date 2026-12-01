import React from 'react'

import { WALLETS_TEMPLATE_CLASSIC } from '../walletsTemplate'
import { useWalletFormat } from './useWalletFormat'
import { CardsGrid, Columns, Page, SkeletonBox, SkeletonRows, Stack, VisuallyHidden } from './styles'

// What the wallet shows while it loads, with the shape of the page it will be: the tabs, the balance and the movements
// (classic), or the balance cards, the movements and the column of gift cards (single page). Every box shrinks with the
// screen, so nothing is wider than a phone.
export const WalletsSkeleton = ({ template, two = true, giftCards = true }) => {
  const { t } = useWalletFormat()
  const classic = template === WALLETS_TEMPLATE_CLASSIC
  const rows = (
    <SkeletonRows aria-hidden='true'>
      {[...Array(5).keys()].map((i) => <SkeletonBox key={i} $size='xl' />)}
    </SkeletonRows>
  )
  return (
    <Page data-doc-section='wallets' data-doc-state='loading'>
      <VisuallyHidden role='status'>{t('LOADING_WALLET', 'Loading your wallet')}</VisuallyHidden>
      {classic
        ? (
          <Stack aria-hidden='true'>
            {two && <SkeletonBox $size='lg' />}
            <SkeletonBox $size='xl' $lines={3} />
            {rows}
          </Stack>
          )
        : (
          <Columns aria-hidden='true'>
            <Stack>
              <CardsGrid $count={two ? 2 : 1}>
                <SkeletonBox $size='xl' $lines={3} />
                {two && <SkeletonBox $size='xl' $lines={3} />}
              </CardsGrid>
              {rows}
            </Stack>
            {giftCards && (
              <Stack>
                <SkeletonBox $size='xl' $lines={4} />
                <SkeletonBox $size='xl' $lines={4} />
              </Stack>
            )}
          </Columns>
          )}
    </Page>
  )
}
