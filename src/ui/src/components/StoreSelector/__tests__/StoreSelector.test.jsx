import React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route } from 'react-router-dom'
import settings from '~/config'
import { franchiseSlug } from '~/utils/siteSettings'
import { readChosenStore, saveChosenStore } from '~/utils/franchiseStore'
import { resetFranchiseStoresCache } from '~/pages/Landing/useFranchiseStores'
import { PlatformThemeProvider, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { StoreSelector, storeSelectorHref } from '../index'
import { countLabel } from '../parts'
import { useFranchiseLocations } from '../useFranchiseLocations'
import { whenLoaded } from '../../AddressList/__tests__/loadableNow'
import { openSearchScreen, searchOnScreen } from '../../../../../__tests__/helpers/searchScreen'

// What the page asks of its contexts is stood in for with what the test sets: the order (its type, address and carts),
// who delivers (the project's list), the window's width and the stand-ins of the pieces that load apart
const scene = vi.hoisted(() => ({
  order: null,
  changeType: null,
  delivering: { ids: [], loading: false, error: false },
  retryDeliverers: null,
  mounts: 0,
  lastProps: null,
  // the site's order types (`order_types_allowed`): a tuple that stays the same between renders, as the real context's
  configs: null,
  width: 1280
}))

// the search field opens its own screen , which is lazy: only it is drawn at once, the other lazy pieces keep their stand-ins
vi.mock('@loadable/component', async () => {
  const { loadableNow } = await import('../../AddressList/__tests__/loadableNow')
  return { default: (loader) => (/SearchScreen/.test(String(loader)) ? loadableNow(loader) : () => null) }
})
beforeAll(() => whenLoaded())
// the search field (read-only: its screen is where the term is typed) and its X
const searchField = (scope = screen) => scope.getByPlaceholderText('City, address or ZIP')

vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => scene.configs }))
vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [scene.order, { changeType: scene.changeType }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test/v400/en/demo', appId: 'test', appInternalName: 'website' }] }))
// (the real controller keeps its list while nothing changes: a new array on every render would loop the probe)
vi.mock('~components/components/BusinessList', async () => {
  const { useEffect, useMemo } = await import('react')
  return {
    BusinessList: ({ UIComponent, ...props }) => {
      // (one mount per question: the real controller starts each as loading, with nothing)
      useEffect(() => { scene.mounts += 1 }, [])
      scene.lastProps = props
      const { ids, loading, error, franchiseEnabled = true, fetched = true, pagination } = scene.delivering
      const businesses = useMemo(() => ids.map((id) => ({ id })), [ids])
      const list = useMemo(() => ({ businesses, loading, error, fetched }), [businesses, loading, error, fetched])
      return <UIComponent {...props} franchiseEnabled={franchiseEnabled} businessesList={list} paginationProps={pagination} getBusinesses={(...args) => scene.retryDeliverers(...args)} />
    }
  }
})
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width: scene.width, height: 800 }) }))
vi.mock('~ui/src/components/AddressOrderType', () => ({ AddressOrderType: () => <div data-testid='order-type' /> }))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({ LazyAddressSheet: ({ open }) => (open ? <div role='dialog' aria-label='Address sheet' /> : null) }))
vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ open, title, onClose, children }) => (open ? <div role='dialog' aria-label={title}>{children}<button type='button' aria-label='Close dialog' onClick={onClose} /></div> : null)
}))

const NIGHT = Date.UTC(2026, 10, 26, 3, 0)
const NOON = Date.UTC(2026, 10, 26, 15, 0)
const open9to21 = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 21, minute: 0 } }] }))
const HERE = { lat: 42.5, lng: -83 }
const ADDRESS = { address: '1 Main St, Warren', location: HERE }

// n stores along a line north of HERE, 1 km apart, in four cities; `extra(index)` changes any of them
const makeStores = (count, extra = () => ({})) => Array.from({ length: count }, (_, index) => ({
  id: index + 1,
  name: `Store ${index + 1}`,
  slug: `s${index + 1}`,
  address: `${index + 1} Main St`,
  city: { id: (index % 4) + 1, name: ['Warren', 'Troy', 'Utica', 'Clinton'][index % 4] },
  location: { lat: HERE.lat + (index + 1) / 111, lng: HERE.lng },
  timezone: 'UTC',
  schedule: open9to21,
  open: true,
  phone: `555000${String(index).padStart(4, '0')}`,
  ...extra(index)
}))

const franchiseTheme = (layout, name = 'Buscemi', franchise = { franchise_id: 7 }) => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'ordering_only', ...franchise, name }
  values.components.store_selector.base.layout = layout
  return values
})

let emit
let at
let action
const configsOf = (types) => [{ configs: { order_types_allowed: { value: types }, preorder_status_enabled: { value: '1' } } }]
const reply = (stores) => ({ ok: true, status: 200, json: async () => ({ error: false, result: stores }) })
const mount = async (layout, stores, { type = 2, address = null, carts = {}, search = '', name, fetch, franchise } = {}) => {
  scene.order = { loading: false, options: { type, ...(address ? { address } : {}) }, carts }
  scene.changeType = vi.fn(async () => {})
  global.fetch = fetch || vi.fn(async () => reply(stores))
  const theme = franchiseTheme(layout, name, franchise)
  const ui = () => (
    <PlatformThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[`/${search}`]}>
        <StoreSelector />
        <Route render={({ location, history }) => { at = location.pathname + location.search; action = history.action; return null }} />
      </MemoryRouter>
    </PlatformThemeProvider>
  )
  // (a new element: the same one would not render again)
  const view = render(ui())
  return { ...view, theme, redraw: () => view.rerender(ui()) }
}

