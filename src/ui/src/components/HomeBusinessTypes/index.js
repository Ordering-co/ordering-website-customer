import React, { useId, useState } from 'react'
import { useTheme } from 'styled-components'

import { BusinessTypeFilter as BusinessTypeFilterController } from '~components/components/BusinessTypeFilter'
import { useLanguage } from '~components/contexts/LanguageContext'

import { BusinessTypesUI } from '~ui/src/components/BusinessTypes'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { useFindBusiness } from '~ui/hooks/useFindBusiness'
import { franchiseSlug } from '~/utils/siteSettings'
import settings from '../../../../config'

import { TypesSection, TypesTitle } from './styles'

// The row of types under its title. With no type to offer (none at the address, or the request failed) it draws
// nothing: a title over an empty row would promise what is not there; the field above still leads to every store.
const TypesFrame = (props) => {
  const { typesState } = props
  const [, t] = useLanguage()
  const titleId = useId()
  const settled = !typesState.loading
  if (settled && (typesState.error || !typesState.types?.some((type) => type.enabled))) return null

  return (
    <TypesSection aria-labelledby={titleId} data-doc-section='website-home-business-types'>
      <TypesTitle id={titleId}>{t('HOME_BUSINESS_TYPES_TITLE', 'What are you in the mood for?')}</TypesTitle>
      {/* the same row as the listing's categories (components.business_types: pills or tiles), tiles when it says auto */}
      <BusinessTypesUI {...props} defaultLayout='tiles' />
    </TypesSection>
  )
}

/**
 * The home's section of store types (pages.home `business_types`): each type leads to the listing filtered by it.
 * Only the types with stores at the order's address (the default location before one is chosen) are offered; the API
 * decides that. A type chosen without an address asks for it first (the address sheet) and goes when it is chosen.
 */
export const HomeBusinessTypes = () => {
  const theme = useTheme()
  const { urlLocation } = useFindBusiness()
  const { goToStores, sheetProps } = useAddressGate({ urlLocation })
  // the chosen tile is drawn selected: closing the sheet without an address starts the row again
  const [round, setRound] = useState(0)

  // A franchise's site lists that franchise's stores only (the listing takes `franchiseId` and opens its store): the
  // project's store types do not describe them, and the types request has no franchise to filter by.
  if (franchiseSlug(theme, settings)) return null

  return (
    <>
      <BusinessTypeFilterController
        key={round}
        // no "All" tile: the field above leads to every store
        hideAllCategory
        defaultBusinessType={null}
        onChangeBusinessType={(typeId) => goToStores(typeId)}
        UIComponent={TypesFrame}
      />
      <LazyAddressSheet
        {...sheetProps}
        onClose={() => {
          sheetProps.onClose()
          setRound((value) => value + 1)
        }}
      />
    </>
  )
}
