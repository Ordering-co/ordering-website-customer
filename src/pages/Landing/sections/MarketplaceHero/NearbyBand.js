import React from 'react'
import styled, { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { WrapInput, FieldText, FieldCaption, HeroAddressLabel, FieldChange } from '~ui/src/components/HomeHero/styles'
import { pageGutter, themeSpace, headingText } from '~/utils/themeTokens'
import { themeColor } from '~/utils/themeColors'
import { slotButtonOptions } from '~/utils/themeGroups'

// the order types that are delivered (1 delivery, 7 catering delivery); the others are picked up
const DELIVERED_TYPES = [1, 7]

// A compact band on the theme's alternate surface: the title, Delivery / Pickup and the address with "See stores".
const Band = styled.section`
  box-sizing: border-box;
  width: 100%;
  padding: ${({ theme }) => themeSpace(theme, 'xxl')} ${({ theme }) => pageGutter(theme)}px;
  background: ${({ theme }) => themeColor(theme, 'surface_alt')};
  color: ${({ theme }) => themeColor(theme, 'text')};
`

const Inner = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'lg')};
  width: 100%;
  max-width: min(100%, 100ch);
  margin-inline: auto;
  min-width: 0;
`

const Title = styled.h1`
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => headingText(theme, 'h1')}
`

const Row = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  min-width: 0;

  @media (min-width: 768px) {
    flex-direction: row;
    align-items: stretch;
  }

  > :first-child {
    flex: 1;
    min-width: 0;
  }
`

const Go = styled.div`
  display: flex;

  @media (min-width: 768px) {
    flex: 0 0 auto;
  }
`

/**
 * The band of the "Stores at a glance" design for the marketing page: the title, Delivery / Pickup and the address
 * with "See stores", without the list of stores (that is the home's). The address opens the address sheet; "See
 * stores" asks for one first.
 */
export const NearbyBand = ({ onFindBusiness, urlLocation }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const { withAddress, openSheet, sheetProps } = useAddressGate({ urlLocation })
  const address = orderState?.options?.address?.address
  const type = orderState?.options?.type
  const picksUp = type != null && !DELIVERED_TYPES.includes(type)
  const placeholder = t('WHERE_DO_WE_DELIVER_2', 'Enter where you want your order delivered.')
  const caption = picksUp ? t('HOME_HERO_ADDRESS_PICKUP', 'Pickup address') : t('HOME_HERO_ADDRESS_DELIVERY', 'Delivery address')

  return (
    <Band data-doc-section='landing-nearby-band'>
      <Inner>
        <Title>{t('TITLE_HOME_2', 'Shop easily, quickly, and securely.')}</Title>
        <AddressOrderType />
        <Row>
          <WrapInput data-doc-control='website-location-open' aria-haspopup='dialog' onClick={() => openSheet()}>
            <Icon name='mapMarker' aria-hidden />
            <FieldText>
              <FieldCaption>{caption}</FieldCaption>
              <HeroAddressLabel title={address || placeholder}>{address || placeholder}</HeroAddressLabel>
            </FieldText>
            {address && <FieldChange aria-hidden>{t('CHANGE', 'Change')}</FieldChange>}
          </WrapInput>
          <Go>
            <Button
              data-doc-control='website-find-businesses'
              {...slotButtonOptions(theme, 'home_hero', 'search', { color: 'primary', size: 'lg' })}
              fullWidth
              layout='multiline' /* as tall as the field next to it, never less than its own height */
              name='find-business'
              onClick={() => withAddress(() => onFindBusiness && onFindBusiness())}
            >
              {t('HOME_HERO_SEE_STORES', 'See stores')}
            </Button>
          </Go>
        </Row>
      </Inner>
      <LazyAddressSheet {...sheetProps} />
    </Band>
  )
}
