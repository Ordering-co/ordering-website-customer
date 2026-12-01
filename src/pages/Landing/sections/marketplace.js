import { MarketplaceHero } from './MarketplaceHero'
import { Categories } from './Categories'
import { PopularStores } from './PopularStores'
import { HowItWorks } from './HowItWorks'
import { Partner } from './Partner'
import { MarketplaceServerFooter } from './MarketplaceFooter'
import { MarketplaceHeader } from './MarketplaceHeader'
import { AppSection } from './App'
import { MarketplaceFaq } from './Faq'

/**
 * The sections of the marketing page of a Marketplace site with Full Website:
 * a component without props per key of `pages.landing`, its own `Header`
 * and the server's copy of the regular footer when Builder navigation is available.
 */
export const marketplaceSections = {
  hero: MarketplaceHero,
  categories: Categories,
  popular_stores: PopularStores,
  how_it_works: HowItWorks,
  faq: MarketplaceFaq,
  app: AppSection,
  partner: Partner,
  Header: MarketplaceHeader,
  ServerFooter: MarketplaceServerFooter
}

export default marketplaceSections
