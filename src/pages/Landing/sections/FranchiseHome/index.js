import React from 'react'
import { useTheme } from 'styled-components'
import { franchiseHome, storeSelectorLayout } from '~/utils/siteSettings'
import { BrandHero } from './BrandHero'
import { BrandStores } from './BrandStores'
import { MyStoreHero } from './MyStoreHero'

/**
 * The home of a franchise : the two variants of `components.landing.base.franchise_home`, shared by the three
 * designs (`classic`, `menu`, `magazine`). A design's franchise map puts them in place of its own hero and decides
 * inside its components, at render, because a map is a static object:
 *
 * - `FranchiseHero` is the `hero` key: `brand` ("Brand with a finder", the default, also for a site that never chose
 *   one) paints `BrandHero` and, under it, the stores by `components.store_selector.base.layout` (`BrandStores`: the
 *   cards or a strip); `my_store` paints `MyStoreHero`.
 * - `withoutBrandCards(Section)` wraps the design's own `locations` section: it paints nothing when the brand home
 *   (variant `brand` AND layout `cards`) already shows the store cards under its hero, so the page has them once; in
 *   every other case (variant `my_store`, or the `nearest`, `steps` and `list_map` layouts) it paints the section as is.
 * - `useBrandHome()` says whether the page is the brand variant: the sections that change there (the favorite dishes
 *   without a price, the story of the brand) ask it.
 *
 * The third value, `editorial` , is not a variant of these designs: `landingSections` (templates/index.js) gives a
 * franchise with it its own map (templates/editorial), which reuses `useBrand` and the stores' pieces from here.
 *
 * What the variants read and where the selector and the remembered store come from: storeEntry.js (implementation notes replaces it).
 */

/** Whether the site's franchise home is the `brand` variant (the default). */
export const useBrandHome = () => franchiseHome(useTheme()) === 'brand'

/** `hero`: the brand home or the "my store" one, with the design's surface `tone` (`plain` or `alt`). */
export const FranchiseHero = ({ tone }) => {
  const brand = useBrandHome()
  return brand ? <><BrandHero tone={tone} /><BrandStores /></> : <MyStoreHero tone={tone} />
}

/** The design's `locations` section, except where the brand home already paints the store cards under its hero. */
export const withoutBrandCards = (Section) => {
  const FranchiseLocations = () => {
    const theme = useTheme()
    const cardsInHero = franchiseHome(theme) === 'brand' && storeSelectorLayout(theme) === 'cards'
    return cardsInHero ? null : <Section />
  }
  FranchiseLocations.displayName = `FranchiseLocations(${Section.displayName || Section.name})`
  return FranchiseLocations
}

export { BrandStory } from './BrandStory'
export { useBrand } from './useBrand'
