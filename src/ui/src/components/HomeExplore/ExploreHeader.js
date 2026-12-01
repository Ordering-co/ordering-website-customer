import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { SavedAddresses } from '~ui/src/components/HomeHero/SavedAddresses'
import { WrapInput, FieldText, FieldCaption, HeroAddressLabel, FieldChange } from '~ui/src/components/HomeHero/styles'
import { HeaderBlock, Headline, Context, ContextRow, FieldFrame } from './styles'

// the order types that are delivered (1 delivery, 7 catering delivery); the others are picked up
const DELIVERED_TYPES = [1, 7]

/**
 * The editorial head of the "Explore by craving" home: the headline in the theme's display type, the order type and
 * the address as a link that opens the address sheet (the address is edited where it is read). `landing` is the
 * marketing page's version: no saved addresses or sign-in, and a "See stores" button that goes to the stores (asking
 * for the address first).
 */
export const ExploreHeader = ({ landing = false, onFindBusiness, urlLocation, onLogin }) => {
  const [, t] = useLanguage()
  const [{ auth }] = useSession()
  const [orderState] = useOrder()
  const { withAddress, openSheet, sheetProps } = useAddressGate({ urlLocation })
  const address = orderState?.options?.address?.address
  const type = orderState?.options?.type
  const picksUp = type != null && !DELIVERED_TYPES.includes(type)
  const caption = picksUp
    ? t('HOME_HERO_ADDRESS_PICKUP', 'Pickup address')
    : t('HOME_HERO_ADDRESS_DELIVERY', 'Delivery address')

  return (
    <HeaderBlock data-doc-section='website-home-explore-header'>
      <Headline>{t('HOME_EXPLORE_TITLE', 'What are we ordering today?')}</Headline>
      <Context>
        <AddressOrderType />
        {onLogin && !auth && (
          <Button appearance='link' onClick={onLogin}>{t('HOME_NEARBY_LOG_IN', 'Log in')}</Button>
        )}
      </Context>
      <ContextRow>
        {/* the address is a field with a border, as wide as the screen asks: it opens the sheet where it is edited */}
        <FieldFrame data-doc-control='website-location-open'>
          <WrapInput aria-haspopup='dialog' onClick={() => openSheet()}>
            <Icon name='mapMarker' aria-hidden />
            <FieldText>
              {address && <FieldCaption>{caption}</FieldCaption>}
              <HeroAddressLabel title={address || undefined}>
                {address || t('HOME_EXPLORE_ADD_ADDRESS', 'Add your address')}
              </HeroAddressLabel>
            </FieldText>
            {address && <FieldChange aria-hidden>{t('CHANGE', 'Change')}</FieldChange>}
          </WrapInput>
        </FieldFrame>
        {landing && (
          <Button
            data-doc-control='website-find-businesses'
            size='lg'
            layout='multiline' /* as tall as the field next to it, never less than its own height */
            name='find-business'
            onClick={() => withAddress(() => onFindBusiness && onFindBusiness())}
          >
            {t('HOME_HERO_SEE_STORES', 'See stores')}
          </Button>
        )}
      </ContextRow>
      {auth && !landing && <SavedAddresses />}
      <LazyAddressSheet {...sheetProps} />
    </HeaderBlock>
  )
}
