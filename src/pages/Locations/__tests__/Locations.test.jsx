import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route } from 'react-router-dom'
import { readChosenStore } from '~/utils/franchiseStore'
import { resetFranchiseStoresCache, useFranchiseStores } from '~/pages/Landing/useFranchiseStores'
import { PlatformThemeProvider, themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { LocationsPage } from '..'
import { LOCATIONS_PATH, directionsUrl, locationDescription, locationPath, locationTitle, locationsDescription, locationsTitle } from '../locationsRoutes'

// What the page asks of its contexts is stood in for with what the test sets: the order (its type and carts), the API's root and the
// site's navigation. The stores come from a stubbed fetch, through the real hook and the real selector pieces.
const scene = vi.hoisted(() => ({ order: null, navigation: null }))

vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [scene.order, { changeType: vi.fn(async () => {}) }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test/v400/en/demo', appId: 'test', appInternalName: 'website', language: 'en' }] }))
vi.mock('~/components/HelmetTags', () => ({
  HelmetTags: ({ helmetMetaTags, fullTitle, canonicalUrl }) => <i data-testid='helmet-tags' data-title={helmetMetaTags.title} data-description={helmetMetaTags.description} data-full={String(!!fullTitle)} data-canonical={canonicalUrl} />
}))
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: scene.navigation, loading: false }) }))
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: ({ navigation }) => <header data-testid='header' data-links={navigation?.header?.length ?? 'none'} /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='footer' /> }))
// the home's design (its own header and footer) is not what this page tests: the generic chrome stands in
vi.mock('../../Landing/templates', () => ({ useLandingSections: () => ({ sections: undefined, ready: true }) }))
vi.mock('../../Landing/useFranchiseStores', async (importOriginal) => ({ ...(await importOriginal()), useMainStore: () => ({ store: 1 }) }))

const open24h = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const STORES = [
  { id: 1, name: 'Warren – Hoover Rd', slug: 'warren', address: '1 Hoover Rd, Warren', phone: '(555) 010-0001', location: { lat: 42.5, lng: -83 }, timezone: 'UTC', schedule: open24h, open: true, online_ordering: true },
  { id: 2, name: 'Troy', slug: 'troy', address: '2 Big Beaver, Troy', phone: '555 010 0002', location: { lat: 42.6, lng: -83.1 }, timezone: 'UTC', schedule: open24h, open: true, online_ordering: false }
]

const theme = (experience = 'full_website') => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience, franchise_id: 7, name: 'Buscemi' }
  return values
})

const reply = (stores) => ({ ok: true, status: 200, json: async () => ({ error: false, result: stores, pagination: { total_pages: 1 } }) })
let at
const mount = (path, { fetch = vi.fn(async () => reply(STORES)), experience } = {}) => {
  scene.order = { loading: false, options: { type: 2 }, carts: {} }
  global.fetch = fetch
  const view = render(
    <PlatformThemeProvider theme={theme(experience)}>
      <MemoryRouter initialEntries={[path]}>
        <Route exact path={['/locations', '/locations/:slug']}><LocationsPage /></Route>
        <Route render={({ location }) => { at = location.pathname; return null }} />
      </MemoryRouter>
    </PlatformThemeProvider>
  )
  return { ...view, fetch }
}
const head = () => screen.getByTestId('helmet-tags').dataset

beforeEach(() => {
  resetFranchiseStoresCache()
  scene.navigation = null
  window.localStorage.clear()
})
afterEach(() => { delete window.__LOCATIONS__ })

