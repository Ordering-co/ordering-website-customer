import React from 'react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithClassicAuth as renderWithProviders } from '~ui/src/components/__tests__/helpers/authClassicTheme'
import { cssFor, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { logoPlate } from '~/utils/darkPalette.mjs'
import { HomeNearby } from '../index'

const push = vi.fn()
const replace = vi.fn()
const reorder = vi.fn()
let locationState
const emit = vi.fn()
const changeType = vi.fn()
const getBusinesses = vi.fn()
const handleChangeBusinessType = vi.fn()
let listState
let listProps
// the second question (the project's default point): its answer and the props it was asked with
let outsideState
let outsideProps
let orderState
let sessionState
let configState
let width
let reorderError
let chosenType

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useHistory: () => ({ push, replace }), useLocation: () => ({ pathname: '/', search: '', hash: '', state: locationState }) }
})
vi.mock('~components/components/BusinessList', () => ({
  BusinessList: (props) => {
    // the home's second question names its `render`; the first is the visitor's place
    if (props.render) outsideProps = props
    else listProps = props
    const { UIComponent } = props
    return (
      <UIComponent
        {...props}
        businessesList={props.render ? outsideState : listState}
        paginationProps={{ totalItems: 31 }}
        getBusinesses={getBusinesses}
        handleChangeBusinessType={handleChangeBusinessType}
        businessTypeSelected={chosenType}
      />
    )
  }
}))
vi.mock('~components/components/OrderList', () => ({
  OrderList: ({ UIComponent, ...props }) => (
    <UIComponent {...props} orderList={{ loading: false, orders: [{ id: 3, business: { name: 'Casa Lupita', logo: null }, products: [1, 2], summary: { total: 24.5 } }] }} handleReorder={reorder} reorderState={{ loading: false, error: reorderError }} />
  )
}))
vi.mock('~components/contexts/ConfigContext', () => ({ useConfig: () => [configState] }))
vi.mock('~components/contexts/EventContext', () => ({ useEvent: () => [{ emit }] }))
vi.mock('~components/contexts/LanguageContext', () => ({ useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => fallback] }))
vi.mock('~components/contexts/OrderContext', () => ({ useOrder: () => [orderState, { changeType }] }))
vi.mock('~components/contexts/SessionContext', () => ({ useSession: () => [sessionState] }))
vi.mock('~components/contexts/SiteContext', () => ({ useSite: () => [{ site: {} }] }))
vi.mock('~components/contexts/UtilsContext', () => ({ useUtils: () => [{ parsePrice: (value) => `$${Number(value).toFixed(2)}` }] }))
vi.mock('~ui/hooks/useWindowSize', () => ({ useWindowSize: () => ({ width }) }))
vi.mock('~ui/src/components/AddressOrderType', () => ({ AddressOrderType: () => <div data-testid='order-type' /> }))
vi.mock('~ui/src/components/BusinessTypes', () => ({
  BusinessTypes: ({ availableLocation }) => <div data-testid='types' data-location={JSON.stringify(availableLocation)} />,
  businessTypeImage: () => null,
  typeInitials: (name) => String(name).slice(0, 2).toUpperCase()
}))
// the types column of a wide screen: the library's controller answers with two types
vi.mock('~components/components/BusinessTypeFilter', () => ({
  BusinessTypeFilter: ({ UIComponent, ...props }) => (
    <UIComponent {...props} typesState={{ loading: false, error: null, types: [{ id: null, name: 'All', enabled: true }, { id: 4, name: 'Grocery Store', enabled: true }] }} currentTypeSelected={null} />
  )
}))
vi.mock('~ui/src/components/Overlay/lazyOverlay', () => ({
  LazyDialog: ({ open, onClose, title, children }) => open
    ? (
      <div role='dialog' aria-label={title}>
        {children}
        <button type='button' onClick={onClose}>close-window</button>
      </div>
      )
    : null
}))
vi.mock('~ui/src/components/AddressSheet/LazyAddressSheet', () => ({
  LazyAddressSheet: ({ open, onClose, onSelected }) => open
    ? (
      <div role='dialog' aria-label='address'>
        <button type='button' onClick={() => onSelected({ address: '1 Main St' })}>pick-address</button>
        <button type='button' onClick={onClose}>close-address</button>
      </div>
      )
    : null
}))
vi.mock('../AuthDialog', () => ({ default: ({ open }) => (open ? <div data-testid='auth-dialog' /> : null) }))