// The events the page emitted (the store a click opens goes through `go_to_page`)
const wentTo = () => emit.mock.calls.filter(([name]) => name === 'go_to_page').map(([, data]) => data.params.business_slug)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOON)
  resetFranchiseStoresCache()
  scene.delivering = { ids: [], loading: false, error: false }
  scene.retryDeliverers = vi.fn()
  scene.width = 1280
  scene.mounts = 0
  scene.lastProps = null
  scene.configs = configsOf('1|2|3|4|5')
  window.__GEO__ = { latitude: HERE.lat, longitude: HERE.lng }
  at = ''
  const { useEvent } = await import('~components/contexts/EventContext')
  emit = useEvent()[0].emit
})

afterEach(() => {
  vi.useRealTimers()
  delete window.__GEO__
})

const LAYOUTS = ['cards', 'nearest', 'steps', 'list_map']
const orderButtons = () => screen.queryAllByRole('button', { name: /^(Order here|Order pickup|Schedule for later),/ })

describe('the loading state', () => {
  it.each(LAYOUTS)('%s: a skeleton in the design\'s structure while the stores load, then the content', async (layout) => {
    const { container } = await mount(layout, makeStores(4))
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(container.querySelector(`[data-layout="${layout}"]`)).toBeTruthy()
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull())
    expect(container.querySelector(`[data-layout="${layout}"]`)).toBeTruthy()
  })

  it('a read that fails says so with "Retry", which asks again', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(reply(makeStores(4)))
    await mount('cards', makeStores(4), { fetch })
    expect(await screen.findByText('We couldn’t load the locations')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose your Buscemi' })).toBeTruthy()
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('Retry of the stores read', () => {
  it('asks again even when the first read never answered (the cache would hand back the pending one)', async () => {
    const fetch = vi.fn().mockReturnValueOnce(new Promise(() => {})).mockResolvedValue(reply(makeStores(2)))
    global.fetch = fetch
    const wrapper = ({ children }) => <PlatformThemeProvider theme={franchiseTheme('cards')}>{children}</PlatformThemeProvider>
    const { result } = renderHook(() => useFranchiseLocations(), { wrapper })
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))
    expect(result.current.loading).toBe(true)
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.data).toHaveLength(2))
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('Pickup with 4 stores', () => {
  it('cards: a card per store, nearest first, each with "Order here" and "Call"; no search below 9 stores', async () => {
    await mount('cards', makeStores(4))
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose your Buscemi' })).toBeTruthy()
    expect(screen.getByText('Menu and prices are specific to each location.')).toBeTruthy()
    const names = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(names).toEqual(['Store 1', 'Store 2', 'Store 3', 'Store 4'])
    expect(orderButtons()).toHaveLength(4)
    expect(screen.getAllByRole('link', { name: /^Call Store/ })[0].getAttribute('href')).toBe('tel:5550000000')
    expect(screen.queryByPlaceholderText('City, address or ZIP')).toBeNull()
    expect(screen.getAllByText(/ mi away$/)).toHaveLength(4)
  })

  it('nearest: the nearest store with "Start order" and "Change store" (a window with all 4, no "See all")', async () => {
    await mount('nearest', makeStores(4))
    expect(await screen.findByText(/^Your nearest Buscemi/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Store 1' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Change store' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change store' })
    expect(within(dialog).getAllByRole('heading', { level: 3 })).toHaveLength(4)
    expect(within(dialog).queryByRole('button', { name: /See all/ })).toBeNull()
  })

  it('steps: type, place and the three nearest with "See all 4 locations" and "Start order here"', async () => {
    await mount('steps', makeStores(4))
    expect(await screen.findByRole('heading', { name: 'How do you want your order?' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Pickup Grab it at a location' }))
    expect(scene.changeType).toHaveBeenCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: 'Where are you?' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 1', 'Store 2', 'Store 3'])
    expect(screen.getByRole('button', { name: 'See all 4 locations' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start order here' }))
    expect(wentTo()).toEqual(['s1'])
    expect(readChosenStore(franchiseSlug(franchiseTheme('steps'), settings))).toMatchObject({ id: 1, slug: 's1', type: 2 })
    // and it goes back
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Where are you?' })).toBeTruthy()
  })

  it('steps: choosing Delivery with a saved address stays at the first step until "Continue"', async () => {
    scene.delivering = { ids: [1, 2], loading: true, error: false }
    const { redraw } = await mount('steps', makeStores(4), { type: 2, address: ADDRESS })
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    // the order takes the delivery type (the address it had is the one to ask about): the question for who delivers goes out
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Delivery To your door' })) })
    expect(scene.changeType).toHaveBeenCalledWith(1)
    scene.order = { ...scene.order, options: { ...scene.order.options, type: 1 } }
    redraw()
    expect(screen.getByRole('heading', { name: 'How do you want your order?' })).toBeTruthy()
    scene.delivering = { ids: [1, 2], loading: false, error: false }
    redraw()
    expect(screen.getByRole('heading', { name: 'How do you want your order?' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Delivering to you' })).toBeNull()
  })

  it('list_map: "Our locations", the count by distance and the list, with no map (that is only on /locations)', async () => {
    const { container } = await mount('list_map', makeStores(4))
    expect(await screen.findByRole('heading', { level: 1, name: 'Our locations' })).toBeTruthy()
    expect(screen.getByText('4 locations · sorted by distance')).toBeTruthy()
    expect(orderButtons()).toHaveLength(4)
    expect(container.querySelector('[data-doc-section="store-selector-map"], img[alt="Map of our locations"]')).toBeNull()
    expect(screen.queryByText('The map is not available right now.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open now' }))
    expect(screen.getByText('4 locations · sorted by distance')).toBeTruthy()
  })

  it('list_map on a phone: the list alone, with no List / Map tabs', async () => {
    scene.width = 390
    await mount('list_map', makeStores(4))
    expect(await screen.findByRole('heading', { level: 1, name: 'Our locations' })).toBeTruthy()
    expect(orderButtons()).toHaveLength(4)
    expect(screen.queryByRole('tab')).toBeNull()
  })

  it('list_map: the loading state has no map either', async () => {
    const { container } = await mount('list_map', makeStores(4))
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(container.querySelector('[data-doc-section="store-selector-map"]')).toBeNull()
    await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull())
  })
})

describe('Pickup with 49 stores', () => {
  const many = () => makeStores(49)

  it('cards: a search by name or city and a filter by city appear; the list narrows', async () => {
    await mount('cards', many())
    await screen.findByRole('heading', { level: 1 })
    expect(orderButtons()).toHaveLength(49)
    expect(screen.getByText('49 locations')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Troy' }))
    expect(orderButtons()).toHaveLength(12)
    await searchOnScreen(searchField(), 'store 6')
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 6'])
    expect(screen.getByText('1 location')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Remove search' }))
    expect(orderButtons()).toHaveLength(49)
  })

  it('cards: the search screen suggests the stores that match (at most three) and counts them before anything narrows', async () => {
    await mount('cards', many())
    await screen.findByRole('heading', { level: 1 })
    const input = await openSearchScreen(searchField())
    fireEvent.change(input, { target: { value: 'troy' } })
    expect(screen.getByRole('heading', { name: 'Stores' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /See results \(12\)/ })).toBeTruthy()
    expect(screen.getAllByRole('button').filter((item) => item.getAttribute('data-doc-control') === 'search-screen-suggestion')).toHaveLength(3)
    // nothing narrows until it is sent: the list behind is still whole
    expect(screen.getAllByRole('button', { name: /^Order here/, hidden: true })).toHaveLength(49)
  })

  it('nearest: "Change store" offers the five nearest and "See all 49 locations", which lists them all', async () => {
    await mount('nearest', many())
    await screen.findByText(/^Your nearest Buscemi/)
    fireEvent.click(screen.getByRole('button', { name: 'Change store' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change store' })
    expect(within(dialog).getAllByRole('heading', { level: 3 })).toHaveLength(5)
    fireEvent.click(within(dialog).getByRole('button', { name: 'See all 49 locations' }))
    expect(within(dialog).getAllByRole('heading', { level: 3 })).toHaveLength(49)
    await searchOnScreen(searchField(within(dialog)), 'utica')
    expect(within(dialog).queryByRole('button', { name: /See all/ })).toBeNull()
  })

  it('steps: the result is the nearest three and "See all 49 locations"', async () => {
    await mount('steps', many())
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'See all 49 locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change store' })
    expect(within(dialog).getAllByRole('heading', { level: 3 })).toHaveLength(49)
  })

  it('list_map: all 49 in the list', async () => {
    await mount('list_map', many())
    await screen.findByRole('heading', { level: 1 })
    expect(orderButtons()).toHaveLength(49)
    expect(screen.getByText('49 locations · sorted by distance')).toBeTruthy()
    await searchOnScreen(searchField(), 'clinton')
    expect(screen.getByText('12 locations · sorted by distance')).toBeTruthy()
  })
})

describe('A franchise of one store', () => {
  it.each(LAYOUTS)('%s: no selector, its menu in place of the page, and it is remembered', async (layout) => {
    await mount(layout, makeStores(1))
    await waitFor(() => expect(at).toBe('/store/s1'))
    expect(readChosenStore(franchiseSlug(franchiseTheme(layout), settings))).toMatchObject({ id: 1, slug: 's1' })
  })
})

describe('phone orders only', () => {
  const stores = () => makeStores(4, (index) => (index === 0 ? { online_ordering: false } : {}))

  it('cards: the store says so and has only "Call"; the others order', async () => {
    await mount('cards', stores())
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByText('Phone orders only')).toBeTruthy()
    expect(orderButtons()).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'Call Store 1' })).toBeTruthy()
  })

  it('nearest: when the nearest takes phone orders only, it offers the nearest that orders online, and "Call"', async () => {
    await mount('nearest', stores())
    expect(await screen.findByText(/takes phone orders only/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Start order at Store 2' }))
    expect(wentTo()).toEqual(['s2'])
    expect(screen.getByRole('link', { name: 'Call' }).getAttribute('href')).toBe('tel:5550000000')
    expect(screen.queryByRole('button', { name: 'Start order' })).toBeNull()
  })

  it('a store without the field (before implementation notes) orders online', async () => {
    await mount('cards', makeStores(2))
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByText('Phone orders only')).toBeNull()
    expect(orderButtons()).toHaveLength(2)
  })
})

describe('every location closed', () => {
  it('says so with the next opening, and each store offers "Schedule for later" and "Call"', async () => {
    vi.setSystemTime(NIGHT)
    await mount('cards', makeStores(3))
    expect(await screen.findByText('All nearby locations are closed right now.')).toBeTruthy()
    expect(screen.getByText(/The next opening is Store 1, .*9:00/)).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Schedule for later,/ })).toHaveLength(3)
    expect(screen.getAllByRole('link', { name: /^Call Store/ })).toHaveLength(3)
  })
})

describe('Delivery to an address', () => {
  const stores = () => makeStores(5)

  it('one store delivers: it is entered at once and remembered with the type', async () => {
    scene.delivering.ids = [3]
    await mount('cards', stores(), { type: 1, address: ADDRESS })
    await waitFor(() => expect(at).toBe('/store/s3'))
    expect(readChosenStore(franchiseSlug(franchiseTheme('cards'), settings))).toMatchObject({ id: 3, slug: 's3', type: 1 })
  })

  it.each(LAYOUTS)('%s: one store delivers, and ?change_store=1 does not skip the selector', async (layout) => {
    scene.delivering.ids = [3]
    await mount(layout, stores(), { type: 1, address: ADDRESS, search: '?change_store=1' })
    await screen.findByText(/Store 3/)
    expect(at).toBe('/?change_store=1')
    expect(emit.mock.calls.filter(([name]) => name === 'go_to_page')).toHaveLength(0)
  })

  it('cards: several deliver, they come first and the rest is "Pickup only" with "Order pickup", which changes the type', async () => {
    scene.delivering.ids = [2, 4]
    await mount('cards', stores(), { type: 1, address: ADDRESS })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 2', 'Store 4', 'Store 1', 'Store 3', 'Store 5'])
    expect(screen.getAllByText('Pickup only').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /^Order here,/ })).toHaveLength(2)
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Order pickup, Store 1' })) })
    expect(scene.changeType).toHaveBeenCalledWith(2)
    expect(wentTo()).toEqual(['s1'])
    expect(readChosenStore(franchiseSlug(franchiseTheme('cards'), settings))).toMatchObject({ id: 1, type: 2 })
  })

  it('nearest: several deliver, the nearest of them is assigned', async () => {
    scene.delivering.ids = [2, 4]
    await mount('nearest', stores(), { type: 1, address: ADDRESS })
    expect(await screen.findByRole('heading', { name: 'Store 2' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Change store' })).toBeTruthy()
  })

  it('steps: it starts at the result with the assigned store and "Change store"', async () => {
    scene.delivering.ids = [2, 4]
    await mount('steps', stores(), { type: 1, address: ADDRESS })
    expect(await screen.findByRole('heading', { name: 'Delivering to you' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 2'])
    fireEvent.click(screen.getByRole('button', { name: 'Start order here' }))
    expect(wentTo()).toEqual(['s2'])
  })

  it('steps: one store delivers: it is entered when the result is reached', async () => {
    scene.delivering.ids = [4]
    await mount('steps', stores(), { type: 1, address: ADDRESS })
    await waitFor(() => expect(at).toBe('/store/s4'))
  })

  it('list_map: those that deliver first, then the rest as pickup only', async () => {
    scene.delivering.ids = [5, 3]
    await mount('list_map', stores(), { type: 1, address: ADDRESS })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 3', 'Store 5', 'Store 1', 'Store 2', 'Store 4'])
  })

  it('nobody delivers: says so with the address, offers the nearest pickup and another address', async () => {
    scene.delivering.ids = []
    await mount('cards', stores(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('No Buscemi delivers to 1 Main St, Warren')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try another address' })).toBeTruthy()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Order pickup here: Store 1' })) })
    expect(scene.changeType).toHaveBeenCalledWith(2)
    expect(wentTo()).toEqual(['s1'])
    fireEvent.click(screen.getByRole('button', { name: 'Try another address' }))
    expect(screen.getByRole('dialog', { name: 'Address sheet' })).toBeTruthy()
  })

  it('without an exact address it asks for it and still lists the stores', async () => {
    await mount('cards', stores(), { type: 1 })
    expect(await screen.findByText('Where should we deliver?')).toBeTruthy()
    expect(orderButtons()).toHaveLength(5)
  })

  it('the list of who delivers failing is an error with "Retry"', async () => {
    scene.delivering = { ids: [], loading: false, error: true }
    await mount('cards', stores(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('We couldn’t load the locations')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(scene.retryDeliverers).toHaveBeenCalledWith(true)
  })

  it('a franchise the controller could not read (or that is not enabled) is an error, not "nobody delivers"', async () => {
    scene.delivering = { ids: [], loading: false, error: null, franchiseEnabled: false, fetched: false }
    await mount('cards', stores(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('We couldn’t load the locations')).toBeTruthy()
    expect(screen.queryByText(/delivers to/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(scene.retryDeliverers).toHaveBeenCalledWith(true)
  })
})

describe('a new address is a new question', () => {
  it('each address asks with a controller of its own: until it answers, the previous list is not the answer', async () => {
    scene.delivering.ids = [2, 4]
    const { redraw, container } = await mount('nearest', makeStores(5), { type: 1, address: ADDRESS })
    expect(await screen.findByRole('heading', { name: 'Store 2' })).toBeTruthy()
    expect(scene.mounts).toBe(1)
    // another address: the controller starts again (loading, with nothing), and the page waits for it
    scene.order = { ...scene.order, options: { ...scene.order.options, address: { address: '9 Oak St, Troy', location: { lat: HERE.lat + 3 / 111, lng: HERE.lng } } } }
    scene.delivering = { ids: [], loading: true, error: false }
    redraw()
    expect(scene.mounts).toBe(2)
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Store 2' })).toBeNull()
    scene.delivering = { ids: [3, 5], loading: false, error: false }
    redraw()
    expect(await screen.findByRole('heading', { name: 'Store 3' })).toBeTruthy()
    expect(scene.mounts).toBe(2)
  })
})

describe('nearest: the closest location is closed', () => {
  const early = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 5, minute: 0 }, close: { hour: 8, minute: 0 } }] }))

  it('says "Your nearest open Buscemi" when the one put forward is open and a closer one is not', async () => {
    await mount('nearest', makeStores(3, (index) => (index === 0 ? { schedule: early } : {})))
    expect(await screen.findByText(/^Your nearest open Buscemi/)).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Store 2' })).toBeTruthy()
  })

  it('says "Your nearest Buscemi" when the closest one is open', async () => {
    await mount('nearest', makeStores(3))
    expect(await screen.findByText(/^Your nearest Buscemi/)).toBeTruthy()
    expect(screen.queryByText(/nearest open/)).toBeNull()
  })
})

describe('a site without Pickup', () => {
  beforeEach(() => { scene.configs = configsOf('1') })

  it('several deliver: only those are listed, no "Pickup only" and no "Order pickup"', async () => {
    scene.delivering.ids = [2, 4]
    await mount('cards', makeStores(5), { type: 1, address: ADDRESS })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 2', 'Store 4'])
    expect(screen.queryByText('Pickup only')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Order pickup/ })).toBeNull()
  })

  it('nobody delivers: the notice only has "Try another address"', async () => {
    scene.delivering.ids = []
    await mount('cards', makeStores(5), { type: 1, address: ADDRESS })
    expect(await screen.findByText('No Buscemi delivers to 1 Main St, Warren')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Order pickup here/ })).toBeNull()
    expect(screen.queryByText(/pick up your order/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Try another address' })).toBeTruthy()
  })
})

describe('the home\'s link: ?order_type=&address=&lat=&lng=', () => {
  const POINT = { lat: HERE.lat + 2 / 111, lng: HERE.lng }
  const link = (extra = '') => `?address=${encodeURIComponent('5 Elm St, Troy')}&lat=${POINT.lat}&lng=${POINT.lng}${extra}`

  it('(a) its order type is applied once, when it is allowed and differs from the order\'s', async () => {
    const { redraw } = await mount('cards', makeStores(4), { type: 2, search: '?order_type=1' })
    await screen.findByRole('heading', { level: 1 })
    expect(scene.changeType).toHaveBeenCalledTimes(1)
    expect(scene.changeType).toHaveBeenCalledWith(1)
    // (the order now has it, and a later render does not ask again)
    scene.order = { ...scene.order, options: { ...scene.order.options, type: 1 } }
    redraw()
    scene.order = { ...scene.order, options: { ...scene.order.options, type: 2 } }
    redraw()
    expect(scene.changeType).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['the same as the order\'s', 2, '?order_type=2'],
    ['not allowed by the site', 2, '?order_type=3'],
    ['not a type', 2, '?order_type=x']
  ])('(a) an order type that is %s changes nothing', async (_name, type, search) => {
    scene.configs = configsOf('1|2')
    await mount('cards', makeStores(4), { type, search })
    await screen.findByRole('heading', { level: 1 })
    expect(scene.changeType).not.toHaveBeenCalled()
  })

  it('(b) its address is the place shown while the order has none, and the order\'s own wins', async () => {
    scene.delivering.ids = []
    await mount('cards', makeStores(4), { type: 1, search: link() })
    expect(await screen.findByText('No Buscemi delivers to 5 Elm St, Troy')).toBeTruthy()
    expect(screen.getByText('5 Elm St, Troy', { selector: '.field-value' })).toBeTruthy()
  })

  it('(b) the order\'s address wins over the link\'s text', async () => {
    scene.delivering.ids = []
    await mount('cards', makeStores(4), { type: 1, address: ADDRESS, search: link() })
    expect(await screen.findByText('No Buscemi delivers to 1 Main St, Warren')).toBeTruthy()
  })

  it('(b) a pickup puts it in "Closest to ..." (steps)', async () => {
    await mount('steps', makeStores(4), { type: 2, search: link() })
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('heading', { name: 'Closest to 5 Elm St, Troy' })).toBeTruthy()
  })

  it('(c) a delivery without an address of the order asks who delivers to the link\'s point, which is not the order\'s address', async () => {
    scene.delivering.ids = [2, 4]
    await mount('cards', makeStores(5), { type: 1, search: link() })
    await screen.findByRole('heading', { level: 1 })
    expect(scene.lastProps.customLocation).toEqual(POINT)
    expect(screen.queryByText('Where should we deliver?')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent).slice(0, 2)).toEqual(['Store 2', 'Store 4'])
    expect(scene.order.options.address).toBeUndefined()
  })

  it('(c) with the order\'s address, the controller reads that one (no custom point)', async () => {
    scene.delivering.ids = [2, 4]
    await mount('cards', makeStores(5), { type: 1, address: ADDRESS, search: link() })
    await screen.findByRole('heading', { level: 1 })
    expect(scene.lastProps.customLocation).toBeUndefined()
  })

  it('(c) a delivery with neither a point nor an address of the order still asks for the address (the text alone locates nothing)', async () => {
    await mount('cards', makeStores(5), { type: 1, search: '?address=Somewhere' })
    expect(await screen.findByText('Where should we deliver?')).toBeTruthy()
    expect(scene.lastProps).toBeNull()
  })
})

describe('storeSelectorHref', () => {
  const store = themeWithValues((values) => { values.site = { ...values.site, mode: 'franchise', experience: 'store_only', franchise_id: 7 }; return values })
  const fullSite = themeWithValues((values) => { values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7 }; return values })

  it('is the menu\'s path with what the visitor said; what is empty is left out', () => {
    expect(storeSelectorHref(fullSite, settings, { type: 1, address: ' 5 Elm St, Troy ', location: { lat: 42.5, lng: -83 } })).toBe('/order?order_type=1&address=5+Elm+St%2C+Troy&lat=42.5&lng=-83')
    expect(storeSelectorHref(store, settings, { type: 2, address: '', location: { lat: 0, lng: 0 } })).toBe('/?order_type=2')
    expect(storeSelectorHref(store, settings, { address: 'X', location: null })).toBe('/?address=X')
    expect(storeSelectorHref(fullSite, settings)).toBe('/order')
  })

  it('what it makes, the selector reads back', async () => {
    scene.delivering.ids = [2, 4]
    const href = storeSelectorHref(store, settings, { type: 1, address: '5 Elm St, Troy', location: { lat: HERE.lat + 2 / 111, lng: HERE.lng } })
    await mount('cards', makeStores(5), { type: 1, search: href.slice(href.indexOf('?')) })
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getByText('5 Elm St, Troy', { selector: '.field-value' })).toBeTruthy()
    expect(scene.lastProps.customLocation).toEqual({ lat: HERE.lat + 2 / 111, lng: HERE.lng })
  })
})

describe('the visitor\'s location', () => {
  const refuse = () => {
    const getCurrentPosition = vi.fn((success, failure) => failure({ code: 1 }))
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } })
    return getCurrentPosition
  }
  afterEach(() => { delete navigator.geolocation })

  it('"Use my location" asks the browser; a refusal asks for the address instead', async () => {
    const ask = refuse()
    await mount('cards', makeStores(4))
    await screen.findByRole('heading', { level: 1 })
    expect(ask).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Use my location/ }))
    expect(ask).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('We can’t use your location')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Enter your address' }))
    expect(screen.getByRole('dialog', { name: 'Address sheet' })).toBeTruthy()
  })

  it('a location that is granted re-sorts the stores from it', async () => {
    const granted = vi.fn((success) => success({ coords: { latitude: HERE.lat + 4 / 111, longitude: HERE.lng } }))
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: granted } })
    await mount('cards', makeStores(4))
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: /Use my location/ }))
    await waitFor(() => expect(screen.getAllByRole('heading', { level: 3 })[0].textContent).toBe('Store 4'))
  })
})

