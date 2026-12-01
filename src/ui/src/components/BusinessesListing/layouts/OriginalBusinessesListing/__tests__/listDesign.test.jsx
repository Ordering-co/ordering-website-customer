import React, { useEffect } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { ApiProvider } from '~components/contexts/ApiContext'
import { OriginalBusinessesListing } from '../index'
import { themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'

// The API provider is the submodule's own here: the dishes are asked of its root
vi.unmock('~components/contexts/ApiContext')
const ApiWrapper = ({ children }) => <ApiProvider settings={{ url: 'https://api.ordering.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }}>{children}</ApiProvider>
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
// A card is a heading of the level it is given (nameAs) in a box that says what it was
// given; its skeleton is a box
vi.mock('~ui/src/components/BusinessController', () => ({
  BusinessController: ({ business, isSkeleton, nameAs, fromBusinessListing, isBusinessOpen, showFeaturedBadge }) => {
    const Name = nameAs || 'h3'
    return (isSkeleton || !business?.id)
      ? <div data-testid='business-skeleton' />
      : (
        <div data-testid='business-card' data-id={business.id} data-from-listing={String(!!fromBusinessListing)} data-open={String(!!isBusinessOpen)}>
          <Name>{business?.name}</Name>
          {business.featured && showFeaturedBadge && <span>Featured crown</span>}
        </div>
        )
  }
}))
vi.mock('~ui/src/components/BusinessesMap', () => ({
  BusinessesMap: ({ setErrors }) => (
    <button type='button' data-testid='businesses-map' onClick={() => setErrors?.('ERROR_NOT_FOUND_ADDRESS')}>map</button>
  )
}))
// Each carousel shows businesses (it tells the page) under a heading of its level
vi.mock('~ui/src/components/HighestRated', () => ({
  HighestRated: ({ scrollId, titleAs, onVisibleChange }) => {
    const Title = titleAs || 'h2'
    useEffect(() => { onVisibleChange && onVisibleChange(true) }, [])
    return <div data-testid={scrollId === 'featured' ? 'featured' : 'highest-rated'}><Title>carousel</Title></div>
  }
}))
vi.mock('~ui/src/components/BusinessPreorder', () => ({
  BusinessPreorder: () => <div data-testid='preorder' />
}))
vi.mock('~ui/src/components/PageBanner', () => ({
  PageBanner: () => <div data-testid='page-banner' />
}))
vi.mock('~ui/src/components/CitiesControl', () => ({
  CitiesControl: ({ cities, handleChangeCity, onClose }) => (
    <div data-testid='cities-control'>
      {cities?.map((city) => (
        <button type='button' key={city.id} onClick={() => { handleChangeCity(city.id); onClose() }}>{`pick ${city.name}`}</button>
      ))}
    </div>
  )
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
vi.mock('~ui/src/components/Overlay/overlays', () => ({
  DialogOverlay: ({ open, children, onClose }) => (
    open
      ? (
        <div data-testid='modal'>
          <button type='button' data-testid='modal-close' onClick={onClose}>x</button>
          {children}
        </div>
        )
      : null
  )
}))
vi.mock('~ui/src/components/Confirm', () => ({
  Alert: ({ open, content }) => (open ? <div data-testid='alert'>{content}</div> : null)
}))
vi.mock('~ui/src/components/NotFoundSource', () => ({
  NotFoundSource: ({ content, subtitle, children, headingLevel }) => {
    const Title = headingLevel || 'h3'
    return <div data-testid='not-found'><Title>{content}</Title>{subtitle && <p>{subtitle}</p>}{children}</div>
  }
}))
vi.mock('~ui/src/components/AutoScroll', () => ({
  AutoScroll: ({ children }) => <div>{children}</div>
}))
vi.mock('~ui-icon', () => ({
  Icon: ({ name, onClick }) => (
    <button type='button' data-testid={`icon-${name}`} onClick={onClick}>{name}</button>
  )
}))
const windowWidth = vi.hoisted(() => ({ current: 1300 }))
vi.mock('~ui/hooks/useWindowSize', () => ({
  useWindowSize: () => ({ width: windowWidth.current, height: 800 })
}))
vi.mock('~components/contexts/SessionContext', () => ({
  useSession: () => [{ auth: true, user: { id: 1 }, loading: false }, { login: vi.fn() }]
}))
const configFixture = vi.hoisted(() => ({ advancedSearch: '1' }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
      order_types_allowed: { value: '1|2' },
      advanced_business_search_enabled: { value: configFixture.advancedSearch },
      custom_order_enabled: { value: '1' }
    },
    loading: false
  }]
}))

const changeType = vi.hoisted(() => vi.fn())
const changeCityFilter = vi.hoisted(() => vi.fn())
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
    businessTypeSelected: null,
    businessUrlTemplate: '/store/:business_slug'
  }
}))

