import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { MosaicClub } from './Club'
import { MosaicCatering, MosaicGift } from './Extras'
import { MosaicFind } from './Find'
import { MosaicFooter } from './Footer'
import { MosaicHeader } from './Header'
import { MosaicHero } from './Hero'
import { MosaicMenu } from './Menu'
import { MosaicStory } from './Story'

/**
 * The home of a franchise "Mosaic" (implementation notes, `components.landing.base.franchise_home` = `mosaic`): fresh and clean, the brand's photo
 * across the page under a mustard panel, the menu as big square photos, the story on the carbon surface and the stores a search and a
 * drawn map away. Like the other homes of a franchise it is not one of the designs of `components.landing.base.template`:
 * `landingSections` (templates/index.js) picks this map for a franchise whose home is `mosaic`, whatever its design, so it has no
 * `single_store` map. One map with the page's contract (src/pages/Landing/index.js): a key of `pages.landing` to a component with no
 * props, plus `Header`, `Footer` and `OrderBar`. What each key paints, from the brand's own words and the main store's data (nothing
 * to show, nothing painted):
 *
 * - `hero`: the photo with the headline, "Start order" (to the locator) and "Find a location"; a bar for each photo
 * - `featured`: "Explore our menu", up to four squares, one for each of the first categories with a photo
 * - `about`: the brand's story with a photo and the real number of stores and items
 * - `services`: the loyalty club (`site.brand.rewards_*`; no source in the project, so none is painted until the brand writes one)
 * - `deals` and `gallery`: the catering (the real trays) and the brand's gift card (`site.brand.egift_*`, the same) side by side in one
 *   band, painted where the theme puts the first of the two
 * - `locations`: "Find a location", a search, the list of stores and the drawn map
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`faq`, `reviews`…) paints nothing.
 */
// the bar tells the shop the order starts at, so the places that name a shop agree (as in the Hospitality home)
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

export default {
  franchise: {
    Header: MosaicHeader,
    hero: MosaicHero,
    featured: MosaicMenu,
    about: MosaicStory,
    services: MosaicClub,
    deals: MosaicCatering,
    gallery: MosaicGift,
    locations: MosaicFind,
    Footer: MosaicFooter,
    OrderBar: Bar
  }
}