const store = (id, extra = {}) => ({
  id,
  name: `Store ${id}`,
  slug: `store-${id}`,
  open: true,
  enabled: true,
  delivery_time: '0:25',
  pickup_time: '0:15',
  delivery_price: 2.5,
  reviews: { total: 4.56 },
  types: [{ name: 'Food' }, { name: 'Pizza' }],
  ...extra
})

const theme = themeWithValues()
const render = (props = {}) => renderWithProviders(<HomeNearby {...props} />, { theme })

describe('HomeNearby (design nearby)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // four stores near the visitor: many (the design's behavior as ever); fewer is the sparse home
    listState = { businesses: [store(1), store(2), store(3, { open: false }), store(4)], loading: false, error: null }
    outsideState = { businesses: [], loading: false, error: null }
    outsideProps = undefined
    chosenType = null
    orderState = { options: { type: 1 } }
    sessionState = { auth: false }
    configState = { configs: { order_types_allowed: { value: '1|2' } } }
    width = 390
    locationState = undefined
    reorderError = false
    window.__GEO__ = { country_code: 'US', city: 'New York', latitude: 40.71, longitude: -74.01 }
  })
  afterEach(() => { delete window.__GEO__ })

  // the store's logo for the surface that paints it (logo_dark in dark mode, else logo on its plate)
  describe('the store logo by surface', () => {
    const LOGO = 'https://cdn.test/logo.png'
    const NIGHT = 'https://cdn.test/logo-dark.png'
    const logoOf = (container) => container.querySelector('.logo img')
    const withLogos = (extra) => { listState = { businesses: [store(1, { logo: LOGO, ...extra })], loading: false, error: null } }
    const draw = (mode) => renderWithProviders(<HomeNearby />, { theme: mode === 'dark' ? theme.dark : theme })

    it('asks the API for logo_dark', () => {
      draw('light')
      expect(listProps.propsToFetch).toContain('logo_dark')
    })

    it('light: logo, no plate; with only a dark file (logo_dark equal to logo) it is on a dark plate', () => {
      withLogos({ logo_dark: NIGHT })
      const both = draw('light')
      expect(logoOf(both.container)).toHaveAttribute('src', LOGO)
      expect(logoOf(both.container)).not.toHaveAttribute('data-logo-plate')
      both.unmount()
      withLogos({ logo_dark: LOGO })
      const only = draw('light')
      expect(logoOf(only.container)).toHaveAttribute('data-logo-plate', 'dark')
    })

    it('dark: logo_dark with no plate; without it, the logo on the light plate; a dark-only logo is as it is', () => {
      withLogos({ logo_dark: NIGHT })
      const both = draw('dark')
      expect(logoOf(both.container)).toHaveAttribute('src', NIGHT)
      expect(logoOf(both.container)).not.toHaveAttribute('data-logo-plate')
      both.unmount()
      withLogos({})
      const plain = draw('dark')
      expect(logoOf(plain.container)).toHaveAttribute('src', LOGO)
      expect(logoOf(plain.container)).toHaveAttribute('data-logo-plate', 'light')
      plain.unmount()
      withLogos({ logo_dark: LOGO })
      const only = draw('dark')
      expect(logoOf(only.container)).not.toHaveAttribute('data-logo-plate')
    })

    it('the plate is the theme\'s own surface behind the logo, inside the tile', () => {
      withLogos({})
      const { container } = draw('dark')
      expect(cssFor(logoOf(container))).toContain(logoPlate(theme.values))
    })
  })

  it('asks for the stores near the visit\'s approximate place when the order has no address, and says it is approximate', () => {
    const { getByRole, getByText, getAllByText } = render()
    expect(listProps.customLocation).toEqual({ lat: 40.71, lng: -74.01 })
    expect(getByRole('heading', { level: 1 })).toHaveTextContent('Stores near New York')
    expect(getByText(/Approximate location/)).toBeInTheDocument()
    // the time and the fee of each open store say "approx."
    expect(getAllByText(/approx\./).length).toBeGreaterThanOrEqual(2)
    expect(getAllByText(/25 min/)).toHaveLength(3)
    expect(getAllByText(/\$2\.50 delivery/)).toHaveLength(3)
  })

  it('with an address the list reads it, the title names the street and nothing is approximate', () => {
    orderState = { options: { type: 1, address: { address: '1 Main St, New York', location: { lat: 1, lng: 2 } } } }
    const { getByRole, queryByText, getByText } = render()
    expect(listProps.customLocation).toBeUndefined()
    expect(getByRole('heading', { level: 1 })).toHaveTextContent('Stores near 1 Main St')
    expect(queryByText(/Approximate location/)).toBeNull()
    expect(queryByText(/approx\./)).toBeNull()
    expect(getByText('Change')).toBeInTheDocument()
  })

  it('lists the open stores first, the closed ones folded, with the way to the whole list', () => {
    const { getByText, queryByText, getByRole } = render()
    expect(getByText('Store 1')).toBeInTheDocument()
    expect(queryByText('Store 3')).toBeNull()
    fireEvent.click(getByRole('button', { name: /Closed now \(1\)/ }))
    expect(getByText('Store 3')).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'See all 31 stores' }))
    expect(push).toHaveBeenCalledWith('/search?lat=40.71&lng=-74.01')
  })

  it('a store without an exact address asks for it in the sheet and enters that store once the order holds the address', () => {
    const { getByText, getByRole, queryByRole, rerender } = render()
    fireEvent.click(getByText('Store 2'))
    expect(emit).not.toHaveBeenCalled()
    const dialog = getByRole('dialog')
    fireEvent.click(within(dialog).getByText('pick-address'))
    expect(queryByRole('dialog')).toBeNull()
    // the form reported the address before the order has it: the store waits
    expect(emit).not.toHaveBeenCalled()
    orderState = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } } }
    rerender(<HomeNearby />)
    expect(emit).toHaveBeenCalledTimes(1)
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'store-2' } })
  })

  it('if the order never gets the address, the store is entered after the wait all the same', () => {
    vi.useFakeTimers()
    try {
      const { getByText, getByRole } = render()
      fireEvent.click(getByText('Store 2'))
      fireEvent.click(within(getByRole('dialog')).getByText('pick-address'))
      act(() => { vi.advanceTimersByTime(3900) })
      expect(emit).not.toHaveBeenCalled()
      act(() => { vi.advanceTimersByTime(200) })
      expect(emit).toHaveBeenCalledTimes(1)
      expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'store-2' } })
    } finally {
      vi.useRealTimers()
    }
  })

  it('a click to open a store in another tab is the browser\'s: Ctrl, Cmd, Shift and the middle button do not intercept it', () => {
    orderState = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } } }
    const { getByText } = render()
    const link = getByText('Store 1')
    fireEvent.click(link, { ctrlKey: true })
    fireEvent.click(link, { metaKey: true })
    fireEvent.click(link, { shiftKey: true })
    fireEvent.click(link, { button: 1 })
    expect(emit).not.toHaveBeenCalled()
    fireEvent.click(link)
    expect(emit).toHaveBeenCalledTimes(1)
  })

  it('asks the list as the listing does: the franchise\'s stores, and the dashboard\'s customer mode', () => {
    const plain = render()
    expect(listProps.franchiseId).toBeFalsy()
    expect(listProps.asDashboard).toBeUndefined()
    expect(plain.queryByTestId('types')).not.toBeNull()
    plain.unmount()
    const franchise = themeWithValues((values) => { values.site.mode = 'franchise'; values.site.franchise_slug = 'brand'; return values })
    const view = renderWithProviders(<HomeNearby isCustomerMode />, { theme: franchise })
    expect(listProps.franchiseId).toBe('brand')
    expect(listProps.isCustomerMode).toBe(true)
    expect(listProps.asDashboard).toBe(true)
    // the types controller does not take a franchise: none is painted, in the row or in the column
    expect(view.queryByTestId('types')).toBeNull()
    view.unmount()
    width = 1440
    const wideFranchise = renderWithProviders(<HomeNearby />, { theme: franchise })
    expect(wideFranchise.queryByText('Store types')).toBeNull()
    expect(wideFranchise.container.querySelector('aside')).toBeNull()
  })

  it('a failed reorder says so in the row, in place', () => {
    sessionState = { auth: true }
    reorderError = true
    const { getByRole } = render()
    expect(getByRole('alert')).toHaveTextContent('We couldn’t repeat that order')
  })

  it('a store touched before the address marks the home entry first, so saving the address does not send `/` to the listing', () => {
    const { getByText } = render()
    fireEvent.click(getByText('Store 2'))
    expect(replace).toHaveBeenCalledWith({ pathname: '/', search: '', hash: '', state: { home: true } })
    // already marked: nothing to mark again
    replace.mockClear()
    locationState = { home: true }
    fireEvent.click(getByText('close-address'))
    fireEvent.click(getByText('Store 1'))
    expect(replace).not.toHaveBeenCalled()
  })

  it('the field marks the entry too, so the home stays with the exact address after the sheet saves it', () => {
    const { getByRole } = render()
    fireEvent.click(getByRole('button', { name: /Enter your exact address/ }))
    expect(replace).toHaveBeenCalledWith({ pathname: '/', search: '', hash: '', state: { home: true } })
  })

  it('a long address cannot widen the page: one shrinking column, a flex field, the value cut with … and Change apart', () => {
    orderState = { options: { type: 1, address: { address: '1234 Avenida de los Insurgentes Sur, Colonia del Valle, Ciudad de México, CDMX, 03100', location: { lat: 1, lng: 2 } } } }
    const { container, getByText } = render()
    // the field also carries the plain class `address`: its styled class is the one before
    const css = (node) => cssFor({ className: node.className.replace(/\s*\baddress$/, '') }).replace(/\s+/g, '')
    expect(css(container.querySelector('.address'))).toMatch(/\{[^}]*display:flex;/)
    expect(css(container.querySelector('.address'))).toMatch(/min-width:0;/)
    expect(css(container.querySelector('.address'))).toMatch(/\.field-value\{[^}]*overflow:hidden;[^}]*text-overflow:ellipsis;[^}]*white-space:nowrap/)
    expect(css(container.querySelector('.address'))).toMatch(/\.field-action\{[^}]*flex:none;[^}]*margin-inline-start:/)
    expect(css(container.firstChild.querySelector('section > div'))).toMatch(/grid-template-columns:minmax\(0,1fr\)/)
    expect(getByText('Change')).toBeInTheDocument()
  })

  it('«approx.» and the note go together: a pickup without a place but with stores shows both', () => {
    delete window.__GEO__
    orderState = { options: { type: 2 } }
    const { getByText, getAllByText } = render()
    expect(getByText(/Approximate location/)).toBeInTheDocument()
    expect(getAllByText(/approx\./).length).toBeGreaterThan(0)
  })

  it('with an exact address a store opens directly and marks nothing', () => {
    orderState = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } } }
    const { getByText } = render()
    fireEvent.click(getByText('Store 1'))
    expect(replace).not.toHaveBeenCalled()
  })

  it('a customer with a session sees Order again with the last order, and repeating it asks the library for it', () => {
    sessionState = { auth: true }
    const { getByRole, getByText } = render()
    expect(getByRole('heading', { name: 'Order again' })).toBeInTheDocument()
    expect(getByText('Casa Lupita')).toBeInTheDocument()
    expect(getByText('2 items · $24.50')).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'Repeat' }))
    expect(reorder).toHaveBeenCalledWith(3)
  })

  it('a guest sees no Order again', () => {
    const { queryByRole } = render()
    expect(queryByRole('heading', { name: 'Order again' })).toBeNull()
  })

  it('closing the sheet does not enter the store, and the field opens it without one', () => {
    const { getByText, getByRole } = render()
    fireEvent.click(getByText('Store 2'))
    fireEvent.click(getByText('close-address'))
    expect(emit).not.toHaveBeenCalled()
    fireEvent.click(getByRole('button', { name: /Enter your exact address/ }))
    fireEvent.click(getByText('pick-address'))
    expect(emit).not.toHaveBeenCalled()
  })

  it('with an exact address a store opens directly', () => {
    orderState = { options: { type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } } }
    const { getByText } = render()
    fireEvent.click(getByText('Store 1'))
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'store-1' } })
  })

  it('shows the loading state in the final layout, and keeps the types filter mounted while the list reloads', () => {
    listState = { businesses: [], loading: true, error: null }
    const { getByRole, queryByTestId } = render()
    expect(getByRole('status')).toHaveTextContent('Loading stores')
    expect(queryByTestId('types')).not.toBeNull()
  })

  it('shows the error with a retry in place', () => {
    listState = { businesses: [], loading: false, error: ['x'] }
    const { getByRole } = render()
    expect(getByRole('alert')).toHaveTextContent('We couldn’t load the stores')
    fireEvent.click(getByRole('button', { name: 'Try again' }))
    expect(getAllCalls(getBusinesses)).toEqual([[true]])
  })

  it('with no stores in the area offers pickup and an address', () => {
    listState = { businesses: [], loading: false, error: null }
    const { getByRole } = render()
    // the visitor's place is the Worker's guess: the notice names it and says it may be wrong
    expect(getByRole('heading', { name: 'No stores deliver near New York yet' })).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'See pickup stores' }))
    expect(changeType).toHaveBeenCalledWith(2)
    fireEvent.click(getByRole('button', { name: 'Enter your address' }))
    expect(getByRole('dialog')).toBeInTheDocument()
  })

  it('without any place to ask for, says so and offers the address and the way to pickup', () => {
    delete window.__GEO__
    listState = { businesses: [], loading: false, error: null }
    const { getByText, getByRole, queryByTestId } = render()
    expect(listProps.customLocation).toBeUndefined()
    expect(getByText('Enter your address to see the stores that serve you.')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Enter your address' })).toBeInTheDocument()
    fireEvent.click(getByRole('button', { name: 'See pickup stores' }))
    expect(changeType).toHaveBeenCalledWith(2)
    expect(queryByTestId('types')).toBeNull()
  })

  it('does not offer pickup when the only other allowed type is not supported (seat delivery, 6); with pickup allowed it does', () => {
    listState = { businesses: [], loading: false, error: null }
    configState = { configs: { order_types_allowed: { value: '1|6' } } }
    const seat = render()
    expect(seat.queryByRole('button', { name: 'See pickup stores' })).toBeNull()
    seat.unmount()
    configState = { configs: { order_types_allowed: { value: '1|2' } } }
    const pickup = render()
    fireEvent.click(pickup.getByRole('button', { name: 'See pickup stores' }))
    expect(changeType).toHaveBeenCalledWith(2)
  })

  it('a pickup order with no store has its own copy, and the way back to delivery', () => {
    orderState = { options: { type: 2 } }
    listState = { businesses: [], loading: false, error: null }
    const { getByRole, queryByText, queryByRole } = render()
    expect(getByRole('heading', { name: 'No pickup stores near New York either' })).toBeInTheDocument()
    expect(queryByText(/Try pickup/)).toBeNull()
    expect(queryByRole('button', { name: 'See pickup stores' })).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Back to delivery' }))
    expect(changeType).toHaveBeenCalledWith(1)
    expect(getByRole('button', { name: 'Enter your address' })).toBeInTheDocument()
  })

  it('the time says minutes with its own key and a space', () => {
    const { getAllByText, queryByText } = render()
    expect(getAllByText(/25 min/).length).toBeGreaterThan(0)
    expect(queryByText(/25min/)).toBeNull()
  })

  it('paints the store\'s ribbon with its color and a legible text, and the featured label', () => {
    listState = { businesses: [store(1, { featured: true, ribbon: { enabled: true, text: 'Kosher Certified', color: '#1B6BD7', shape: 'capsule_shape' } }), store(2, { ribbon: { enabled: false, text: 'Hidden' } })], loading: false, error: null }
    // the label follows `business_card.featured`, which the theme hides by default
    const shown = themeWithValues((values) => { values.visibility['business_card.featured'] = true; return values })
    const { getByText, queryByText, getAllByText, unmount } = renderWithProviders(<HomeNearby />, { theme: shown })
    const ribbon = getByText('Kosher Certified')
    expect(ribbon).toHaveStyle({ background: '#1B6BD7' })
    expect(ribbon).toHaveAttribute('data-capsule')
    expect(getAllByText('Featured')).toHaveLength(1)
    expect(queryByText('Hidden')).toBeNull()
    unmount()
    // with the theme's default the label is not painted, the ribbon is
    const hidden = render()
    expect(hidden.queryByText('Featured')).toBeNull()
    expect(hidden.getByText('Kosher Certified')).toBeInTheDocument()
  })

  it('a ribbon with a color the code cannot read keeps the theme\'s primary', () => {
    listState = { businesses: [store(1, { ribbon: { enabled: true, text: 'New', color: 'url(javascript:1)' } })], loading: false, error: null }
    const { getByText } = render()
    expect(getByText('New').getAttribute('style')).toBeNull()
  })

  it('from 1024 px the types are a column beside the list and the rows keep their room', () => {
    width = 1440
    const { getByText, queryByTestId, container } = render()
    expect(getByText('Store types')).toBeInTheDocument()
    expect(queryByTestId('types')).toBeNull()
    expect(container.querySelector('aside')).not.toBeNull()
  })

  it('filters by type asking the types control for the same place', () => {
    const { getByTestId } = render()
    expect(JSON.parse(getByTestId('types').dataset.location)).toEqual({ lat: 40.71, lng: -74.01 })
  })

  it('a guest on a phone gets the account line, if the theme shows the log-in block; wide screens do not', async () => {
    const { getByRole, queryByTestId, rerender, queryByRole } = render()
    expect(queryByTestId('auth-dialog')).toBeNull()
    fireEvent.click(getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(queryByTestId('auth-dialog')).not.toBeNull())
    width = 1440
    rerender(<HomeNearby />)
    expect(queryByRole('button', { name: 'Log in' })).toBeNull()
  })

  it('a theme that hides the log-in block shows no account line', () => {
    const hidden = themeWithValues((values) => {
      values.pages.home = { footer: null, sections: [{ key: 'login_account', visible: false }] }
      return values
    })
    const { queryByRole } = renderWithProviders(<HomeNearby />, { theme: hidden })
    expect(queryByRole('button', { name: 'Log in' })).toBeNull()
  })

  it('pickup says so in its title', () => {
    orderState = { options: { type: 2 } }
    const { getByRole } = render()
    expect(getByRole('heading', { level: 1 })).toHaveTextContent('Pick up near you')
  })
})

