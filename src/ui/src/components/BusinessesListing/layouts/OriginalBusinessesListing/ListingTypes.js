import React, { createContext, useContext, useEffect } from 'react'
import { labelFromApi } from '~ui/utils/labelFromApi'
import { useTheme } from 'styled-components'
import { BusinessTypeFilter } from '~components/components/BusinessTypeFilter'
import { themeHidden } from '~/utils/themeVisibility'

const noop = () => {}

// The state of the types (`{ loading, error, types }`, the controller's) for whatever is under `ListingTypes`
const TypesContext = createContext(null)

// The controller hands the state of the types to its UIComponent; this one shares it with the page below it. A type that is
// chosen and is no longer among the ones the API has for this address and order type (another order type, another address)
// is let go: `onInvalidType` asks the list controller for every type.
const Bridge = ({ typesState, selectedType, onInvalidType, children }) => {
  useEffect(() => {
    if (selectedType == null || typesState.loading || typesState.error) return
    if (!typesState.types.some((type) => type.enabled && type.id === selectedType)) onInvalidType?.()
  }, [typesState, selectedType])
  return <TypesContext.Provider value={typesState}>{children}</TypesContext.Provider>
}

/**
 * The store types of the page, loaded once for everything under it: the `BusinessTypeFilter` controller `BusinessTypes`
 * uses (the API's enabled types for this address and order type, or the `businessTypes` the page was given), not the types
 * of the stores that happen to be loaded. The designs' chips (`typeChoices`) and the page's own section of types (`BusinessTypes`,
 * which takes this state through its `typesState` prop) read it with `useListingTypes`, so the API is asked once. The type
 * that is chosen is not kept here: it is the list controller's (`businessTypeSelected`, `handleChangeBusinessType`), which
 * asks the API for it.
 */
export const ListingTypes = ({ businessTypes, selectedType, onInvalidType, children }) => {
  const theme = useTheme()
  return (
    <BusinessTypeFilter
      businessTypes={businessTypes}
      hideAllCategory={themeHidden(theme, 'business_listing.categories.all')}
      onChangeBusinessType={noop}
      selectedType={selectedType}
      onInvalidType={onInvalidType}
      UIComponent={Bridge}
    >
      {children}
    </BusinessTypeFilter>
  )
}

// The state of the types of the closest `ListingTypes`, `null` outside one
export const useListingTypes = () => useContext(TypesContext)

// The chips' types, `[{ id, name }]`: the enabled ones, each named as `BusinessTypes` names them (the `BUSINESS_TYPE_*` text);
// the "All" of the page's section (no id) is not one: a chip that is chosen is undone by pressing it again
export const typeChoices = (typesState, t) => (typesState?.types || [])
  .filter((type) => type?.enabled && type.id !== null && type.id !== undefined && type.name)
  .map((type) => ({ id: type.id, name: labelFromApi(t, type.name, `BUSINESS_TYPE_${type.name}`) }))
