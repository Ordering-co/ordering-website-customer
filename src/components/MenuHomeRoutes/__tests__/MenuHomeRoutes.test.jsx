import React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Switch } from 'react-router-dom'
import { ThemeProvider } from 'styled-components'
import { buildAppTheme } from '../../../utils/appTheme'
import { buildLocalTheme, envelope } from '../../../utils/__tests__/fixtures/themeFixtures'
import { isFullWebsite, singleStoreSlug } from '../../../utils/siteSettings'
import { singleBusinessHomePath } from '../../../utils/singleStore'
import { LANDING_SSR_ID, LANDING_SSR_STYLE_ID } from '../../../pages/Landing/ssrSwap'
import { HOME_STATE, keepsHome } from '../../../utils/homeNavigation'
import { menuHomeRoutes } from '../index'

// loadable never resolves under jsdom here: React.lazy does the same job
vi.mock('@loadable/component', async () => {
  const { lazy, Suspense, createElement } = await import('react')
  return {
    default: (load) => {
      const Lazy = lazy(() => load().then((module) => ({ default: module.default ?? module })))
      return (props) => createElement(Suspense, { fallback: null }, createElement(Lazy, props))
    }
  }
})
vi.mock('../../../pages/Home', () => ({ default: () => <div>menu-home</div> }))
vi.mock('../../../pages/Landing', () => ({ default: () => <div>landing</div> }))
vi.mock('../../../pages/StoreSelector', () => ({ default: () => <div>store-selector</div> }))
vi.mock('../../../pages/FranchiseMenu', () => ({ default: () => <div>brand-menu</div> }))

const SITES = {
  'one store': { mode: 'single_store', business_slug: 'my-store' },
  franchise: { mode: 'franchise', franchise_slug: 'my-franchise' },
  marketplace: { mode: 'marketplace' }
}

// App.js's flags for a site, the way it derives them from the theme
const SHORT_URLS = { business_url_template: '/:business_slug' }
const appFlags = (site, experience, extra = {}, urls = SHORT_URLS) => {
  const theme = buildAppTheme(buildLocalTheme(), envelope({ site: { ...site, experience } }, { complete: false }))
  const slug = singleStoreSlug(theme, {})
  const fullWebsite = isFullWebsite(theme)
  const singleBusinessHome = singleBusinessHomePath({ site: urls, slug, businessSlug: slug, direct: true, fullWebsite })
  return {
    theme,
    fullWebsite,
    singleBusinessActive: !!slug,
    singleBusinessHome,
    homeOrderLocationRedirectPath: slug ? singleBusinessHome : '/search',
    ...extra
  }
}

// The real Switch with the home routes before '/:business_slug', as in App.js
const visit = async (url, appFlags) => {
  const { theme, ...flags } = appFlags
  const { container, unmount } = render(
    <ThemeProvider theme={theme}>
    <MemoryRouter initialEntries={[url]}>
      <Switch>
        {menuHomeRoutes(flags)}
        <Route path='/verify'><div>verify</div></Route>
        <Route exact path='/search'><div>search</div></Route>
        <Route exact path='/store/:business_slug' render={({ match }) => <div>business:{match.params.business_slug}</div>} />
        <Route exact path='/:business_slug' render={({ match }) => <div>business:{match.params.business_slug}</div>} />
      </Switch>
      <Route render={({ location }) => <div data-testid='at'>{location.pathname + location.search}</div>} />
    </MemoryRouter>
    </ThemeProvider>
  )
  const body = () => container.querySelector('[data-testid="at"]').previousSibling?.textContent ?? ''
  await waitFor(() => expect(body(), container.innerHTML).not.toBe(''))
  const result = { at: screen.getByTestId('at').textContent, body: body() }
  unmount()
  return result
}

