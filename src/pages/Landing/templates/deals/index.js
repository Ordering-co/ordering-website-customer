import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { DealsBrowse } from './Browse'
import { DealsFooter } from './Footer'
import { DealsHeader } from './Header'
import { DealsHero } from './Hero'
import { DealsOffers } from './Offers'

/**
 * The home of a franchise "Deals" (implementation notes, `components.landing.base.franchise_home` = `deals`): a shop's counter of offers.
 * The order starts at once in a box (Delivery or Carryout, the address or the nearest shop, "Order online"), the coupons run as a
 * carousel of tickets with the price in the largest type and the menu is a compact list of its categories. Like the editorial home it
 * is not one of the designs of `components.landing.base.template`: `landingSections` (templates/index.js) picks this map for a
 * franchise whose home is `deals`, whatever its design, so it has no `single_store` map. One map with the page's contract
 * (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`. What
 * each key paints, from the brand's own words and the main store's data (nothing to show, nothing painted):
 *
 * - `hero`: the order box and the brand's headline over its cover
 * - `deals`: "Deals", the coupons (the brand's own or the store's real offers) as a carousel
 * - `featured`: "Browse the menu", the categories as a compact list
 *
 * The footer carries "<product> near me" and the cities. The blocks of the design that have no source (local deals, what's new,
 * rewards) are not painted. The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`about`,
 * `locations`, `services`, `gallery`, `faq`) paints nothing.
 */
// the bar tells the shop the order starts at (the box's), so the places that name a shop agree
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

export default {
  franchise: {
    Header: DealsHeader,
    hero: DealsHero,
    deals: DealsOffers,
    featured: DealsBrowse,
    Footer: DealsFooter,
    OrderBar: Bar
  }
}
