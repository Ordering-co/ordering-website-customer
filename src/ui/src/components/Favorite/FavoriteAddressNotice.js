import React, { useState } from 'react'
import loadable from '@loadable/component'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Button } from '~ui/src/design-system/components/Button'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { Notice } from './favoritesStyles'
import { lazyRetry } from '../../../../components/LazyRetry'

// The address form (maps, phone metadata) loads when the window opens
const AddressForm = loadable(() => lazyRetry(() => import('~ui/src/components/AddressForm')).then((m) => m.AddressForm))

/**
 * Over the stores when the order has no address: the distances need one, so none is shown, and this says so with the way to
 * add it (the window the site's own "Where do we deliver?" opens). With the address saved the stores are asked again.
 */
export const FavoriteAddressNotice = () => {
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const [open, setOpen] = useState(false)
  return (
    <Notice data-doc-section='favorites-address-notice'>
      <span>{t('FAVORITES_ADD_ADDRESS_NOTICE', 'Add your address to see how far each store is')}</span>
      <Button size='sm' appearance='outline' color='neutral' onClick={() => setOpen(true)}>{t('ADD_ADDRESS', 'Add address')}</Button>
      {open && (
        <LazyDialog legacyMaxWidth open title={t('WHERE_DO_WE_DELIVERY', 'Where do we deliver?')} onClose={() => setOpen(false)} width='50%'>
          <AddressForm
            useValidationFileds
            address={orderState?.options?.address || {}}
            onCancel={() => setOpen(false)}
            onSaveAddress={() => setOpen(false)}
          />
        </LazyDialog>
      )}
    </Notice>
  )
}
