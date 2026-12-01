import React, { useState } from 'react'

import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useWalletFormat } from './useWalletFormat'
import { Notice } from './styles'

// The notice remembers that it was closed on this browser: it does not come back
export const GIFT_CARDS_NOTICE_KEY = 'wallet_gift_cards_notice_dismissed'

const wasDismissed = () => {
  try {
    return window.localStorage.getItem(GIFT_CARDS_NOTICE_KEY) === '1'
  } catch (error) {
    return false
  }
}

// "Gift cards are now in your wallet": for the customers who used to look for them in the menu and in My orders
export const GiftCardsNotice = () => {
  const { t } = useWalletFormat()
  const [dismissed, setDismissed] = useState(wasDismissed)
  if (dismissed) return null

  const dismiss = () => {
    try {
      window.localStorage.setItem(GIFT_CARDS_NOTICE_KEY, '1')
    } catch (error) {
      // storage is blocked: it is closed for this visit
    }
    setDismissed(true)
  }

  return (
    <Notice role='region' aria-label={t('WALLET_GIFT_CARDS_NOTICE', 'Gift cards are now in your wallet')} data-doc-section='gift-cards-notice'>
      <span className='glyph' aria-hidden='true'><Icon name='gift' /></span>
      <div className='copy'>
        <p><strong>{t('WALLET_GIFT_CARDS_NOTICE', 'Gift cards are now in your wallet')}</strong></p>
        <p>{t('WALLET_GIFT_CARDS_NOTICE_TEXT', 'Redeem one, give one and send the ones you bought, all on this page.')}</p>
      </div>
      <Button
        type='button'
        shape='icon'
        size='sm'
        appearance='ghost'
        color='neutral'
        aria-label={t('WALLET_DISMISS', 'Dismiss')}
        onClick={dismiss}
      >
        <Icon name='close' />
      </Button>
    </Notice>
  )
}
