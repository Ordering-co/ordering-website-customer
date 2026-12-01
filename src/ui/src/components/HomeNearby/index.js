import React, { Suspense, lazy, useEffect, useId, useMemo, useState } from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useTheme } from 'styled-components'
import { useHistory, useLocation } from 'react-router-dom'

import { BusinessList as BusinessListController } from '~components/components/BusinessList'
import { useConfig } from '~components/contexts/ConfigContext'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { lazyRetry } from '~/components/LazyRetry'
import settings from '~/config'
import { HOME_STATE, keepsHome } from '~/utils/homeNavigation'
import { ORDER_TYPES, isDeliveryOrderType, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { franchiseSlug, siteDescription } from '~/utils/siteSettings'
import { resolveSearchQuery, searchPoint } from '~/utils/searchQueryLocation'
import { ownSiteName } from '~/utils/resolvePwaBranding'
import { entityLogo } from '~/utils/siteBranding'
import { themeVisible } from '~/utils/themeVisibility'
import { themeControlHeight, themeImage, themeMedia, themeSize } from '~/utils/themeTokens'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { BusinessTypes } from '~ui/src/components/BusinessTypes'
import { StoreCardArrow } from '~ui/src/styles/Card/storeCard'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { NearbyTypes } from './NearbyTypes'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { checkSiteUrl } from '~ui/utils'

import { HomeReorder, lastOrder, orderFacts } from '~ui/src/components/HomeReorder'
import { useNearbyLocation } from './nearbyLocation'
import { DELIVERY_TYPES, FEW_STORES, goToStore, groupByCity, minutesOf, ratingOf, ribbonOf, splitByOpen, typesText } from './nearbyStores'
import {
  Account,
  AddressField,
  Band,
  BandInner,
  BandTitle,
  Body,
  Callout,
  Catalog,
  CityGroup,
  CityHead,
  ClosedGroup,
  Layout,
  ListHead,
  Note,
  NearbyRoot,
  OrderRow,
  OutsideBody,
  ReorderRow,
  RowItem,
  Rows,
  SeeAll,
  SkeletonRow,
  SrOnly,
  StateBox,
  Strip,
  StoreRow,
  TypesCol,
  TypesRow
} from './styles'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'

// The address sheet (loaded when it first opens, kept mounted so it leaves with its motion) and the log in dialog are
// the home's heaviest parts and wait for a tap
const AuthDialog = lazy(() => lazyRetry(() => import('./AuthDialog')))

// Stores shown before "See all": a phone and a wide screen (two columns)
const PHONE_STORES = 8
const WIDE_STORES = 12
const WIDE_MIN = 1024
// how long a store waits for the order to hold the address just chosen before it is entered anyway
const ADDRESS_WAIT_MS = 4000
const PHONE_MAX = 576

// (`city`, an object with its `name`, groups the stores outside the area; the address is not asked for: nothing reads it)
const NEARBY_FIELDS = ['id', 'name', 'logo', 'logo_dark', 'location', 'schedule', 'open', 'delivery_price', 'distance', 'delivery_time', 'pickup_time', 'reviews', 'slug', 'timezone', 'today', 'enabled', 'types', 'ribbon', 'featured', 'city']

const withValue = (text, token, value) => text.replace(token, value)

// How the stores are asked for, as the listing asks (`/search`): a franchise's site lists the franchise's stores
// (`franchiseSlug`), and the customer mode of the dashboard reads the list as a dashboard (`asDashboard`). The two
// questions of the home (the visitor's place and the project's default point) are asked the same way.
const listProps = (theme, isCustomerMode) => ({
  franchiseId: franchiseSlug(theme, settings),
  isCustomerMode,
  asDashboard: isCustomerMode,
  propsToFetch: NEARBY_FIELDS,
  paginationSettings: { initialPage: 1, pageSize: 25, controlType: 'infinity' },
  avoidRefreshUserInfo: true
})

const StoreLogo = ({ business }) => {
  const [failed, setFailed] = useState(false)
  const logo = entityLogo(useTheme(), business)
  const initials = String(business?.name || '').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean).slice(0, 2).map((word) => word[0].toUpperCase()).join('')
  return (
    <span className='logo' aria-hidden='true'>
      {logo.src && !failed
        ? <img src={logo.src} data-logo-plate={logo.plate || undefined} alt='' width='100%' height='100%' loading='lazy' decoding='async' onError={() => setFailed(true)} />
        : initials}
    </span>
  )
}

