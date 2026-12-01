import React, { useCallback, useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useInertOutside } from '~ui/src/design-system/lib/inertOutside'
import { useTheme } from 'styled-components'
import {
  Container,
  SidebarContent,
  MenuClose,
  MenuLink,
  WrappContent,
  MenuLinkIcon,
  MenuLinkText,
  TextInfo,
  InvitePill,
  InviteRow,
  CustomerInfo,
  SidebarOverlay,
  sidebarOverlayColor,
  sidebarPanelWidth,
  sidebarShowsTitles
} from './styles'

import settings from '../../../../config'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSite } from '~components/contexts/SiteContext'
import { walletSettings } from '~/utils/walletSettings'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { isReferralProgramActive, useReferralProgram } from '~ui/src/components/ReferralDiscovery/useReferralProgram'
import { LogoutButton } from '~ui/src/components/LogoutButton'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { LoginForm } from '~ui/src/components/LoginForm'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { ForgotPasswordForm } from '~ui/src/components/ForgotPasswordForm'
import { useEnabledLanguages } from '../../hooks/useEnabledLanguages'
import { useSavedCardsGateway } from '../SavedCards/useSavedCardsGateway'
import { ConnectionStatusRow } from './ConnectionStatusRow'
import { MenuToggle } from './MenuToggle'
import { AppearanceToggle } from '~ui/src/components/AppearanceToggle'

import { Icon } from '~ui/src/design-system/components/Icon'
import { Button } from '~ui/src/design-system/components/Button'
import { HeaderIcon } from '~ui/src/components/Icon/headerGlyphs'
import { SIDEBAR_MENU_ID } from '~ui/src/components/SidebarMenu/menuId'
import { themeVisible } from '~/utils/themeVisibility'
import { isFranchise as isFranchiseSite, isFullWebsite, menuPath } from '~/utils/siteSettings'
import { isSingleStorePathname, shortStorePath, singleStoreSlug, themeStorePath } from '~/utils/singleStore'
import { HOME_STATE, homeBackTarget } from '~/utils/homeNavigation'

