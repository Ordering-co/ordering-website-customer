import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { DaypartApp } from './App'
import { DaypartFind } from './Find'
import { DaypartFooter } from './Footer'
import { DaypartHeader } from './Header'
import { DaypartHero } from './Hero'
import { DaypartMenu } from './Menu'
import { DaypartOffers } from './Offers'

/**
 * The home of a franchise "Daypart" (implementation notes, `components.landing.base.franchise_home` = `daypart`): a big round headline for
 * the moment of the day over warm cream, the dish's photo on a plate of color, round photos for the menu and the buttons in a
 * column. Like the other homes of a franchise it is not one of the designs of `components.landing.base.template`: `landingSections`
 * (templates/index.js) picks this map for a franchise whose home is `daypart`, whatever its design, so it has no `single_store`
 * map. One map with the page's contract (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus
 * `Header`, `Footer` and `OrderBar`. What each key paints, from the main store's data and the site's settings (nothing to show,
 * nothing painted):
 *
 * - `hero`: the greeting for the visitor's part of the day, the headline, the dish's photo and Order pickup / Order delivery
 * - `app`: the app's block with the QR and a phone drawn in CSS (`site.smart_banner.*`, else the project's ids; none, none painted)
 * - `featured`: "What are you craving?", the categories as round photos
 * - `deals`: "Deals", the coupons as tickets (the brand's own or the store's real offers)
 * - `locations`: "Pick your <brand>", the three closest locations and "See all N"
 *
 * The page's order and visibility are the theme's (`pages.landing`); a key this map lacks (`about`, `gallery`, `faq`…) paints nothing.
 */
// the bar tells the shop the order starts at, so the places that name a shop agree (as in the other homes)
const Bar = () => {
  const [, t] = useLanguage()
  return <PhoneOrderBar store={useOrderStore().store?.id ?? null} label={t('LANDING_START_ORDER_SHORT', 'Start order')} />
}

export default {
  franchise: {
    Header: DaypartHeader,
    hero: DaypartHero,
    app: DaypartApp,
    featured: DaypartMenu,
    deals: DaypartOffers,
    locations: DaypartFind,
    Footer: DaypartFooter,
    OrderBar: Bar
  }
}