// One store: logo, name (the link that opens it), rating and types, and on the end the time and the fee. While the
// order has no exact address the time and the fee are the area's, and say so. A store `outside` the area says that
// instead (it cannot know a time or a fee there) and is a level lower in the page's outline (under its city).
const StoreItem = ({ business, approx, delivery, outside, href, onOpen }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parsePrice }] = useUtils()
  const rating = ratingOf(business)
  const types = typesText(business)
  const minutes = minutesOf(delivery ? business.delivery_time : business.pickup_time)
  const tag = approx ? <span className='approx'> {t('HOME_NEARBY_APPROX', 'approx.')}</span> : null
  const fee = Number(business.delivery_price)
  const featured = !!business.featured && themeVisible(theme, 'business_card.featured')
  const ribbon = ribbonOf(business, theme)
  const Name = outside ? 'h4' : 'h3'
  return (
    <StoreRow $closed={!business.open} data-doc-section={outside ? 'website-home-outside-store' : 'website-home-store'}>
      <StoreLogo business={business} />
      <div className='mid'>
        <Name className='name'>
          <a href={href} data-card-link='' onClick={(event) => {
            // a click to open in another tab or window (Ctrl, Cmd, Shift, Alt, the middle button) is the browser's
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return
            event.preventDefault()
            onOpen(business)
          }}>{business.name}</a>
        </Name>
        {(rating || types || featured) && (
          <p className='sub'>
            {rating && (
              <span className='rating'>
                <Icon name='starFilled' aria-hidden='true' />
                <span>{rating}</span>
              </span>
            )}
            {rating && types && <span aria-hidden='true'>·</span>}
            {types && <span className='types'>{types}</span>}
            {featured && <span className='featured'>{t('FEATURED', 'Featured')}</span>}
          </p>
        )}
        {ribbon && <span className='ribbon' title={ribbon.text} style={ribbon.style} data-capsule={ribbon.capsule || undefined}>{ribbon.text}</span>}
      </div>
      <div className='end'>
        {outside
          ? <span className='out'>{t('HOME_NEARBY_OUTSIDE_TAG', 'Outside your area')}</span>
          : !business.open
              ? <span className='closed-label'>{t('HOME_NEARBY_CLOSED', 'Closed')}</span>
              : (
            <>
              {minutes && <span className='time'>{withValue(t('HOME_NEARBY_MINUTES', '_N_ min'), '_N_', String(minutes))}{!(delivery && Number.isFinite(fee)) && tag}</span>}
              {delivery && Number.isFinite(fee) && (
                <span className={`fee${fee === 0 ? ' free' : ''}`}>
                  {fee === 0 ? t('HOME_NEARBY_FREE_DELIVERY', 'Free delivery') : withValue(t('HOME_NEARBY_DELIVERY_FEE', '_PRICE_ delivery'), '_PRICE_', parsePrice(fee))}
                  {tag}
                </span>
              )}
            </>
                )}
      </div>
      <StoreCardArrow><ChevronIcon kind='navigate' /></StoreCardArrow>
    </StoreRow>
  )
}

