import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route } from 'react-router-dom'
import { readChosenStore, saveChosenStore } from '~/utils/franchiseStore'
import { resetFranchiseStoresCache } from '~/pages/Landing/useFranchiseStores'
import { PlatformThemeProvider, themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { LocationsPage } from '..'
import { areasOf, countyOf } from '../counties'
import { MAP_HEIGHT, MAP_WIDTH, dotPositions } from '../editorial/dotMap'
import { LIST_SHOWN } from '../editorial/View'

// `/locations` of a franchise whose home is "Editorial": the same stubs as Locations.test.jsx, the home page's header and footer stood in
// (the chrome of the chosen home, not the Editorial one).
const scene = vi.hoisted(() => ({ order: null, changeType: null, configs: {} }))

vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [scene.order, { changeType: scene.changeType }]
}))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [{ loading: false, configs: scene.configs }] }))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test/v400/en/demo', appId: 'test', appInternalName: 'website', language: 'en' }] }))
vi.mock('~/components/HelmetTags', () => ({ HelmetTags: ({ helmetMetaTags }) => <i data-testid='helmet-tags' data-title={helmetMetaTags.title} /> }))
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: null, loading: false }) }))
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header data-testid='header' /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='footer' /> }))
// the home's design (its own header and footer) is not what this page tests: the generic chrome stands in
vi.mock('../../Landing/templates', () => ({ useLandingSections: () => ({ sections: undefined, ready: true }) }))
vi.mock('../../Landing/useFranchiseStores', async (importOriginal) => ({ ...(await importOriginal()), useMainStore: () => ({ store: null, loading: false }) }))

const allDay = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const never = Array.from({ length: 7 }, () => ({ enabled: false, lapses: [] }))
const store = (id, name, address, lat, lng, extra = {}) => ({ id, name, slug: name.toLowerCase().replace(/\W+/g, '-'), address, phone: `555 000 ${id}`, location: { lat, lng }, timezone: 'UTC', schedule: allDay, open: true, online_ordering: true, ...extra })
const STORES = [
  store(1, 'Troy', '3176 Rochester Rd, Troy, MI 48083, USA', 42.5656, -83.1276),
  store(2, 'Warren', '27980 Hoover Rd, Warren, MI, USA', 42.5, -83.006),
  store(3, 'Canton', '7230 N. Sheldon Rd., Canton, MI, USA', 42.337, -83.478, { schedule: never }),
  store(4, 'Muskegon', '2806 S. Getty Rd., Muskegon, MI, USA', 43.201, -86.224),
  store(5, 'Utica', '8315 Hall Rd, Utica, MI, USA', 42.626, -83.029, { online_ordering: false }),
  store(6, 'Ann Arbor', '695 S Maple Rd, Ann Arbor, MI 48103, USA', 42.274, -83.779)
]
const MANY = [...STORES, ...[7, 8, 9, 10].map((id) => store(id, `Warren ${id}`, `${id} Van Dyke, Warren, MI, USA`, 42.5 + id / 1000, -83.03))]

const theme = ({ home = 'editorial', experience = 'full_website' } = {}) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience, franchise_id: 7, name: 'Buscemi' }
  values.components.landing.base.franchise_home = home
  return values
})

let at
const reply = (stores) => ({ ok: true, status: 200, json: async () => ({ error: false, result: stores, pagination: { total_pages: 1 } }) })
const mount = (path = '/locations', { stores = STORES, ...options } = {}) => {
  global.fetch = vi.fn(async () => reply(stores))
  return render(
    <PlatformThemeProvider theme={theme(options)}>
      <MemoryRouter initialEntries={[path]}>
        <Route exact path={['/locations', '/locations/:slug']}><LocationsPage /></Route>
        <Route render={({ location }) => { at = location.pathname; return null }} />
      </MemoryRouter>
    </PlatformThemeProvider>
  )
}
const ready = () => screen.findByRole('heading', { level: 1, name: 'Find your Buscemi' })
const listed = (container) => [...container.querySelectorAll('li[data-store-card]:not([hidden]) h2')].map((node) => node.textContent)
const lit = (container) => [...container.querySelectorAll('[data-location-map] .dot:not([data-dim])')].map((node) => Number(node.dataset.storeId)).sort((a, b) => a - b)
const detail = (container) => within(container.querySelector('[data-location-detail]'))

beforeEach(() => {
  resetFranchiseStoresCache()
  window.localStorage.clear()
  scene.configs = {}
  scene.changeType = vi.fn(async () => {})
  scene.order = { loading: false, options: { type: 1 }, carts: {} }
})
afterEach(() => {
  delete window.__LOCATIONS__
  delete navigator.geolocation
})

