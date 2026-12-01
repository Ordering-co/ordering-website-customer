import React, { useLayoutEffect } from 'react'
import loadable from '@loadable/component'
import { Redirect, Route, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '../../config'
import { franchiseStoreChoice, isFranchise } from '../../utils/siteSettings'
import { isFranchiseStoreSelectorRequest } from '../../utils/franchiseStore'
import { lazyRetry } from '../LazyRetry'
import { VerifyRedirect } from '../VerifyRoute'
import { PostLoginHomeGate } from '~ui/src/components/PostLoginHomeGate'
import { isLandingRequest, removeLandingSsr } from '../../pages/Landing/ssrSwap'

const HomePage = loadable(() => lazyRetry(() => import('../../pages/Home')))
const StoreSelectorPage = loadable(() => lazyRetry(() => import('../../pages/StoreSelector')))
const FranchiseMenuPage = loadable(() => lazyRetry(() => import('../../pages/FranchiseMenu')))
const LandingPage = loadable(() => lazyRetry(() => import('../../pages/Landing')))

/**
 * What the menu home renders (the ordering home: the store, the franchise's
 * store selector or brand menu, or the marketplace's home) on a route that `has` the
 * custom order: '/home' on both experiences.
 * Precedence: verify, kiosk, custom order, the redirect to
 * the order's location, the single store, the franchise's ordering entry, the home.
 * A franchise's site is not sent to the listing by the order's address (its
 * selector uses the address: who delivers there), so that redirect is skipped for it.
 */
const MenuHome = ({ p, has }) => {
  const theme = useTheme()
  const { search } = useLocation()
  // (the tests of the routes draw them without a theme: no theme is no franchise)
  const franchise = !!theme?.values && isFranchise(theme, settings)
  const home = <HomePage notificationState={p.notificationState} />
  if (p.isUserVerifyRequired) return <VerifyRedirect />
  if (p.isKioskApp) return home
  if (has.customOrder && p.customOrderEnabled) return home
  if (p.shouldRedirectHomeToOrderLocation && !franchise) return <Redirect to={p.homeOrderLocationRedirectPath} />
  if (p.singleBusinessActive) return <Redirect to={p.singleBusinessHome} />
  if (franchise) {
    return franchiseStoreChoice(theme) === 'menu_first' && !isFranchiseStoreSelectorRequest(search)
      ? <FranchiseMenuPage />
      : <StoreSelectorPage />
  }
  return <PostLoginHomeGate auth={p.auth} hasAddress={p.hasAddress} loading={p.loading}>{home}</PostLoginHomeGate>
}

const menuHome = (p, has) => <MenuHome p={p} has={has} />

// '/' of a full website when it is not the marketing page (the kiosk): the server's paint of the page goes
// away as the screen that takes its place mounts, not 10 s later (the guard's timer)
const InsteadOfLanding = ({ children }) => {
  useLayoutEffect(removeLandingSsr, [])
  return children
}

/**
 * The routes of the home, as children of a `<Switch>` (before '/:business_slug'):
 * - ordering only: '/' and '/home' are the menu home;
 * - full website: '/' is the marketing page (the kiosk's menu takes its place, `isLandingRequest`),
 *   '/order' the menu home (a single store's '/order' is always the store), '/home' the custom order when it is on
 *   and else a redirect to '/order' keeping the query.
 * `p`: the App's flags (see menuHome) plus `fullWebsite`.
 */
export const menuHomeRoutes = (p) => p.fullWebsite
  ? [
    <Route
      key='landing'
      exact
      path='/'
      render={() => isLandingRequest({ kiosk: p.isKioskApp })
        ? <LandingPage notificationState={p.notificationState} />
        : <InsteadOfLanding>{menuHome(p, {})}</InsteadOfLanding>}
    />,
    <Route key='order' exact path='/order'>{menuHome(p, {})}</Route>,
    <Route
      key='home'
      exact
      path='/home'
      render={({ location }) => p.customOrderEnabled
        ? menuHome(p, { customOrder: true })
        : <Redirect to={{ ...location, pathname: '/order' }} />}
    />
    ]
  : [
    <Route key='home' exact path='/home'>{menuHome(p, { customOrder: true })}</Route>,
    <Route key='root' exact path='/'>{menuHome(p, {})}</Route>
    ]
