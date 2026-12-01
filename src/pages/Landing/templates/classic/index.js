import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { useLanguage } from '~components/contexts/LanguageContext'
import { businessToday } from '~/utils/businessTime'
import { siteName, singleStoreSlug } from '~/utils/siteSettings'
import { LandingFooter } from '../../chrome/Footer'
import { LandingHeader } from '../../chrome/Header'
import { FranchiseHero, useBrand, useBrandHome, withoutBrandCards } from '../../sections/FranchiseHome'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { StartOrder } from '../menu/StartOrder'
import { orderWays } from '../menu/text'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useNow } from '../shared/useNow'
import { ClassicAbout } from './About'
import { ClassicApp } from './App'
import { ClassicFaq } from './Faq'
import { ClassicFeatured } from './Featured'
import { ClassicGallery } from './Gallery'
import { ClassicHero } from './Hero'
import { ClassicLocations } from './Locations'
import { ClassicReviews } from './Reviews'
import { ClassicServices } from './Services'
import { ClassicVisit } from './Visit'
import { useStoreHours } from './hours'
import { ClassicPage } from './theme'

/**
 * The home page design A (`classic`, "Refined showcase"): the sections of the page as it was, in the same order, each
 * one fixed: a header with links to the sections and "Order now"; a hero with the state of the store and its photo in
 * a block of its own (never text over it); a compact strip of the ways to order and today's hours under it; eight
 * featured dishes (a lead dish, seven more and the way into the whole menu); the story, the photos as a mosaic with no
 * holes and the reviews, each only with data; "Visit us" (a franchise's "Our locations") with the address and the hours
 * (no map: it would cost a request per visit); the app; a footer with the hours, the address and the networks; and, on a phone, the order bar.
 *
 * One map per site type (`single_store`, `franchise`), each with the page's contract (src/pages/Landing/index.js): a
 * key of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`. `services` has no key of
 * its own: its strip is part of the hero (it follows that section's visibility). `menu` and `deals` are not painted.
 * Two settings are the design's own: `classic_title_size` (the name) and `classic_section_space` (each section).
 */

// ---- one store -------------------------------------------------------------------------------------------

const useStore = () => singleStoreSlug(useTheme(), settings)

const withStore = (Section) => {
  const OneStoreSection = () => <Section store={useStore()} />
  OneStoreSection.displayName = `Classic(${Section.displayName || Section.name})`
  return OneStoreSection
}

// the links to the sections that exist: the story only when the store wrote one (the description is the hero's line)
const useLinks = (store, keys) => {
  const { business } = useStoreLanding(store, ['business'])
  return keys.filter((key) => key !== 'about' || String(business.data?.about || '').trim())
}

const OneStoreHeader = () => {
  const store = useStore()
  return (
    <>
      <ClassicPage />
      <LandingHeader store={store} sectionKeys={useLinks(store, ['about', 'gallery', 'visit'])} logoPlate showName namePhone orderOnPhone={false} />
    </>
  )
}

const OneStoreHero = () => {
  const store = useStore()
  return (
    <>
      <ClassicHero store={store} />
      <ClassicServices store={store} />
    </>
  )
}

/**
 * The page's footer: the logo on its plate with the name, the store's description and "Order now" in a band, and under it the
 * columns of the hours (grouped, today marked), where to find the store with the way there, the ways to order (the full menu
 * and each type the store has) and the networks, on the theme's inverse surface; a franchise lists its locations in the place
 * of the hours and the address. The year is the store's own zone's, so the server and the browser say the same.
 */
const ClassicFooter = ({ store, brandName, locations, franchise = false }) => {
  const [, t] = useLanguage()
  const { business, services } = useStoreLanding(store, franchise ? ['business'] : ['services'])
  const hours = useStoreHours(business.data)
  const now = useNow()
  const year = businessToday(business.data?.timezone, now).slice(0, 4)
  const rows = hours.rows.map((row) => (row.indexes.length === 7 ? { ...row, days: t('LANDING_EVERY_DAY_TITLE', 'Every day') } : row))
  return (
    <LandingFooter
      store={store}
      brandName={brandName}
      locations={locations}
      layout='band'
      tone='inverse'
      logoPlate
      nameLevel='h2'
      tagline={String(business.data?.description || '').trim() || undefined}
      cta={<StartOrder size='lg'>{t('ORDER_NOW', 'Order now')}</StartOrder>}
      columns={['hours', 'find', 'order', 'social']}
      menuFirst
      orderLinks={orderWays(franchise ? null : services.data, t).map((way) => ({ key: way.key, node: <StartOrder orderType={way.key} appearance='plain'>{way.label}</StartOrder> }))}
      hours={!franchise && rows.length > 0 ? { rows, today: hours.today } : undefined}
      todayLabel={t('LANDING_TODAY', 'Today')}
      directions
      year={year}
    />
  )
}

