import React from 'react'
import { useMainStore } from '../../useFranchiseStores'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { EditorialCatering } from './Catering'
import { EditorialFind } from './Find'
import { EditorialFooter } from './Footer'
import { EditorialGifts } from './Gifts'
import { EditorialHeader } from './Header'
import { EditorialTop } from './Hero'
import { EditorialMenu } from './Menu'
import { EditorialStory } from './Story'

/**
 * The home of a franchise "Editorial" (implementation notes, `components.landing.base.franchise_home` = `editorial`): white and black, the
 * brand's photo across the page, the menu as a grid of photos and the stores a search away. It is not one of the designs of
 * `components.landing.base.template`: `landingSections` (templates/index.js) picks this map for a franchise whose home is
 * `editorial`, whatever its design, so it has no `single_store` map. It is one map with the page's contract
 * (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`.
 * What each key paints, from the brand's own words and the main store's data (nothing to show, nothing painted):
 *
 * - `hero`: the cover with the headline and "Start your order", and under it the promo band (`site.brand.promo_*`)
 * - `featured`: "The menu", a grid of photos by category
 * - `deals`: "Feeding a group?", the meal deals as trays
 * - `about`: the brand's story with a photo
 * - `locations`: "Find a store", the number of stores and a search
 * - `gallery`: the brand's tiles (`site.brand.tile_*`: gift cards, merch)
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`faq`, `services`…) paints nothing.
 */
const Bar = () => <PhoneOrderBar store={useMainStore().store} />

export default {
  franchise: {
    Header: EditorialHeader,
    hero: EditorialTop,
    featured: EditorialMenu,
    deals: EditorialCatering,
    about: EditorialStory,
    locations: EditorialFind,
    gallery: EditorialGifts,
    Footer: EditorialFooter,
    OrderBar: Bar
  }
}
