import React from 'react'
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { OriginalBusinessesListing } from '../index'
import { themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'
import { WrapperSearch } from '../styles'
import { ServerStyleSheet } from 'styled-components'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('react-loading-skeleton/dist/skeleton.css', () => ({}))
vi.mock('../../../../../../../utils/searchQueryLocation', () => ({
  resolveSearchQuery: (search) => search || ''
}))
vi.mock('~ui/utils', () => ({
  getCateringValues: () => ({}),
  checkSiteUrl: (_u, f) => f,
  capitalize: (s) => s,
  priceList: []
}))
vi.mock('../OrdersSection', () => ({
  OrdersSection: () => <div data-testid='orders-section' />
}))
vi.mock('~ui/src/components/SearchScreen', () => ({
  SearchField: ({ placeholder, onSearch }) => (
    <input data-testid='search' placeholder={placeholder} onChange={(e) => onSearch?.(e.target.value)} />
  )
}))
vi.mock('~ui/src/components/BusinessTypes', () => ({
  BusinessTypes: ({ handleChangeBusinessType }) => (
    <button type='button' data-testid='business-types' onClick={() => handleChangeBusinessType?.(2)}>types</button>
  )
}))
// The card of the grid design (the call center's grid keeps the BusinessController below)
vi.mock('../GridLayout/StoreCard', () => ({
  StoreCard: ({ business, onSchedule }) => (
    <button type='button' data-testid='business-card' onClick={() => onSchedule?.(business)}>
      {business?.name}
    </button>
  )
}))
vi.mock('~ui/src/components/BusinessController', () => ({
  BusinessController: ({ business, isSkeleton, onPreorderBusiness }) => (
    (isSkeleton || !business?.id)
      ? <div data-testid='business-skeleton' />
      : (
        <button
          type='button'
          data-testid='business-card'
          onClick={() => onPreorderBusiness?.(business)}
        >
          {business?.name}
        </button>
        )
  )
}))
vi.mock('~ui/src/components/BusinessesMap', () => ({
  BusinessesMap: ({ setErrors }) => (
    <button type='button' data-testid='businesses-map' onClick={() => setErrors?.('ERROR_NOT_FOUND_ADDRESS')}>map</button>
  )
}))
vi.mock('~ui/src/components/HighestRated', () => ({
  HighestRated: () => <div data-testid='highest-rated' />
}))
vi.mock('~ui/src/components/BusinessPreorder', () => ({
  BusinessPreorder: () => <div data-testid='preorder' />
}))
vi.mock('~ui/src/components/PageBanner', () => ({
  PageBanner: () => <div data-testid='page-banner' />
}))
vi.mock('~ui/src/components/CitiesControl', () => ({
  CitiesControl: () => <div data-testid='cities-control' />
}))
vi.mock('~ui/src/components/OrderContextUI', () => ({
  OrderContextUI: () => null
}))
vi.mock('~ui/src/components/AddressList', () => ({
  AddressList: () => <div data-testid='address-list' />
}))
vi.mock('~ui/src/components/AddressForm', () => ({
  AddressForm: () => <div data-testid='address-form' />
}))
vi.mock('~ui/src/components/OrderProgress', () => ({
  OrderProgress: () => <div data-testid='order-progress' />
}))
vi.mock('~ui/src/components/CustomOrderBanner', () => ({
  CustomOrderBanner: ({ onCustomOrderClick }) => (
    <button type='button' data-testid='custom-order' onClick={onCustomOrderClick}>custom</button>
  )
}))
vi.mock('~ui/src/components/CustomOrderModal', () => ({
  CustomOrderModal: ({ open }) => (open ? <div data-testid='custom-order-modal' /> : null)
}))
vi.mock('~ui/src/components/Confirm', () => ({
  Alert: ({ open, content }) => (open ? <div data-testid='alert'>{content}</div> : null)
}))
vi.mock('~ui/src/components/NotFoundSource', () => ({
  NotFoundSource: ({ content, children, headingLevel }) => (
    <div data-testid='empty' data-heading={headingLevel}>{content}{children}</div>
  )
}))
vi.mock('~ui/src/components/AutoScroll', () => ({
  AutoScroll: ({ children }) => <div>{children}</div>
}))
vi.mock('~ui-icon', () => ({
  Icon: ({ name, onClick }) => (
    <button type='button' data-testid={`icon-${name}`} onClick={onClick}>{name}</button>
  )
}))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: 1300, height: 800 })
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: true, user: { id: 1 }, loading: false }, { login: vi.fn() }]
}))
// SEAT_DELIVERY_OFFERED is off (the checkout cannot complete seat delivery): the tests of the 6 turn it on
// through the helper's own option, the others see the real default
const seatFixture = vi.hoisted(() => ({ on: false }))
vi.mock('~/utils/orderTypes', async (importOriginal) => {
  const original = await importOriginal()
  const options = (given) => ({ seatDelivery: seatFixture.on, ...given })
  return {
    ...original,
    parseOrderTypesAllowed: (value, given) => original.parseOrderTypesAllowed(value, options(given)),
    orderTypesAllowedFromConfigs: (configs, given) => original.orderTypesAllowedFromConfigs(configs, options(given)),
    filterAllowedOrderTypes: (list, allowed, given) => original.filterAllowedOrderTypes(list, allowed, options(given))
  }
})

