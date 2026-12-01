import React from 'react'

import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useWalletFormat } from './useWalletFormat'
import { Notice } from './styles'

// What the page says when the wallets did not load or the customer has none, next to the gift cards (which do not depend
// on them: a customer with no wallet yet redeems a card to get one). `refresh`: there are balances on the page from before
// and only the reload failed, so it is a notice above them, not a page of its own.
export const WalletsProblem = ({ failed, onRetry, refresh = false }) => {
  const { t } = useWalletFormat()
  if (refresh) {
    return (
      <Notice $tone='danger' role='alert' data-doc-section='wallets-refresh-error'>
        <span className='glyph' aria-hidden='true'><Icon name='warning' /></span>
        <p className='copy'>{t('ERROR_NOT_FOUND_WALLETS', 'Sorry, an error has occurred')}</p>
        <Button type='button' appearance='outline' size='sm' onClick={onRetry}>{t('RETRY', 'Retry')}</Button>
      </Notice>
    )
  }
  return (
    <NotFoundSource
      variant={failed ? 'notFound' : 'empty'}
      headingLevel='h2'
      icon='wallet'
      content={failed
        ? t('ERROR_NOT_FOUND_WALLETS', 'Sorry, an error has occurred')
        : t('NOT_FOUND_WALLETS', 'No wallets to show at this time.')}
      btnTitle={failed ? t('RETRY', 'Retry') : undefined}
      onClickButton={failed ? onRetry : undefined}
    />
  )
}
