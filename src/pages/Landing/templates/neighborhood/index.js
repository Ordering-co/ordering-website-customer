import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { NeighborhoodApp } from './App'
import { NeighborhoodCatering } from './Catering'
import { NeighborhoodFeatured } from './Featured'
import { NeighborhoodFind } from './Find'
import { NeighborhoodFooter } from './Footer'
import { NeighborhoodHeader } from './Header'
import { NeighborhoodHero } from './Hero'
import { NeighborhoodPerks } from './Perks'
import { NeighborhoodTrending } from './Trending'

/**
 * The home of a franchise "Neighborhood" (implementation notes, `components.landing.base.franchise_home` = `neighborhood`): a cozy corner shop,
 * warm cream bands, the heading font with character, cards edged in ink and the awning's stripe of the theme's red, mustard and
 * green. Like the other homes of a franchise it is not one of the designs of `components.landing.base.template`: `landingSections`
 * (templates/index.js) picks this map for a franchise whose home is `neighborhood`, whatever its design, so it has no `single_store`
 * map. One map with the page's contract (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus
 * `Header`, `Footer` and `OrderBar`. What each key paints, from the brand's own words and the main store's data (nothing to show,
 * nothing painted):
 *
 * - `hero`: the inset photo with the headline, "Start order" and "Find your shop"
 * - `featured`: "Trending now", a row of the store's featured dishes with a photo
 * - `menu`: "Featured", a row of cards, one for each of the first categories of the menu with a photo, with the menu's own words
 * - `deals`: the catering, the menu's real trays and packs
 * - `services`: the perks (`site.brand.rewards_*`; no source in the project, so none is painted until the brand writes one)
 * - `app`: the app's badges (`site.smart_banner.*`, else the project's ids; none, none painted)
 * - `locations`: "Find your shop", a chip for each city and the cards of its stores
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`about`, `gallery`, `faq`…) paints nothing.
 */
// the bar tells the shop the order starts at, so the places that name a shop agree (as in the Hospitality home)
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

export default {
  franchise: {
    Header: NeighborhoodHeader,
    hero: NeighborhoodHero,
    featured: NeighborhoodTrending,
    menu: NeighborhoodFeatured,
    deals: NeighborhoodCatering,
    services: NeighborhoodPerks,
    app: NeighborhoodApp,
    locations: NeighborhoodFind,
    Footer: NeighborhoodFooter,
    OrderBar: Bar
  }
}