// Order again (a customer with a session): the last finished order and the button that repeats it. The library's
// `handleReorder` rebuilds the cart and calls the `handleRedirectToCheckout` that HomeReorder gives it, which opens
// the checkout; if the cart cannot be rebuilt (`reorderState.error`) the row says so, in place.
const ReorderUI = ({ orderList, handleReorder, reorderState }) => {
  const [, t] = useLanguage()
  const [{ parsePrice }] = useUtils()
  const order = lastOrder(orderList)
  if (!order) return null
  const business = order.business || {}
  const { items, total } = orderFacts(order)
  const facts = [
    items ? withValue(t('HOME_NEARBY_REORDER_ITEMS', '_N_ items'), '_N_', String(items)) : null,
    total != null ? parsePrice(total) : null
  ].filter(Boolean).join(' · ')
  return (
    <ReorderRow aria-labelledby='home-nearby-reorder' data-doc-section='website-home-nearby-reorder'>
      <StoreLogo business={business} />
      <div className='text'>
        <h2 id='home-nearby-reorder'>{t('HOME_NEARBY_REORDER_TITLE', 'Order again')}</h2>
        <span className='store'>{business.name}</span>
        {facts && <span className='facts'>{facts}</span>}
      </div>
      <Button
        disabled={!!reorderState?.loading}
        loading={!!reorderState?.loading}
        onClick={() => handleReorder(order.id)}
        data-doc-control='website-home-reorder'
      >
        {t('HOME_NEARBY_REORDER_BUTTON', 'Repeat')}
      </Button>
      {reorderState?.error && !reorderState?.loading && (
        <p className='error' role='alert'>{t('HOME_NEARBY_REORDER_ERROR', 'We couldn’t repeat that order. Try again or choose a store below.')}</p>
      )}
    </ReorderRow>
  )
}

const StoreRows = ({ stores, ...rowProps }) => (
  <Rows role='list'>
    {stores.map((business) => (
      <RowItem key={business.id}>
        <StoreItem business={business} {...rowProps} href={rowProps.hrefOf(business)} />
      </RowItem>
    ))}
  </Rows>
)

// `framed`: the stores of the page (under the head «Open now», and above the way to the whole list) and not the ones of
// a group, which have no head of their own here
const ListSkeleton = ({ count, framed }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  return (
    <div aria-busy='true'>
      <SrOnly role='status'>{t('HOME_NEARBY_LOADING', 'Loading stores')}</SrOnly>
      {framed && <ListHead aria-hidden='true'><h2><Skeleton inline width='7em' /></h2></ListHead>}
      <Rows aria-hidden='true'>
        {[...Array(count)].map((_, index) => (
          <RowItem key={index}>
            <SkeletonRow>
              <Skeleton height={parseFloat(themeSize(theme, 'xl'))} width='100%' />
              <div className='lines'>
                <Skeleton width='64%' />
                <Skeleton width='42%' />
              </div>
              <Skeleton width={parseFloat(themeMedia(theme, '3xs')) / 1.5} />
            </SkeletonRow>
          </RowItem>
        ))}
      </Rows>
      {framed && <SeeAll aria-hidden='true'><Skeleton inline width='14em' height={themeControlHeight(theme, 'button', 'lg')} /></SeeAll>}
    </div>
  )
}

const State = ({ icon, title, body, children, role }) => (
  <StateBox role={role}>
    <span className='ill' aria-hidden='true'><Icon name={icon} /></span>
    <h2>{title}</h2>
    <p>{body}</p>
    {children && <div className='acts'>{children}</div>}
  </StateBox>
)

// The site's face : the banner's photo, the site's own name and its description, what the web already reads
// of the site. The theme decides if it is seen: a banner whose words are hidden (home.hero.title) has no strip either.
const BrandStrip = () => {
  const theme = useTheme()
  const [{ site }] = useSite()
  const { width } = useWindowSize()
  const titleId = useId()
  const name = ownSiteName({ theme, site })
  const description = siteDescription(theme) || String(site?.description ?? '').trim()
  if (!themeVisible(theme, 'home.hero.title') || !(name || description)) return null
  const phone = typeof width === 'number' && width < PHONE_MAX
  const photo = (phone && themeImage(theme, 'home_hero_mobile')) || themeImage(theme, 'home_hero')
  return (
    <Strip
      $photo={!!photo}
      style={photo ? { backgroundImage: `url("${photo}")` } : undefined}
      aria-labelledby={name ? titleId : undefined}
      data-doc-section='website-home-nearby-brand'
    >
      <div className='text'>
        {name && <h2 id={titleId}>{name}</h2>}
        {description && <p>{description}</p>}
      </div>
    </Strip>
  )
}

// The project's stores asked for its default location (`searchPoint`, the point the search page uses too): the ones
// the visitor's place does not reach, which the home shows under the near ones. It only renders what its parent asks.
const OutsideList = ({ businessesList, getBusinesses, render }) => render({
  stores: Array.isArray(businessesList?.businesses) ? businessesList.businesses : [],
  loading: !!businessesList?.loading,
  error: !!businessesList?.error,
  retry: () => getBusinesses(true)
})

