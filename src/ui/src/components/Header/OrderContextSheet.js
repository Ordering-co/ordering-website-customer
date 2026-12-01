import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '~ui/src/design-system/components/Sheet'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderContextUI } from '~ui/src/components/OrderContextUI'
import { useFranchiseStores } from '~/pages/Landing/useFranchiseStores'
import { OrderContextStore, OrderContextStoreAddress, OrderContextStoreName } from './sheetStyles'

// The chosen store of a franchise : its name, its address once the stores are read, and "Change store"
// unless the franchise has just one (then the chip only informs)
const StoreSection = ({ store, onChange }) => {
  const [, t] = useLanguage()
  const { data } = useFranchiseStores()
  const address = data?.find((item) => String(item.id) === String(store.id))?.address
  return (
    <OrderContextStore data-doc-section='header-order-context-store'>
      <div>
        <OrderContextStoreName>{store.name}</OrderContextStoreName>
        {address && <OrderContextStoreAddress>{address}</OrderContextStoreAddress>}
      </div>
      {data?.length !== 1 && (
        <Button color='neutral' appearance='outline' size='sm' data-doc-control='header-change-store' onClick={onChange}>
          {t('CHANGE_STORE', 'Change store')}
        </Button>
      )}
    </OrderContextStore>
  )
}

/**
 * The sheet of the header's order context chip: the order type, the moment and
 * the address are OrderContextUI's own controls (isSheet), the moment and the
 * address delegating to `onPick` so the header opens its usual modals. On a
 * franchise's site the chosen `store` goes first, with "Change store" (`onPick('store')`).
 */
export const OrderContextSheet = ({ open, onOpenChange, onOpenChangeComplete, finalFocus, onPick, store }) => {
  const [, t] = useLanguage()
  return (
    <Sheet open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
      <SheetContent side='bottom' finalFocus={finalFocus} data-doc-section='header-order-context-sheet'>
        <SheetHeader>
          <SheetTitle>{t('YOUR_ORDER', 'Your order')}</SheetTitle>
        </SheetHeader>
        {store && <StoreSection store={store} onChange={() => onPick('store')} />}
        <OrderContextUI isSheet onOpenMoment={() => onPick('moment')} onOpenAddress={() => onPick('address')} />
      </SheetContent>
    </Sheet>
  )
}
