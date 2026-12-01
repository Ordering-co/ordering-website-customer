import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { siteName, singleStoreSlug } from '~/utils/siteSettings'
import { FranchiseHero, useBrand, useBrandHome, withoutBrandCards } from '../../sections/FranchiseHome'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { MagazineAbout } from './About'
import { MagazineFaq } from './Faq'
import { MagazineFeatured } from './Featured'
import { MagazineFooter } from './Footer'
import { MagazineGallery } from './Gallery'
import { MagazineHeader } from './Header'
import { MagazineHero } from './Hero'
import { MagazineLocations } from './Locations'
import { FranchiseOrderBar, OneStoreOrderBar } from './OrderBar'
import { MagazineMenu } from './Menu'
import { MagazineReviews } from './Reviews'
import { MagazineVisit } from './Visit'

/**
 * The home page design C (`magazine`, "Restaurant magazine"): the name at full width, four dishes on the cover and told
 * inside as features, the menu as a printed card and a poster with the hours. One map per site type (`single_store`,
 * `franchise`), each with the page's contract (src/pages/Landing/index.js): a key of `pages.landing` to a component with
 * no props, plus the optional `Header`, `Footer` and `OrderBar`. `services`, `deals` and `app` are not painted: the ways
 * to order are told in the presentation and on the poster.
 */
const withStore = (Section) => {
  const OneStoreSection = () => <Section store={singleStoreSlug(useTheme(), settings)} />
  OneStoreSection.displayName = `Magazine(${Section.displayName || Section.name})`
  return OneStoreSection
}

const withMainStore = (Section) => {
  const FranchiseSection = () => <Section store={useMainStore().store} />
  FranchiseSection.displayName = `MagazineFranchise(${Section.displayName || Section.name})`
  return FranchiseSection
}

const FranchiseFaq = () => <MagazineFaq store={useMainStore().store} franchise />

// the hero is the franchise home (sections/FranchiseHome): the brand with its finder, or the visitor's store first; it is
// also the section that shows the failure to read the stores, with its retry
const FranchiseHome = () => <FranchiseHero tone='plain' />

// the favorite dishes are the brand's showcase on the brand home: no price, each store has its own
const FranchiseFeatured = () => <MagazineFeatured store={useMainStore().store} showPrice={!useBrandHome()} />

// the menu card on the brand home has no "from" price: each store has its own
const FranchiseMenu = () => <MagazineMenu store={useMainStore().store} showPrice={!useBrandHome()} />

// the brand home tells the brand's story (the site's, else the main store's), not the main store's alone
const FranchiseAbout = () => {
  const { story } = useBrand()
  return <MagazineAbout store={useMainStore().store} story={useBrandHome() ? story : undefined} />
}

// the name is the site's, the logo the main store's; "Our locations" is offered while the stores load and when there are some
const FranchiseHeader = () => {
  const { store } = useMainStore()
  const { data, loading } = useFranchiseStores()
  return <MagazineHeader store={store} brandName={siteName(useTheme()) || undefined} locations={loading || data?.length > 0} />
}

const FranchiseFooter = () => {
  const { store } = useMainStore()
  const stores = useFranchiseStores().data
  const locations = stores?.length > 1 ? stores.map((item) => item.name).filter(Boolean) : undefined
  return <MagazineFooter store={store} brandName={siteName(useTheme()) || undefined} locations={locations} />
}

export default {
  single_store: {
    Header: withStore(MagazineHeader),
    hero: withStore(MagazineHero),
    featured: withStore(MagazineFeatured),
    menu: withStore(MagazineMenu),
    about: withStore(MagazineAbout),
    gallery: withStore(MagazineGallery),
    reviews: withStore(MagazineReviews),
    visit: withStore(MagazineVisit),
    faq: withStore(MagazineFaq),
    Footer: withStore(MagazineFooter),
    OrderBar: OneStoreOrderBar
  },
  franchise: {
    Header: FranchiseHeader,
    hero: FranchiseHome,
    featured: FranchiseFeatured,
    menu: FranchiseMenu,
    about: FranchiseAbout,
    locations: withoutBrandCards(MagazineLocations),
    gallery: withMainStore(MagazineGallery),
    reviews: withMainStore(MagazineReviews),
    faq: FranchiseFaq,
    Footer: FranchiseFooter,
    OrderBar: FranchiseOrderBar
  }
}