describe('changing store with a cart', () => {
  const carts = { 'businessId:1': { business_id: 1, products: [{ quantity: 2 }, { quantity: 1 }] } }

  it('asks first, in any design: "Change store" enters the new one and leaves the cart where it is', async () => {
    await mount('cards', makeStores(4), { carts })
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 2' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change location?' })
    expect(within(dialog).getByText('Your order has 3 items from Store 1. In Store 2 prices may change and some items may not be available.')).toBeTruthy()
    expect(wentTo()).toEqual([])
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: 'Change store' })) })
    expect(wentTo()).toEqual(['s2'])
    expect(readChosenStore(franchiseSlug(franchiseTheme('cards'), settings))).toMatchObject({ id: 2 })
  })

  it('"Keep my order" goes back to the store of the cart', async () => {
    await mount('cards', makeStores(4), { carts })
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 3' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Change location?' })).getByRole('button', { name: 'Keep my order' }))
    expect(wentTo()).toEqual(['s1'])
  })

  it('the same store, or no cart, does not ask', async () => {
    await mount('cards', makeStores(4), { carts })
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 1' }))
    expect(screen.queryByRole('dialog', { name: 'Change location?' })).toBeNull()
    expect(wentTo()).toEqual(['s1'])
  })

  it('a delivery that only one store reaches asks as well (the cart is from another store)', async () => {
    scene.delivering.ids = [3]
    await mount('cards', makeStores(4), { type: 1, address: ADDRESS, carts })
    expect(await screen.findByRole('dialog', { name: 'Change location?' })).toBeTruthy()
    expect(at).toBe('/')
  })

  it('closing the dialog of an entry by itself (a delivery only one store reaches) draws the selector with that store, not the skeleton for ever', async () => {
    scene.delivering.ids = [3]
    const { container } = await mount('cards', makeStores(4), { type: 1, address: ADDRESS, carts })
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Change location?' })).getByRole('button', { name: 'Close dialog' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose your Buscemi' })).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Change location?' })).toBeNull()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.getByRole('heading', { level: 3, name: 'Store 3' })).toBeTruthy()
    expect(at).toBe('/')
    expect(wentTo()).toEqual([])
  })

  it.each([
    ['Keep my order', 'Keep my order', '/store/s1'],
    ['Change store', 'Change store', '/store/s3']
  ])('"%s" in the dialog of an entry by itself replaces the selector in the history (Back does not ask again)', async (_name, button, path) => {
    scene.delivering.ids = [3]
    await mount('cards', makeStores(4), { type: 1, address: ADDRESS, carts })
    const dialog = await screen.findByRole('dialog', { name: 'Change location?' })
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: button })) })
    expect(at).toBe(path)
    expect(action).toBe('REPLACE')
  })

  it('a single item reads in the singular', async () => {
    await mount('cards', makeStores(4), { carts: { 'businessId:1': { business_id: 1, products: [{ quantity: 1 }] } } })
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 2' }))
    expect(await screen.findByText('Your order has 1 item from Store 1. In Store 2 prices may change and some items may not be available.')).toBeTruthy()
  })
})

