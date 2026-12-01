import React, { useState } from 'react'
import { BusinessTypeFilter } from '~components/components/BusinessTypeFilter'
import { useLanguage } from '~components/contexts/LanguageContext'
import { BusinessTypesUI } from '~ui/src/components/BusinessTypes'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { useFindBusiness } from '~ui/hooks/useFindBusiness'
import { MarketplaceSection } from '../MarketplaceSection'

// A type takes the customer to the stores already filtered by it (`/search?business_type=<id>`), as the home's
// types do; without an address the address sheet asks for one first and goes when it is chosen
const CategoriesUI = (props) => {
  const { typesState } = props
  const [, t] = useLanguage()
  const loading = !!typesState.loading
  // no types (loaded and empty, or failed without data): no section, no title
  if (!loading && !typesState.types?.some((type) => type.enabled)) return null

  return (
    <MarketplaceSection id='landing-categories' title={t('LANDING_CATEGORIES_TITLE', 'Browse by craving')} loading={loading}>
      <BusinessTypesUI {...props} hideAllCategory defaultLayout='tiles' />
    </MarketplaceSection>
  )
}

export const Categories = () => {
  const { urlLocation } = useFindBusiness()
  // the same gate as the header's "Order now": coordinates the listing cannot use count as no address
  const { goToStores, sheetProps } = useAddressGate({ urlLocation, requireValidCoordinates: true })
  // the chosen tile is drawn selected: closing the sheet without an address starts the row again
  const [round, setRound] = useState(0)
  return (
    <>
      <BusinessTypeFilter
        key={round}
        UIComponent={CategoriesUI}
        hideAllCategory
        // (the controller also asks for null when its selection stops being valid)
        onChangeBusinessType={(type) => type != null && goToStores(type)}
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