// what the page asks the list controller for (its page size)
const asked = vi.hoisted(() => ({ pagination: null }))
vi.mock('~components/components/BusinessList', () => ({
  BusinessList: ({ UIComponent, ...rest }) => {
    asked.pagination = rest.paginationSettings
    return <UIComponent {...listingFixture.current} {...rest} />
  }
}))

const orderFixture = vi.hoisted(() => ({ address: { address: '1 Main St', location: { lat: 1, lng: 2 } } }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{
    options: { type: 1, address: orderFixture.address },
    carts: {},
    loading: false
  }, { changeType, changeCityFilter, refreshOrderOptions: vi.fn() }]
}))

// A complete theme with the sections (`[key, visible]`, in the theme's order) and the layout: `list` unless another is
// given, as these tests are about that design; `null` leaves the schema's default (showcase)
const DEFAULT_ORDER = ['order_context', 'order_progress', 'custom_order_banner', 'categories', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'all_businesses']
const themeOf = (layout = 'list', base = {}) => themeWithValues((values) => {
  if (layout) values.components.business_listing_page.base.layout = layout
  Object.assign(values.components.business_listing_page.base, base)
  values.pages.business_listing = { footer: null, sections: DEFAULT_ORDER.map((key) => ({ key, visible: true })) }
})
const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const MANY = [1, 2, 3, 4, 5].map((id) => store(id))
const setList = (businesses, extra = {}, pagination = {}) => {
  listingFixture.current.businessesList = { loading: false, error: null, businesses, fetched: true, ...extra }
  listingFixture.current.paginationProps = { currentPage: 1, totalPages: 2, pageSize: 25, totalItems: 40, ...pagination }
}
const renderListing = (theme, props = {}) => renderWithProviders(<OriginalBusinessesListing onRedirectPage={vi.fn()} {...props} />, { theme, wrapper: ApiWrapper })
const cards = (view) => view.queryAllByTestId('business-card').length
const search = (view) => view.queryByTestId('search')
const chips = () => document.querySelector('[data-doc-section="business-list-filters"]')