describe('the remembered store', () => {
  it('cards: the visitor\'s store is marked "Your store"', async () => {
    const theme = franchiseTheme('cards')
    window.localStorage.setItem(`franchise_store:${franchiseSlug(theme, settings)}`, JSON.stringify({ id: 2, slug: 's2', name: 'Store 2', type: 2 }))
    await mount('cards', makeStores(4))
    await screen.findByRole('heading', { level: 1 })
    expect(screen.getAllByText('Your store')).toHaveLength(1)
  })
})

// ---- corrections of the cross review ----

describe('a franchise configured only by its slug', () => {
  const slugOnly = { franchise: { franchise_slug: 'burgers' } }
  // the project's list of franchises answers the slug with its id; the stores are read by that id
  const byUrl = (stores, franchises = [{ id: 42, slug: 'burgers' }]) => vi.fn(async (url) => (
    String(url).includes('/franchises?') ? reply(franchises) : reply(stores)
  ))

  it('asks the project for the franchise\'s id and lists its stores (not "No locations are available")', async () => {
    const fetch = byUrl(makeStores(3))
    await mount('cards', makeStores(3), { ...slugOnly, fetch })
    expect(await screen.findByRole('heading', { level: 1, name: 'Choose your Buscemi' })).toBeTruthy()
    const urls = fetch.mock.calls.map(([url]) => decodeURIComponent(String(url)))
    expect(urls[0]).toMatch(/\/franchises\?params=id,slug&where=\[\{"attribute":"slug","value":"burgers"\}\]$/)
    expect(urls.some((url) => url.includes('/franchises/42/businesses?'))).toBe(true)
    expect(screen.queryByText('No locations are available right now')).toBeNull()
  })

  it('who delivers is asked with that id', async () => {
    scene.delivering.ids = [1, 2]
    await mount('cards', makeStores(3), { ...slugOnly, fetch: byUrl(makeStores(3)), type: 1, address: ADDRESS })
    await screen.findByRole('heading', { level: 1 })
    expect(scene.lastProps.franchiseId).toBe(42)
  })

  it('a slug the project does not know is an error with "Retry", never "No locations are available"', async () => {
    const fetch = byUrl(makeStores(3), [])
    await mount('cards', makeStores(3), { ...slugOnly, fetch })
    expect(await screen.findByText('We couldn’t load the locations')).toBeTruthy()
    expect(screen.queryByText('No locations are available right now')).toBeNull()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })

  it('a franchise_id still wins: no read of the franchises list', async () => {
    const fetch = vi.fn(async () => reply(makeStores(3)))
    await mount('cards', makeStores(3), { fetch })
    await screen.findByRole('heading', { level: 1 })
    expect(fetch.mock.calls.every(([url]) => !String(url).includes('/franchises?'))).toBe(true)
  })
})