describe('which look /locations takes', () => {
  it('the editorial home: the chosen home\'s header and footer, the number of stores and the editorial page', async () => {
    const { container } = mount()
    await ready()
    expect(container.querySelector('[data-layout="editorial"]')).toBeTruthy()
    expect(container.querySelector('[data-location-count]').textContent).toBe('6')
    expect(screen.getByTestId('header')).toBeTruthy()
    expect(screen.getByTestId('footer')).toBeTruthy()
  })

  it.each(['brand', 'my_store'])('the `%s` home keeps the page as it was', async (home) => {
    const { container } = mount('/locations', { home })
    expect(await screen.findByRole('link', { name: 'Troy' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Our locations' })).toBeTruthy()
    expect(container.querySelector('[data-layout="list_map"]')).toBeTruthy()
    expect(container.querySelector('[data-layout="editorial"]')).toBeNull()
    expect(screen.getByTestId('header')).toBeTruthy()
  })

  it('a site that is not a full website has no home, so no editorial look either', async () => {
    const { container } = mount('/locations', { experience: 'ordering_only' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Our locations' })).toBeTruthy()
    expect(container.querySelector('[data-layout="editorial"]')).toBeNull()
  })
})

describe('the editorial list', () => {
  it('every store by name with its address, phone and status, and a link to its page', async () => {
    const { container } = mount()
    await ready()
    expect(listed(container)).toEqual(['Ann Arbor', 'Canton', 'Muskegon', 'Troy', 'Utica', 'Warren'])
    const troy = within(container.querySelector('li[data-store-id="1"]'))
    expect(troy.getByRole('link', { name: 'Troy' }).getAttribute('href')).toBe('/locations/troy')
    expect(troy.getByRole('link', { name: '555 000 1' }).getAttribute('href')).toBe('tel:5550001')
    expect(troy.getByText(/^Open now/)).toBeTruthy()
    expect(within(container.querySelector('li[data-store-id="3"]')).getByText('Closed now')).toBeTruthy()
    expect(container.querySelector('[data-location-open]').textContent).toBe('5 open now')
    // phone only: "Call" and no way to order; no photo, services or holiday hours are made up
    const utica = within(container.querySelector('li[data-store-id="5"]'))
    expect(utica.queryByRole('link', { name: /^Order here/ })).toBeNull()
    expect(utica.getByRole('link', { name: 'Call Utica' })).toBeTruthy()
    expect(container.querySelector('li img')).toBeNull()
  })

  it('the county filters with their counts narrow the list and the map together', async () => {
    const { container } = mount()
    await ready()
    const group = screen.getByRole('group', { name: 'Filter by area' })
    expect([...group.querySelectorAll('[data-area]')].map((chip) => chip.textContent)).toEqual(['All 6', 'Macomb 2', 'Oakland 1', 'Wayne 1', 'Elsewhere 2'])
    expect(lit(container)).toEqual([1, 2, 3, 4, 5, 6])
    fireEvent.click(within(group).getByRole('button', { name: 'Macomb 2' }))
    expect(listed(container)).toEqual(['Utica', 'Warren'])
    expect(lit(container)).toEqual([2, 5])
    expect(detail(container).getByRole('heading', { level: 2, name: 'Utica' })).toBeTruthy()
    fireEvent.click(within(group).getByRole('button', { name: 'All 6' }))
    expect(lit(container)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('the search narrows both, says when nothing matches and offers every store again; "Open now" too', async () => {
    const { container } = mount()
    await ready()
    const box = screen.getByRole('searchbox', { name: 'City, ZIP or street' })
    fireEvent.change(box, { target: { value: 'hoover' } })
    expect(listed(container)).toEqual(['Warren'])
    expect(lit(container)).toEqual([2])
    expect(container.querySelector('[data-location-showing]').textContent).toBe('Showing 1 of 1 stores.')
    fireEvent.change(box, { target: { value: 'nowhere' } })
    expect(listed(container)).toEqual([])
    expect(lit(container)).toEqual([])
    expect(container.querySelector('[data-location-detail]')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show every store' }))
    expect(listed(container)).toHaveLength(6)
    expect(document.activeElement).toBe(box)
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(lit(container)).toEqual([1, 2, 4, 5, 6])
  })

  it('a search no store says, with the project\'s Mapbox token, lists the stores from that place; a far place is not believed', async () => {
    scene.configs = { map_box_token: { value: 'pk.test' } }
    const { container } = mount()
    await ready()
    const place = (lat, lng) => vi.fn(async () => ({ ok: true, json: async () => ({ features: [{ geometry: { coordinates: [lng, lat] } }] }) }))
    global.fetch = place(42.27, -83.78)
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: '48105' } })
    fireEvent.submit(box.closest('form'))
    await waitFor(() => expect(listed(container)[0]).toBe('Ann Arbor'))
    expect(listed(container)).toHaveLength(6)
    global.fetch = place(19.4, -99.1)
    fireEvent.change(box, { target: { value: '06600' } })
    fireEvent.submit(box.closest('form'))
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(listed(container)).toEqual([])
  })

  it('"Use my location" puts the closest first and selects it; a refusal says so and keeps the list', async () => {
    const { container } = mount()
    await ready()
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok, no) => no({ code: 1 }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    expect(await screen.findByText('We could not get your location. Search by city or street instead.')).toBeTruthy()
    expect(listed(container)).toHaveLength(6)
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok) => ok({ coords: { latitude: 42.5, longitude: -83.01 } }) } })
    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }))
    await waitFor(() => expect(listed(container)[0]).toBe('Warren'))
    expect(detail(container).getByRole('heading', { level: 2, name: 'Warren' })).toBeTruthy()
    expect(container.querySelector('[data-location-map] .dot[data-selected]').dataset.storeId).toBe('2')
  })

  it('"Store details" and a dot select the same store: its week with today marked, its phone and the way to its page', async () => {
    const { container } = mount()
    await ready()
    expect(detail(container).getByRole('heading', { level: 2, name: 'Ann Arbor' })).toBeTruthy()
    fireEvent.click(screen.getByRole('link', { name: 'Store details: Warren' }))
    expect(at).toBe('/locations')
    expect(detail(container).getByRole('heading', { level: 2, name: 'Warren' })).toBeTruthy()
    expect(container.querySelector('li[data-selected]').dataset.storeId).toBe('2')
    expect(container.querySelectorAll('[data-location-week] tbody tr')).toHaveLength(7)
    expect(container.querySelectorAll('[data-location-week] tr[aria-current="date"]')).toHaveLength(1)
    expect(detail(container).getByRole('link', { name: 'Store page' }).getAttribute('href')).toBe('/locations/warren')
    fireEvent.click(container.querySelector('[data-location-map] .dot[data-store-id="4"]'))
    expect(detail(container).getByRole('heading', { level: 2, name: 'Muskegon' })).toBeTruthy()
  })

  it('shows the first stores and every one is in the page with its link; "Show all" opens the rest', async () => {
    const { container } = mount('/locations', { stores: MANY })
    await ready()
    expect(listed(container)).toHaveLength(LIST_SHOWN)
    expect(container.querySelectorAll('li[data-store-card] h2 a[href^="/locations/"]')).toHaveLength(MANY.length)
    // a dot of a store past the cut brings its row into the list
    expect(listed(container)).not.toContain('Warren 9')
    fireEvent.click(container.querySelector('[data-location-map] .dot[data-store-id="9"]'))
    expect(listed(container)).toContain('Warren 9')
    expect(container.querySelector('[data-location-showing]').textContent).toBe(`Showing ${LIST_SHOWN + 1} of ${MANY.length} stores.`)
    fireEvent.click(screen.getByRole('button', { name: `Show all ${MANY.length} stores` }))
    expect(listed(container)).toHaveLength(MANY.length)
    expect(document.activeElement.getAttribute('href')).toBe('/locations/warren-8')
    expect(screen.queryByRole('button', { name: /^Show all/ })).toBeNull()
  })

  it('the store the visitor chose shows even past the cut', async () => {
    saveChosenStore(7, MANY[8], 1)
    const { container } = mount('/locations', { stores: MANY })
    await ready()
    expect(listed(container)).toContain('Warren 9')
    expect(within(container.querySelector('li[data-store-id="9"]')).getByText('Your store')).toBeTruthy()
  })

  it('a position that arrives after the visitor typed does not undo what they typed', async () => {
    const { container } = mount()
    await ready()
    let answer
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: (ok) => { answer = ok } } })
    const button = screen.getByRole('button', { name: 'Use my location' })
    fireEvent.click(button)
    const box = screen.getByRole('searchbox')
    fireEvent.change(box, { target: { value: 'troy' } })
    answer({ coords: { latitude: 42.5, longitude: -83.01 } })
    await waitFor(() => expect(button.disabled).toBe(false))
    expect(box.value).toBe('troy')
    expect(listed(container)).toEqual(['Troy'])
  })

  it('"Order here" remembers the store; the stores by area have each county\'s count and cities', async () => {
    const { container } = mount()
    await ready()
    fireEvent.click(screen.getByRole('link', { name: 'Order here, Troy' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 1, slug: 'troy' }))
    const areas = within(container.querySelector('[data-location-areas]'))
    expect(areas.getByRole('heading', { level: 3, name: 'Macomb County' }).parentElement.textContent).toBe('2Macomb CountyUtica and Warren')
    expect(areas.getByRole('heading', { level: 3, name: 'Elsewhere' }).parentElement.textContent).toBe('2ElsewhereAnn Arbor and Muskegon')
  })

  it('stores with no county to tell: no area filters and no "by area", the rest as always', async () => {
    const { container } = mount('/locations', { stores: [store(1, 'Katy', '9 Katy Fwy, Katy, TX 77450, USA', 29.78, -95.8)] })
    await ready()
    expect(container.querySelector('[data-area]')).toBeNull()
    expect(container.querySelector('[data-location-areas]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Open now' })).toBeTruthy()
  })
})