// The stores outside the area, by city, each marked so. `nearIds` are the stores the visitor's place does reach (they
// are not repeated); `none` says there is not one of those. Nothing is drawn when there are no such stores.
const OutsideCatalog = ({ state, nearIds, none, name, ...rowProps }) => {
  const [, t] = useLanguage()
  const titleId = useId()
  if (state.loading) return <ListSkeleton count={3} />
  if (state.error) {
    return (
      <State role='alert' icon='wifiOff' title={t('HOME_NEARBY_ERROR_TITLE', 'We couldn’t load the stores')} body={t('HOME_NEARBY_ERROR_BODY', 'Check your connection and try again.')}>
        <Button onClick={state.retry}>{t('HOME_NEARBY_RETRY', 'Try again')}</Button>
      </State>
    )
  }
  const stores = state.stores.filter((business) => business && business.enabled !== false && !nearIds.has(business.id))
  if (!stores.length) return null
  const title = none
    ? (name ? withValue(t('HOME_NEARBY_OUTSIDE_ALL_FROM', 'Stores on _NAME_'), '_NAME_', name) : t('HOME_NEARBY_OUTSIDE_ALL', 'Our stores'))
    : (name ? withValue(t('HOME_NEARBY_OUTSIDE_MORE_FROM', 'More from _NAME_'), '_NAME_', name) : t('HOME_NEARBY_OUTSIDE_MORE', 'More stores'))
  return (
    <Catalog aria-labelledby={titleId} data-doc-section='website-home-nearby-outside'>
      <h2 id={titleId}>{title}</h2>
      <p className='note'>{none ? t('HOME_NEARBY_OUTSIDE_NOTE_NONE', 'Outside your area for now. Tap one to check your address.') : t('HOME_NEARBY_OUTSIDE_NOTE_SOME', 'These stores are outside your area. Tap one to check your address.')}</p>
      {groupByCity(stores).map((group) => (
        <CityGroup key={group.city || '-'}>
          {group.city && <CityHead><h3>{group.city}</h3><span className='count'>{group.list.length}</span></CityHead>}
          <StoreRows stores={group.list} outside {...rowProps} />
        </CityGroup>
      ))}
    </Catalog>
  )
}

