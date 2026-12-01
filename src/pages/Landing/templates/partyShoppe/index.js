import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { HomeFooter } from '../editorial/Footer'
import { PartyFinder } from './Finder'
import { PartyHeader } from './Header'
import { PartyHero } from './Hero'
import { PartyTrio } from './Menu'
import { PartyOffers } from './Offers'
import { PartyPlanner } from './Planner'
import { PartyStory } from './Story'
import { Stripe } from './styles'
import { useAnchors } from './useAnchors'
import { useOrderStore } from './useOrderStore'

/**
 * The home of a franchise "Party Shoppe" (implementation notes, `components.landing.base.franchise_home` = `party_shoppe`): the marquee of a
 * neighborhood shop. The order starts at once in a panel that already has the nearest shop chosen, then the three dishes that built the
 * name, the shops by county on a map, the party planner, the meal deals as tickets and the story. Like the editorial home it is not one of
 * the designs of `components.landing.base.template`: `landingSections` (templates/index.js) picks this map for a franchise whose home is
 * `party_shoppe`, whatever its design, so it has no `single_store` map. One map with the page's contract (src/pages/Landing/index.js):
 * a key of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`. What each key paints, from the brand's
 * own words and the main store's data (nothing to show, nothing painted):
 *
 * - `hero`: the headline, a few figures and the order panel (pickup at the nearest shop, or delivery)
 * - `featured`: "What everyone orders", the store's featured dishes and the menu's categories
 * - `locations`: "N shops. One is yours.", a map and the shops by county
 * - `services`: "Feeding a crowd?", the party planner with the menu's real trays
 * - `deals`: "Meal deals", the coupons (the brand's own or the store's real offers) as tickets
 * - `about`: the brand's story with a photo and the figures of the franchise
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`faq`, `gallery`…) paints nothing.
 */
// the bar tells the shop the order starts at (the panel's), so the three places that name a shop agree
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

const Footer = () => <HomeFooter anchors={useAnchors()} menuKeys={['featured', 'services', 'deals']} companyKeys={['about', 'locations']} inverse={false} before={<Stripe aria-hidden='true' />} />

export default {
  franchise: {
    Header: PartyHeader,
    hero: PartyHero,
    featured: PartyTrio,
    locations: PartyFinder,
    services: PartyPlanner,
    deals: PartyOffers,
    about: PartyStory,
    Footer,
    OrderBar: Bar
  }
}
