import React from 'react'
import { HelmetTags } from '../../components/HelmetTags'
import { StoreSelector } from '~ui/src/components/StoreSelector'

/**
 * The menu route of a franchise's site (`/`, or `/order` in a Full Website): where the visitor chooses the location to
 * order from, in the design the theme says (components.store_selector.base.layout). It takes the marketplace home's place.
 */
export const StoreSelectorPage = () => (
  <>
    <HelmetTags page='home' />
    <StoreSelector />
  </>
)

export default StoreSelectorPage
