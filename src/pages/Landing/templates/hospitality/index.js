import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { HospitalityCatering } from './Catering'
import { HospitalityFind } from './Find'
import { HospitalityFooter } from './Footer'
import { HospitalityHeader } from './Header'
import { HospitalityHero } from './Hero'
import { HospitalityMenu } from './Menu'
import { HospitalityGift, HospitalityRewards } from './Perks'
import { HospitalityStory } from './Story'

/**
 * The home of a franchise "Hospitality" (implementation notes, `components.landing.base.franchise_home` = `hospitality`): clean and roomy, white
 * bands with the brand's photos, the heading font for the headlines and the accent only on the buttons. Like the editorial home it
 * is not one of the designs of `components.landing.base.template`: `landingSections` (templates/index.js) picks this map for a
 * franchise whose home is `hospitality`, whatever its design, so it has no `single_store` map. One map with the page's contract
 * (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`. What
 * each key paints, from the brand's own words and the main store's data (nothing to show, nothing painted):
 *
 * - `hero`: the rotating photo with the headline and Order pickup, Order delivery and Order catering
 * - `featured`: "Explore the full menu", the categories as links in columns
 * - `deals`: "Party trays and family meals", the real trays and packs
 * - `about`: the brand's story
 * - `services`: the brand's rewards (`site.brand.rewards_*`; no source in the project, so none is painted until the brand writes one)
 * - `gallery`: the brand's eGift card (`site.brand.egift_*`, the same)
 * - `locations`: "Find a location", a field, "Use my location" and the three closest locations with their status
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`faq`, `reviews`…) paints nothing.
 */
// the bar tells the shop the order starts at (the hero's), so the places that name a shop agree
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

export default {
  franchise: {
    Header: HospitalityHeader,
    hero: HospitalityHero,
    featured: HospitalityMenu,
    deals: HospitalityCatering,
    about: HospitalityStory,
    services: HospitalityRewards,
    gallery: HospitalityGift,
    locations: HospitalityFind,
    Footer: HospitalityFooter,
    OrderBar: Bar
  }
}
