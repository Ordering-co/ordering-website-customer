import React, { useState, useEffect, useRef } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '../../../../config'
import { themeHidden, themeVisible } from '~/utils/themeVisibility'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import {
  Header as HeaderContainer,
  InnerHeader,
  LogoHeader,
  LogoHeaderName,
  HeaderStoreSlot,
  LeftHeader,
  CheckoutHomeExit,
  RightHeader,
  Menu,
  CustomerInfo,
  UserEdit,
  AddressMenu,
  MomentMenu,
  FarAwayMessage,
  AddressWrapper,
  Divider,
  AddressFormWrapper,
  LanguageSelectorWrapper,
  LeftSide,
  AddressOrderTypeContainer,
  HEADER_HEIGHT_VAR
} from './styles'
import { headerScrollBehavior, useHeaderScroll, HEADER_SCROLL_FIXED } from './scrollBehavior'
import { useDockOut } from './orderContextDock'
import { OrderContextChip } from './OrderContextChip'
import { HEADER_LOGO_ATTRIBUTE, HEADER_LOGO_TEXT_ATTRIBUTE, HEADER_STORE_SLOT_ATTRIBUTE } from './behindHeader'
import { HeaderMapButton } from './HeaderMapButton'
import AddressMapDialog from './address-map-dialog'