describe('"Keep my order" with carts in two stores (A and B) when choosing C', () => {
  const carts = {
    'businessId:1': { business_id: 1, updated_at: '2026-11-26 10:00:00', products: [{ quantity: 1 }] },
    'businessId:2': { business_id: 2, updated_at: '2026-11-26 12:00:00', products: [{ quantity: 1 }] }
  }
  const keep = async () => {
    await screen.findByRole('heading', { level: 1 })
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 3' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Change location?' })).getByRole('button', { name: 'Keep my order' }))
  }
  const franchise = () => franchiseSlug(franchiseTheme('cards'), settings)

  beforeEach(() => window.localStorage.clear())

  it('goes back to the remembered store (the current one) when it has products, and the chip keeps it', async () => {
    saveChosenStore(franchise(), { id: 1, slug: 's1', name: 'Store 1' }, 2)
    await mount('cards', makeStores(4), { carts })
    await keep()
    expect(wentTo()).toEqual(['s1'])
    expect(readChosenStore(franchise())).toMatchObject({ id: 1 })
  })

  it('without a remembered store it goes to the cart updated last, and remembers that one', async () => {
    await mount('cards', makeStores(4), { carts })
    await keep()
    expect(wentTo()).toEqual(['s2'])
    expect(readChosenStore(franchise())).toMatchObject({ id: 2 })
  })
})