// the site's order types and the type of the order: each test sets what it needs
const typesFixture = vi.hoisted(() => ({ allowed: { value: '1|2' }, type: 1 }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
      order_types_allowed: typesFixture.allowed,
      advanced_business_search_enabled: { value: '1' },
      custom_order_enabled: { value: '1' },
      // the card offers Schedule only where the site allows preorders
      preorder_status_enabled: { value: '1' }
    },
    loading: false
  }]
}))

const changeType = vi.hoisted(() => vi.fn())
const listingFixture = vi.hoisted(() => ({
  current: {
    businessesList: { loading: false, error: null, businesses: [{ id: 1, name: 'Demo Cafe', open: true, slug: 'demo', featured: false }], fetched: true },
    paginationProps: { currentPage: 1, totalPages: 2, pageSize: 25, totalItems: 40 },
    searchValue: '',
    getBusinesses: vi.fn(),
    handleChangeSearch: vi.fn(),
    handleBusinessClick: vi.fn(),
    handleUpdateBusinessList: vi.fn(),
    onRedirectPage: vi.fn(),
    onBusinessClick: vi.fn(),
    citiesState: { cities: [{ id: 9, name: 'Austin', enabled: true }] },
    getCities: vi.fn(),
    changeCityFilter: vi.fn(),
    handleChangeBusinessType: vi.fn(),
    businessTypeSelected: null
  }
}))

vi.mock('~components/components/BusinessList', () => ({
  BusinessList: ({ UIComponent, ...rest }) => (
    <UIComponent {...listingFixture.current} {...rest} />
  )
}))

vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{
    options: { type: typesFixture.type, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } },
    carts: {},
    loading: false
  }, { changeType, refreshOrderOptions: vi.fn() }]
}))

// These tests are about the grid (the cards): the schema's default is the list, so the theme says it
const listingTheme = themeWithValues((values) => {
  values.components.business_listing_page.base.layout = 'grid'
  return values
})