describe.each(Object.entries(SITES))('%s', (name, site) => {
  // a franchise's menu is its store selector ; the marketplace's, its home
  const menu = name === 'one store' ? 'business:my-store' : name === 'franchise' ? 'store-selector' : 'menu-home'
  const menuAt = name === 'one store' ? '/my-store' : null

  it('ordering only: \'/\' and \'/home\' are the menu, \'/order\' a business slug', async () => {
    const flags = appFlags(site, 'ordering_only')
    expect(await visit('/', flags)).toEqual({ at: menuAt ?? '/', body: menu })
    expect(await visit('/home', flags)).toEqual({ at: menuAt ?? '/home', body: menu })
    expect(await visit('/order', flags)).toEqual({ at: '/order', body: 'business:order' })
  })

  it('full website: \'/\' is the landing, \'/order\' the menu, \'/home\' goes to \'/order\' keeping the query', async () => {
    const flags = appFlags(site, 'full_website')
    expect(await visit('/', flags)).toEqual({ at: '/', body: 'landing' })
    expect(await visit('/order', flags)).toEqual({ at: menuAt ?? '/order', body: menu })
    expect(await visit('/home?lat=1', flags)).toEqual({ at: menuAt ?? '/order?lat=1', body: menu })
  })
})

describe('the decision tree of the menu home', () => {
  it('full website: the landing is public, the menu asks to verify', async () => {
    const flags = appFlags(SITES.marketplace, 'full_website', { isUserVerifyRequired: true })
    expect(await visit('/', flags)).toEqual({ at: '/', body: 'landing' })
    expect(await visit('/order', flags)).toEqual({ at: '/verify', body: 'verify' })
  })

  it('full website: the kiosk opens on its menu, not the landing', async () => {
    expect(await visit('/', appFlags(SITES.marketplace, 'full_website', { isKioskApp: true }))).toEqual({ at: '/', body: 'menu-home' })
  })

  it('an old integration link  is a plain query: the landing on a full website, the menu on ordering only', async () => {
    const query = '?integration_token=tok&integration_code=legacy'
    expect((await visit(`/${query}`, appFlags(SITES.marketplace, 'ordering_only'))).body).toBe('menu-home')
    expect((await visit(`/${query}`, appFlags(SITES.marketplace, 'full_website'))).body).toBe('landing')
    expect((await visit(`/order${query}`, appFlags(SITES.marketplace, 'full_website'))).body).toBe('menu-home')
  })

  it('\'/home\' shows the menu with the custom order even with an address; \'/\' goes to the search', async () => {
    const flags = appFlags(SITES.marketplace, 'ordering_only', { customOrderEnabled: true, shouldRedirectHomeToOrderLocation: true })
    expect((await visit('/home', flags)).body).toBe('menu-home')
    expect(await visit('/', flags)).toEqual({ at: '/search', body: 'search' })
  })
})