// what takes the focus inside the panel (its close button is the first)
const PANEL_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export const SidebarMenu = (props) => {
  const { auth, isHideSignup, userCustomer, isCustomerMode, notificationState, logoHomeTarget, withPageGutter = true } = props
  const [{ user }, { login }] = useSession()
  const [events] = useEvent()
  const [{ configs }] = useConfig()
  const [{ site }] = useSite()
  const [, t] = useLanguage()
  const { hasMultiple: hasMultipleLanguages } = useEnabledLanguages()
  const { isAvailable: savedCardsAvailable } = useSavedCardsGateway()
  const theme = useTheme()
  const { openAuth } = useAuthEntry()
  const { conditions } = useReferralProgram()
  const referralOn = isReferralProgramActive(conditions)
  const { width } = useWindowSize()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [modalIsOpen, setModalIsOpen] = useState(false)
  const [modalPageToShow, setModalPageToShow] = useState(null)
  const containerRef = useRef(null)
  // the panel lives in document.body (see the return), outside containerRef
  const panelRef = useRef(null)
  // the same element as state: what surrounds it is inert while the panel is open
  const [panelNode, setPanelNode] = useState(null)
  const setPanel = useCallback((el) => { panelRef.current = el; setPanelNode(el) }, [])
  // where the focus goes when the panel closes from inside, once the page is released
  const restoreFocus = useRef(false)
  // the menu button: the focus goes back to it when the panel closes from
  // inside (its close button, Escape)
  const toggleRef = useRef(null)

  // the option of the page on screen is the current one (aria-current)
  const currentPage = (active) => (active ? 'page' : undefined)

  const isProfileView = (view) => {
    if (typeof window === 'undefined') return false
    if (window.location.pathname !== '/profile') return false
    const params = new URLSearchParams(window.location.search)
    return params.get('view') === view
  }

  // The store of a single store site (its theme or the config's businessSlug)
  const websiteThemeBusinessSlug = singleStoreSlug(theme, settings)
  const isSingleStore = !!websiteThemeBusinessSlug
  const isFranchise = isFranchiseSite(theme, settings)
  // A marketplace's Home goes to the home itself, asking to stay on it: with an address the logo sends the customer to
  // the listing (logoHomeTarget), and Home would land on the same listing (implementation notes, src/utils/homeNavigation.js).
  // Not a single store, a franchise's store or the kiosk (`homeBackTarget`), nor a store the logo goes to.
  const keepsHomeOnHome = !!homeBackTarget(theme, settings, { singleStore: isSingleStore, franchise: isFranchise }) &&
    logoHomeTarget?.page !== 'business'
  const homePath = isSingleStore
    ? themeStorePath(theme, site, websiteThemeBusinessSlug)
    : logoHomeTarget?.page === 'search' && !keepsHomeOnHome
      ? '/search'
      : logoHomeTarget?.page === 'business'
        ? shortStorePath(logoHomeTarget.params.business_slug, { fullWebsite: isFullWebsite(theme) })
        : isFullWebsite(theme) ? menuPath(theme, settings) : '/home'

  const isProjectEnterpricePlan = configs?.plan_enterprise && configs?.plan_enterprise?.value
  // the wallets are a feature of the plan (cash_wallet); each link follows its own setting (src/utils/walletSettings.js). Never in the kiosk.
  const wallets = configs?.cash_wallet?.value && !settings?.use_kiosk ? walletSettings(configs) : walletSettings()
  const isPromotionsEnabled = configs?.advanced_offers_module?.value === '1' || configs?.advanced_offers_module?.value === true
  // the theme shows or hides Browse & Search (visibility menu.browse, like
  // the user popover). A single store has no listing to browse: never there.
  const hideBrowse = isSingleStore || !themeVisible(theme, 'menu.browse')
  // Home is current on its page (a single store: the store at either address)
  const isHomeCurrent = isSingleStore
    ? isSingleStorePathname(window.location.pathname, site, websiteThemeBusinessSlug, { fullWebsite: isFullWebsite(theme) })
    : window.location.pathname === homePath
  const hideOrders = !themeVisible(theme, 'menu.orders')
  const hideProfile = !themeVisible(theme, 'menu.profile')
  const hideMessages = !themeVisible(theme, 'menu.messages')
  const hideHelp = !themeVisible(theme, 'menu.help')
  const hideFavorites = !themeVisible(theme, 'menu.favorites')
  const hideSession = !themeVisible(theme, 'menu.sessions') || !isProjectEnterpricePlan
  const hidePromotions = !themeVisible(theme, 'menu.promotions')
  const showHome = themeVisible(theme, 'menu.home')
  const showGreeting = themeVisible(theme, 'menu.greeting')
  const showAddresses = themeVisible(theme, 'menu.addresses')
  const showCards = savedCardsAvailable && themeVisible(theme, 'menu.cards')
  const showLanguage = hasMultipleLanguages && themeVisible(theme, 'menu.language')
  const showNotifications = themeVisible(theme, 'menu.notifications')
  const showStudents = configs?.school_module_enabled?.value === '1'
  // a guest's Sign in and Sign up (menu.login, menu.signup)
  const showLogin = themeVisible(theme, 'menu.login')
  const showSignup = !isHideSignup && themeVisible(theme, 'menu.signup')
  // Rewards: the wallet (cash, loyalty points and gift cards, one page: /wallets) and the offers.
  // The wallet is one link: it is there when the project has one of the three
  // and the theme shows one of their keys (menu.wallet the cash wallet,
  // menu.loyalty_points, menu.gift_cards)
  const showWallets = (wallets.cash && themeVisible(theme, 'menu.wallet')) ||
    (wallets.points && themeVisible(theme, 'menu.loyalty_points')) ||
    (wallets.giftCards && themeVisible(theme, 'menu.gift_cards'))
  // the user's loyalty level, a link to the points wallet that shows it
  // (menu.loyalty_levels, off by default)
  const showLoyaltyLevels = wallets.points && themeVisible(theme, 'menu.loyalty_levels')
  const showOffers = isPromotionsEnabled && !hidePromotions
  const showRewards = showWallets || showLoyaltyLevels || showOffers
  // the socket's state, a row of Information (visibility connection_status)
  const showConnection = themeVisible(theme, 'connection_status')
  const showAccount = showStudents || showAddresses || showCards || !hideMessages || showLanguage || showNotifications
  // the groups' titles (sidebar_menu.base.show_titles), each
  // only with something in its group
  const showTitles = sidebarShowsTitles(theme)

  const closeModal = () => {
    setModalIsOpen(false)
    setModalPageToShow(null)
    actionSidebar(false)
  }

  const handleSuccessLogin = (user) => {
    if (user) {
      closeModal()
    }
  }

  const handleSuccessLogout = () => {
    events.emit('go_to_page', isSingleStore
      ? { page: 'business', params: { business_slug: websiteThemeBusinessSlug } }
      : { page: 'home' })
  }

  const handleOpenLoginSignUp = (index) => {
    // the access page when the theme uses it; else the window
    if (openAuth(index)) return
    setModalPageToShow(index)
    setModalIsOpen(true)
  }

  const handleGoToPage = (e, data) => {
    e.preventDefault()
    events.emit('go_to_page', data)
    actionSidebar(false)
    setIsMenuOpen(false)
  }

  const handleGoToHome = (e) => {
    if (isFranchise) {
      window.localStorage.setItem('change_store_redirect', 'true')
      window.localStorage.removeItem('single_business')
    }
    if (isSingleStore) {
      handleGoToPage(e, { page: 'business', params: { business_slug: websiteThemeBusinessSlug } })
      return
    }
    handleGoToPage(e, keepsHomeOnHome ? { page: 'home', state: HOME_STATE } : (logoHomeTarget || { page: 'home' }))
  }

  const actionSidebar = (value) => {
    setIsMenuOpen(value)
    document.getElementById(SIDEBAR_MENU_ID).style.width = value
      ? width > 489 ? sidebarPanelWidth(theme) : '100vw'
      : '0'
  }

  // closes the panel from inside it: the focus goes back to the menu button
  // (the panel's controls leave the tab order when it closes), as soon as the page is released:
  // an inert button takes no focus
  const closeFromInside = () => {
    restoreFocus.current = true
    actionSidebar(false)
  }

  // Open, the panel is the only thing in the tab order: the page behind (the header, its menu button
  // included) is inert, the focus is in the panel, and Tab and Shift+Tab go round its options.
  useInertOutside(panelNode, isMenuOpen)
  useEffect(() => {
    if (isMenuOpen) {
      panelRef.current?.querySelector(PANEL_FOCUSABLE)?.focus({ preventScroll: true })
    } else if (restoreFocus.current) {
      toggleRef.current?.focus?.()
      restoreFocus.current = false
    }
  }, [isMenuOpen])
  // a dialog that was over the panel leaves it without `inert` when it releases what it held: closed, the panel is inert
  useEffect(() => { if (!isMenuOpen) panelRef.current?.setAttribute('inert', '') }, [isMenuOpen, modalIsOpen])

  const keepFocusInPanel = (event) => {
    if (event.key !== 'Tab') return
    // only what Tab reaches: a radio group keeps its other radios (and its hidden inputs) at tabindex -1
    const options = Array.from(event.currentTarget.querySelectorAll(PANEL_FOCUSABLE)).filter((el) => el.tabIndex >= 0)
    const [first, last] = [options[0], options[options.length - 1]]
    if (!first) return
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }

  const handleCustomModalClick = (e, { page }) => {
    e.preventDefault()
    // Keep focus on a dialog action when the link's form is replaced.
    e.currentTarget.closest('[role="dialog"]')?.querySelector('[data-slot="dialog-close-button"]')?.focus({ preventScroll: true })
    setModalPageToShow(page)
  }

  const handleSuccessSignup = (user) => {
    login({
      user,
      token: user?.session?.access_token
    })
    closeModal()
  }

  useEffect(() => {
    if (isMenuOpen) {
      if (width <= 489) {
        document.getElementById(SIDEBAR_MENU_ID).style.width = '100vw'
      } else {
        document.getElementById(SIDEBAR_MENU_ID).style.width = sidebarPanelWidth(theme)
      }
    }
  }, [width])

  useEffect(() => {
    const handleClickOutside = (event) => {
      const inside = containerRef.current?.contains(event.target) || panelRef.current?.contains(event.target)
      // the same way out as Escape and the X: the focus goes back to the menu button, not to the body
      if (containerRef.current && !inside && isMenuOpen) {
        closeFromInside()
        // the native action of the pointer comes after this mousedown and leaves the focus on the body when the
        // target takes none: give it back in the next frame, unless the click already took it elsewhere
        requestAnimationFrame(() => { if (document.activeElement === document.body) toggleRef.current?.focus?.() })
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isMenuOpen])

  // Escape closes the open panel and gives the focus back to the menu button
  useEffect(() => {
    if (!isMenuOpen) return
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return
      closeFromInside()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  const hasCustomerName = !!(userCustomer?.name || userCustomer?.lastname)
  const isWalletsPage = window.location.pathname === '/wallets'

  return (
    <Container $withPageGutter={withPageGutter} ref={containerRef}>
      <MenuToggle ref={toggleRef} open={isMenuOpen} onClick={() => actionSidebar(true)} />
      {/* The panel and its overlay hang from document.body: the header is a
          stacking context (HEADER_LAYER, sticky), and inside it the panel's
          20500 would sit under the modals and the cookie banner. */}
      {createPortal(
        <>
        {/* the overlay of components.sidebar_menu behind the panel */}
        {isMenuOpen && sidebarOverlayColor(theme) && (
          <SidebarOverlay $color={sidebarOverlayColor(theme)} />
        )}
        {/* closed (width 0, clipped) its options are out of the tab order and
            of the accessibility tree: inert */}
        <SidebarContent
          id={SIDEBAR_MENU_ID}
          ref={setPanel}
          onKeyDown={keepFocusInPanel}
          $open={isMenuOpen}
          {...(!isMenuOpen && { inert: '' })}
        >
          {/* the header row is always there (the header's height and shadow),
              with the greeting when there is a customer */}
          <CustomerInfo>
            {hasCustomerName && showGreeting && (
              <p>{t('HI', 'Hi')} <span className='customer-name' title={`${userCustomer?.name ?? ''} ${userCustomer?.lastname ?? ''}`}>{`${userCustomer?.name ?? ''} ${userCustomer?.lastname ?? ''}`}</span></p>
            )}
          </CustomerInfo>
          <MenuClose>
            <Button
              color='neutral'
              appearance='ghost'
              size='md'
              shape='icon'
              aria-label={t('CLOSE_SIDEBAR_MENU', 'Close menu')}
              onClick={closeFromInside}
            >
              <HeaderIcon name='menuBars' />
            </Button>
          </MenuClose>
          {showHome && (
            <MenuLink
              aria-current={currentPage(isHomeCurrent)}
              onClick={handleGoToHome}
              href={homePath}
            >
              <WrappContent>
                <MenuLinkIcon
                  active={isHomeCurrent}
                >
                  <Icon name="homeOutline" />
                </MenuLinkIcon>
                <MenuLinkText>
                  <TextInfo
                    active={isHomeCurrent}
                  >
                    {t('HOME', 'Home')}
                  </TextInfo>
                </MenuLinkText>
              </WrappContent>
            </MenuLink>
          )}
          {auth && (
            <>
              {!hideBrowse && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/business_search')}
                  onClick={(e) => handleGoToPage(e, { page: 'business_search' })}
                  href='/business_search'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/business_search'
                      }
                    >
                      <Icon name="searchOutline" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/business_search'
                        }
                      >
                        {t('BROWSE_SEARCH', 'Browse & Search')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!hideFavorites && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/favorite')}
                  onClick={(e) => handleGoToPage(e, { page: 'favorite' })}
                  href='/favorite'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/favorite'
                      }
                    >
                      <Icon name="heartOutline" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/favorite'
                        }
                      >
                        {t('FAVORITES', 'Favorites')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!isCustomerMode && !hideOrders && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/profile/orders')}
                  onClick={(e) => handleGoToPage(e, { page: 'orders' })}
                  href='/profile/orders'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/profile/orders'
                      }
                    >
                      <Icon name="shopping" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/profile/orders'
                        }
                      >
                        {t('ORDERS', 'Orders')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!isCustomerMode && referralOn && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/profile/invite')}
                  onClick={(e) => handleGoToPage(e, { page: 'invite' })}
                  href='/profile/invite'
                >
                  <WrappContent>
                    <MenuLinkIcon active={window.location.pathname === '/profile/invite'}>
                      <Icon name="giftOutline" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <InviteRow>
                        <TextInfo active={window.location.pathname === '/profile/invite'}>
                          {t('INVITE_AND_EARN', 'Invite and earn')}
                        </TextInfo>
                        <InvitePill>{t('GIVE_AND_GET', 'Give & Get')}</InvitePill>
                      </InviteRow>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!hideProfile && (
                <MenuLink
                  aria-current={currentPage(isProfileView('account'))}
                  onClick={(e) => handleGoToPage(e, { page: 'profile', search: '?view=account' })}
                  href='/profile'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={isProfileView('account')}
                    >
                      <Icon name="userOutlineAi" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={isProfileView('account')}
                      >
                        {t('VIEW_ACCOUNT', 'View account')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {/* the section only with something in it */}
              {showTitles && showRewards && <h3>{t('REWARDS', 'Rewards')}</h3>}
              {showWallets && (
                <MenuLink
                  aria-current={currentPage(isWalletsPage)}
                  onClick={(e) => handleGoToPage(e, { page: 'wallets' })}
                  href='/wallets'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={isWalletsPage}
                    >
                      <Icon name="wallet" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={isWalletsPage}
                      >
                        {t('WALLET', 'Wallet')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showLoyaltyLevels && (
                <MenuLink
                  onClick={(e) => handleGoToPage(e, { page: 'wallets', search: '?wallet=credit_point' })}
                  href='/wallets?wallet=credit_point'
                >
                  <WrappContent>
                    <MenuLinkIcon>
                      <Icon name="starOutline" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo>
                        {t('LOYALTY_LEVELS', 'Loyalty levels')}
                      </TextInfo>
                      {user?.loyalty_level?.name && (
                        <TextInfo bold>
                          {user.loyalty_level.name}
                        </TextInfo>
                      )}
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showOffers && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/promotions')}
                  onClick={(e) => handleGoToPage(e, { page: 'promotions' })}
                  href='/promotions'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/promotions'
                      }
                    >
                      <Icon name="tags" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/promotions'
                        }
                      >
                        {t('OFFERS', 'Offers')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showTitles && showAccount && <h3>{t('MY_ACCOUNT', 'My account')}</h3>}
              {showStudents && (
                <MenuLink
                  aria-current={currentPage(isProfileView('students'))}
                  onClick={(e) => handleGoToPage(e, { page: 'profile', search: '?view=students' })}
                  href='/profile'
                >
                  <WrappContent>
                    <MenuLinkIcon active={isProfileView('students')}>
                      <Icon name="read" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo active={isProfileView('students')}>
                        {t('SCHOOL_MY_STUDENTS', 'My students')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showAddresses && (
                <MenuLink
                  aria-current={currentPage(isProfileView('savedPlaces'))}
                  onClick={(e) => handleGoToPage(e, { page: 'profile', search: '?view=savedPlaces' })}
                  href='/profile'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={isProfileView('savedPlaces')}
                    >
                      <Icon name="environment" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={isProfileView('savedPlaces')}
                      >
                        {t('MY_ADDRESSES', 'My addresses')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showCards && (
                <MenuLink
                  aria-current={currentPage(typeof window !== 'undefined' && window.location.pathname === '/profile/cards')}
                  onClick={(e) => handleGoToPage(e, { page: 'cards' })}
                  href='/profile/cards'
                >
                  <WrappContent>
                    <MenuLinkIcon active={typeof window !== 'undefined' && window.location.pathname === '/profile/cards'}>
                      {/* every icon of the panel is an Ant outline */}
                      <Icon name='creditCardOutline' />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo active={typeof window !== 'undefined' && window.location.pathname === '/profile/cards'}>
                        {t('MY_CARDS', 'My cards')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!hideMessages && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/messages')}
                  onClick={(e) => handleGoToPage(e, { page: 'messages' })}
                  href='/messages'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/messages'
                      }
                    >
                      <Icon name="message" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/messages'
                        }
                      >
                        {t('MESSAGES', 'Messages')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showLanguage && (
                <MenuLink
                  aria-current={currentPage(isProfileView('language'))}
                  onClick={(e) => handleGoToPage(e, { page: 'profile', search: '?view=language' })}
                  href='/profile'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={isProfileView('language')}
                    >
                      <Icon name="translation" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={isProfileView('language')}
                      >
                        {t('LANGUAGE', 'Language')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showNotifications && (
                <MenuLink
                  aria-current={currentPage(isProfileView('notifications'))}
                  onClick={(e) => handleGoToPage(e, { page: 'profile', search: '?view=notifications' })}
                  href='/profile'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={isProfileView('notifications')}
                    >
                      <Icon name="bell" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={isProfileView('notifications')}
                      >
                        {t('NOTIFICATIONS', 'Notifications')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {/* its title only with Help, Sessions or the connection status (Logout, always in this
                  group, goes on without it) */}
              {showTitles && (!hideHelp || !hideSession || showConnection) && <h3>{t('INFORMATION', 'Information')}</h3>}
              {!hideHelp && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/help')}
                  onClick={(e) => handleGoToPage(e, { page: 'help' })}
                  href='/help'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/help'
                      }
                    >
                      <Icon name="infoCircleOutline" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/help'
                        }
                      >
                        {t('HELP', 'help')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {!hideSession && (
                <MenuLink
                  aria-current={currentPage(window.location.pathname === '/sessions')}
                  onClick={(e) => handleGoToPage(e, { page: 'sessions' })}
                  href='/sessions'
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={
                        window.location.pathname === '/sessions'
                      }
                    >
                      <Icon name="safety" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={
                          window.location.pathname === '/sessions'
                        }
                      >
                        {t('SESSIONS', 'Sessions')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showConnection && <ConnectionStatusRow />}
              {/* Logout with its icon, in the danger color */}
              <LogoutButton danger handleSuccessLogout={handleSuccessLogout} onCustomClick={() => actionSidebar(false)} />
            </>
          )}
          {!auth && (
            <>
              {showLogin && (
                <MenuLink
                  as='button'
                  type='button'
                  onClick={() => {
                    handleOpenLoginSignUp('login')
                    actionSidebar(false)
                  }}
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={modalPageToShow === 'login'}
                    >
                      <Icon name="login" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={modalPageToShow === 'login'}
                      >
                        {t('SIGN_IN', 'Sign in')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
              {showSignup && (
                <MenuLink
                  as='button'
                  type='button'
                  onClick={() => {
                    handleOpenLoginSignUp('signup')
                    actionSidebar(false)
                  }}
                >
                  <WrappContent>
                    <MenuLinkIcon
                      active={modalPageToShow === 'signup'}
                    >
                      <Icon name="userAdd" />
                    </MenuLinkIcon>
                    <MenuLinkText>
                      <TextInfo
                        active={modalPageToShow === 'signup'}
                      >
                        {t('SIGN_UP', 'Sign up')}
                      </TextInfo>
                    </MenuLinkText>
                  </WrappContent>
                </MenuLink>
              )}
            </>
          )}
          <AppearanceToggle />
        </SidebarContent>
        </>,
        document.body
      )}
      {modalIsOpen && !auth && (
        <DialogOverlay
          data-doc-section='sidebar-authentication-dialog'
          open={modalIsOpen}
          finalFocus={toggleRef}
          onClose={() => closeModal()}
          width={AUTH_WINDOW_WIDTH}
        >
          {modalPageToShow === 'login' && (
            <LoginForm
              notificationState={notificationState}
              handleSuccessLogin={handleSuccessLogin}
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
              closeModal={() => closeModal()}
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
        </DialogOverlay>
      )}
    </Container>
  )
}
