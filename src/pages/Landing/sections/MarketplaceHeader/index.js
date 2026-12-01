import React, { useEffect, useState } from 'react'
import loadable from '@loadable/component'
import { useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { storesPath, useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { HeaderCartButton } from '~ui/src/components/HeaderOption/HeaderCartButton'
import { LazyDialog } from '~ui/src/components/Overlay/lazyOverlay'
import { MenuToggle } from '~ui/src/components/SidebarMenu/MenuToggle'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useFindBusiness } from '~ui/hooks/useFindBusiness'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { ownSiteName } from '~/utils/resolvePwaBranding'
import { hasValidSearchLocation } from '~/utils/searchQueryLocation'
import { slotButtonOptions } from '~/utils/themeGroups'
import { themeVisible } from '~/utils/themeVisibility'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { isPlainClick } from '../../chrome/navigate'
import { MarketplaceCart } from './MarketplaceCart'
import { MarketplaceLanguageSelector } from './MarketplaceLanguageSelector'
import { Bar, Inner, Lead, Brand, BrandName, Sections, Actions, Language } from './styles'
import { lazyRetry } from '../../../../components/LazyRetry'

// Interaction-gated, as in the app's header (the store cards still import the auth forms statically)
const LoginForm = loadable(() => lazyRetry(() => import('~ui/src/components/LoginForm')).then((m) => m.LoginForm))
const SignUpForm = loadable(() => lazyRetry(() => import('~ui/src/components/SignUpForm')).then((m) => m.SignUpForm))
const ForgotPasswordForm = loadable(() => lazyRetry(() => import('~ui/src/components/ForgotPasswordForm')).then((m) => m.ForgotPasswordForm))
const SidebarMenu = loadable(() => lazyRetry(() => import('~ui/src/components/SidebarMenu')).then((m) => m.SidebarMenu))

const START_ORDER_PARAM = 'start_order'

// The sections the bar links to: those that are always on the page when
// visible (a section that hides itself for lack of data, as the popular
// stores, would leave a link to nowhere)
const ANCHORS = [
  { key: 'how_it_works', label: (t) => t('LANDING_HOW_IT_WORKS_TITLE', 'How it works') },
  { key: 'partner', label: (t) => t('LANDING_NAV_PARTNER', 'For restaurants'), guestOnly: true }
]

/**
 * The marketing page's own header (a full website's `/` has no app header):
 * the site's brand, links to the page's sections, and the ordering controls
 * shared with the rest of the storefront.
 */
export const MarketplaceHeader = ({ isServer, notificationState, enabledLanguages }) => {
  const theme = useTheme()
  const { openAuth } = useAuthEntry()
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const [{ auth, user }, { login }] = useSession()
  const [{ site }] = useSite()
  const history = useHistory()
  const { pathname, search, hash } = useLocation()
  const { isVisible } = usePageSections('landing')
  const { urlLocation } = useFindBusiness()
  const { hasAddress, goToStores, sheetProps } = useAddressGate({ urlLocation, requireValidCoordinates: true })
  const [authPage, setAuthPage] = useState(null)
  const [authLoading, setAuthLoading] = useState(false)

  const logotype = themeSurfaceLogo(theme, 'logotype')
  const logo = logotype.src ? logotype : themeSurfaceLogo(theme, 'isotype')
  const name = ownSiteName({ theme, site })
  const anchors = ANCHORS.filter(({ key, guestOnly }) => isVisible(key) && !(guestOnly && auth))
  const showMenu = themeVisible(theme, 'header.menu_toggle')
  const showCart = themeVisible(theme, 'header.cart')
  const showLanguage = themeVisible(theme, 'header.language_selector')
  const orderParams = new URLSearchParams(search)
  const orderLocation = orderState?.options?.address?.location
  // When the link opens a new document, the app reads the requested type during startup.
  const urlOrderType = urlLocation && !hasValidSearchLocation(orderLocation) && orderParams.get('order_type')
  orderParams.set(START_ORDER_PARAM, '1')
  const orderHref = hasAddress
    ? `${storesPath({ orderLocation, urlLocation })}${urlOrderType ? `&order_type=${encodeURIComponent(urlOrderType)}` : ''}`
    : `${pathname}?${orderParams}${hash}`
  const builder = useHeaderNavigation({ appearance: 'link', orderAction: { href: orderHref, onSelect: goToStores } })

  const startOrder = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    goToStores()
  }

  // A native click before the app boots can reload this page with the same intent.
  useEffect(() => {
    if (isServer || orderState.loading) return
    const current = history.location
    const params = new URLSearchParams(current.search)
    if (current.pathname !== '/' || params.get(START_ORDER_PARAM) !== '1') return
    params.delete(START_ORDER_PARAM)
    history.replace({ ...current, search: params.toString() })
    goToStores()
  }, [goToStores, history, isServer, orderState.loading])

  const closeAuth = () => {
    setAuthLoading(false)
    setAuthPage(null)
  }
  const switchTo = (page) => (e) => {
    e.preventDefault()
    setAuthPage(page)
  }
  const link = (page, label) => <a href='#' onClick={switchTo(page)}>{label}</a>

  return (
    <>
      <Bar data-landing-chrome='header'>
        <Inner>
          <Lead>
            {showMenu && (isServer
              ? <MenuToggle disabled />
              : <SidebarMenu auth={auth} userCustomer={user} notificationState={notificationState} withPageGutter={false} fallback={<MenuToggle disabled />} />)}
            {(logo.src || name) && (
              <Brand>
                {logo.src
                  ? <img src={logo.src} {...surfaceLogoPlateProps(logo.plate)} alt={name || t('LOGO', 'Logo')} loading='eager' />
                  : <BrandName title={name}>{name}</BrandName>}
              </Brand>
            )}
          </Lead>
          {(builder.custom ? builder.links.length > 0 : anchors.length > 0) && (
            <Sections aria-label={t('LANDING_NAV_LABEL', 'Page sections')}>
              <ul>
                {builder.custom
                  ? builder.links.map((item) => <li key={item.key}>{item}</li>)
                  : anchors.map(({ key, label }) => (
                  <li key={key}>
                    <Button appearance='link' nativeButton={false} render={<a href={`#landing-${key}`} />}>{label(t)}</Button>
                  </li>
                  ))}
              </ul>
            </Sections>
          )}
          <Actions>
            {!auth && (
              <ComponentScope group='header'>
                <Button
                  type='button'
                  {...slotButtonOptions(theme, 'header', 'login', { color: 'neutral', appearance: 'ghost', size: 'md' })}
                  onClick={() => { if (!openAuth('login')) setAuthPage('login') }}
                >
                  {t('SIGN_IN', 'Sign in')}
                </Button>
              </ComponentScope>
            )}
            {showLanguage && (
              <Language>
                <MarketplaceLanguageSelector isServer={isServer} enabledLanguages={enabledLanguages} />
              </Language>
            )}
            {isServer
              ? showCart && <HeaderCartButton disabled />
              : <MarketplaceCart auth={auth} visible={showCart} />}
            {builder.custom
              ? builder.order
              : (
                <Button nativeButton={false} render={<a href={orderHref} />} onClick={startOrder}>
                  {t('ORDER_NOW', 'Order now')}
                </Button>
                )}
            {builder.custom && builder.trigger}
          </Actions>
        </Inner>
      </Bar>
      {builder.custom && builder.sheet}
      <LazyAddressSheet {...sheetProps} />
      {authPage && !auth && (
        <LazyDialog open onClose={() => { if (!authLoading) closeAuth() }} width={AUTH_WINDOW_WIDTH} closeOnBackdrop={!authLoading}>
          {authPage === 'login' && (
            <LoginForm
              notificationState={notificationState}
              handleSuccessLogin={(user) => user && closeAuth()}
              onAuthLoadingChange={setAuthLoading}
              elementLinkToSignup={link('signup', t('CREATE_ACCOUNT', 'Create account'))}
              elementLinkToForgotPassword={link('forgotpassword', t('RESET_PASSWORD', 'Reset password'))}
              useLoginByCellphone
              isPopup
            />
          )}
          {authPage === 'signup' && (
            <SignUpForm
              notificationState={notificationState}
              elementLinkToLogin={link('login', t('LOGIN', 'Login'))}
              useLoginByCellphone
              useChekoutFileds
              handleSuccessSignup={(user) => {
                closeAuth()
                login({ user, token: user?.session?.access_token })
              }}
              isPopup
              closeModal={closeAuth}
            />
          )}
          {authPage === 'forgotpassword' && (
            <ForgotPasswordForm elementLinkToLogin={link('login', t('LOGIN', 'Login'))} isPopup />
          )}
        </LazyDialog>
      )}
    </>
  )
}
