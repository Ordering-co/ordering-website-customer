import React from 'react'
import loadable from '@loadable/component'
import { useLanguage } from '~components/contexts/LanguageContext'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { Button } from '~ui/src/design-system/components/Button'
import { lazyRetry } from '../../../../components/LazyRetry'

const StoreSelector = loadable(() => lazyRetry(() => import('./index')).then(m => m.StoreSelector))

const transferMessage = (t, code) => {
  switch (code) {
    case 'cart.out_of_zone': return t('FRANCHISE_CART_OUT_OF_ZONE', 'This location does not deliver to your address. Choose another location or pickup.')
    case 'cart.checkout_in_progress': return t('FRANCHISE_CART_CHECKOUT_BUSY', 'Checkout is in progress. Try again when it finishes.')
    case 'cart.destination_occupied': return t('FRANCHISE_CART_OCCUPIED', 'You already have a cart at this location. Choose another location.')
    case 'cart.business_closed':
    case 'cart.online_ordering_disabled': return t('FRANCHISE_CART_LOCATION_UNAVAILABLE', 'This location cannot take your order. Choose another location.')
    case 'cart.not_found': return t('ERROR_CART_SELECTED', 'Sorry, the selected cart was not found.')
    case 'cart.same_business': return t('FRANCHISE_CART_ALREADY_HERE', 'Your cart is already at this location.')
    default: return t('FRANCHISE_CART_TRANSFER_FAILED', 'We couldn’t move your cart. Check your connection and try again.')
  }
}
const noTransferRetry = new Set(['cart.out_of_zone', 'cart.destination_occupied', 'cart.business_closed', 'cart.online_ordering_disabled', 'cart.same_business', 'cart.not_found', 'cart.review_destination'])

export const FranchiseCartDialog = ({ busy, ready, failure, readError, onRead, onChoose, onTypeChange, onRetry, onOccupied, onClose }) => {
  const [, t] = useLanguage()
  const storeName = failure?.store?.name?.trim()
  return (
    <LazyDialog open onClose={onClose} title={t('STORE_SELECTOR_TITLE_NO_BRAND', 'Choose your location')} size='xl' phone='sheet'>
      <div data-doc-section='franchise-cart-selector' aria-busy={busy}>
        {failure && (
          <div role='alert'>
            {failure.code === 'cart.review_destination'
              ? (
                <Button onClick={onOccupied}>
                  {storeName
                    ? t('FRANCHISE_CART_REVIEW_DESTINATION', 'Review your cart at _STORE_').replace('_STORE_', storeName)
                    : t('FRANCHISE_CART_REVIEW', 'Review your cart')}
                </Button>
                )
              : <p>{transferMessage(t, failure.code)}</p>}
            {failure.code === 'cart.destination_occupied' && (
              <Button onClick={onOccupied}>{t('FRANCHISE_CART_GO_TO_STORE', 'Go to my cart at _STORE_').replace('_STORE_', failure.store.name)}</Button>
            )}
            {ready && !busy && !readError && !noTransferRetry.has(failure.code) && <Button onClick={onRetry}>{t('STORE_SELECTOR_RETRY', 'Retry')}</Button>}
          </div>
        )}
        {readError && (
          <div role='alert'>
            <p>{t('FRANCHISE_CART_READ_ERROR', 'We couldn’t verify your cart. Check your connection and try again.')}</p>
            <Button onClick={onRead} data-doc-control='franchise-order-retry'>{t('STORE_SELECTOR_RETRY', 'Retry')}</Button>
          </div>
        )}
        {ready && !readError && !busy
          ? <StoreSelector onChoose={onChoose} onTypeChange={onTypeChange} />
          : !readError && !failure && <p role='status'>{t('LOADING', 'Loading')}</p>}
      </div>
    </LazyDialog>
  )
}