describe('/locations', () => {
  it('a skeleton in the page\'s own structure while the stores load, then every store linked to its page', async () => {
    const { container } = mount('/locations')
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Our locations' })).toBeTruthy()
    expect(await screen.findByRole('link', { name: 'Troy' })).toBeTruthy()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Troy', 'Warren – Hoover Rd'])
    expect(screen.getByRole('link', { name: 'Warren – Hoover Rd' }).getAttribute('href')).toBe('/locations/warren')
    // all of them, no skipping to one: it stays on the page
    expect(at).toBe('/locations')
  })

  it('keeps its map (the selector\'s list and map design is the only place the list has one)', async () => {
    const { container } = mount('/locations')
    await screen.findByRole('link', { name: 'Troy' })
    expect(container.querySelector('[data-doc-section="store-selector-map"]')).toBeTruthy()
  })

  it('asks the franchise\'s stores once, with the fields of the selector', async () => {
    const { fetch } = mount('/locations')
    await screen.findByRole('link', { name: 'Troy' })
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toContain('/franchises/7/businesses?params=id,name,slug,address,location,schedule,timezone,logo,open,today,phone,online_ordering,city')
  })

  it('a click on a name opens the store\'s page inside the app', async () => {
    mount('/locations')
    fireEvent.click(await screen.findByRole('link', { name: 'Troy' }))
    expect(at).toBe('/locations/troy')
  })

  it('"Order here" remembers the store and enters its menu; a phone-only store has only "Call"', async () => {
    mount('/locations')
    await screen.findByRole('link', { name: 'Troy' })
    const troy = screen.getByRole('link', { name: 'Troy' }).closest('[data-store-card]')
    expect(within(troy).queryByRole('button', { name: /^Order here/ })).toBeNull()
    expect(within(troy).getByText('Phone orders only')).toBeTruthy()
    expect(within(troy).getByRole('link', { name: 'Call Troy' }).getAttribute('href')).toBe('tel:5550100002')
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Warren – Hoover Rd' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 1, slug: 'warren' }))
  })

  it('the head tags say what the Worker\'s do: title, description, canonical', async () => {
    mount('/locations')
    await screen.findByRole('link', { name: 'Troy' })
    expect(head()).toMatchObject({ title: 'Locations · Buscemi', description: 'Addresses, hours and phone numbers for every Buscemi location.', canonical: `${window.location.origin}/locations`, full: 'true' })
  })

  it('a full website gets the home page\'s header and footer; any other franchise site, the app\'s own layout', async () => {
    scene.navigation = { source: 'custom', header: [{ type: 'page', target: 'x', order: 0, label: 'X' }], footer: [] }
    const { unmount } = mount('/locations')
    await screen.findByRole('link', { name: 'Troy' })
    expect(screen.getByTestId('header').dataset.links).toBe('1')
    expect(screen.getByTestId('footer')).toBeTruthy()
    unmount()
    mount('/locations', { experience: 'ordering_only' })
    await screen.findByRole('link', { name: 'Troy' })
    expect(screen.queryByTestId('header')).toBeNull()
  })

  it('the stores the Worker painted are the first render, with no skeleton; the page asks again quietly', async () => {
    window.__LOCATIONS__ = { stores: STORES }
    const { fetch, container } = mount('/locations')
    expect(screen.getByRole('link', { name: 'Troy' })).toBeTruthy()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(window.__LOCATIONS__).toBeUndefined()
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
  })

  it('the Worker\'s stores also seed the landing\'s list (the header, the footer and the main store read it), as the server render does', async () => {
    window.__LOCATIONS__ = { stores: STORES }
    const { fetch } = mount('/locations')
    const { result } = renderHook(() => useFranchiseStores(), { wrapper: ({ children }) => <PlatformThemeProvider theme={theme()}>{children}</PlatformThemeProvider> })
    expect(result.current).toMatchObject({ data: STORES, loading: false })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  })

  it('a read that fails says so with "Retry", which asks again', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(reply(STORES))
    mount('/locations', { fetch })
    expect(await screen.findByText('We couldn’t load the locations')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('link', { name: 'Troy' })).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('a franchise with no stores says there is none, with no list', async () => {
    mount('/locations', { fetch: vi.fn(async () => reply([])) })
    expect(await screen.findByText('No locations are available right now')).toBeTruthy()
  })
})

describe('/locations/:slug', () => {
  it('the store\'s page: name, status, address, phone, hours, order, call, directions and the way back', async () => {
    mount('/locations/warren')
    expect(await screen.findByRole('heading', { level: 1, name: 'Warren – Hoover Rd' })).toBeTruthy()
    expect(screen.getByText('1 Hoover Rd, Warren')).toBeTruthy()
    expect(screen.getByRole('link', { name: '(555) 010-0001' }).getAttribute('href')).toBe('tel:5550100001')
    expect(screen.getByText('every day')).toBeTruthy()
    expect(screen.getByText(/^Open · /)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Order here' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Call Warren – Hoover Rd' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Directions' }).getAttribute('href')).toBe('https://www.google.com/maps/dir/?api=1&destination=42.5%2C-83')
    expect(head()).toMatchObject({ title: 'Warren – Hoover Rd · Buscemi', description: 'Warren – Hoover Rd. Address: 1 Hoover Rd, Warren. Phone: (555) 010-0001.', canonical: `${window.location.origin}/locations/warren` })
    fireEvent.click(screen.getAllByRole('link', { name: 'All locations' })[0])
    expect(at).toBe('/locations')
  })

  it('"Order here" remembers the store and enters its menu', async () => {
    mount('/locations/warren')
    fireEvent.click(await screen.findByRole('link', { name: 'Order here' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 1, slug: 'warren' }))
  })

  it('a phone-only store has "Call" and "Phone orders only", and nothing to order', async () => {
    mount('/locations/troy')
    expect(await screen.findByRole('heading', { level: 1, name: 'Troy' })).toBeTruthy()
    expect(screen.getByText('Phone orders only')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Call Troy' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Order here|Schedule for later/ })).toBeNull()
  })

  it('a store the franchise does not have is the web\'s 404, without head tags of a page', async () => {
    mount('/locations/nowhere')
    expect(await screen.findByText('PAGE NOT FOUND')).toBeTruthy()
    expect(screen.queryByTestId('helmet-tags')).toBeNull()
  })
})

describe('what the page and the Worker say alike', () => {
  const t = (key, fallback) => fallback
  it('titles, descriptions and addresses', () => {
    expect(locationsTitle('Buscemi', t)).toBe('Locations · Buscemi')
    expect(locationsTitle('', t)).toBe('Locations')
    expect(locationTitle(STORES[1], 'Buscemi')).toBe('Troy · Buscemi')
    expect(locationsDescription('', t)).toBe('Addresses, hours and phone numbers for every location.')
    expect(locationDescription({ name: 'Troy' }, t)).toBe('Troy.')
    // an address or a phone that already ends in a dot does not double it
    expect(locationDescription({ name: 'Troy', address: 'Av. Central 1 Fl.', phone: '555' }, t)).toBe('Troy. Address: Av. Central 1 Fl. Phone: 555.')
    expect(locationDescription({ name: 'Troy', address: 'Av. Central 1 Fl.' }, t)).toBe('Troy. Address: Av. Central 1 Fl.')
    expect(locationPath('a b')).toBe('/locations/a%20b')
    expect(LOCATIONS_PATH).toBe('/locations')
  })

  it('directions go by the point, else by the address, else nowhere', () => {
    expect(directionsUrl({ location: { lat: 1, lng: 2 }, address: 'x' })).toBe('https://www.google.com/maps/dir/?api=1&destination=1%2C2')
    expect(directionsUrl({ location: { lat: 0, lng: 0 }, address: '1 Main St' })).toBe('https://www.google.com/maps/dir/?api=1&destination=1%20Main%20St')
    expect(directionsUrl({})).toBeNull()
  })
})