import { useSession } from '~components/contexts/SessionContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useFranchiseCart } from '~/contexts/FranchiseCartContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useEvent } from '~components/contexts/EventContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useCustomer } from '~components/contexts/CustomerContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { useBusiness } from '~components/contexts/BusinessContext'
import { useSite } from '~components/contexts/SiteContext'
import loadable from '@loadable/component'
import { LanguageSelector } from '~ui/src/components/LanguageSelector'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { useOnlineStatus } from '~ui/hooks/useOnlineStatus'
import { getDistance, getCateringValues } from '~ui/utils'
import { Confirm } from '~ui/src/components/Confirm'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { HeaderOption } from '~ui/src/components/HeaderOption'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { OrderContextCapsule } from '~ui/src/components/AddressOrderType/styles'
import { orderContextInHeader, orderContextVisible } from './orderContextPlacement'
import { entityLogoPlateProps, surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { themeSurfaceLogo, surfaceEntityLogo, headerBrand, readStoredBrandLogo, writeStoredBrandLogo } from '~/utils/siteBranding'
import { ownSiteName } from '~/utils/resolvePwaBranding'
import { franchiseSlug, singleStoreSlug } from '~/utils/siteSettings'
import { storeSelectorPath } from '~/utils/franchiseStore'
import { franchiseChipLabel, useChosenStore } from './franchiseChip'
import { showsCustomerAddress, singleStoreCarts } from '~/utils/singleStore'
import { isPreorderAvailable } from '~/utils/preorder'
import { BUNDLED_IMAGES } from '~/utils/bundledImages'
import { cartItemsCount } from '~/utils/cartItemsCount'
import { focusStoreCartAside, storeCartInPage } from '~/utils/storeCartInPage'
import { scrollBehavior as motionScrollBehavior } from '~/utils/themeMotion'
import { INVITE_AND_EARN_PATH, inviteLoginHandoff } from '~/utils/inviteLoginReturn'
import { authPageLocation, useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'

import { HeaderIcon } from '~ui/src/components/Icon/headerGlyphs'
import { OrderIcon } from '~ui/src/components/AddressOrderType/OrderIcon'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { slotButtonOptions } from '~/utils/themeGroups'
import { REFERRAL_MODAL_EVENT, requestSignupReferralInput } from '~ui/src/components/ReferralDiscovery/referralSignals'
import { lazyRetry } from '../../../../components/LazyRetry'

// What login and signup look like without a slot (header.slots.login / .signup):
// the neutral ghost and the primary solid md buttons they always were
const LOGIN_LOOK = { color: 'neutral', appearance: 'ghost', size: 'md' }
const SIGNUP_LOOK = { color: 'primary', appearance: 'solid', size: 'md' }

// Popover/modal contents open on interaction — lazy so their vendor trees
// (swiper via Cart/ProductForm, maps + phone metadata via AddressForm,
// firebase via LoginForm, datepickers via MomentContent/BusinessPreorder)
// stay out of the entry chunk.
const CartPopover = loadable(() => lazyRetry(() => import('~ui/src/components/CartPopover')).then((m) => m.CartPopover))
const CartContent = loadable(() => lazyRetry(() => import('~ui/src/components/CartContent')).then((m) => m.CartContent))
// a failed download (offline) is retried on click, not an unhandled rejection
const preloadCart = () => { CartContent.preload()?.catch?.(() => {}) }
const MomentContent = loadable(() => lazyRetry(() => import('~ui/src/components/MomentContent')).then((m) => m.MomentContent))
const AddressList = loadable(() => lazyRetry(() => import('~ui/src/components/AddressList')).then((m) => m.AddressList))
const AddressForm = loadable(() => lazyRetry(() => import('~ui/src/components/AddressForm')).then((m) => m.AddressForm))
const SidebarMenu = loadable(() => lazyRetry(() => import('~ui/src/components/SidebarMenu')).then((m) => m.SidebarMenu))
const UserDetails = loadable(() => lazyRetry(() => import('~ui/src/components/UserDetails')).then((m) => m.UserDetails))
const LoginForm = loadable(() => lazyRetry(() => import('~ui/src/components/LoginForm')).then((m) => m.LoginForm))
const SignUpForm = loadable(() => lazyRetry(() => import('~ui/src/components/SignUpForm')).then((m) => m.SignUpForm))
const ForgotPasswordForm = loadable(() => lazyRetry(() => import('~ui/src/components/ForgotPasswordForm')).then((m) => m.ForgotPasswordForm))
const BusinessPreorder = loadable(() => lazyRetry(() => import('~ui/src/components/BusinessPreorder')).then((m) => m.BusinessPreorder))
const ReferralProgramModal = loadable(() => lazyRetry(() => import('~ui/src/components/ReferralDiscovery/ReferralProgramModal')).then((m) => m.ReferralProgramModal))
const ReferralGiftButton = loadable(() => lazyRetry(() => import('~ui/src/components/ReferralDiscovery/ReferralGiftButton')).then((m) => m.ReferralGiftButton))

export const Header = (props) => {
  // its height (border box) on the root as HEADER_HEIGHT_VAR, while mounted
  const headerRef = useRef(null)
  useEffect(() => {
    const node = headerRef.current
    const root = document.documentElement
    if (!node || typeof ResizeObserver === 'undefined') return
    const update = () => root.style.setProperty(HEADER_HEIGHT_VAR, `${node.offsetHeight}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      observer.disconnect()
      root.style.removeProperty(HEADER_HEIGHT_VAR)
    }
  }, [])
  const scrollBehavior = headerScrollBehavior(useTheme())
  useHeaderScroll(headerRef, scrollBehavior)
  // the bar docked under the header is out of view (behind it)
  const dockOut = useDockOut()
  const {
    location,
    isHome,
    isHideSignup,
    isCustomerMode,
    businessSlug,
    notificationState,
    singleBusinessConfig,
    logoHomeTarget,
    isTrackingOnly
  } = props

  const isSingleBusiness = !!singleBusinessConfig?.isActive
  const { pathname, state: routeState, key: routeKey } = useLocation()
  const history = useHistory()
  const inviteLoginAsked = useRef(null)
  const [events] = useEvent()
  const [{ parseDate, timeFormat, preorderDateFormat, getMaxPreorderDays }] = useUtils()
  const [, t] = useLanguage()
  const [{ auth, user }, { login }] = useSession()
  const [orderState, { refreshOrderOptions }] = useOrder()
  const [openPopover, setOpenPopover] = useState({})
  const [referralModalOpen, setReferralModalOpen] = useState(false)
  const theme = useTheme()
  const { usesPage, openAuth } = useAuthEntry()
  // the site's own single store (not the config's): the logo goes to it
  const themeBusinessSlug = singleStoreSlug(theme)
  const isFranchise = !!franchiseSlug(theme, settings)
  const [configState] = useConfig()
  const maxPreorderDays = getMaxPreorderDays(orderState.options?.type)
  const isPreorderDisabled = maxPreorderDays === -1 || maxPreorderDays === 0
  const [customerState, { deleteUserCustomer }] = useCustomer()
  const [{ business }] = useBusiness()
  const [{ site }] = useSite()
  const updatedBusinessSlug = singleStoreSlug(theme, settings)
  const hideMapIcon = !!updatedBusinessSlug
  // kept current for the events effect below (mounted once, [] deps): its
  // handlers would otherwise close over the slug of the render they were
  // registered on (e.g. null, off the defaults theme, before the site's own
  // loads) and never see it change
  const updatedBusinessSlugRef = useRef(updatedBusinessSlug)
  updatedBusinessSlugRef.current = updatedBusinessSlug
  const [liveStoreLogo, setLiveStoreLogo] = useState(null)
  const clearCustomer = useRef(null)
  const [modalIsOpen, setModalIsOpen] = useState(false)
  const [customerModalOpen, setCustomerModalOpen] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [modalSelected, setModalSelected] = useState(null)
  // the moment picker is saving: its dialog stays open until it ends
  const [momentBusy, setMomentBusy] = useState(false)
  const mapOpenerRef = useRef(null)
  const [modalPageToShow, setModalPageToShow] = useState(null)
  const [preorderBusiness, setPreorderBusiness] = useState(null)
  const [isAddressFormOpen, setIsAddressFormOpen] = useState(false)
  const [isOpenUserData, setIsOpenUserData] = useState(false)
  const [confirm, setConfirm] = useState({ open: false, content: null, handleOnAccept: null })
  const [isFarAway, setIsFarAway] = useState(false)
  const [activeCartUuid, setActiveCartUuid] = useState(null)

  const isMulticheckoutPage = window.location.pathname?.includes('/multi-checkout')

  const cartsWithProducts = (orderState?.carts && Object.values(orderState?.carts).filter(cart => (cart.products && cart.products?.length > 0) || cart?.reservation)) || null
  const carts = businessSlug
    ? cartsWithProducts.filter((cart) => cart?.business?.slug === businessSlug || businessSlug === cart?.business_id)
    : cartsWithProducts

  const windowSize = useWindowSize()
  const onlineStatus = useOnlineStatus()

  const userCustomer = JSON.parse(window.localStorage.getItem('user-customer'))

  // the same rule as the order context bar and the preorder page
  const isPreOrderSetting = isPreorderAvailable({ configs: configState?.configs, orderType: orderState?.options?.type })
  // The header's parts the theme hides (visibility.header.*). The order
  // options (type, moment, address) follow visibility.order_context.*; the
  // customer of the customer mode always shows.
  const isHideLanguages = themeHidden(theme, 'header.language_selector')
  const isHideCart = themeHidden(theme, 'header.cart')
  const showMenuToggle = themeVisible(theme, 'header.menu_toggle')
  const showLogo = themeVisible(theme, 'header.logo')
  const showMap = themeVisible(theme, 'header.map')
  const showLogin = themeVisible(theme, 'header.login')
  const showSignup = themeVisible(theme, 'header.signup')
  const isFarAwayVisible = themeVisible(theme, 'header.far_away')
  const showFarAway = isFarAwayVisible && isFarAway
  const cateringTypeString = orderState?.options?.type === 7
    ? 'catering_delivery'
    : orderState?.options?.type === 8
      ? 'catering_pickup'
      : null

  const cateringValues = getCateringValues(cateringTypeString, pathname.includes('store') && Object?.keys(business || {})?.length > 0 ? business?.configs : configState?.configs)

  const hasSavedAddressContext = Boolean(
    orderState?.options?.address || orderState?.options?.address_id
  )

  // The home carries its own address and order type (every design of `components.home_hero.base.template`), so the
  // header's capsule is not repeated there, with or without an address
  const hideHomeOrderContext = isHome

  const handleSuccessSignup = (user) => {
    closeAuthModal()
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const handleClickUserCustomer = (e) => {
    const isActionsClick = clearCustomer.current?.contains(e?.target)
    if (isActionsClick) {
      setConfirm({
        open: true,
        content: t('QUESTION_CLEAR_CUSTOMER', 'Are you sure that you want to clear the customer?'),
        handleOnAccept: () => {
          deleteUserCustomer(true)
          refreshOrderOptions()
          handleGoToPage({ page: 'home' })
          setConfirm({ ...confirm, open: false })
        }
      })
      return
    }
    setCustomerModalOpen(true)
  }

  const { requestCart } = useFranchiseCart()
  const cartGate = useRef(requestCart)
  cartGate.current = requestCart

  const openModal = (opt) => {
    if (opt === 'cart' && cartGate.current()) return
    setModalSelected(opt)
    setModalIsOpen(true)
  }

  const openMap = (event) => {
    mapOpenerRef.current = event.currentTarget
    openModal('address-map')
  }

  const mapFinalFocus = () => {
    if (mapOpenerRef.current?.isConnected) return mapOpenerRef.current
    return headerRef.current?.querySelector('[data-header-map-trigger]') ?? headerRef.current
  }

  // where the store page (direct menu) has the cart panel beside the menu, the cart icon takes the person
  // to it instead of opening the drawer. True when it did; otherwise the icon behaves as ever.
  const goToStoreCartAside = () => storeCartInPage() === 'aside' && focusStoreCartAside(motionScrollBehavior(theme))

  const handleTogglePopover = (type) => {
    setOpenPopover({
      ...openPopover,
      [type]: !openPopover[type]
    })
  }

  const handleClosePopover = (type) => {
    setOpenPopover({
      ...openPopover,
      [type]: false
    })
  }

  const handleGoToPage = (data) => {
    events.emit('go_to_page', data)
    if (isCustomerMode && pathname.includes('/orders')) {
      deleteUserCustomer(true)
      refreshOrderOptions()
    }
  }

  const handleCustomModalClick = (e, { page }) => {
    e.preventDefault()
    setModalPageToShow(page)
  }

  const closeAuthModal = () => {
    setAuthLoading(false)
    setAuthModalOpen(false)
    setModalPageToShow(null)
  }

  const handleSuccessLogin = (user) => {
    if (user) {
      closeAuthModal()
    }
  }

  const handleOpenLoginSignUp = (index) => {
    if (isCustomerMode) {
      events.emit('go_to_page', { page: 'home' })
    } else {
      // the access page when the theme uses it; else the window
      if (openAuth(index)) return
      setModalPageToShow(index)
      setAuthModalOpen(true)
    }
  }

  // QA 8.9: a guest sent home from /profile/invite carries openLoginReturn.
  // Open login once per history entry (closing it does not reopen). After auth,
  // replace to Invite and earn once. Already on that page — a signed-in user
  // included — is `stay`: this effect does not send them away.
  useEffect(() => {
    const handoff = inviteLoginHandoff({ state: routeState, auth, pathname })
    if (handoff === 'stay' || handoff === 'none') return
    if (handoff === 'return') {
      history.replace(INVITE_AND_EARN_PATH)
      return
    }
    if (inviteLoginAsked.current === routeKey) return
    inviteLoginAsked.current = routeKey
    // the access page returns to the invite page; replace, so Back does not land on the handoff again
    if (usesPage) {
      history.replace(authPageLocation({ volver: INVITE_AND_EARN_PATH }))
      return
    }
    setModalPageToShow('login')
    setAuthModalOpen(true)
  }, [auth, pathname, routeState, routeKey, history, usesPage])

  // the window's other forms are lazy chunks: fetched while the first one is on screen, so the move to sign up or
  // password recovery does not wait for the network (and keeps what was typed, authDraft.js)
  useEffect(() => {
    if (!authModalOpen) return
    SignUpForm.preload?.()
    ForgotPasswordForm.preload?.()
  }, [authModalOpen])

  useEffect(() => {
    const open = () => setReferralModalOpen(true)
    window.addEventListener(REFERRAL_MODAL_EVENT, open)
    return () => window.removeEventListener(REFERRAL_MODAL_EVENT, open)
  }, [])

  const openReferralFromHeader = () => setReferralModalOpen(true)

  const handleClosePreorder = () => {
    setPreorderBusiness(null)
  }

  const handleBusinessClick = (business) => {
    events.emit('go_to_page', { page: 'business', params: { store: business.slug } })
  }

  const handleLogoClick = () => {
    if (isTrackingOnly) {
      handleGoToPage({ page: 'home' })
      return
    }
    if (isFranchise) {
      window.localStorage.setItem('change_store_redirect', 'true')
      window.localStorage.removeItem('single_business')
      // the franchise's home: the store selector (Online Ordering Only's menu route, a Full Website's '/'), which confirms the store; never the listing
      history.push('/')
      return
    }
    if (themeBusinessSlug) {
      handleGoToPage({ page: 'business', params: { business_slug: themeBusinessSlug } })
      return
    }
    handleGoToPage(logoHomeTarget || { page: 'home' })
  }

  useEffect(() => {
    const handleProductAdded = (product, cart) => {
      setActiveCartUuid(cart?.uuid)
    }
    const handleProductUpdated = (product, cart) => {
      setActiveCartUuid(cart?.uuid)
    }
    const handleCartPopoverClosed = () => {
      setActiveCartUuid(null)
    }
    const handleRequireOrderAddress = (payload) => {
      // the emitters send the order type; this effect's orderState would be stale
      if (!showsCustomerAddress(payload?.orderType)) return
      openModal('address')
    }
    // The cart of the business's fixed header (BusinessStickyHeader): the
    // popover on wide screens, the cart modal on narrow ones (as the header's)
    const handleHeaderCartOpen = () => {
      if (cartGate.current()) return
      if (goToStoreCartAside()) return
      if (window.innerWidth > 768) {
        setOpenPopover(popover => ({ ...popover, cart: true }))
        return
      }
      openModal('cart')
    }
    // Single Restaurant , from BusinessBasicInformation (a
    // different tree): the store's own logo, live off the business it has
    // loaded — cached for pages (orders, profile) that have neither it nor a
    // cart of the store to read it from.
    const handleStoreLogo = (logo) => {
      setLiveStoreLogo(logo || null)
      writeStoredBrandLogo(updatedBusinessSlugRef.current, logo || null)
    }
    events.on('cart_product_added', handleProductAdded)
    events.on('cart_product_updated', handleProductUpdated)
    events.on('cart_popover_closed', handleCartPopoverClosed)
    events.on('require_order_address', handleRequireOrderAddress)
    events.on('header_cart_open', handleHeaderCartOpen)
    events.on('single_store_logo', handleStoreLogo)
    return () => {
      events.off('cart_product_added', handleProductAdded)
      events.off('cart_product_updated', handleProductUpdated)
      events.off('cart_popover_closed', handleCartPopoverClosed)
      events.off('require_order_address', handleRequireOrderAddress)
      events.off('header_cart_open', handleHeaderCartOpen)
      events.off('single_store_logo', handleStoreLogo)
    }
  }, [])

  const handleCloseCartModal = () => {
    setActiveCartUuid(null)
    setModalIsOpen(false)
  }

  useEffect(() => {
    if (isCustomerMode) {
      setCustomerModalOpen(false)
    }
  }, [customerState?.user?.address])

  useEffect(() => {
    // hidden by the theme, or an order without the customer's address (pickup…):
    // no position asked for it, so the browser shows no location prompt
    if (!isFarAwayVisible || !showsCustomerAddress(orderState?.options?.type) || !(pathname.includes('/search') || pathname.includes('/checkout'))) {
      setIsFarAway(false)
      return
    }
    navigator.geolocation.getCurrentPosition((pos) => {
      const crd = pos.coords
      const distance = getDistance(crd.latitude, crd.longitude, orderState?.options?.address?.location?.lat, orderState?.options?.address?.location?.lng)
      if (distance > 20) setIsFarAway(true)
      else setIsFarAway(false)
    }, (err) => {
      console.warn(`ERROR(${err.code}): ${err.message}`)
    }, {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0
    })
  }, [orderState?.options?.address?.location, orderState?.options?.type, pathname, isFarAwayVisible])

  const isMobileLogo = windowSize.width <= 768
  // the order context's controls this row has (the rest are in the bar the
  // page docks under the header)
  const inHeaderWidth = orderContextInHeader(windowSize.width)
  // the theme's visibility.order_context.*, the address also needing the
  // order type (implementation notes, showsCustomerAddress)
  const orderContextShown = orderContextVisible(theme, orderState?.options?.type)
  const inHeader = {
    // no allowed types yet (the configuration loading): no type piece, so no
    // empty capsule
    type: inHeaderWidth.type && orderContextShown.type && !!configState?.configs?.order_types_allowed?.value,
    moment: inHeaderWidth.moment && orderContextShown.moment,
    address: inHeaderWidth.address && orderContextShown.address
  }
  // With a fixed header , once the bar docked under it has left
  // the view the row has a chip with its summary: the address, or the moment
  // when the theme hides the address (visibility.order_context.*); none
  // without either, as the bar
  const momentShown = orderContextShown.moment && isPreOrderSetting
  // A franchise's site : the chip is the chosen store, always there (a visitor changes it from anywhere)
  const franchise = franchiseSlug(theme, settings)
  const chosenStore = useChosenStore(franchise)
  const franchiseLabel = franchise
    ? (chosenStore && franchiseChipLabel(t, chosenStore, orderState?.options?.type)) || t('ORDER_CHIP_CHOOSE_LOCATION', 'Choose your location')
    : null
  // Without a store, when the selector is on the page the chip brings it into view (the same path pushed again would
  // reload nothing); on any other page (`/home`, a kiosk) and to change a chosen store, it goes to the selector
  const openSelector = () => {
    const selector = !chosenStore && document.querySelector('[data-doc-section="store-selector-root"]')
    if (selector) selector.scrollIntoView({ block: 'start' })
    else history.push(storeSelectorPath(theme, settings))
  }
  const chipLabel = franchiseLabel || (orderContextShown.address
    ? orderState.options?.address?.address || t('WHAT_IS_YOUR_ADDRESS', 'What\'s your address?')
    : momentShown
      ? orderState.options?.moment
        ? parseDate(orderState.options.moment, { outputFormat: `${preorderDateFormat} ${timeFormat}` })
        : t('ASAP_ABBREVIATION', 'ASAP')
      : null)
  // The chip stays mounted (with its last label) while its sheet is open,
  // whatever else changes: unmounting it would drop the sheet and the focus
  const [chipBusy, setChipBusy] = useState(false)
  const lastChipLabel = useRef(null)
  if (chipLabel) lastChipLabel.current = chipLabel
  const showChip = chipBusy || (!!chipLabel && onlineStatus && !isCustomerMode && (!hideHomeOrderContext || isFranchise) && (!!franchise || (scrollBehavior === HEADER_SCROLL_FIXED && dockOut)))
  const logotype = themeSurfaceLogo(theme, 'logotype')
  const isotype = themeSurfaceLogo(theme, 'isotype', {
    fallback: isMobileLogo ? BUNDLED_IMAGES.logos.isotypeInvert : BUNDLED_IMAGES.logos.isotype
  })
  const logotypeSrc = logotype.src
  const isotypeSrc = isotype.src
  // Single Restaurant : which brand the header shows — its own
  // logo image, else the single store's own logo (live, off the event from
  // its page > its cart > the last one persisted for this store), else the
  // site's own name as text; with none of those, no LogoHeader at all (the
  // menu sits next to the order context, no empty box). `singleStore` false
  // (Marketplace, no singleStoreSlug) keeps this exactly as before: its own
  // logo or name, the store logo never considered.
  const singleStore = !!updatedBusinessSlug
  // the store's `{ logo, logo_dark }`: its logo for the header's own surface, whatever the theme's mode
  const cartStoreLogo = singleStore
    ? singleStoreCarts(Object.values(orderState?.carts || {}), updatedBusinessSlug).find(cart => cart?.business?.logo || cart?.business?.logo_dark)?.business || null
    : null
  const storeLogo = singleStore ? (liveStoreLogo || cartStoreLogo || readStoredBrandLogo(updatedBusinessSlug)) : null
  const ownName = ownSiteName({ theme, site })
  const storeHeaderLogo = logotype.configured || isotype.configured ? null : surfaceEntityLogo(theme, storeLogo, logotype.surface)
  const brand = headerBrand({ logotypeSrc, isotypeSrc, storeLogo: storeHeaderLogo?.src, storePlate: storeHeaderLogo?.plate, name: ownName, singleStore })
  const showLogoHeader = showLogo && !!brand

  if (isTrackingOnly) {
    return (
      <HeaderContainer ref={headerRef} data-app-header='' data-scroll-behavior={scrollBehavior}>
        <InnerHeader>
          <LeftSide>
            <LeftHeader id='left-side'>
              {showLogoHeader && (
                <LogoHeader onClick={handleLogoClick} aria-label={t('GO_TO_HOME', 'Go to home')} $disabledResponsive={brand.kind === 'store'}>
                  {/* the header's logo box sizes them (components.header
                      logo_height / logo_width); above the fold, loaded at once */}
                  {brand.kind === 'site' && brand.logotypeSrc && (
                    <img
                      alt={t('LOGO', 'Logo')}
                      src={brand.logotypeSrc}
                      {...surfaceLogoPlateProps(logotype.plate)}
                      loading='eager'
                    />
                  )}
                  {brand.kind === 'site' && brand.isotypeSrc && (
                    <img
                      alt={t('LOGO', 'Logo')}
                      loading='eager'
                      src={brand.isotypeSrc}
                      {...surfaceLogoPlateProps(isotype.plate)}
                    />
                  )}
                  {brand.kind === 'store' && (
                    <img
                      alt={t('LOGO', 'Logo')}
                      src={brand.storeLogo}
                      {...entityLogoPlateProps(brand.plate)}
                      loading='eager'
                    />
                  )}
                  {brand.kind === 'name' && (
                    <LogoHeaderName title={brand.name}>{brand.name}</LogoHeaderName>
                  )}
                </LogoHeader>
              )}
            </LeftHeader>
          </LeftSide>
        </InnerHeader>
      </HeaderContainer>
    )
  }

  const languageSelector = !isHideLanguages && (
    <LanguageSelectorWrapper>
      {/* a franchise's phone: the chip needs the room the code takes, so the select shows its arrow only  */}
      <LanguageSelector compact={isFranchise && windowSize.width < MOBILE_WEB_MAX_WIDTH} />
    </LanguageSelectorWrapper>
  )

  return (
    <HeaderContainer ref={headerRef} tabIndex={-1} data-app-header='' data-scroll-behavior={scrollBehavior}>
      <InnerHeader>
        <LeftSide>
          <LeftHeader id='left-side' data-single-store={singleStore ? '' : undefined}>
            {showMenuToggle && (
              <SidebarMenu
                notificationState={notificationState}
                auth={auth}
                isHideSignup={isHideSignup}
                userCustomer={userCustomer ?? user}
                isCustomerMode={isCustomerMode}
                logoHomeTarget={logoHomeTarget}
              />
            )}
            {!showMenuToggle && !showLogoHeader && (
              <CheckoutHomeExit>
                <PieceButton
                  data-doc-control='checkout-home-exit'
                  appearance='ghost'
                  color='neutral'
                  onClick={handleLogoClick}
                >
                  {t('GO_TO_HOME', 'Go to home')}
                </PieceButton>
              </CheckoutHomeExit>
            )}
            {/* Marketplace: before the logo, which it replaces; Single Restaurant: after it, the logo stays  */}
            {!singleStore && <HeaderStoreSlot {...{ [HEADER_STORE_SLOT_ATTRIBUTE]: '' }} />}
            {showLogoHeader && (
              <LogoHeader
                {...{ [HEADER_LOGO_ATTRIBUTE]: '' }}
                onClick={handleLogoClick}
                aria-label={t('GO_TO_HOME', 'Go to home')}
                $disabledResponsive={brand.kind === 'store'}
                $keepWidth={singleStore && brand.kind !== 'name'}
                {...(brand.kind === 'name' && { [HEADER_LOGO_TEXT_ATTRIBUTE]: brand.name })}
              >
                {brand.kind === 'site' && brand.logotypeSrc && (
                  <img
                    alt={t('LOGO', 'Logo')}
                    src={brand.logotypeSrc}
                    {...surfaceLogoPlateProps(logotype.plate)}
                    loading='lazy'
                  />
                )}
                {brand.kind === 'site' && brand.isotypeSrc && (
                  <img
                    alt={t('LOGO', 'Logo')}
                    loading='lazy'
                    src={brand.isotypeSrc}
                    {...surfaceLogoPlateProps(isotype.plate)}
                  />
                )}
                {brand.kind === 'store' && (
                  <img
                    alt={t('LOGO', 'Logo')}
                    loading='lazy'
                    src={brand.storeLogo}
                    {...entityLogoPlateProps(brand.plate)}
                  />
                )}
                {brand.kind === 'name' && (
                  <LogoHeaderName title={brand.name}>{brand.name}</LogoHeaderName>
                )}
              </LogoHeader>
            )}
            {singleStore && <HeaderStoreSlot {...{ [HEADER_STORE_SLOT_ATTRIBUTE]: '' }} />}
            {showChip && (
              <OrderContextChip
                icon={orderContextShown.address || franchise ? 'mapMarker' : 'clockOutline'}
                label={chipLabel || lastChipLabel.current}
                franchise={franchise ? { store: chosenStore, openSelector } : undefined}
                onBusyChange={setChipBusy}
                onOpenModal={openModal}
              />
            )}
          </LeftHeader>

          {windowSize.width >= 576 && !hideHomeOrderContext && !['/signup_business', '/signup-driver'].includes(location.pathname) && (
            <Menu id='center-side' className='left-header' isCustomerMode={isCustomerMode}>
              {/* the order context capsule: the type switcher, the moment and
                  the address, whichever this width has (orderContextPlacement),
                  one surface instead of separate fields  */}
              {(inHeader.type || (onlineStatus && !isCustomerMode && (inHeader.moment || inHeader.address))) && (
                <OrderContextCapsule aria-label={t('YOUR_ORDER', 'Your order')}>
                  {inHeader.type && (
                    <AddressOrderTypeContainer>
                      <AddressOrderType />
                    </AddressOrderTypeContainer>
                  )}
                  {onlineStatus && !isCustomerMode && inHeader.moment && isPreOrderSetting && (
                    <>
                      {inHeader.type && <Divider />}
                      <MomentMenu
                        onClick={isPreorderDisabled
                          ? null
                          : () => openModal('moment')}
                        disabled={!!isPreorderDisabled}
                        aria-haspopup='dialog'
                      >
                        <div>
                          <OrderIcon name='clockOutline' />
                          {orderState.options?.moment
                            ? parseDate(orderState.options?.moment, { outputFormat: `${preorderDateFormat} ${timeFormat}` })
                            : t('ASAP_ABBREVIATION', 'ASAP')}
                          <ChevronIcon kind='list' />
                        </div>
                      </MomentMenu>
                    </>
                  )}
                  {onlineStatus && !isCustomerMode && inHeader.address && (
                    <>
                      {(inHeader.type || inHeader.moment) && <Divider />}
                      <AddressWrapper>
                        {windowSize.width > 850 && showFarAway && (
                          <FarAwayMessage>
                            <HeaderIcon name="caretUpFill" />
                            <span>{t('YOU_ARE_FAR_FROM_ADDRESS_INFO', 'Is this the right address? It seems like you\'re a bit far away.')}</span>
                          </FarAwayMessage>
                        )}
                        <AddressMenu
                          onClick={() => openModal('address')}
                        >
                          <OrderIcon name='mapMarker' />
                          <span>
                            <p title={orderState.options?.address?.address || undefined}>
                              {orderState.options?.address?.address || t('WHAT_IS_YOUR_ADDRESS', 'What\'s your address?')}
                            </p>
                          </span>
                        </AddressMenu>
                      </AddressWrapper>
                    </>
                  )}
                </OrderContextCapsule>
              )}
              {isCustomerMode && showsCustomerAddress(orderState?.options?.type) && (
                <>
                  <AddressWrapper>
                    {windowSize.width > 850 && showFarAway && (
                      <FarAwayMessage>
                        <HeaderIcon name="caretUpFill" />
                        <span>{t('YOU_ARE_FAR_FROM_ADDRESS_INFO', 'Is this the right address? It seems like you\'re a bit far away.')}</span>
                      </FarAwayMessage>
                    )}
                    <AddressMenu
                      isCustomerMode={isCustomerMode}
                      onClick={(e) => handleClickUserCustomer(e)}
                    >
                      <OrderIcon name='mapMarker' />
                      <span title={orderState.options?.address?.address || undefined}>{orderState.options?.address?.address || t('LANG_WHAT_IS_YOUR_ADDRESS', 'What\'s your address?')}</span>
                    </AddressMenu>
                  </AddressWrapper>
                  <Divider />
                </>
              )}
              {isCustomerMode && windowSize.width > 450 && (
                <>
                  <CustomerInfo
                    onClick={(e) => handleClickUserCustomer(e)}
                  >
                    <span>
                      <p title={`${userCustomer?.name ?? ''} ${userCustomer?.lastname ?? ''}`.trim() || undefined}>{userCustomer?.name} {userCustomer?.lastname}</p>
                    </span>
                    <span
                      ref={clearCustomer}
                    >
                      <HeaderIcon name="close" />
                    </span>
                  </CustomerInfo>
                  <Divider />
                </>
              )}
            </Menu>
          )}
        </LeftSide>
        {onlineStatus && (
          <RightHeader id='right-side'>
            <Menu isCustomerMode={isCustomerMode}>
              <ReferralGiftButton
                isHome={isHome}
                pathname={pathname}
                auth={auth}
                onClick={openReferralFromHeader}
              />
              {showMap && !hideMapIcon && windowSize.width > 768 && !hideHomeOrderContext && !['/signup_business', '/signup-driver'].includes(location.pathname) && window.location.search !== '?view=map' && (
                <HeaderMapButton data-header-map-trigger='' onClick={openMap} aria-label={t('BUSINESSES_MAP', 'Businesses Map')} />
              )}
              {
                !auth && windowSize.width > 920 && (
                  <>
                    {/* login is a button of the row's size (md), a ghost one,
                        unless the theme hides it */}
                    {showLogin && (
                      <ComponentScope group='header'>
                        <PieceButton
                          type='button'
                          {...slotButtonOptions(theme, 'header', 'login', LOGIN_LOOK)}
                          name='signin'
                          onClick={() => handleOpenLoginSignUp('login')}
                        >
                          {t('LOGIN', 'Login')}
                        </PieceButton>
                      </ComponentScope>
                    )}
                    {!isHideSignup && showSignup && (
                      <ComponentScope group='header'>
                        <PieceButton
                          type='button'
                          {...slotButtonOptions(theme, 'header', 'signup', SIGNUP_LOOK)}
                          name='signup'
                          className='signup-button'
                          onClick={() => handleOpenLoginSignUp('signup')}
                        >
                          {t('SIGN_UP', 'Sign up')}
                        </PieceButton>
                      </ComponentScope>
                    )}
                  </>
                )
              }
              {
                // the cart is the header's for everyone, with or without a session : a guest's
                // cart is the order's, as the bar's "View cart" reads it
                (
                  <>
                    {windowSize.width > 768
                      ? !isMulticheckoutPage
                          ? <CartPopover
                              open={openPopover.cart}
                              carts={carts}
                              onClick={() => requestCart() || goToStoreCartAside() || handleTogglePopover('cart')}
                              onClose={() => handleClosePopover('cart')}
                              auth={auth}
                              location={location}
                              isCustomerMode={isCustomerMode}
                              setPreorderBusiness={setPreorderBusiness}
                              hideButton={isHideCart}
                            />
                          : null
                      : (
                        <>
                          <ReferralGiftButton
                            isHome={isHome}
                            pathname={pathname}
                            auth={auth}
                            onClick={openReferralFromHeader}
                          />
                          {auth && showMap && !hideMapIcon && !hideHomeOrderContext && !['/signup_business', '/signup-driver'].includes(location.pathname) && window.location.search !== '?view=map' && (
                            <HeaderMapButton data-header-map-trigger='' onClick={openMap} aria-label={t('BUSINESSES_MAP', 'Businesses Map')} />
                          )}
                          {/* the language select before the cart: the cart is the last control, at the page's side  */}
                          {languageSelector}
                          {!isHideCart && (
                            // HeaderOption passes no pointer handlers: the chunk of the cart it
                            // opens downloads on hover / focus / touch (the wrapper has no box)
                            <span style={{ display: 'contents' }} onPointerEnter={preloadCart} onFocus={preloadCart} onTouchStart={preloadCart}>
                              <HeaderOption
                                variant='cart'
                                totalCarts={cartItemsCount(carts)}
                                onClick={(variant) => openModal(variant)}
                              />
                            </span>
                          )}
                        </>
                        )
                    }
                  </>
                )
              }
              {/* wide: after the cart; narrow it is before it (above), so the cart is the row's last control */}
              {windowSize.width > 768 && languageSelector}
            </Menu>
          </RightHeader>
        )}
      </InnerHeader>
      {modalIsOpen && modalSelected === 'address-map' && (
        <AddressMapDialog
          finalFocus={mapFinalFocus}
          onClose={() => setModalIsOpen(false)}
          onExplore={() => {
            events.emit('go_to_page', { page: 'business_search', search: '?view=map' })
            setModalIsOpen(false)
          }}
        />
      )}
      {modalIsOpen && modalSelected !== 'address-map' && (
        <LazyDialog
          legacyMaxWidth
          {...((!auth || !hasSavedAddressContext) && modalSelected === 'address' && { title: t('WHAT_IS_YOUR_ADDRESS', 'What\'s your address?') })}
          {...(modalSelected === 'cart' && { title: t('YOUR_CART', 'Your cart') })}
          open={modalIsOpen}
          onClose={modalSelected === 'moment' && momentBusy ? undefined : () => setModalIsOpen(false)}
          showCloseButton={!(modalSelected === 'moment' && momentBusy)}
          {...(modalSelected === 'address' ? { width: orderState?.options?.user_id ? '70%' : '50%' } : { size: 'lg' })}
        >
          {modalSelected === 'cart' && (
            <CartContent
              isCartPopover
              carts={carts}
              isOrderStateCarts={!!orderState.carts}
              onClose={handleCloseCartModal}
              activeCartUuid={activeCartUuid}
              onActiveCartChange={setActiveCartUuid}
            />
          )}
          {modalSelected === 'address' && (
            auth && hasSavedAddressContext
              ? (
                <AddressList
                  isModal
                  changeOrderAddressWithDefault
                  userId={isNaN(userCustomer?.id) ? null : userCustomer?.id}
                  onCancel={() => setModalIsOpen(false)}
                  isCustomerMode={isCustomerMode}
                />
                )
              : (
                <AddressFormWrapper>
                  <AddressForm
                    useValidationFileds
                    address={orderState?.options?.address || {}}
                    onCancel={() => setModalIsOpen(false)}
                    onSaveAddress={() => setModalIsOpen(false)}
                    isCustomerMode={isCustomerMode}
                  />
                </AddressFormWrapper>
                )
          )}
          {modalSelected === 'moment' && (
            <MomentContent
              onClose={() => setModalIsOpen(false)}
              onBusyChange={setMomentBusy}
              cateringPreorder={!!cateringTypeString}
              isHeader
              business={(pathname.includes('store') && business) || isSingleBusiness}
              {...cateringValues}
            />
          )}
        </LazyDialog>
      )}
      {referralModalOpen && (
      <ReferralProgramModal
        open={referralModalOpen}
        onClose={() => setReferralModalOpen(false)}
        onSignup={() => {
          setReferralModalOpen(false)
          handleOpenLoginSignUp('signup')
        }}
        onSignupWithCode={() => {
          requestSignupReferralInput()
          setReferralModalOpen(false)
          handleOpenLoginSignUp('signup')
        }}
        onLogin={() => {
          setReferralModalOpen(false)
          handleOpenLoginSignUp('login')
        }}
      />
      )}
      {isCustomerMode && customerModalOpen && (
        <LazyDialog
          legacyMaxWidth
          open={customerModalOpen}
          width='80%'
          onClose={() => setCustomerModalOpen(false)}
          showCloseButton={false}
        >
          <UserEdit>
            {!customerState?.loading && (
              <>
                <UserDetails
                  isAddressFormOpen={isAddressFormOpen}
                  userData={customerState?.user}
                  userId={customerState?.user?.id}
                  isOpenUserData={isOpenUserData}
                  isCustomerMode
                  isModal
                  setIsOpenUserData={setIsOpenUserData}
                  onClose={() => setCustomerModalOpen(false)}
                />
                <AddressList
                  isModal
                  userId={customerState?.user?.id}
                  changeOrderAddressWithDefault
                  userCustomerSetup={customerState.user}
                  isOpenUserData={isOpenUserData}
                  setCustomerModalOpen={setCustomerModalOpen}
                  setIsOpenUserData={setIsOpenUserData}
                  setIsAddressFormOpen={setIsAddressFormOpen}
                  isHeader
                  isCustomerMode={isCustomerMode}
                />
              </>
            )}
          </UserEdit>
        </LazyDialog>
      )}
      {authModalOpen && !auth && (
        <LazyDialog
          data-doc-section='header-authentication-dialog'
          open={authModalOpen}
          onClose={() => { if (!authLoading) closeAuthModal() }}
          width={AUTH_WINDOW_WIDTH}
          closeOnBackdrop={!authLoading}
        >
          {modalPageToShow === 'login' && (
            <LoginForm
              notificationState={notificationState}
              handleSuccessLogin={handleSuccessLogin}
              onAuthLoadingChange={setAuthLoading}
              elementLinkToSignup={
                <a
                  onClick={
                    (e) => handleCustomModalClick(e, { page: 'signup' })
                  } href='#'
                >{t('CREATE_ACCOUNT', 'Create account')}
                </a>
              }
              elementLinkToForgotPassword={
                <a
                  onClick={
                    (e) => handleCustomModalClick(e, { page: 'forgotpassword' })
                  } href='#'
                >{t('RESET_PASSWORD', 'Reset password')}
                </a>
              }
              useLoginByCellphone
              isPopup
            />
          )}
          {modalPageToShow === 'signup' && (
            <SignUpForm
              notificationState={notificationState}
              elementLinkToLogin={
                <a
                  onClick={
                    (e) => handleCustomModalClick(e, { page: 'login' })
                  } href='#'
                >{t('LOGIN', 'Login')}
                </a>
              }
              useLoginByCellphone
              useChekoutFileds
              handleSuccessSignup={handleSuccessSignup}
              isPopup
              closeModal={() => closeAuthModal()}
            />
          )}
          {modalPageToShow === 'forgotpassword' && (
            <ForgotPasswordForm
              elementLinkToLogin={
                <a
                  onClick={
                    (e) => handleCustomModalClick(e, { page: 'login' })
                  } href='#'
                >{t('LOGIN', 'Login')}
                </a>
              }
              isPopup
            />
          )}
        </LazyDialog>
      )}
      <Confirm
        title={t('CUSTOMER', 'Customer')}
        content={confirm.content}
        acceptText={t('ACCEPT', 'Accept')}
        open={isCustomerMode && confirm.open}
        onClose={() => setConfirm({ ...confirm, open: false })}
        onCancel={() => setConfirm({ ...confirm, open: false })}
        onAccept={confirm.handleOnAccept}
        closeOnBackdrop={false}
      />
      {!!preorderBusiness && (
        <LazyDialog
          data-doc-section='business-preorder-dialog'
          open={!!preorderBusiness}
          size='xl'
          onClose={() => handleClosePreorder()}
        >
          <BusinessPreorder
            business={preorderBusiness}
            handleClick={handleBusinessClick}
            showButton
          />
        </LazyDialog>
      )}
    </HeaderContainer>
  )
}

export default Header