const HomeNearbyUI = (props) => {
  const { businessesList, paginationProps, getBusinesses, handleChangeBusinessType, businessTypeSelected, nearby, notificationState, isCustomerMode } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  // the types are the platform's, not a franchise's: a franchise's site lists its stores without them
  const franchise = !!franchiseSlug(theme, settings)
  const history = useHistory()
  const location = useLocation()
  const [events] = useEvent()
  const [{ auth }] = useSession()
  const [{ configs }] = useConfig()
  const [{ site }] = useSite()
  const [orderState, { changeType }] = useOrder()
  const { isVisible } = usePageSections('home')
  const { width } = useWindowSize()
  const noteId = useId()

  const [sheet, setSheet] = useState({ open: false, store: null })
  const { openAuth } = useAuthEntry()
  const [authOpen, setAuthOpen] = useState(false)
  const [closedOpen, setClosedOpen] = useState(false)
  // the store outside the area the visitor touched (kept while its window leaves, so its title does not vanish)
  const [outside, setOutside] = useState({ open: false, store: null })

  const type = orderState?.options?.type || 1
  const delivery = DELIVERY_TYPES.includes(type)
  const address = orderState?.options?.address?.address
  const street = typeof address === 'string' ? address.split(',')[0].trim() : ''
  const wide = typeof width === 'number' && width >= WIDE_MIN
  const phone = typeof width === 'number' && width < PHONE_MAX
  const limit = wide ? WIDE_STORES : PHONE_STORES
  const businessUrlTemplate = checkSiteUrl(site?.business_url_template, '/store/:business_slug')
  const unaddressedTypes = (configs?.unaddressed_order_types_allowed?.value || '').split('|').map(Number)
  const needsAddress = !nearby.hasAddress && !unaddressedTypes.includes(type)

  const stores = Array.isArray(businessesList?.businesses) ? businessesList.businesses : []
  const { open, closed } = useMemo(() => splitByOpen(stores), [stores])
  const nothingToAsk = !nearby.location && !nearby.hasAddress
  const loading = nearby.resolving || (businessesList?.loading && !stores.length && !nothingToAsk)
  const total = paginationProps?.totalItems ?? open.length + closed.length
  const near = open.length + closed.length
  const failed = !!businessesList?.error && !nothingToAsk
  // Few stores near the visitor, none chosen by a type : the page shows the site's face and, under the
  // stores that do reach the visitor, the rest of the project's stores. With a type chosen or many stores it is as ever.
  const sparse = !loading && !failed && near < FEW_STORES && businessTypeSelected == null
  const showTypes = !franchise && !!nearby.location && !nearby.resolving && !sparse
  // the second question: the project's default point, unless it is the point already asked (nothing new to find)
  const outsidePoint = searchPoint(null, configs)
  const sameAsked = !!outsidePoint && nearby.location?.lat === outsidePoint.lat && nearby.location?.lng === outsidePoint.lng
  const askOutside = sparse && !isCustomerMode && !!outsidePoint && !sameAsked

  const hrefOf = (business) => businessUrlTemplate.replace(':business_slug', business.slug)
  // The home entry is marked as one that stays (`home` state) BEFORE the sheet opens, for a store touched first and for
  // the field alike. Saving the address would otherwise send `/` to the listing (App.js) while the store is being
  // opened, or take away the home the customer chose to stay on (design `nearby` stays and shows the exact address).
  const openAddress = (store = null) => {
    if (!keepsHome(location)) history.replace({ pathname: location.pathname, search: location.search, hash: location.hash, state: { ...location.state, ...HOME_STATE } })
    setSheet({ open: true, store })
  }
  const closeAddress = () => setSheet({ open: false, store: null })

  // Touching a store without an exact address asks for it first and then enters the store it was
  const handleOpenStore = (business) => {
    if (needsAddress) openAddress(business)
    else goToStore(events, businessUrlTemplate, business)
  }

  // The address form reports the address BEFORE the order has it (it saves it into the order right after). The store
  // is entered once the order holds the address, so its page does not open without it; if that never shows (a slow
  // answer), it is entered after ADDRESS_WAIT_MS all the same.
  const [pendingStore, setPendingStore] = useState(null)
  const handleAddressSelected = () => {
    const store = sheet.store
    closeAddress()
    if (store) setPendingStore(store)
  }
  useEffect(() => {
    if (!pendingStore) return undefined
    const enter = () => {
      setPendingStore(null)
      goToStore(events, businessUrlTemplate, pendingStore)
    }
    if (nearby.hasAddress) {
      enter()
      return undefined
    }
    const timer = setTimeout(enter, ADDRESS_WAIT_MS)
    return () => clearTimeout(timer)
  }, [pendingStore, nearby.hasAddress])

  const handleSeeAll = () => {
    history.push(`/search${resolveSearchQuery('', orderState?.options?.address?.location, nearby.location)}`)
  }

  // A store outside the area opens a window with the two ways on: check an address (it is entered once the order holds
  // it) or look at its menu first. The store's page opens with no address: the menu is read and an address is asked for
  // when something is added (BusinessProductsListing, `require_order_address`), so nothing is closed to the visitor.
  const handleOpenOutside = (business) => setOutside({ open: true, store: business })
  const closeOutside = () => setOutside((value) => ({ ...value, open: false }))
  const handleOutsideAddress = () => {
    closeOutside()
    openAddress(outside.store)
  }
  const handleOutsideMenu = () => {
    closeOutside()
    goToStore(events, businessUrlTemplate, outside.store)
  }

  // the types the site allows and the web supports (the seat delivery is not); a reservation is booked at a store, not listed by store
  const allowedTypes = orderTypesAllowedFromConfigs(configs)
  const pickupType = allowedTypes.find((value) => !isDeliveryOrderType(value) && value !== ORDER_TYPES.RESERVATION)
  const handleTryPickup = () => {
    if (pickupType) changeType(pickupType)
  }
  const canTryPickup = delivery && !!pickupType
  const deliveryType = allowedTypes.find(isDeliveryOrderType)
  const canBackToDelivery = !delivery && !!deliveryType
  const handleBackToDelivery = () => { if (deliveryType) changeType(deliveryType) }

  const title = !delivery
    ? t('HOME_NEARBY_TITLE_PICKUP', 'Pick up near you')
    : street
      ? withValue(t('HOME_NEARBY_TITLE_PLACE', 'Stores near _PLACE_'), '_PLACE_', street)
      : nearby.city && nearby.source === 'approximate'
        ? withValue(t('HOME_NEARBY_TITLE_PLACE', 'Stores near _PLACE_'), '_PLACE_', nearby.city)
        : t('HOME_NEARBY_TITLE', 'Stores near you')

  const approx = !nearby.hasAddress
  // the times and fees are the area's whenever there is no address: the note says so wherever «approx.» is shown
  const showApproxNote = approx && (!!nearby.location || stores.length > 0)

  const rowProps = { approx, delivery, hrefOf, onOpen: handleOpenStore }
  const renderStores = () => {
    const shown = open.slice(0, limit)
    return (
      <>
        <ListHead>
          <h2>{t('HOME_NEARBY_OPEN_NOW', 'Open now')}</h2>
          {open.length > 0 && <span className='count'>{open.length}</span>}
        </ListHead>
        {shown.length > 0
          ? <StoreRows stores={shown} {...rowProps} />
          : <p>{t('HOME_NEARBY_NONE_OPEN', 'No store is open right now.')}</p>}
        {closed.length > 0 && (
          <ClosedGroup>
            <Button
              appearance='ghost'
              color='neutral'
              fullWidth
              align='start'
              aria-expanded={closedOpen}
              onClick={() => setClosedOpen((value) => !value)}
              iconEnd={<Icon name={closedOpen ? 'caretUpFill' : 'chevronDown'} aria-hidden='true' />}
            >
              {withValue(t('HOME_NEARBY_CLOSED_NOW', 'Closed now (_COUNT_)'), '_COUNT_', closed.length)}
            </Button>
            {closedOpen && <StoreRows stores={closed.slice(0, limit)} {...rowProps} />}
          </ClosedGroup>
        )}
        <SeeAll>
          <Button appearance='outline' color='neutral' size='lg' onClick={handleSeeAll} data-doc-control='website-home-see-all'>
            {total > 1
              ? withValue(t('HOME_NEARBY_SEE_ALL', 'See all _COUNT_ stores'), '_COUNT_', total)
              : t('HOME_NEARBY_SEE_ALL_STORES', 'See all stores')}
          </Button>
        </SeeAll>
      </>
    )
  }

  // The way out of an empty list is the other order type (when the site has one) and an address. A pickup order
  // is not told to try pickup: its copy is its own and the other exit is back to delivery.
  const otherExit = canTryPickup
    ? { label: t('HOME_NEARBY_TRY_PICKUP', 'See pickup stores'), onClick: handleTryPickup }
    : !delivery && !nothingToAsk && canBackToDelivery
        ? { label: t('HOME_NEARBY_BACK_TO_DELIVERY', 'Back to delivery'), onClick: handleBackToDelivery }
        : null
  const pickupNone = !delivery && !nothingToAsk
  // where the visitor was put, when it was by the connection (and the words for it): the notice says it may be wrong
  const guessed = nearby.source === 'approximate' && !!nearby.city
  const placeName = street || (guessed ? nearby.city : '')
  const emptyTitle = pickupNone ? t('HOME_NEARBY_EMPTY_PICKUP_TITLE', 'No pickup stores near you either') : t('HOME_NEARBY_EMPTY_TITLE', 'No stores in your area yet')
  // Never promises a way the site does not have: pickup is named only when the site offers it
  const emptyBody = nothingToAsk
    ? t('HOME_NEARBY_EMPTY_NO_LOCATION', 'Enter your address to see the stores that serve you.')
    : guessed
      ? withValue(t('HOME_NEARBY_OUTSIDE_BODY_APPROX', 'We placed you near _PLACE_ from your internet connection. Enter your address to check yours.'), '_PLACE_', [nearby.city, nearby.region].filter(Boolean).join(', '))
      : pickupNone
        ? (canBackToDelivery ? t('HOME_NEARBY_EMPTY_PICKUP_BODY', 'Try delivery, or enter an address to check another area.') : t('HOME_NEARBY_EMPTY_BODY_ADDRESS', 'Enter an address to check another area.'))
        : (canTryPickup ? t('HOME_NEARBY_EMPTY_BODY', 'Try pickup, or enter an address to check another area.') : t('HOME_NEARBY_EMPTY_BODY_ADDRESS', 'Enter an address to check another area.'))

  let content
  if (loading) {
    content = <ListSkeleton count={limit} framed />
  } else if (sparse) {
    const noticeId = `${noteId}-notice`
    content = (
      <>
        {near > 0
          ? renderStores()
          : (
            <Callout aria-labelledby={noticeId} data-doc-section='website-home-nearby-notice'>
              <span className='ill' aria-hidden='true'><Icon name='mapMarker' /></span>
              <div className='text'>
                <h2 id={noticeId}>
                  {placeName
                    ? withValue(delivery ? t('HOME_NEARBY_OUTSIDE_TITLE', 'No stores deliver near _PLACE_ yet') : t('HOME_NEARBY_OUTSIDE_TITLE_PICKUP', 'No pickup stores near _PLACE_ either'), '_PLACE_', placeName)
                    : emptyTitle}
                </h2>
                <p>{emptyBody}</p>
              </div>
              <div className='acts'>
                <Button onClick={() => openAddress()}>{t('HOME_NEARBY_ENTER_ADDRESS', 'Enter your address')}</Button>
                {otherExit && <Button appearance='outline' color='neutral' onClick={otherExit.onClick}>{otherExit.label}</Button>}
              </div>
            </Callout>
            )}
        {askOutside && (
          <BusinessListController
            {...listProps(theme, isCustomerMode)}
            UIComponent={OutsideList}
            customLocation={outsidePoint}
            render={(state) => (
              <OutsideCatalog
                state={state}
                nearIds={new Set(stores.map((business) => business?.id))}
                none={near === 0}
                name={ownSiteName({ theme, site })}
                {...rowProps}
                approx={false}
                onOpen={handleOpenOutside}
              />
            )}
          />
        )}
      </>
    )
  } else if (near > 0) {
    content = renderStores()
  } else if (failed) {
    content = (
      <State
        role='alert'
        icon='wifiOff'
        title={t('HOME_NEARBY_ERROR_TITLE', 'We couldn’t load the stores')}
        body={t('HOME_NEARBY_ERROR_BODY', 'Check your connection and try again.')}
      >
        <Button onClick={() => getBusinesses(true)}>{t('HOME_NEARBY_RETRY', 'Try again')}</Button>
      </State>
    )
  } else {
    // (a type is chosen and no store has it)
    content = (
      <State icon='store' title={emptyTitle} body={emptyBody}>
        {otherExit && <Button onClick={otherExit.onClick}>{otherExit.label}</Button>}
        <Button appearance={otherExit ? 'outline' : 'solid'} color={otherExit ? 'neutral' : 'primary'} onClick={() => openAddress()}>
          {t('HOME_NEARBY_ENTER_ADDRESS', 'Enter your address')}
        </Button>
      </State>
    )
  }

  return (
    <NearbyRoot data-doc-section='website-home-nearby'>
      <Band aria-label={t('HOME_NEARBY_BAND', 'Address and order type')}>
        <BandInner>
          <BandTitle>{title}</BandTitle>
          <AddressField className='address'>
            <Button
              appearance='input-trigger'
              size='lg'
              fullWidth
              data-doc-control='website-location-open'
              aria-haspopup='dialog'
              aria-describedby={showApproxNote ? noteId : undefined}
              onClick={() => openAddress()}
            >
              <Icon name='mapMarker' aria-hidden='true' />
              <span className='field-text'>
                <span className='field-label'>{delivery ? t('HOME_NEARBY_DELIVER_TO', 'Deliver to') : t('HOME_NEARBY_PICKUP_NEAR', 'Pickup near')}</span>
                <span className={`field-value${address ? '' : ' placeholder'}`}>{address || t('HOME_NEARBY_ADDRESS_PLACEHOLDER', 'Enter your exact address')}</span>
              </span>
              {address
                ? <span className='field-action'>{t('HOME_NEARBY_CHANGE', 'Change')}</span>
                : <Icon name='search' aria-hidden='true' />}
            </Button>
          </AddressField>
          <OrderRow className='order-row'>
            <AddressOrderType />
          </OrderRow>
          {showApproxNote && (
            <Note id={noteId} className='note'>
              <Icon name='mapMarker' aria-hidden='true' />
              <span>{t('HOME_NEARBY_APPROX_NOTE', 'Approximate location. Enter your address to see exact times and delivery fees.')}</span>
            </Note>
          )}
          {!auth && phone && isVisible('login_account') && (
            <Account className='account'>
              <span>{t('HOME_NEARBY_HAVE_ACCOUNT', 'Already have an account?')}</span>
              <Button appearance='link' onClick={() => { if (!openAuth('login')) setAuthOpen(true) }}>{t('HOME_NEARBY_LOG_IN', 'Log in')}</Button>
            </Account>
          )}
        </BandInner>
      </Band>

      <Body>
        {sparse && <BrandStrip />}
        <Layout $single={!showTypes}>
          {/* always mounted once there is a place: it keeps the chosen type while the list reloads. A column beside the
              list from 1024 px, the row of pills above it under that. A franchise's site shows none (the types
              controller does not take a franchise), and leaves no empty column. */}
          {showTypes && (
            <TypesCol>
              {wide
                ? <NearbyTypes handleChangeBusinessType={handleChangeBusinessType} availableLocation={nearby.location} />
                : (
                  <TypesRow>
                    <BusinessTypes handleChangeBusinessType={handleChangeBusinessType} availableLocation={nearby.location} />
                  </TypesRow>
                  )}
            </TypesCol>
          )}
          <div className='list-col'>
            {auth && <HomeReorder UIComponent={ReorderUI} />}
            {content}
          </div>
        </Layout>
      </Body>

      <LazyAddressSheet open={sheet.open} onClose={closeAddress} onSelected={handleAddressSelected} />
      <LazyDialog open={outside.open} onClose={closeOutside} title={outside.store?.name} size='sm' phone='sheet'>
        <OutsideBody>
          <p>{t('HOME_NEARBY_OUTSIDE_SHEET_BODY', 'This store is outside your area. Enter your address to check whether it reaches you, or look at its menu first.')}</p>
          <div className='acts'>
            <Button size='lg' fullWidth onClick={handleOutsideAddress}>{t('HOME_NEARBY_ENTER_ADDRESS', 'Enter your address')}</Button>
            <Button size='lg' fullWidth appearance='outline' color='neutral' onClick={handleOutsideMenu}>{t('HOME_NEARBY_SEE_MENU', 'See the menu')}</Button>
          </div>
        </OutsideBody>
      </LazyDialog>
      {authOpen && (
        <Suspense fallback={null}>
          <AuthDialog open onClose={() => setAuthOpen(false)} notificationState={notificationState} />
        </Suspense>
      )}
    </NearbyRoot>
  )
}

/**
 * The home's `nearby` design (`components.home_hero.base.template`, implementation notes): the band with the address and the
 * order type and, under it, the stores near the visitor (BusinessList of the components library, asked for the
 * order's address or, without one, for the place `useNearbyLocation` finds), their types filter and the way to the
 * whole list. Props: `urlLocation` (the page's `?lat=&lng=`), `notificationState`, `isCustomerMode`.
 * Asked as the listing (`/search`) asks: a franchise's site lists the franchise's stores (`franchiseSlug`), and the
 * customer mode of the dashboard reads the list as a dashboard (`asDashboard`, `isCustomerMode`).
 */
export const HomeNearby = (props) => {
  const { urlLocation, isCustomerMode } = props
  const theme = useTheme()
  const nearby = useNearbyLocation(urlLocation)
  return (
    <BusinessListController
      {...props}
      UIComponent={HomeNearbyUI}
      nearby={nearby}
      {...listProps(theme, isCustomerMode)}
      customLocation={nearby.customLocation || undefined}
    />
  )
}

export default HomeNearby