describe('the editorial page of one store', () => {
  it('name, status, address, phone, the week, "Order pickup" (which sets the type) and "Directions"', async () => {
    scene.configs = { order_types_allowed: { value: '1|2' } }
    const { container } = mount('/locations/warren')
    expect(await screen.findByRole('heading', { level: 1, name: 'Warren' })).toBeTruthy()
    expect(screen.getByTestId('header')).toBeTruthy()
    expect(screen.getByText(/^Open now/)).toBeTruthy()
    expect(detail(container).getByRole('link', { name: '555 000 2' })).toBeTruthy()
    expect(container.querySelectorAll('[data-location-week] tbody tr')).toHaveLength(7)
    expect(screen.getByRole('link', { name: 'Directions' }).getAttribute('href')).toBe('https://www.google.com/maps/dir/?api=1&destination=42.5%2C-83.006')
    expect(screen.getByTestId('helmet-tags').dataset.title).toBe('Warren · Buscemi')
    fireEvent.click(screen.getByRole('link', { name: 'Order pickup' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 2 }))
    expect(scene.changeType).toHaveBeenCalledWith(2)
  })

  it('without pickup it is "Order here"; a closed store without scheduling only has the ways to reach it', async () => {
    scene.configs = { order_types_allowed: { value: '1' } }
    const { unmount } = mount('/locations/warren')
    expect(await screen.findByRole('link', { name: 'Order here' })).toBeTruthy()
    unmount()
    resetFranchiseStoresCache()
    mount('/locations/canton')
    expect(await screen.findByRole('heading', { level: 1, name: 'Canton' })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Order|Schedule/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Call Canton' })).toBeTruthy()
  })

  it('"Schedule for later" of a closed store keeps the type of the order, with pickup allowed', async () => {
    scene.configs = { order_types_allowed: { value: '1|2' }, preorder_status_enabled: { value: '1' } }
    mount('/locations/canton')
    fireEvent.click(await screen.findByRole('link', { name: 'Schedule for later' }))
    await waitFor(() => expect(readChosenStore(7)).toMatchObject({ id: 3 }))
    expect(scene.changeType).not.toHaveBeenCalled()
  })

  it('a store that tells no hours has no week', async () => {
    const { container } = mount('/locations/troy', { stores: [store(1, 'Troy', '1 Main, Troy, MI, USA', 42.5, -83, { schedule: undefined })] })
    expect(await screen.findByRole('heading', { level: 1, name: 'Troy' })).toBeTruthy()
    expect(container.querySelector('[data-location-week]')).toBeNull()
  })

  it('a slug no store has is still the 404', async () => {
    mount('/locations/nowhere')
    expect(await screen.findByText('PAGE NOT FOUND')).toBeTruthy()
  })
})

describe('counties and the drawn map', () => {
  it('the county is told by the city, only in Michigan', () => {
    expect(countyOf('3176 Rochester Rd, Troy, MI 48083, USA')).toBe('Oakland')
    expect(countyOf('24845 Van Dyke, Center Line, MI, USA')).toBe('Macomb')
    expect(countyOf('1 River St, Troy, NY 12180, USA')).toBeNull()
    expect(countyOf('695 S Maple Rd, Ann Arbor, MI 48103')).toBeNull()
    expect(countyOf('Calle Mayor 1, Madrid')).toBeNull()
    expect(areasOf([{ address: '9 Katy Fwy, Katy, TX, USA' }])).toEqual([])
  })

  it('the dots keep inside the box; a store across the state is pinned to the edge toward it', () => {
    const dots = dotPositions(STORES)
    expect(dots).toHaveLength(6)
    dots.forEach(({ x, y }) => {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(MAP_WIDTH)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(MAP_HEIGHT)
    })
    expect(dots.filter((dot) => dot.off).map((dot) => [dot.store.name, dot.off])).toEqual([['Muskegon', 'west']])
    // north is up: Utica is above Warren
    const y = (name) => dots.find((dot) => dot.store.name === name).y
    expect(y('Utica')).toBeLessThan(y('Warren'))
    expect(dotPositions([STORES[0]])[0]).toMatchObject({ x: MAP_WIDTH / 2, y: MAP_HEIGHT / 2, off: null })
    expect(dotPositions([{ id: 1, location: { lat: 0, lng: 0 } }])).toEqual([])
    // two stores far apart: the far one goes to the edge, not on top of the other
    expect(dotPositions([STORES[0], STORES[3]]).map((dot) => dot.off)).toEqual([null, 'west'])
  })
})