describe('only phone-only locations reach the address, or cover a delivery-only site', () => {
  const phoneOnly = () => makeStores(4, (index) => (index < 2 ? { online_ordering: false } : {}))

  it.each(['cards', 'list_map'])('%s: they are listed with "Phone orders only" and "Call", and the notice says so; the list is never empty', async (layout) => {
    scene.delivering.ids = [1, 2]
    await mount(layout, phoneOnly(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('Buscemi takes phone orders for your address')).toBeTruthy()
    expect(screen.getAllByText('Phone orders only')).toHaveLength(2)
    expect(screen.getAllByRole('link', { name: /^Call Store [12]$/ })).toHaveLength(2)
    expect(screen.queryByText('No Buscemi delivers to 1 Main St, Warren')).toBeNull()
    expect(screen.queryByText('No locations are available right now')).toBeNull()
  })

  it('a site that only delivers shows them the same way (no pickup to fall back to)', async () => {
    scene.configs = configsOf('1')
    scene.delivering.ids = [1, 2]
    await mount('cards', phoneOnly(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('Buscemi takes phone orders for your address')).toBeTruthy()
    expect(screen.getAllByRole('link', { name: /^Call Store [12]$/ })).toHaveLength(2)
    expect(screen.queryByText('Pickup only')).toBeNull()
  })

  it('nearest: the nearest says it takes phone orders only, with "Call" and the notice', async () => {
    scene.delivering.ids = [1, 2]
    await mount('nearest', phoneOnly(), { type: 1, address: ADDRESS })
    expect(await screen.findByText('Buscemi takes phone orders for your address')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Call' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Start order' })).toBeNull()
  })
})