describe('OriginalBusinessesListing', () => {
  it.each([false, true])('adds phone-only search spacing with custom layout %s', (isCustomLayout) => {
    const sheet = new ServerStyleSheet()
    try {
      renderToStaticMarkup(sheet.collectStyles(<WrapperSearch theme={listingTheme} $hasMobileSearch isCustomLayout={isCustomLayout} />))
      const css = sheet.getStyleTags()
      expect(css).toMatch(/@media\s*\(max-width:\s*580px\)\{[^}]*margin-top:\s*16px/)
      expect(css).toMatch(/@media\s*\(min-width:\s*581px\)\{[^}]*margin:\s*12px 0 0/) // px-map md (was 10px)
    } finally {
      sheet.seal()
    }
  })

  it.each([{ $hasMobileSearch: false }, { isCustomerMode: true }])('preserves spacing without the public mobile search: %j', (props) => {
    const sheet = new ServerStyleSheet()
    try {
      renderToStaticMarkup(sheet.collectStyles(<WrapperSearch theme={listingTheme} {...props} />))
      expect(sheet.getStyleTags()).not.toContain('margin-top:16px')
    } finally {
      sheet.seal()
    }
  })

  beforeEach(() => {
    changeType.mockClear()
    listingFixture.current.onRedirectPage.mockClear()
    listingFixture.current.getBusinesses.mockClear()
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
    listingFixture.current.businessesList = {
      loading: false,
      error: null,
      businesses: [{ id: 1, name: 'Demo Cafe', open: true, slug: 'demo', featured: false }],
      fetched: true
    }
    listingFixture.current.businessTypeSelected = null
  })

  it('renders business cards for open stores', () => {
    const { getByTestId, getAllByTestId, queryByTestId } = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(getByTestId('order-progress')).toBeInTheDocument()
    // the types are the design's chips: the page's section of types is not drawn above them
    expect(queryByTestId('business-types')).toBeNull()
    expect(getByTestId('page-banner')).toBeInTheDocument()
    expect(getAllByTestId('business-card')[0]).toHaveTextContent('Demo Cafe')
  })

  it('renders logos layout skeletons while loading', () => {
    listingFixture.current.businessesList = { loading: true, error: null, businesses: [], fetched: false }
    const { getAllByTestId } = renderWithProviders(
      <OriginalBusinessesListing logosLayout onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(getAllByTestId('skeleton').length).toBeGreaterThan(0)
  })

  it('renders logos for open businesses', () => {
    const { container } = renderWithProviders(
      <OriginalBusinessesListing logosLayout onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(container.firstChild).toBeTruthy()
  })

  it('logos layout: a store without a logo shows its name, not an empty button (business.dummy_logo off)', () => {
    const { container } = renderWithProviders(
      <OriginalBusinessesListing logosLayout onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} />,
      { theme: listingTheme }
    )
    const button = container.querySelector('button[aria-label="Demo Cafe"]')
    expect(button).toHaveTextContent('Demo Cafe')
    expect(button.style.backgroundImage).toBe('')
  })

  // the tile of a store in the strip of nearby stores paints its logo for the surface it is on
  describe('logos layout: the logo by surface', () => {
    const tileOf = (store, theme) => {
      listingFixture.current.businessesList = { loading: false, error: null, businesses: [{ id: 1, name: 'Demo Cafe', open: true, slug: 'demo', ...store }], fetched: true }
      const { container } = renderWithProviders(
        <OriginalBusinessesListing logosLayout onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} />,
        { theme }
      )
      return container.querySelector('button[aria-label="Demo Cafe"]').parentElement
    }
    const LOGO = 'https://img.test/logo.png'
    const DARK = 'https://img.test/logo-dark.png'
    const light = themeWithValues()

    it('light: logo; dark: logo_dark', () => {
      expect(tileOf({ logo: LOGO, logo_dark: DARK }, light).style.backgroundImage).toContain(LOGO)
      expect(tileOf({ logo: LOGO, logo_dark: DARK }, light.dark).style.backgroundImage).toContain(DARK)
      expect(tileOf({ logo: LOGO, logo_dark: DARK }, light.dark)).not.toHaveAttribute('data-logo-plate')
    })

    it('dark without logo_dark: the logo on the light plate; light with a dark-only file: on a dark plate', () => {
      const plated = tileOf({ logo: LOGO }, light.dark)
      expect(plated.style.backgroundImage).toContain(LOGO)
      expect(plated).toHaveAttribute('data-logo-plate', 'light')
      expect(window.getComputedStyle(plated).backgroundColor).not.toBe('')
      expect(tileOf({ logo: LOGO, logo_dark: LOGO }, light)).toHaveAttribute('data-logo-plate', 'dark')
    })
  })

  it('shows highest rated and custom order when businesses exist', () => {
    const { getByTestId, getAllByTestId } = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(getAllByTestId('highest-rated').length).toBeGreaterThan(0)
    fireEvent.click(getByTestId('custom-order'))
    expect(getByTestId('custom-order-modal')).toBeInTheDocument()
  })

  it('renders loading business skeletons: the grid\'s own, and the card\'s in the call center', () => {
    listingFixture.current.businessesList = { loading: true, error: null, businesses: [], fetched: false }
    const grid = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(grid.container.querySelector('[data-layout="grid"][aria-busy="true"] ul')).not.toBeNull()
    grid.unmount()
    const { getAllByTestId } = renderWithProviders(
      <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(getAllByTestId('business-skeleton').length).toBeGreaterThan(0)
  })

  it('shows empty state when fetched with no businesses', async () => {
    listingFixture.current.businessesList = { loading: false, error: null, businesses: [], fetched: true }
    const { getByTestId, getByText, findByRole, queryByRole } = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    expect(getByTestId('empty')).toBeInTheDocument()
    // its message one level under the list's title (the page's h1)
    expect(getByTestId('empty')).toHaveAttribute('data-heading', 'h2')
    fireEvent.click(getByText('Change address'))
    const dialog = await findByRole('dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(queryByRole('dialog')).toBeNull())
  })

  it('redirects to advanced business search via the visual filters', () => {
    const onRedirectPage = listingFixture.current.onRedirectPage
    const { getByText } = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={onRedirectPage} />,
      { theme: listingTheme }
    )
    fireEvent.click(getByText('Price'))
    fireEvent.click(getByText('Brands'))
    fireEvent.click(getByText('Delivery fee'))
    fireEvent.click(getByText('Max delivery time'))
    fireEvent.click(getByText('Max distance'))
    fireEvent.click(getByText('Categories'))
    expect(onRedirectPage.mock.calls.length).toBeGreaterThan(1)
    // they go to the search with that filter: no on / off state
    ;['Price', 'Brands', 'Delivery fee', 'Max delivery time', 'Max distance', 'Categories'].forEach((label) => {
      expect(getByText(label).closest('button')).not.toHaveAttribute('aria-pressed')
    })
  })

  // the box only opens the search screen; what it searches filters this page's list and nothing leaves the page
  it('what the search screen searches filters the list; the customer\'s box no longer leaves the page', () => {
    const onRedirectPage = listingFixture.current.onRedirectPage
    const { getByTestId } = renderWithProviders(
      <OriginalBusinessesListing onRedirectPage={onRedirectPage} />,
      { theme: listingTheme }
    )
    fireEvent.change(getByTestId('search'), { target: { value: 'pizza' } })
    expect(listingFixture.current.handleChangeSearch).toHaveBeenCalledWith('pizza')
    expect(onRedirectPage).not.toHaveBeenCalled()
  })

  it('the call center\'s box searches the list too', () => {
    const onRedirectPage = listingFixture.current.onRedirectPage
    const { getAllByTestId } = renderWithProviders(
      <OriginalBusinessesListing isCustomerMode onRedirectPage={onRedirectPage} />,
      { theme: listingTheme }
    )
    getAllByTestId('search').forEach((input) => fireEvent.change(input, { target: { value: 'sushi' } }))
    expect(listingFixture.current.handleChangeSearch).toHaveBeenCalledWith('sushi')
    expect(onRedirectPage).not.toHaveBeenCalled()
  })

  it('the design\'s controls stay while the visitor has a shortcut on, though the list shrinks to three stores', () => {
    const many = [1, 2, 3, 4, 5].map((id) => ({ id, name: `Store ${id}`, open: true, slug: `s-${id}`, featured: false }))
    listingFixture.current.businessesList = { loading: false, error: null, businesses: many, fetched: true }
    const view = renderWithProviders(<OriginalBusinessesListing onRedirectPage={vi.fn()} />, { theme: listingTheme })
    fireEvent.click(view.getByRole('button', { name: 'Open now' }))
    const shrunk = { loading: false, error: null, businesses: many.slice(0, 2), fetched: true }
    listingFixture.current.businessesList = shrunk
    listingFixture.current.paginationProps = { currentPage: 1, totalPages: 1, pageSize: 12, totalItems: 2 }
    view.rerender(<OriginalBusinessesListing onRedirectPage={vi.fn()} />)
    // still there: the visitor can undo what they chose
    expect(view.getByRole('button', { name: 'Open now' })).toBeInTheDocument()
    expect(view.getByTestId('search')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'Open now' }))
    // nothing chosen and three stores or fewer: no controls
    expect(view.queryByRole('button', { name: 'Open now' })).toBeNull()
    expect(view.queryByTestId('search')).toBeNull()
    listingFixture.current.paginationProps = { currentPage: 1, totalPages: 2, pageSize: 25, totalItems: 40 }
  })

  it('toggles map in custom layout and opens preorder in the base dialog; its close closes it ', async () => {
    const { getByTestId, getByRole, findByRole, queryByRole } = renderWithProviders(
      <OriginalBusinessesListing isCustomLayout onRedirectPage={vi.fn()} />,
      { theme: listingTheme }
    )
    fireEvent.click(getByRole('button', { name: 'Show map' }))
    expect(getByTestId('businesses-map')).toBeInTheDocument()
    fireEvent.click(getByTestId('businesses-map'))
    expect(getByTestId('alert')).toBeInTheDocument()
    fireEvent.click(getByTestId('business-card'))
    const dialog = await findByRole('dialog')
    expect(dialog.getAttribute('data-slot')).toBe('dialog-content')
    expect(dialog).toHaveAttribute('data-doc-section', 'business-preorder-dialog')
    expect(document.querySelector('#app-modals .popup-component')).toBeNull()
    expect(within(dialog).getByTestId('preorder')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(queryByRole('dialog')).toBeNull())
  })

  it('renders customer mode delivery controls and previous orders', () => {
    const { getByTestId, getByText } = renderWithProviders(
      <OriginalBusinessesListing
        isCustomerMode
        onRedirectPage={vi.fn()}
        userCustomer={{ id: 99 }}
      />,
      { theme: listingTheme }
    )
    expect(getByText('Delivery Type')).toBeInTheDocument()
    expect(getByTestId('orders-section')).toBeInTheDocument()
    fireEvent.click(getByText('Delivery'))
    expect(changeType).toHaveBeenCalled()
  })

  it('customer mode: delivery and pickup are icons of the theme', () => {
    const { getByText } = renderWithProviders(
      <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} userCustomer={{ id: 99 }} />,
      { theme: themeWithValues() }
    )
    // the base Icon (real): a decorative svg in each tab, the tab's text names it
    const delivery = getByText('Delivery').closest('button').querySelector('svg')
    const pickup = getByText('Pickup').closest('button').querySelector('svg')
    expect(delivery).toHaveClass('lucide-truck')
    expect(pickup).toHaveClass('lucide-shopping-bag')
    expect(delivery).toHaveAttribute('aria-hidden', 'true')
    expect(pickup).toHaveAttribute('aria-hidden', 'true')
  })

  it('customer mode: delivery and pickup are the theme tab bar (content width), pressed state on the active one', () => {
    const { getByText } = renderWithProviders(
      <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} userCustomer={{ id: 99 }} />,
      { theme: themeWithValues() }
    )
    const delivery = getByText('Delivery').closest('button')
    const pickup = getByText('Pickup').closest('button')
    const bar = delivery.closest('[data-slot=tabs-navigation]')
    expect(bar).not.toBeNull()
    expect(pickup.closest('[data-slot=tabs-navigation]')).toBe(bar)
    expect(bar.className).toContain('ui:w-fit')
    expect(delivery).toHaveAttribute('data-slot', 'tabs-action')
    expect(delivery).toHaveAttribute('aria-pressed', 'true')
    expect(pickup).toHaveAttribute('aria-pressed', 'false')
  })

  describe('the next page', () => {
    beforeEach(() => {
      Object.defineProperty(document.documentElement, 'scrollTop', { value: 9000, configurable: true })
      Object.defineProperty(document.documentElement, 'offsetHeight', { value: 100, configurable: true })
      Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true })
      listingFixture.current.getBusinesses.mockClear()
    })

    it('the call center loads more businesses on window scroll', () => {
      renderWithProviders(
        <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} />,
        { theme: listingTheme }
      )
      fireEvent.scroll(window)
      expect(listingFixture.current.getBusinesses).toHaveBeenCalled()
    })

    it('the customer page does not load on scroll: "Show more" asks for the next page, with how many are shown', () => {
      const view = renderWithProviders(
        <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
        { theme: listingTheme }
      )
      fireEvent.scroll(window)
      expect(listingFixture.current.getBusinesses).not.toHaveBeenCalled()
      expect(view.getByText('Showing 1 of 40')).toBeInTheDocument()
      fireEvent.click(view.getByRole('button', { name: 'Show more stores' }))
      expect(listingFixture.current.getBusinesses).toHaveBeenCalledTimes(1)
    })

    it('the call center has no "Show more"', () => {
      const view = renderWithProviders(
        <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} />,
        { theme: listingTheme }
      )
      expect(view.queryByRole('button', { name: 'Show more stores' })).toBeNull()
    })

    it('there is no button on the last page', () => {
      listingFixture.current.paginationProps = { currentPage: 2, totalPages: 2, pageSize: 25, totalItems: 40 }
      const view = renderWithProviders(
        <OriginalBusinessesListing onRedirectPage={vi.fn()} />,
        { theme: listingTheme }
      )
      expect(view.queryByRole('button', { name: 'Show more stores' })).toBeNull()
      listingFixture.current.paginationProps = { currentPage: 1, totalPages: 2, pageSize: 25, totalItems: 40 }
    })
  })
})

