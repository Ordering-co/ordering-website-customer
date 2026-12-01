import React from 'react'
import { AddressList as AddressListController } from '~components/components/AddressList'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { customerModeId } from '~ui/src/components/AddressSheet/useAddressGate'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { SavedRow } from './styles'

// the name of a saved address on a chip: its tag, else the first part of the address (the street)
const chipLabel = (address) => (address.tag && String(address.tag).trim()) || String(address.address || '').split(',')[0]

const SavedAddressChipsUI = ({ addressList, handleSetDefault, onPicked }) => {
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const addresses = addressList?.addresses || []
  if (addressList?.loading || addresses.length === 0) return null
  const current = orderState?.options?.address_id ?? orderState?.options?.address?.id

  return (
    <SavedRow role='group' aria-label={t('SAVED_ADDRESSES', 'Your saved addresses')} data-doc-section='website-home-saved-addresses'>
      {addresses.map((address) => (
        <Chip
          key={address.id}
          selected={address.id === current}
          title={address.address}
          onClick={async () => {
            await handleSetDefault(address)
            onPicked?.(address)
          }}
        >
          <Icon name='mapMarker' aria-hidden />
          {chipLabel(address)}
        </Chip>
      ))}
    </SavedRow>
  )
}

/** A signed-in customer's saved addresses as chips: one press makes it the order's address. */
export const SavedAddresses = ({ onPicked }) => (
  <AddressListController changeOrderAddressWithDefault userId={customerModeId()} onPicked={onPicked} UIComponent={SavedAddressChipsUI} />
)
