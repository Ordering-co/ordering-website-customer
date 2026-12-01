import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { DialogBody } from './styles'

/**
 * "Change location?": the order has products from another store of the franchise (`conflict`: `{ store, items }`) and
 * the visitor chose `target`. The cart is not moved (Ordering keeps one per store): "Change store" enters the new one
 * and leaves the other's cart saved, "Keep my order" goes back to the store the cart is from; closing it stays here.
 */
export const CartConflictDialog = ({ conflict, target, onChange, onKeep, onClose }) => {
  const [, t] = useLanguage()
  const from = conflict.store?.name || conflict.cart?.business?.name || ''
  const text = conflict.items === 1
    ? t('STORE_SELECTOR_CHANGE_BODY_ONE', 'Your order has _COUNT_ item from _FROM_. In _TO_ prices may change and some items may not be available.')
    : t('STORE_SELECTOR_CHANGE_BODY', 'Your order has _COUNT_ items from _FROM_. In _TO_ prices may change and some items may not be available.')
  const body = text
    .replace('_COUNT_', String(conflict.items))
    .replace('_FROM_', from)
    .replace('_TO_', target?.name || '')
  return (
    <LazyDialog open onClose={onClose} title={t('STORE_SELECTOR_CHANGE_TITLE', 'Change location?')} size='sm' phone='sheet'>
      <DialogBody data-doc-section='store-selector-change'>
        <p>{body}</p>
        <div className='acts'>
          <Button size='lg' fullWidth onClick={onChange} data-doc-control='store-selector-change-store'>{t('STORE_SELECTOR_CHANGE_STORE', 'Change store')}</Button>
          <Button size='lg' fullWidth appearance='outline' color='neutral' onClick={onKeep} data-doc-control='store-selector-keep-order'>{t('STORE_SELECTOR_KEEP_ORDER', 'Keep my order')}</Button>
        </div>
      </DialogBody>
    </LazyDialog>
  )
}
