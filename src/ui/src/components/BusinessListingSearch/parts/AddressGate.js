import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { AddressBox, Page } from '../searchStyles'

const DELIVERED_TYPES = [1, 7]

/**
 * A search without an address: instead of leaving the page, it asks where the order goes, in its place, and keeps what was
 * searched (`term`, of the page's address). The address sheet is the web's own: the field with its suggestions, the
 * device's location and, with a session, the saved addresses. Choosing one makes it the order's address and the page
 * shows the stores (the term is still in the link).
 */
export const AddressGate = ({ term }) => {
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const { openSheet, sheetProps } = useAddressGate()
  const type = orderState?.options?.type
  const pickup = type != null && !DELIVERED_TYPES.includes(type)
  return (
    <Page data-doc-section='business-search' data-doc-state='no-address'>
      <AddressBox>
        <Icon name='locationPin' aria-hidden='true' />
        <h1>{pickup ? t('ADDRESS_SHEET_TITLE_PICKUP', 'Where are you picking up from?') : t('ADDRESS_SHEET_TITLE', 'Where do you get your order?')}</h1>
        <p>{t('SEARCH_PAGE_ADDRESS_TEXT', 'We need an address to show the stores and dishes around you.')}</p>
        {term && <p className='kept'>{t('SEARCH_PAGE_ADDRESS_KEPT', 'We kept your search:')} <b>{`“${term}”`}</b></p>}
        <div className='actions'>
          <Button data-doc-control='business-search-use-location' onClick={() => openSheet()}>
            <Icon name='mapMarker' aria-hidden='true' />
            {t('USE_CURRENT_LOCATION', 'Use my current location')}
          </Button>
          <Button appearance='outline' color='neutral' onClick={() => openSheet()}>
            {t('ADDRESS_SHEET_FIELD_LABEL', 'Type your address')}
          </Button>
        </div>
      </AddressBox>
      <LazyAddressSheet {...sheetProps} />
    </Page>
  )
}