describe('store list: the list design', () => {
  beforeEach(() => {
    windowWidth.current = 1300
    configFixture.advancedSearch = '1'
    orderFixture.address = { address: '1 Main St', location: { lat: 1, lng: 2 } }
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
    global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ error: false, result: [], pagination: {} }) }))
    listingFixture.current.getBusinesses.mockClear()
    listingFixture.current.searchValue = ''
    listingFixture.current.businessTypeSelected = null
    setList(MANY)
  })

  it('a theme without a choice paints the featured showcase (the default), not the rows of the list', () => {
    const view = renderListing(themeOf(null))
    expect(view.container.querySelector('[data-layout="showcase"]')).not.toBeNull()
    expect(view.container.querySelector('[data-layout="list"]')).toBeNull()
    expect(within(view.container.querySelector('[data-layout="showcase"]')).getAllByRole('link', { name: /Store/ })).toHaveLength(5)
  })

  it('the list paints compact cards (with columns on a desktop), not the cards of the grid', () => {
    const view = renderListing(themeOf())
    expect(cards(view)).toBe(0)
    expect(view.container.querySelector('[data-layout="list"]')).not.toBeNull()
    expect(within(view.container.querySelector('[data-layout="list"]')).getAllByRole('link')).toHaveLength(5)
    expect(view.container.querySelector('[data-doc-section=business-list-head]')).not.toBeNull()
    view.unmount()
    windowWidth.current = 390
    const phone = renderListing(themeOf())
    expect(phone.container.querySelector('[data-doc-section=business-list-head]')).toBeNull()
    expect(phone.container.querySelector('[data-layout="list"]')).not.toBeNull()
    expect(phone.getAllByRole('link', { name: /Store/ })).toHaveLength(5)
  })

  it('a grid or a showcase paints its own design: cards, or the block of featured stores and rows', () => {
    const grid = renderListing(themeOf('grid'))
    expect(grid.container.querySelector('[data-layout="grid"]')).not.toBeNull()
    expect(within(grid.container.querySelector('[data-layout="grid"]')).getAllByRole('link', { name: /Store/ })).toHaveLength(5)
    grid.unmount()
    const showcase = renderListing(themeOf('showcase'))
    expect(showcase.container.querySelector('[data-layout="showcase"]')).not.toBeNull()
    expect(within(showcase.container.querySelector('[data-layout="showcase"]')).getAllByRole('link', { name: /Store/ })).toHaveLength(5)
  })

  it('the call center keeps the grid whatever the theme says', () => {
    const view = renderListing(themeOf('list'), { isCustomerMode: true })
    expect(cards(view)).toBe(5)
    expect(view.container.querySelector('[data-layout="list"]')).toBeNull()
  })

  it('the controller is asked for the page size of the design: list 20, grid 12, showcase 12, the call center 25', () => {
    renderListing(themeOf())
    expect(asked.pagination.pageSize).toBe(20)
    renderListing(themeOf('grid'))
    expect(asked.pagination.pageSize).toBe(12)
    renderListing(themeOf('showcase'))
    expect(asked.pagination.pageSize).toBe(12)
    renderListing(themeOf(null))
    expect(asked.pagination.pageSize).toBe(12)
    renderListing(themeOf('list'), { isCustomerMode: true })
    expect(asked.pagination.pageSize).toBe(25)
    renderListing(themeOf('grid'), { isCustomerMode: true })
    expect(asked.pagination.pageSize).toBe(25)
  })

  it('the designs of the customer\'s page list the featured stores themselves: the page has no second row of them', () => {
    setList([store(1), store(2, { featured: true })])
    ;[undefined, 'grid', 'showcase'].forEach((layout) => {
      const view = renderListing(themeOf(layout))
      expect(view.queryByTestId('featured')).toBeNull()
      expect(view.queryByTestId('highest-rated')).not.toBeNull()
      view.unmount()
    })
    // the call center keeps the carousel
    expect(renderListing(themeOf('grid'), { isCustomerMode: true }).queryByTestId('featured')).not.toBeNull()
  })

  it.each([undefined, 'grid', 'showcase'])('three stores or fewer in all (%s): no search box and no filters', (layout) => {
    setList([store(1), store(2), store(3)], {}, { totalPages: 1, totalItems: 3 })
    const view = renderListing(themeOf(layout))
    expect(search(view)).toBeNull()
    expect(chips()).toBeNull()
    expect(view.queryByText('Price')).toBeNull()
  })

  it.each([undefined, 'grid', 'showcase'])('four stores (%s): the box and the filters stay', (layout) => {
    setList([1, 2, 3, 4].map((id) => store(id)), {}, { totalPages: 1, totalItems: 4 })
    const view = renderListing(themeOf(layout))
    expect(search(view)).not.toBeNull()
    expect(view.getByText('Price')).toBeInTheDocument()
  })

  it('whoever is searching or has a category chosen keeps the box, even when little is left', () => {
    setList([store(1)], {}, { totalPages: 1, totalItems: 1 })
    listingFixture.current.searchValue = 'pizza'
    expect(search(renderListing(themeOf()))).not.toBeNull()
    document.body.innerHTML = ''
    listingFixture.current.searchValue = ''
    listingFixture.current.businessTypeSelected = 3
    expect(search(renderListing(themeOf()))).not.toBeNull()
  })

  it('the call center keeps the box with three stores', () => {
    setList([store(1), store(2)], {}, { totalPages: 1, totalItems: 2 })
    expect(search(renderListing(themeOf('grid'), { isCustomerMode: true }))).not.toBeNull()
  })

  it('the list has the filters in its column, not as chips over it; the phone has them as chips of its row', () => {
    const wide = renderListing(themeOf())
    expect(chips()).not.toBeNull()
    expect(within(chips()).queryByText('Price')).toBeNull()
    expect(within(wide.getByRole('complementary', { name: 'Filters' })).getByRole('button', { name: 'Price' })).toBeInTheDocument()
    wide.unmount()
    windowWidth.current = 800
    const narrow = renderListing(themeOf())
    // below the columns the page's filters are the last chips of the design's own row, not a row of the page's
    expect(chips()).toBeNull()
    expect(within(narrow.getByRole('group', { name: 'Filters' })).getByText('Price')).toBeInTheDocument()
    expect(narrow.queryByRole('complementary')).toBeNull()
  })

  it.each([undefined, 'grid', 'showcase'])('"Show more" asks the controller for the next page in every design (%s), and there is no infinite scroll', (layout) => {
    Object.defineProperty(document.documentElement, 'scrollTop', { value: 9000, configurable: true })
    Object.defineProperty(document.documentElement, 'offsetHeight', { value: 100, configurable: true })
    Object.defineProperty(window, 'innerHeight', { value: 1000, configurable: true })
    const view = renderListing(themeOf(layout))
    fireEvent.scroll(window)
    expect(listingFixture.current.getBusinesses).not.toHaveBeenCalled()
    fireEvent.click(view.getByRole('button', { name: 'Show more stores' }))
    expect(listingFixture.current.getBusinesses).toHaveBeenCalledTimes(1)
  })

  it('on the last page there is no "Show more"', () => {
    setList(MANY, {}, { currentPage: 2 })
    expect(renderListing(themeOf()).queryByRole('button', { name: 'Show more stores' })).toBeNull()
  })

  it('the first load is the skeleton of the list; an error keeps the page\'s retry', () => {
    setList([], { loading: true, fetched: false })
    const loading = renderListing(themeOf())
    expect(loading.container.querySelector('[data-layout="list"][aria-busy="true"]')).not.toBeNull()
    loading.unmount()
    setList([], { error: true })
    const failed = renderListing(themeOf())
    expect(failed.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    fireEvent.click(failed.getByRole('button', { name: 'Retry' }))
    expect(listingFixture.current.getBusinesses).toHaveBeenCalledWith(true)
  })

  it('no stores in a delivery: the empty state offers pickup with the same address, and changes the order type', () => {
    setList([], {}, { totalItems: 0, totalPages: 1 })
    const view = renderListing(themeOf())
    expect(view.getByTestId('not-found')).toBeInTheDocument()
    fireEvent.click(view.getByRole('button', { name: 'See stores for pickup' }))
    expect(changeType).toHaveBeenCalledWith(2)
  })

  describe('dishes', () => {
    const dishes = { error: false, pagination: { total: 1 }, result: [{ id: 77, name: 'Pizza Palace', slug: 'palace', open: true, featured: false, categories: [{ id: 1, slug: 'pizza', products: [{ id: 5, name: 'Margherita Pizza', price: 11, images: 'https://img.test/m' }] }] }] }
    const type = (value) => { listingFixture.current.searchValue = value }

    it('with the controller on the name search, three letters also ask /search and the list says the dish and adds the store', async () => {
      configFixture.advancedSearch = '0'
      global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => dishes }))
      type('margh')
      const view = renderListing(themeOf())
      await waitFor(() => expect(global.fetch.mock.calls.some(([address]) => String(address).includes('/search'))).toBe(true))
      const url = new URL(global.fetch.mock.calls.find(([address]) => String(address).includes('/search'))[0])
      expect(url.origin).toBe('https://api.ordering.test')
      expect(url.pathname).toBe('/v400/en/demo/search')
      expect(url.searchParams.get('term')).toBe('margh')
      expect(url.searchParams.get('order_type_id')).toBe('1')
      expect(JSON.parse(url.searchParams.get('location'))).toEqual({ lat: 1, lng: 2 })
      const row = (await view.findByRole('link', { name: 'Pizza Palace' })).closest('article')
      expect(row).toHaveTextContent('Has: Margherita Pizza · $11')
    })

    it('with the controller already on /search, no second request: the dishes come from its stores', () => {
      configFixture.advancedSearch = '1'
      setList([...MANY, dishes.result[0]])
      type('margh')
      const view = renderListing(themeOf())
      expect(global.fetch.mock.calls.filter(([url]) => String(url).includes('/search'))).toHaveLength(0)
      expect(view.getByRole('link', { name: 'Pizza Palace' }).closest('article')).toHaveTextContent('Has: Margherita Pizza · $11')
    })

    it('under three letters, or in the call center, nothing is asked', async () => {
      configFixture.advancedSearch = '0'
      type('ma')
      renderListing(themeOf())
      type('margh')
      renderListing(themeOf('grid'), { isCustomerMode: true })
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(global.fetch.mock.calls.filter(([url]) => String(url).includes('/search'))).toHaveLength(0)
    })

    it.each(['grid', 'showcase'])('the %s design also asks /search from three letters and says the dish', async (layout) => {
      configFixture.advancedSearch = '0'
      global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => dishes }))
      type('margh')
      const view = renderListing(themeOf(layout))
      await waitFor(() => expect(global.fetch.mock.calls.some(([url]) => String(url).includes('/search'))).toBe(true))
      const card = (await view.findByRole('link', { name: 'Pizza Palace' })).closest('article')
      expect(card).toHaveTextContent('Has: Margherita Pizza · $11')
    })
  })
})