describe('a pickup with no point to measure from', () => {
  const noPoint = () => { delete window.__GEO__ }
  const refuse = () => Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition: vi.fn((success, failure) => failure({ code: 1 })) } })
  afterEach(() => { delete navigator.geolocation })
  // Utica, Clinton, Warren, Troy by index; sorted by city then name: Clinton(Store 4), Troy(Store 2), Utica(Store 3), Warren(Store 1)
  const byCity = ['Store 4', 'Store 2', 'Store 3', 'Store 1']

  it('nearest: every location by city and name, with a search, and no address asked for', async () => {
    noPoint()
    await mount('nearest', makeStores(4))
    expect(await screen.findByRole('heading', { name: 'All locations' })).toBeTruthy()
    const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(names()).toEqual(byCity)
    expect(screen.queryByRole('button', { name: 'Change store' })).toBeNull()
    await searchOnScreen(searchField(), 'troy')
    expect(names()).toEqual(['Store 2'])
    fireEvent.click(screen.getByRole('button', { name: 'Order here, Store 2' }))
    expect(wentTo()).toEqual(['s2'])
  })

  it('nearest: a refused location stays on top as the invitation to give the address, over the list', async () => {
    noPoint()
    refuse()
    await mount('nearest', makeStores(4))
    await screen.findByRole('heading', { name: 'All locations' })
    fireEvent.click(screen.getByRole('button', { name: /Use my location/ }))
    expect(await screen.findByText('We can’t use your location')).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(4)
  })

  it('steps: "Continue" works without a place and leads to the full list, by city, with a search', async () => {
    noPoint()
    await mount('steps', makeStores(4))
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const next = screen.getByRole('button', { name: 'Continue' })
    expect(next.disabled).toBe(false)
    fireEvent.click(next)
    expect(screen.getByRole('heading', { name: 'All locations' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(byCity)
    await searchOnScreen(searchField(), 'utica')
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 3'])
  })

  it('a delivery still asks for the address', async () => {
    noPoint()
    await mount('steps', makeStores(4), { type: 1 })
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(true)
  })
})

describe('delivery coverage beyond the first page of 100', () => {
  it('asks the next pages until the last one: nothing is decided from the first page alone', async () => {
    scene.delivering = { ids: [1], loading: false, error: false, pagination: { currentPage: 1, totalPages: 2 } }
    const { container, redraw } = await mount('cards', makeStores(4), { type: 1, address: ADDRESS })
    await waitFor(() => expect(scene.retryDeliverers).toHaveBeenCalledWith(false))
    // (the only store of page 1 is not entered while page 2 is pending)
    expect(at).toBe('/')
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    scene.delivering = { ids: [1, 3], loading: false, error: false, pagination: { currentPage: 2, totalPages: 2 } }
    redraw()
    await screen.findByRole('heading', { level: 1 })
    expect(at).toBe('/')
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Store 1', 'Store 3', 'Store 2', 'Store 4'])
    expect(screen.getAllByText('Pickup only')).toHaveLength(3)
    expect(scene.retryDeliverers).toHaveBeenCalledTimes(1)
  })
})

describe('"Schedule for later" only where scheduling is on', () => {
  const off = () => { scene.configs = [{ configs: { order_types_allowed: { value: '1|2' }, preorder_status_enabled: { value: '0' } } }] }

  it('with scheduling off a closed location says when it opens and has "Call", no order button', async () => {
    off()
    vi.setSystemTime(NIGHT)
    await mount('cards', makeStores(3))
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryAllByRole('button', { name: /^Schedule for later,/ })).toHaveLength(0)
    expect(orderButtons()).toHaveLength(0)
    expect(screen.getAllByText(/^Closed · opens/)).toHaveLength(3)
    expect(screen.getAllByRole('link', { name: /^Call Store/ })).toHaveLength(3)
  })

  it('nearest: the closed nearest has no "Start" button with scheduling off, and keeps "Call" and "Change store"', async () => {
    off()
    vi.setSystemTime(NIGHT)
    await mount('nearest', makeStores(3))
    await screen.findByText(/^Your nearest Buscemi/)
    expect(screen.queryByRole('button', { name: /Start order|Schedule for later/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Call' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Change store' })).toBeTruthy()
  })

  it('steps: no "Start order here" for a closed location with scheduling off', async () => {
    off()
    vi.setSystemTime(NIGHT)
    await mount('steps', makeStores(3))
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.queryByRole('button', { name: 'Start order here' })).toBeNull()
  })

  it('a location open now still orders with scheduling off', async () => {
    off()
    await mount('cards', makeStores(3))
    await screen.findByRole('heading', { level: 1 })
    expect(orderButtons()).toHaveLength(3)
  })
})

