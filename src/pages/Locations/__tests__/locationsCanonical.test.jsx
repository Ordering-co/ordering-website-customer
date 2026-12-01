import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, Route } from 'react-router-dom'
import { resetFranchiseStoresCache } from '~/pages/Landing/useFranchiseStores'
import { PlatformThemeProvider, themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { LocationsPage } from '..'

// the page's head is the real HelmetTags (react-helmet), over the `<link rel="canonical">` the Worker painted. Helmet owns
// the tag: the Worker marks its own with `data-react-helmet`, so going from one page to another never leaves two.
vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [{ loading: false, options: { type: 2 }, carts: {} }, { changeType: vi.fn(async () => {}) }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test/v400/en/demo', appId: 'test', appInternalName: 'website', language: 'en' }] }))
vi.mock('../../../contexts/CookieConsentContext', () => ({ useCookieConsent: () => ({ hasConsented: false }) }))
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: null, loading: false }) }))
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer /> }))
vi.mock('../../Landing/useFranchiseStores', async (importOriginal) => ({ ...(await importOriginal()), useMainStore: () => ({ store: 1 }) }))

const open24h = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const STORES = [
  { id: 1, name: 'Warren', slug: 'warren', address: '1 Hoover Rd, Warren', phone: '(555) 010-0001', location: { lat: 42.5, lng: -83 }, timezone: 'UTC', schedule: open24h, open: true, online_ordering: true }
]
const theme = themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, name: 'Buscemi' }
  return values
})

const canonicals = () => [...document.head.querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute('href'))

beforeEach(() => {
  resetFranchiseStoresCache()
  window.localStorage.clear()
  global.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ error: false, result: STORES, pagination: { total_pages: 1 } }) }))
  // what the Worker's HTML carries before the app starts
  const painted = document.createElement('link')
  painted.setAttribute('rel', 'canonical')
  painted.setAttribute('href', `${window.location.origin}/locations/warren`)
  painted.setAttribute('data-react-helmet', 'true')
  document.head.appendChild(painted)
})
afterEach(() => { document.head.querySelectorAll('link[rel="canonical"]').forEach((link) => link.remove()) })

describe('the canonical of /locations and /locations/:slug', () => {
  it('is one tag with the current page\'s URL, over the Worker\'s, when navigating between the two', async () => {
    const at = (path) => `${window.location.origin}${path}`
    render(
      <PlatformThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/locations/warren']}>
          <Route exact path={['/locations', '/locations/:slug']}><LocationsPage /></Route>
          <Link to='/locations'>to-list</Link>
          <Link to='/locations/warren'>to-one</Link>
        </MemoryRouter>
      </PlatformThemeProvider>
    )
    await waitFor(() => expect(canonicals()).toEqual([at('/locations/warren')]))
    fireEvent.click(screen.getByText('to-list'))
    await waitFor(() => expect(canonicals()).toEqual([at('/locations')]))
    fireEvent.click(screen.getByText('to-one'))
    await waitFor(() => expect(canonicals()).toEqual([at('/locations/warren')]))
  })
})