describe('a franchise\'s menu is the store selector, not the marketplace home', () => {
  it('on both experiences, where the home was', async () => {
    expect(await visit('/', appFlags(SITES.franchise, 'ordering_only'))).toEqual({ at: '/', body: 'store-selector' })
    expect(await visit('/home', appFlags(SITES.franchise, 'ordering_only'))).toEqual({ at: '/home', body: 'store-selector' })
    expect(await visit('/order', appFlags(SITES.franchise, 'full_website'))).toEqual({ at: '/order', body: 'store-selector' })
    expect(await visit('/', appFlags(SITES.marketplace, 'ordering_only'))).toEqual({ at: '/', body: 'menu-home' })
  })

  it('the order\'s address does not send it to the listing (the selector uses it); the marketplace is sent', async () => {
    const located = { shouldRedirectHomeToOrderLocation: true }
    expect(await visit('/', appFlags(SITES.franchise, 'ordering_only', located))).toEqual({ at: '/', body: 'store-selector' })
    expect(await visit('/', appFlags(SITES.marketplace, 'ordering_only', located))).toEqual({ at: '/search', body: 'search' })
  })

  it('verify, the kiosk and the custom order keep their precedence', async () => {
    expect((await visit('/', appFlags(SITES.franchise, 'ordering_only', { isUserVerifyRequired: true }))).body).toBe('verify')
    expect((await visit('/', appFlags(SITES.franchise, 'ordering_only', { isKioskApp: true }))).body).toBe('menu-home')
    expect((await visit('/home', appFlags(SITES.franchise, 'ordering_only', { customOrderEnabled: true }))).body).toBe('menu-home')
  })

  it('a site that names a single store goes to the store, as before', async () => {
    const flags = appFlags(SITES.franchise, 'ordering_only', { singleBusinessActive: true, singleBusinessHome: '/my-store' })
    expect(await visit('/', flags)).toEqual({ at: '/my-store', body: 'business:my-store' })
  })

  it('menu-first keeps the landing and order context query and opens the selector for an explicit change', async () => {
    const franchise = { ...SITES.franchise, franchise_store_choice: 'menu_first' }
    const full = appFlags(franchise, 'full_website')
    const orderingOnly = appFlags(franchise, 'ordering_only')
    const context = '?order_type=1&address=77375&lat=30&lng=-95'
    expect(await visit('/', full)).toEqual({ at: '/', body: 'landing' })
    expect(await visit(`/order${context}`, full)).toEqual({ at: `/order${context}`, body: 'brand-menu' })
    expect(await visit(`/${context}`, orderingOnly)).toEqual({ at: `/${context}`, body: 'brand-menu' })
    expect(await visit(`/order${context}&change_store=1`, full)).toEqual({ at: `/order${context}&change_store=1`, body: 'store-selector' })
  })
})

describe('a store whose slug is `order` (the full website\'s menu address)', () => {
  const orderStore = { mode: 'single_store', business_slug: 'order' }

  it('full website: the single store goes to /store/order, which the Switch routes to the store', async () => {
    const flags = appFlags(orderStore, 'full_website')
    expect(flags.singleBusinessHome).toBe('/store/order')
    expect(await visit('/order', flags)).toEqual({ at: '/store/order', body: 'business:order' })
    expect(await visit('/home', flags)).toEqual({ at: '/store/order', body: 'business:order' })
    // the redirect to the order's location is the same address
    const located = appFlags(orderStore, 'full_website', { shouldRedirectHomeToOrderLocation: true })
    expect(await visit('/order', located)).toEqual({ at: '/store/order', body: 'business:order' })
  })

  it('a template with a query falls back to the short address, which takes the same way out', async () => {
    const flags = appFlags(orderStore, 'full_website', {}, { business_url_template: '/store?store=:business_slug' })
    expect((await visit('/order', flags)).at).toBe('/store/order')
  })

  it('ordering only: nothing changes, the store stays at /order', async () => {
    const flags = appFlags(orderStore, 'ordering_only')
    expect(flags.singleBusinessHome).toBe('/order')
    expect(await visit('/', flags)).toEqual({ at: '/order', body: 'business:order' })
  })
})

describe('the Custom Order on the menu', () => {
  const session = { auth: { id: 1 }, singleBusinessActive: true, singleBusinessHome: '/my-store', customOrderEnabled: true }

  it('a single store with a session and the flag on: \'/order\' is the store, \'/home\' the menu with the custom order', async () => {
    const flags = appFlags(SITES['one store'], 'full_website', session)
    expect(await visit('/order', flags)).toEqual({ at: '/my-store', body: 'business:my-store' })
    expect(await visit('/home', flags)).toEqual({ at: '/home', body: 'menu-home' })
    // without the flag, '/home' goes on to '/order' (the store), keeping the query
    expect(await visit('/home?lat=1', { ...flags, customOrderEnabled: false })).toEqual({ at: '/my-store', body: 'business:my-store' })
  })

  it('the order is verify, kiosk, Custom Order (\'/home\'), the order\'s location, the single store, the home', async () => {
    const flags = appFlags(SITES['one store'], 'full_website', { ...session, shouldRedirectHomeToOrderLocation: true, homeOrderLocationRedirectPath: '/search' })
    expect((await visit('/order', { ...flags, isUserVerifyRequired: true })).body).toBe('verify')
    expect((await visit('/home', { ...flags, isUserVerifyRequired: true })).body).toBe('verify')
    expect((await visit('/order', { ...flags, isKioskApp: true })).body).toBe('menu-home')
    expect((await visit('/home', flags)).body).toBe('menu-home') // the Custom Order before the location
    expect(await visit('/order', flags)).toEqual({ at: '/search', body: 'search' }) // '/order' has no Custom Order
  })
})