describe('steps: the focus follows the step', () => {
  it('each step moves the focus to its heading', async () => {
    await mount('steps', makeStores(4))
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Where are you?' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Closest to you' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Where are you?' }))
  })

  it('the first draw does not take the focus', async () => {
    await mount('steps', makeStores(4))
    await screen.findByRole('heading', { name: 'How do you want your order?' })
    expect(document.activeElement).toBe(document.body)
  })
})

describe('the count of locations', () => {
  const text = { STORE_SELECTOR_COUNT_ONE: '_COUNT_ location', STORE_SELECTOR_COUNT_FEW: '_COUNT_ lokacije', STORE_SELECTOR_COUNT_MANY: '_COUNT_ lokacija', STORE_SELECTOR_COUNT_TWO: '_COUNT_ dve' }
  const t = (key, fallback) => text[key] ?? fallback

  it('follows the language\'s plural category, and the general text where a language has none', () => {
    expect(countLabel(t, 1, 'en')).toBe('1 location')
    expect(countLabel(t, 3, 'en')).toBe('3 locations')
    expect(countLabel(t, 3, 'ru')).toBe('3 lokacije')
    expect(countLabel(t, 5, 'ru')).toBe('5 lokacija')
    expect(countLabel(t, 2, 'ar')).toBe('2 dve')
    expect(countLabel((key, fallback) => fallback, 5, 'ru')).toBe('5 locations')
    expect(countLabel(t, 4, 'not a locale!!')).toBe('4 locations')
  })
})