const OneStoreFooter = () => <ClassicFooter store={useStore()} />

const OneStoreOrderBar = () => <PhoneOrderBar store={useStore()} label={useLanguage()[1]('ORDER_NOW', 'Order now')} />

const singleStore = {
  Header: OneStoreHeader,
  hero: OneStoreHero,
  featured: withStore(ClassicFeatured),
  about: withStore(ClassicAbout),
  gallery: withStore(ClassicGallery),
  reviews: withStore(ClassicReviews),
  visit: withStore(ClassicVisit),
  faq: withStore(ClassicFaq),
  app: ClassicApp,
  Footer: OneStoreFooter,
  OrderBar: OneStoreOrderBar
}

// ---- franchise -------------------------------------------------------------------------------------------
// the story, dishes, photos and reviews of the main store; "Our locations" lists every store, in place of "Visit us"

const withMainStore = (Section) => {
  const FranchiseSection = () => <Section store={useMainStore().store} />
  FranchiseSection.displayName = `ClassicFranchise(${Section.displayName || Section.name})`
  return FranchiseSection
}

const FranchiseFaq = () => <ClassicFaq store={useMainStore().store} franchise />

// the hero is the franchise home (sections/FranchiseHome): the brand with its finder, or the visitor's store first
const FranchiseHome = () => <FranchiseHero tone='plain' />

// the favorite dishes are the brand's showcase on the brand home: no price, each store has its own
const FranchiseFeatured = () => <ClassicFeatured store={useMainStore().store} showPrice={!useBrandHome()} />

// the brand home tells the brand's story (the site's, else the main store's), not the main store's alone
const FranchiseAbout = () => {
  const { story } = useBrand()
  return <ClassicAbout store={useMainStore().store} story={useBrandHome() ? story : undefined} />
}

// the logo is the main store's (the franchise has no public logo); the name is the site's. "Our locations" is offered
// while the stores load and when there are some: with none the section is not drawn and the link would go nowhere.
const FranchiseHeader = () => {
  const [, t] = useLanguage()
  const { store } = useMainStore()
  const { data, loading } = useFranchiseStores()
  const keys = useLinks(store, ['about', 'gallery'])
  return (
    <>
      <ClassicPage />
      <LandingHeader
        store={store}
        brandName={siteName(useTheme()) || undefined}
        sectionKeys={keys}
        extraAnchors={loading || data?.length > 0 ? { locations: t('LANDING_OUR_LOCATIONS', 'Our locations') } : undefined}
        logoPlate
        showName
        orderOnPhone={false}
      />
    </>
  )
}

const FranchiseFooter = () => {
  const { store } = useMainStore()
  const stores = useFranchiseStores().data
  // one store has no list of locations to show
  const locations = stores?.length > 1 ? stores.map((item) => item.name).filter(Boolean) : undefined
  return <ClassicFooter store={store} brandName={siteName(useTheme()) || undefined} locations={locations} franchise />
}

const FranchiseOrderBar = () => <PhoneOrderBar store={useMainStore().store} label={useLanguage()[1]('ORDER_NOW', 'Order now')} />

const franchise = {
  Header: FranchiseHeader,
  hero: FranchiseHome,
  featured: FranchiseFeatured,
  about: FranchiseAbout,
  locations: withoutBrandCards(ClassicLocations),
  gallery: withMainStore(ClassicGallery),
  reviews: withMainStore(ClassicReviews),
  faq: FranchiseFaq,
  app: ClassicApp,
  Footer: FranchiseFooter,
  OrderBar: FranchiseOrderBar
}

export default { single_store: singleStore, franchise }