// the order type choices of the call center mode offer the types of `order_types_allowed`
// (seat delivery, catering delivery and pickup included), in the two groups of the header's tabs
describe('OriginalBusinessesListing: the order types the site allows', () => {
  beforeEach(() => {
    changeType.mockClear()
    seatFixture.on = true
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
  })
  afterEach(() => {
    seatFixture.on = false
    typesFixture.allowed = { value: '1|2' }
    typesFixture.type = 1
  })

  const renderCustomerMode = (allowed, type = 1) => {
    typesFixture.allowed = allowed === undefined ? undefined : { value: allowed }
    typesFixture.type = type
    return renderWithProviders(
      <OriginalBusinessesListing isCustomerMode onRedirectPage={vi.fn()} userCustomer={{ id: 99 }} />,
      { theme: themeWithValues() }
    )
  }
  // the tabs of the bar and the chips under it (a chip and a tab can share a name: Delivery, Pickup)
  const tab = (view, name) => view.queryAllByRole('button').find((button) => button.getAttribute('data-slot') === 'tabs-action' && button.textContent === name) || null
  // (the order type chips say what each type means as their title; the filter chips have none)
  const chips = (view) => view.queryAllByRole('button').filter((button) => button.getAttribute('data-slot') === 'chip' && button.hasAttribute('title'))

  it('1|2|6|7|8: the delivery tab offers delivery and catering delivery, the pickup tab pickup, seat delivery and catering pickup', async () => {
    const view = renderCustomerMode('1|2|6|7|8', 1)
    expect(tab(view, 'Delivery')).toHaveAttribute('aria-pressed', 'true')
    expect(tab(view, 'Pickup')).toHaveAttribute('aria-pressed', 'false')
    expect(view.getByText('What kind of delivery do you need?')).toBeInTheDocument()
    expect(chips(view).map((chip) => chip.textContent)).toEqual(['Delivery', 'Catering Delivery'])
    expect(view.getByRole('button', { name: 'Catering Delivery' })).toHaveAttribute('title', 'Food for groups, delivered to your event')

    fireEvent.click(tab(view, 'Pickup'))
    // the first type of the group is the one chosen
    expect(changeType).toHaveBeenLastCalledWith(2)
    await waitFor(() => expect(tab(view, 'Pickup')).toHaveAttribute('aria-pressed', 'true'))
    expect(view.getByText('What kind of pickup do you need?')).toBeInTheDocument()
    expect(chips(view).map((chip) => chip.textContent)).toEqual(['Pickup', 'Seat delivery', 'Catering Pickup'])
    expect(view.getByRole('button', { name: 'Seat delivery' })).toHaveAttribute('title', 'We bring your order to your seat')
    expect(view.queryByRole('button', { name: 'Eat in' })).toBeNull()

    fireEvent.click(view.getByRole('button', { name: 'Seat delivery' }))
    expect(changeType).toHaveBeenLastCalledWith(6)
    fireEvent.click(view.getByRole('button', { name: 'Catering Pickup' }))
    expect(changeType).toHaveBeenLastCalledWith(8)
  })

  it('an order in seat delivery, catering pickup or any other type of the second group starts on the pickup tab', () => {
    for (const type of [3, 6, 8]) {
      const view = renderCustomerMode('1|2|3|6|7|8', type)
      expect(tab(view, 'Pickup')).toHaveAttribute('aria-pressed', 'true')
      expect(tab(view, 'Delivery')).toHaveAttribute('aria-pressed', 'false')
      expect(view.queryByText('What kind of delivery do you need?')).toBeNull()
      view.unmount()
    }
  })

  it('catering delivery is a delivery type: the delivery tab is the active one, with its chips', () => {
    const view = renderCustomerMode('1|7|8', 7)
    expect(tab(view, 'Delivery')).toHaveAttribute('aria-pressed', 'true')
    expect(tab(view, 'Pickup')).toHaveAttribute('aria-pressed', 'false')
    expect(view.getByRole('button', { name: 'Catering Delivery' })).toHaveAttribute('aria-pressed', 'true')
    // clicking the tab of the group the order is already in keeps its type
    fireEvent.click(tab(view, 'Delivery'))
    expect(changeType).toHaveBeenLastCalledWith(7)
  })

  it('a group with a single allowed type has no chips for delivery, and a site with no delivery type has no delivery tab', () => {
    const view = renderCustomerMode('1|6', 1)
    expect(view.queryByText('What kind of delivery do you need?')).toBeNull()
    expect(tab(view, 'Delivery')).not.toBeNull()
    view.unmount()
    const noDelivery = renderCustomerMode('6|8', 6)
    expect(tab(noDelivery, 'Delivery')).toBeNull()
    expect(tab(noDelivery, 'Pickup')).toHaveAttribute('aria-pressed', 'true')
    expect(chips(noDelivery).map((chip) => chip.textContent)).toEqual(['Seat delivery', 'Catering Pickup'])
  })

  it('a type the site does not allow is not offered; none allowed (absent) shows no choice and does not fail', () => {
    const view = renderCustomerMode('2|6', 2)
    expect(view.queryByRole('button', { name: 'Eat in' })).toBeNull()
    expect(view.queryByRole('button', { name: 'Catering Pickup' })).toBeNull()
    expect(chips(view).map((chip) => chip.textContent)).toEqual(['Pickup', 'Seat delivery'])
    view.unmount()
    for (const allowed of [undefined, '']) {
      const empty = renderCustomerMode(allowed, 1)
      expect(empty.queryByText('Delivery Type')).toBeNull()
      expect(tab(empty, 'Delivery')).toBeNull()
      expect(tab(empty, 'Pickup')).toBeNull()
      empty.unmount()
    }
  })

  // seat delivery waits for the checkout (SEAT_DELIVERY_OFFERED = false): the listing does not offer it
  it('seat delivery not offered: 1|2|6|7|8 has no chip nor tab for it, and a site with only 6|8 shows pickup with catering pickup', () => {
    seatFixture.on = false
    const view = renderCustomerMode('1|2|6|7|8', 2)
    expect(chips(view).map((chip) => chip.textContent)).toEqual(['Pickup', 'Catering Pickup'])
    expect(view.queryByRole('button', { name: 'Seat delivery' })).toBeNull()
    view.unmount()
    const only = renderCustomerMode('6', 1)
    expect(only.queryByText('Delivery Type')).toBeNull()
    expect(tab(only, 'Pickup')).toBeNull()
  })
})
