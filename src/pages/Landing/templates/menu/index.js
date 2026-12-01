import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { businessToday } from '~/utils/businessTime'
import { siteName, singleStoreSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { LandingFooter } from '../../chrome/Footer'
import { LandingHeader } from '../../chrome/Header'
import { jumpTo } from '../../chrome/navigate'
import { homeMenu } from '../../landingReads'
import { BrandStory, FranchiseHero, useBrandHome, withoutBrandCards } from '../../sections/FranchiseHome'
import { LocationsSection } from '../../sections/Locations'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { PhoneOrderBar } from '../shared/PhoneOrderBar'
import { useNow } from '../shared/useNow'
import { MenuCarta } from './Carta'
import { MenuDeals, dealsBand } from './Deals'
import { MenuFacts } from './Facts'
import { MenuFaq } from './Faq'
import { MenuGallery } from './Gallery'
import { MenuHero } from './Hero'
import { MenuVisit } from './Visit'
import { StartOrder } from './StartOrder'
import { dishesPerCategory } from './settings'
import { cuisineLine, orderWays } from './text'
import { useHours } from './useHours'

/**
 * The home page design B (`menu`, "The menu first", the default): the menu opens the page, with the order one tap away.
 * One map per site type (`single_store`, `franchise`), each with the page's contract (src/pages/Landing/index.js): a key
 * of `pages.landing` to a component with no props, plus `Header`, `Footer` and `OrderBar`. What each key paints is in
 * docs/FULL_WEBSITE.md: `hero` (the split hero), `featured` (the menu by category in tabs), `deals`, `services` (the
 * information strip), `gallery`, `visit`; a franchise paints `locations` in the place of `visit` and `services`. The header and
 * footer are the page's own (chrome/); `about` and `reviews` are not painted by this design, except a franchise's brand
 * home, which tells the brand's story in `about` (sections/FranchiseHome). A franchise's `hero` is that home (the brand
 * with a store finder, or the visitor's store first), the same for the three designs.
 */
const withStore = (Section) => {
  const OneStoreSection = () => {
    const theme = useTheme()
    return <Section store={singleStoreSlug(theme, settings)} />
  }
  OneStoreSection.displayName = `OneStore(${Section.displayName || Section.name})`
  return OneStoreSection
}

const withMainStore = (Section) => {
  const FranchiseSection = () => {
    const { store } = useMainStore()
    return <Section store={store} />
  }
  FranchiseSection.displayName = `Franchise(${Section.displayName || Section.name})`
  return FranchiseSection
}

/**
 * The page's header: the logo on its plate with the name beside it, the links to the sections this design paints (the
 * menu and the meal deals only when they have something to show), whether the store is open and "Start your order".
 * A franchise has no single state to tell: it gets its brand's name and the link to its locations.
 */
const MenuHeader = ({ store, brandName, sectionKeys, franchise = false }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const { isVisible } = usePageSections('landing')
  const { business, menu, deals } = useStoreLanding(store, ['menu', 'deals'])
  const stores = useFranchiseStores()
  const hours = useHours(business.data)
  const band = dealsBand(deals.data, t)
  // the menu is a section of the page: its link goes there; when the page does not paint it, the link stays the app's menu
  const hasMenu = menu.loading || (menu.data?.length > 0 && homeMenu(menu.data, dishesPerCategory(theme)).length > 0)
  const menuHere = hasMenu && isVisible('featured')
  const locations = franchise && (stores.loading || stores.data?.length > 0)
  return (
    <LandingHeader
      store={store}
      brandName={brandName}
      sectionKeys={sectionKeys}
      labels={{ gallery: t('PHOTOS', 'Photos'), visit: t('LANDING_VISIT', 'Visit') }}
      extraAnchors={{
        ...(menuHere && { featured: t('MENU', 'Menu') }),
        ...(band.dishes.length > 0 && { deals: t('LANDING_DEALS', 'Meal deals') }),
        ...(locations && { locations: t('LANDING_OUR_LOCATIONS', 'Our locations') })
      }}
      menuLink={!menuHere}
      logoPlate
      showName
      status={franchise ? null : hours.status}
      orderLabel={t('LANDING_START_ORDER', 'Start your order')}
      orderOnPhone={false}
    />
  )
}

const OneStoreHeader = () => <MenuHeader store={singleStoreSlug(useTheme(), settings)} sectionKeys={['gallery', 'visit']} />

const FranchiseHeader = () => <MenuHeader store={useMainStore().store} brandName={siteName(useTheme()) || undefined} sectionKeys={['gallery']} franchise />

/**
 * The page's footer: the logo on its plate with the name and what the store cooks, "Start your order", and under them the
 * ways to order (each one starts an order of that type), the hours in the store's own zone, where to find it and its
 * networks. A franchise lists its locations in the place of the hours and the address.
 */
const MenuFooter = ({ store, brandName, locations, franchise = false }) => {
  const [{ language }, t] = useLanguage()
  const { isVisible } = usePageSections('landing')
  const { business, services, menu, deals } = useStoreLanding(store, ['services', 'menu', 'deals'])
  const hours = useHours(business.data)
  // the store's own zone's year, so the server and the browser say the same
  const year = businessToday(business.data?.timezone, useNow()).slice(0, 4)
  const band = dealsBand(deals.data, t)
  const ways = franchise ? [] : orderWays(services.data, t)
  const orderLinks = [
    ...ways.map((way) => ({ key: way.key, node: <StartOrder orderType={way.key} appearance='plain'>{way.label}</StartOrder> })),
    ...(band.dishes.length > 0 && isVisible('deals')
      ? [{
          key: 'deals',
          node: <Button appearance='plain' nativeButton={false} render={<a href='#landing-deals' />} onClick={jumpTo('landing-deals')}>{t('LANDING_DEALS', 'Meal deals')}</Button>
        }]
      : [])
  ]
  const rows = hours.everyDay ? [{ ...hours.rows[0], days: t('LANDING_EVERY_DAY_TITLE', 'Every day') }] : hours.rows
  const withHours = !franchise && rows.length > 0
  return (
    <LandingFooter
      store={store}
      brandName={brandName}
      locations={locations}
      layout='band'
      logoPlate
      year={year}
      tagline={cuisineLine(menu.data, language?.code) || business.data?.description || undefined}
      cta={<StartOrder size='lg'>{t('LANDING_START_ORDER', 'Start your order')}</StartOrder>}
      orderLinks={orderLinks}
      hours={withHours ? { rows, today: { index: hours.todayIndex } } : undefined}
      hoursNote={withHours ? t('LANDING_HOURS_LOCAL_TIME', 'Hours are in the restaurant’s local time.') : undefined}
    />
  )
}

const OneStoreFooter = () => <MenuFooter store={singleStoreSlug(useTheme(), settings)} />

const FranchiseFooter = () => {
  const { store } = useMainStore()
  const brandName = siteName(useTheme()) || undefined
  const stores = useFranchiseStores().data
  const locations = stores?.length > 1 ? stores.map((item) => item.name).filter(Boolean) : undefined
  return <MenuFooter store={store} brandName={brandName} locations={locations} franchise />
}

const OneStoreBar = () => {
  const theme = useTheme()
  return <PhoneOrderBar store={singleStoreSlug(theme, settings)} />
}

const FranchiseFaq = () => <MenuFaq store={useMainStore().store} franchise />

// the hero is the franchise home (sections/FranchiseHome): the brand with its finder, or the visitor's store first
const FranchiseHome = () => <FranchiseHero tone='plain' />

// the menu is the brand's showcase on the brand home: the dishes without their price, each store has its own
const FranchiseCarta = () => <MenuCarta store={useMainStore().store} showPrice={!useBrandHome()} />

// the meal deals on the brand home go without their price: each store has its own
const FranchiseDeals = () => <MenuDeals store={useMainStore().store} showPrice={!useBrandHome()} />

// this design tells no story of its own: on the brand home the brand's story is a section (none on "my store")
const FranchiseAbout = () => (useBrandHome() ? <BrandStory /> : null)

const FranchiseBar = () => {
  const { store } = useMainStore()
  return <PhoneOrderBar store={store} />
}

export default {
  single_store: {
    Header: OneStoreHeader,
    hero: withStore(MenuHero),
    featured: withStore(MenuCarta),
    deals: withStore(MenuDeals),
    services: withStore(MenuFacts),
    gallery: withStore(MenuGallery),
    visit: withStore(MenuVisit),
    faq: withStore(MenuFaq),
    Footer: OneStoreFooter,
    OrderBar: OneStoreBar
  },
  franchise: {
    Header: FranchiseHeader,
    hero: FranchiseHome,
    featured: FranchiseCarta,
    deals: FranchiseDeals,
    about: FranchiseAbout,
    gallery: withMainStore(MenuGallery),
    locations: withoutBrandCards(LocationsSection),
    faq: FranchiseFaq,
    Footer: FranchiseFooter,
    OrderBar: FranchiseBar
  }
}