describe('the server\'s paint of \'/\' goes away with the screen that takes the landing\'s place', () => {
  const paint = () => {
    document.body.insertAdjacentHTML('afterbegin', `<div id="${LANDING_SSR_ID}">ssr</div><style id="${LANDING_SSR_STYLE_ID}"></style>`)
    return () => [LANDING_SSR_ID, LANDING_SSR_STYLE_ID].map((id) => !!document.getElementById(id))
  }

  it('the kiosk\'s menu takes it out as it mounts', async () => {
    const present = paint()
    expect(await visit('/', appFlags(SITES.marketplace, 'full_website', { isKioskApp: true }))).toEqual({ at: '/', body: 'menu-home' })
    expect(present()).toEqual([false, false])
  })

  it('the landing leaves it to its own swap (the page takes it out after painting)', async () => {
    const present = paint()
    expect((await visit('/', appFlags(SITES.marketplace, 'full_website'))).body).toBe('landing')
    expect(present()).toEqual([true, true])
    document.getElementById(LANDING_SSR_ID).remove()
    document.getElementById(LANDING_SSR_STYLE_ID).remove()
  })
})

// a customer with an address who opens '/' is sent to the listing, unless the navigation asks for the home
// (the listing's «Home» link, or the home itself when a store is touched before the address). App.js derives the flag
// from its own location the same way: `hasOrderSearchLocation && !keepsHome(location)`.
describe('the home with an address (state `home`)', () => {
  const AppLike = ({ flags }) => (
    <Route
      render={({ location }) => (
        <Switch>
          {menuHomeRoutes({ ...flags, shouldRedirectHomeToOrderLocation: !flags.isKioskApp && !flags.customOrderEnabled && !keepsHome(location) })}
          <Route exact path='/search'><div>search</div></Route>
          <Route exact path='/:business_slug' render={({ match }) => <div>business:{match.params.business_slug}</div>} />
        </Switch>
      )}
    />
  )
  const open = async (entry, flags) => {
    const { container, unmount } = render(<MemoryRouter initialEntries={[entry]}><AppLike flags={flags} /></MemoryRouter>)
    await waitFor(() => expect(container.textContent).not.toBe(''))
    const text = container.textContent
    unmount()
    return text
  }
  const marketplace = appFlags(SITES.marketplace, 'ordering_only')

  it('the direct entry still goes on to the listing', async () => {
    expect(await open('/', marketplace)).toBe('search')
    expect(await open({ pathname: '/', state: {} }, marketplace)).toBe('search')
  })

  it('a navigation that carries `home` shows the home', async () => {
    expect(await open({ pathname: '/', state: HOME_STATE }, marketplace)).toBe('menu-home')
    expect(await open({ pathname: '/home', state: HOME_STATE }, marketplace)).toBe('menu-home')
  })

  it('the home of a full website (/order) too', async () => {
    const full = appFlags(SITES.marketplace, 'full_website')
    expect(await open('/order', full)).toBe('search')
    expect(await open({ pathname: '/order', state: HOME_STATE }, full)).toBe('menu-home')
  })

  it('a single store still goes to its own store', async () => {
    expect(await open({ pathname: '/', state: HOME_STATE }, appFlags(SITES['one store'], 'ordering_only'))).toBe('business:my-store')
  })
})