// with few stores near the visitor the home shows the site's face and, under them, the project's other stores
describe('HomeNearby (design nearby), few stores near the visitor', () => {
  const POINT = { location_default_latitude: { value: '47.59' }, location_default_longitude: { value: '-120.66' } }
  const leavenworth = (id, extra = {}) => store(id, { city: { id: 1, name: 'Leavenworth', country: { name: 'US' } }, ...extra })
  const siteTheme = (mutate = () => {}) => themeWithValues((values) => {
    values.site.name = 'Leavenworth Eats'
    values.site.description = 'Delivering in Leavenworth, WA the Bavarian way!'
    values.images.home_hero = 'https://cdn.test/banner.jpg'
    values.images.home_hero_mobile = 'https://cdn.test/banner-phone.jpg'
    mutate(values)
    return values
  })
  const renderSite = (props = {}, theme = siteTheme()) => renderWithProviders(<HomeNearby {...props} />, { theme })

  beforeEach(() => {
    vi.clearAllMocks()
    listState = { businesses: [], loading: false, error: null }
    outsideState = { businesses: [leavenworth(11), leavenworth(12, { open: false }), store(13, { city: { name: 'Peshastin' } }), store(14)], loading: false, error: null }
    outsideProps = undefined
    chosenType = null
    orderState = { options: { type: 1 } }
    sessionState = { auth: false }
    configState = { configs: { order_types_allowed: { value: '1' }, ...POINT } }
    width = 390
    locationState = undefined
    window.__GEO__ = { country_code: 'US', city: 'Tomball', region: 'Texas', latitude: 30.1, longitude: -95.62 }
  })
  afterEach(() => { delete window.__GEO__ })

  it('with no store near: the site\'s face, why there are none (the place is a guess) and the project\'s stores by city, each marked', () => {
    const { getByRole, getByText, getAllByText, container } = renderSite()
    const brand = container.querySelector('[data-doc-section=website-home-nearby-brand]')
    expect(brand).toHaveTextContent('Leavenworth Eats')
    expect(brand).toHaveTextContent('Delivering in Leavenworth, WA the Bavarian way!')
    expect(brand.style.backgroundImage).toContain('https://cdn.test/banner-phone.jpg')
    expect(getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeInTheDocument()
    expect(getByText('We placed you near Tomball, Texas from your internet connection. Enter your address to check yours.')).toBeInTheDocument()
    // the second question is the project's default point, with the city asked for; a site that offers no pickup is not sent to it
    expect(outsideProps.customLocation).toEqual({ lat: 47.59, lng: -120.66 })
    expect(outsideProps.propsToFetch).toContain('city')
    expect(listProps.propsToFetch).toContain('city')
    expect(getByRole('heading', { name: 'Stores on Leavenworth Eats' })).toBeInTheDocument()
    expect(getByText('Outside your area for now. Tap one to check your address.')).toBeInTheDocument()
    // by city in the order each shows: Leavenworth (2 stores) then Peshastin (1), the one with no city last
    expect(getAllByRole(container, 'heading', 3).map((node) => node.textContent)).toEqual(['Leavenworth', 'Peshastin'])
    expect([...container.querySelectorAll('h3 + .count')].map((node) => node.textContent)).toEqual(['2', '1'])
    expect(getAllByText('Outside your area')).toHaveLength(4)
    // stores that are outside say so instead of a time and a fee
    expect(container.querySelectorAll('[data-doc-section=website-home-outside-store] .time')).toHaveLength(0)
    expect(container.querySelectorAll('[data-doc-section=website-home-store]')).toHaveLength(0)
    expect(getByRole('button', { name: 'Enter your address' })).toBeInTheDocument()
  })

  it('does not promise pickup: it is named only when the site offers it', () => {
    configState = { configs: { order_types_allowed: { value: '1' }, ...POINT } }
    orderState = { options: { type: 1, address: { address: '1 Main St, Tomball', location: { lat: 1, lng: 2 } } } }
    const noPickup = renderSite()
    expect(noPickup.getByRole('heading', { name: 'No stores deliver near 1 Main St yet' })).toBeInTheDocument()
    expect(noPickup.getByText('Enter an address to check another area.')).toBeInTheDocument()
    expect(noPickup.queryByText(/pickup/i)).toBeNull()
    noPickup.unmount()
    configState = { configs: { order_types_allowed: { value: '1|2' }, ...POINT } }
    const withPickup = renderSite()
    expect(withPickup.getByText('Try pickup, or enter an address to check another area.')).toBeInTheDocument()
    fireEvent.click(withPickup.getByRole('button', { name: 'See pickup stores' }))
    expect(changeType).toHaveBeenCalledWith(2)
  })

  it('with one store near it comes first and the others follow, outside the area; the types filter is not drawn', () => {
    listState = { businesses: [leavenworth(11)], loading: false, error: null }
    const { getByRole, getByText, queryByTestId, container } = renderSite()
    expect(container.querySelector('[data-doc-section=website-home-nearby-brand]')).not.toBeNull()
    expect(container.querySelectorAll('[data-doc-section=website-home-store]')).toHaveLength(1)
    expect(getByRole('heading', { name: 'More from Leavenworth Eats' })).toBeInTheDocument()
    expect(getByText('These stores are outside your area. Tap one to check your address.')).toBeInTheDocument()
    // (the near store is not repeated among the others)
    expect(container.querySelectorAll('[data-doc-section=website-home-outside-store]')).toHaveLength(3)
    expect(queryByTestId('types')).toBeNull()
    // it comes first in the page
    const near = container.querySelector('[data-doc-section=website-home-store]')
    const outside = container.querySelector('[data-doc-section=website-home-outside-store]')
    expect(near.compareDocumentPosition(outside) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('with many stores near the visitor, or one type chosen, it is as ever: no strip, no other stores, no second question', () => {
    listState = { businesses: [store(1), store(2), store(3), store(4)], loading: false, error: null }
    const many = renderSite()
    expect(many.container.querySelector('[data-doc-section=website-home-nearby-brand]')).toBeNull()
    expect(many.container.querySelector('[data-doc-section=website-home-nearby-outside]')).toBeNull()
    expect(many.queryByTestId('types')).not.toBeNull()
    expect(outsideProps).toBeUndefined()
    many.unmount()
    // one store left by a type the visitor chose: the filter stays, so it can be undone
    listState = { businesses: [store(1)], loading: false, error: null }
    chosenType = 4
    const filtered = renderSite()
    expect(filtered.container.querySelector('[data-doc-section=website-home-nearby-brand]')).toBeNull()
    expect(filtered.queryByTestId('types')).not.toBeNull()
    expect(outsideProps).toBeUndefined()
  })

  it('does not ask for the other stores without a default point, at the point already asked or in the dashboard\'s customer mode', () => {
    configState = { configs: { order_types_allowed: { value: '1' } } }
    const none = renderSite()
    expect(outsideProps).toBeUndefined()
    // (no other stores: the notice stays alone, with the way out)
    expect(none.getByRole('button', { name: 'Enter your address' })).toBeInTheDocument()
    none.unmount()
    configState = { configs: { order_types_allowed: { value: '1' }, location_default_latitude: { value: '30.1' }, location_default_longitude: { value: '-95.62' } } }
    const same = renderSite()
    expect(outsideProps).toBeUndefined()
    same.unmount()
    configState = { configs: { order_types_allowed: { value: '1' }, ...POINT } }
    const dashboard = renderSite({ isCustomerMode: true })
    expect(outsideProps).toBeUndefined()
    dashboard.unmount()
  })

  it('with no place at all it still shows the site\'s stores: the notice asks for the address', () => {
    delete window.__GEO__
    const { getByRole, getByText, container } = renderSite()
    expect(getByRole('heading', { name: 'No stores in your area yet' })).toBeInTheDocument()
    expect(getByText('Enter your address to see the stores that serve you.')).toBeInTheDocument()
    expect(listProps.customLocation).toBeUndefined()
    expect(container.querySelectorAll('[data-doc-section=website-home-outside-store]')).toHaveLength(4)
  })

  it('the site\'s face follows the theme: the banner\'s words hidden, no strip; no photo, a band of the primary color; a phone takes its own photo', () => {
    const hidden = renderSite({}, siteTheme((values) => { values.visibility['home.hero.title'] = false }))
    expect(hidden.container.querySelector('[data-doc-section=website-home-nearby-brand]')).toBeNull()
    hidden.unmount()
    // (the bundle puts its own photo where a theme has none; a theme with no photo at all is a band of the primary color)
    const noPhoto = siteTheme()
    noPhoto.values.images.home_hero = null
    noPhoto.values.images.home_hero_mobile = null
    const plain = renderSite({}, noPhoto)
    const band = plain.container.querySelector('[data-doc-section=website-home-nearby-brand]')
    expect(band).toHaveTextContent('Leavenworth Eats')
    expect(band.style.backgroundImage).toBe('')
    plain.unmount()
    const phone = renderSite({}, siteTheme((values) => { values.images.home_hero_mobile = 'https://cdn.test/phone.jpg' }))
    expect(phone.container.querySelector('[data-doc-section=website-home-nearby-brand]').style.backgroundImage).toContain('phone.jpg')
    phone.unmount()
    width = 1440
    const wide = renderSite({}, siteTheme((values) => { values.images.home_hero_mobile = 'https://cdn.test/phone.jpg' }))
    expect(wide.container.querySelector('[data-doc-section=website-home-nearby-brand]').style.backgroundImage).toContain('banner.jpg')
    wide.unmount()
    // a site with neither a name nor a description has no face to show
    const nameless = renderSite({}, themeWithValues((values) => { values.site.name = ''; values.site.description = ''; return values }))
    expect(nameless.container.querySelector('[data-doc-section=website-home-nearby-brand]')).toBeNull()
  })

  it('a store outside the area opens a window: check the address (the store is entered once it is chosen) or see its menu with none', () => {
    const { getByRole, getAllByRole, queryByRole } = renderSite()
    fireEvent.click(getAllByRole('link', { name: 'Store 11' })[0])
    const window_ = getByRole('dialog', { name: 'Store 11' })
    expect(within(window_).getByText(/outside your area/)).toBeInTheDocument()
    // its menu opens at once, with no address, and nothing asks for one
    fireEvent.click(within(window_).getByRole('button', { name: 'See the menu' }))
    expect(emit).toHaveBeenCalledWith('go_to_page', { page: 'business', params: { business_slug: 'store-11' } })
    expect(queryByRole('dialog', { name: 'Store 11' })).toBeNull()
    expect(queryByRole('dialog', { name: 'address' })).toBeNull()
    emit.mockClear()
    // the other way: the window leaves, the address sheet asks, and the store is entered once the order holds it
    fireEvent.click(getAllByRole('link', { name: 'Store 13' })[0])
    fireEvent.click(within(getByRole('dialog', { name: 'Store 13' })).getByRole('button', { name: 'Enter your address' }))
    expect(queryByRole('dialog', { name: 'Store 13' })).toBeNull()
    expect(replace).toHaveBeenCalledWith({ pathname: '/', search: '', hash: '', state: { home: true } })
    fireEvent.click(within(getByRole('dialog', { name: 'address' })).getByText('pick-address'))
    expect(emit).not.toHaveBeenCalled()
  })

  it('a store outside the area still opens in another tab with a modified click, with no window', () => {
    const { getAllByRole, queryByRole } = renderSite()
    fireEvent.click(getAllByRole('link', { name: 'Store 11' })[0], { ctrlKey: true })
    expect(queryByRole('dialog')).toBeNull()
  })

  it('the other stores load in the final layout, fail with a retry in place and are left out when there are none', () => {
    outsideState = { businesses: [], loading: true, error: null }
    const loading = renderSite()
    expect(loading.getByRole('status')).toHaveTextContent('Loading stores')
    loading.unmount()
    outsideState = { businesses: [], loading: false, error: ['x'] }
    const failed = renderSite()
    expect(failed.getByRole('alert')).toHaveTextContent('We couldn’t load the stores')
    fireEvent.click(failed.getByRole('button', { name: 'Try again' }))
    expect(getBusinesses).toHaveBeenCalledWith(true)
    failed.unmount()
    outsideState = { businesses: [], loading: false, error: null }
    const empty = renderSite()
    expect(empty.container.querySelector('[data-doc-section=website-home-nearby-outside]')).toBeNull()
    expect(empty.getByRole('heading', { name: 'No stores deliver near Tomball yet' })).toBeInTheDocument()
  })

  it('a store without a city is listed under no city name, after the others', () => {
    outsideState = { businesses: [store(21), leavenworth(22)], loading: false, error: null }
    const { container } = renderSite()
    const rows = [...container.querySelectorAll('[data-doc-section=website-home-outside-store] h4')].map((node) => node.textContent)
    expect(rows).toEqual(['Store 22', 'Store 21'])
    expect(getAllByRole(container, 'heading', 3).map((node) => node.textContent)).toEqual(['Leavenworth'])
  })
})

// the headings of a level inside a node
function getAllByRole (node, role, level) { return [...node.querySelectorAll(`h${level}`)] }

function getAllCalls (fn) { return fn.mock.calls }
