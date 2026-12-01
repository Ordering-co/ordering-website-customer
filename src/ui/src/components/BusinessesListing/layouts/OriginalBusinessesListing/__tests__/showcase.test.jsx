import React, { useEffect } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, within } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { OriginalBusinessesListing } from '../index'
import { themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'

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
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
      order_types_allowed: { value: '1|2' },
      advanced_business_search_enabled: { value: '1' },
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
    paginationProps: { currentPage: 1, totalPages: 2, pageSize: 25 },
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

const orderFixture = vi.hoisted(() => ({ address: { address: '1 Main St', location: { lat: 1, lng: 2 } } }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{
    options: { type: 1, address: orderFixture.address },
    carts: {},
    loading: false
  }, { changeType, changeCityFilter, refreshOrderOptions: vi.fn() }]
}))

// A complete theme with the sections (`[key, visible]`, in the theme's order) and the layout
const DEFAULT_ORDER = ['order_context', 'order_progress', 'custom_order_banner', 'categories', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'all_businesses']
const themeOf = (layout, hidden = [], base = {}) => themeWithValues((values) => {
  Object.assign(values.components.business_listing_page.base, { layout, ...base })
  values.pages.business_listing = { footer: null, sections: DEFAULT_ORDER.map((key) => ({ key, visible: !hidden.includes(key) })) }
})
const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const setList = (businesses, extra = {}) => {
  listingFixture.current.businessesList = { loading: false, error: null, businesses, fetched: true, ...extra }
}
const renderListing = (theme, props = {}) => renderWithProviders(<OriginalBusinessesListing onRedirectPage={vi.fn()} {...props} />, { theme })
// the stores of the results in the order they are painted (a name is a heading of the card or the row)
const storeNames = (root = document) => Array.from(root.querySelectorAll('[data-doc-section="business-list-results"] article h2, [data-doc-section="business-list-results"] article h3, [data-doc-section="business-list-results"] article h4')).map((el) => el.textContent)
const cardNames = () => Array.from(document.querySelectorAll('[data-featured-card] h2, [data-featured-card] h3, [data-featured-card] h4')).map((el) => el.textContent)
const heading = (view, name) => view.getByRole('heading', { name })
const h1s = () => document.querySelectorAll('h1')

const MIXED = [store(1), store(2, { open: false }), store(3, { featured: true }), store(4, { featured: true }), store(5, { enabled: false })]

beforeEach(() => {
  // the dishes of the cards are asked of the API
  global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ error: false, result: [] }) }))
})

describe('store list: showcase', () => {
  beforeEach(() => {
    windowWidth.current = 1300
    orderFixture.address = { address: '1 Main St', location: { lat: 1, lng: 2 } }
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
    listingFixture.current.getBusinesses.mockClear()
    listingFixture.current.businessTypeSelected = null
    // one page of five: nothing more to load, so the closed stores are shown
    listingFixture.current.paginationProps = { currentPage: 1, totalPages: 1, pageSize: 12, totalItems: 5 }
    setList(MIXED)
  })

  it('the featured stores are cards at the top, the rest rows, the closed ones last in "Opens later"; the featured section paints no hero', () => {
    const view = renderListing(themeOf('showcase', ['highest_rated']))
    expect(view.queryByTestId('featured')).toBeNull()
    expect(view.queryByText('Top Businesses')).toBeNull()
    expect(cardNames()).toEqual(['Store 3', 'Store 4'])
    // the cards, then the rest in the API's order; a store shows once
    expect(storeNames()).toEqual(['Store 3', 'Store 4', 'Store 1', 'Store 2', 'Store 5'])
    expect(heading(view, 'Featured').tagName).toBe('H2')
    expect(heading(view, 'Opens later').tagName).toBe('H2')
    // the disabled store is closed: not a link, no way to schedule it
    expect(view.queryByRole('link', { name: 'Store 5' })).toBeNull()
    expect(heading(view, 'Store 5').closest('article')).toHaveTextContent('Closed (Disabled)')
  })

  // the page's headings in document order: the h1 first, and never a level skipped going down
  it.each([
    ['with cards and rows', MIXED],
    ['one card and one more store', [store(1, { featured: true }), store(2)]],
    ['without featured stores', [store(1), store(2, { open: false })]]
  ])('the headings read in order, the h1 first: %s', (_label, businesses) => {
    setList(businesses)
    renderListing(themeOf('showcase', ['highest_rated']))
    const levels = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((el) => Number(el.tagName[1]))
    expect(levels[0]).toBe(1)
    expect(levels.filter((level) => level === 1)).toHaveLength(1)
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1))
  })

  it.each([
    ['with the carousel owning the h1', []],
    ['with All Businesses owning the h1', ['highest_rated']]
  ])('exactly one h1 %s', (_label, hidden) => {
    renderListing(themeOf('showcase', hidden))
    expect(h1s()).toHaveLength(1)
  })

  it.each([
    ['cards and rows', MIXED, {}],
    ['without a featured store', [store(1), store(2, { open: false })], {}],
    ['a featured store that is closed', [store(1), store(2, { open: false, featured: true })], {}],
    ['all closed', [store(1, { open: false }), store(2, { open: false })], {}],
    ['only a card', [store(1, { featured: true })], {}],
    ['empty', [], {}],
    ['an error', [], { error: ['boom'] }],
    ['an error with the first page shown', [store(1)], { error: true }],
    ['the first load', [], { loading: true, fetched: false }]
  ])('exactly one h1 without the carousel: %s', (_label, businesses, extra) => {
    setList(businesses, extra)
    renderListing(themeOf('showcase', ['highest_rated']))
    expect(h1s()).toHaveLength(1)
  })

  it('all closed: they are in "Opens later" and the page keeps its h1', () => {
    setList([store(1, { open: false }), store(2, { open: false })])
    const view = renderListing(themeOf('showcase', ['highest_rated']))
    expect(heading(view, 'Opens later').tagName).toBe('H2')
    expect(h1s()).toHaveLength(1)
    expect(storeNames()).toEqual(['Store 1', 'Store 2'])
  })

  it('no featured store: a clean list, no block and no request for dishes', () => {
    setList([store(1), store(2, { open: false })])
    const view = renderListing(themeOf('showcase', ['highest_rated']))
    expect(view.queryByTestId('featured')).toBeNull()
    expect(cardNames()).toEqual([])
    expect(view.queryByRole('heading', { name: 'Featured' })).toBeNull()
    expect(global.fetch.mock.calls.filter(([url]) => String(url).includes('/products'))).toHaveLength(0)
  })

  it('with a category chosen or the featured section hidden the featured stores are still the cards of the list', () => {
    listingFixture.current.businessTypeSelected = 7
    const chosen = renderListing(themeOf('showcase', ['highest_rated']))
    expect(cardNames()).toEqual(['Store 3', 'Store 4'])
    chosen.unmount()
    listingFixture.current.businessTypeSelected = null
    renderListing(themeOf('showcase', ['highest_rated', 'featured']))
    expect(cardNames()).toEqual(['Store 3', 'Store 4'])
  })

  it('the first load shows the shape of the page; more pages keep the stores and their dishes', () => {
    setList([], { loading: true, fetched: false })
    const first = renderListing(themeOf('showcase', ['highest_rated']))
    expect(first.container.querySelector('[data-layout="showcase"][aria-busy="true"]')).not.toBeNull()
    first.unmount()
    setList([store(1), store(2, { featured: true })], { loading: true })
    renderListing(themeOf('showcase', ['highest_rated']))
    expect(storeNames()).toEqual(['Store 2', 'Store 1'])
  })

  it('mixed keeps the API\'s order outside the cards, with no closed group', () => {
    const view = renderListing(themeOf('showcase', ['highest_rated'], { closed_stores: 'mixed' }))
    expect(view.queryByRole('heading', { name: 'Opens later' })).toBeNull()
    expect(storeNames()).toEqual(['Store 3', 'Store 4', 'Store 1', 'Store 2', 'Store 5'])
  })

  it('shows the featured badge of the block by default, on the cards and the featured rows, and can turn it off', () => {
    setList([...[1, 2, 3, 4, 5].map((id) => store(id, { featured: true })), store(6)])
    const marks = () => within(document.body).queryAllByText('Featured').filter((el) => !/^H\d$/.test(el.tagName))
    const view = renderListing(themeOf('showcase'))
    // four cards on a desktop width and the fifth featured store as a row
    expect(marks()).toHaveLength(5)
    view.unmount()
    renderListing(themeOf('showcase', [], { showcase_featured_badge: false }))
    expect(marks()).toHaveLength(0)
  })

  it('opens the same configured filter shortcuts inside the Sheet only when requested', async () => {
    const navigate = vi.fn()
    const view = renderListing(themeOf('showcase', [], { filters: 'sheet' }), { onRedirectPage: navigate })
    expect(view.queryByRole('button', { name: 'Price' })).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'Filters' }))
    const sheet = await view.findByRole('dialog', { name: 'Filters' })
    const price = within(sheet).getByRole('button', { name: 'Price' })
    expect(price).toHaveAttribute('data-slot', 'chip')
    fireEvent.click(price)
    expect(navigate).toHaveBeenCalledWith({ page: 'business_search', search: '?openFilter=price_range' })
  })

  it('the call center keeps the grid', () => {
    const view = renderListing(themeOf('showcase'), { isCustomerMode: true })
    expect(view.queryByRole('heading', { name: 'Featured' })).toBeNull()
    expect(view.queryByRole('heading', { name: 'Opens later' })).toBeNull()
    expect(view.getByRole('heading', { name: 'All Businesses' })).toBeInTheDocument()
    expect(global.fetch.mock.calls.filter(([url]) => String(url).includes('/products'))).toHaveLength(0)
  })

  it('the grid theme has no carousel of the featured stores either: they are the first cards, once each', () => {
    const view = renderListing(themeOf('grid'))
    expect(view.queryByTestId('featured')).toBeNull()
    expect(view.queryByRole('heading', { name: 'Opens later' })).not.toBeNull()
    expect(storeNames()).toEqual(['Store 3', 'Store 4', 'Store 1', 'Store 2', 'Store 5'])
  })
})

describe.each(['grid', 'showcase'])('store list, %s: error and empty states', (layout) => {
  beforeEach(() => {
    windowWidth.current = 1300
    orderFixture.address = { address: '1 Main St', location: { lat: 1, lng: 2 } }
    listingFixture.current.getBusinesses.mockClear()
    listingFixture.current.businessTypeSelected = null
  })

  it('an API error shows the message and a retry that asks for the stores from the start', () => {
    setList([], { error: ['boom'] })
    const view = renderListing(themeOf(layout, ['highest_rated']))
    expect(view.getByText("We couldn't load the stores")).toBeInTheDocument()
    expect(view.queryByText('No businesses available at this address')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'Retry' }))
    expect(listingFixture.current.getBusinesses).toHaveBeenCalledWith(true)
  })

  it('a request that did not answer (error true) is the same state', () => {
    setList([], { error: true })
    const view = renderListing(themeOf(layout, ['highest_rated']))
    expect(view.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('a later page that fails keeps the stores shown and offers the retry', () => {
    setList([store(1)], { error: true })
    const view = renderListing(themeOf(layout, ['highest_rated']))
    expect(storeNames()).toEqual(['Store 1'])
    expect(view.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
    // it asks for the next page again, keeping the stores already shown
    fireEvent.click(view.getByRole('button', { name: 'Retry' }))
    expect(listingFixture.current.getBusinesses).toHaveBeenCalledWith(false)
  })

  it('with a location but no street the empty state is the one of an address', () => {
    orderFixture.address = { location: { lat: 1, lng: 2 } }
    setList([])
    const view = renderListing(themeOf(layout, ['highest_rated']))
    expect(view.getByText('No businesses available at this address')).toBeInTheDocument()
    expect(view.getByText('Try changing your address or filters.')).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Change address' })).toBeInTheDocument()
    expect(view.queryByText('Add your address to see businesses near you')).toBeNull()
  })

  it('the location of the query counts too', () => {
    orderFixture.address = {}
    setList([])
    const view = renderListing(themeOf(layout, ['highest_rated']), { customLocation: { lat: 1, lng: 2 } })
    expect(view.getByText('No businesses available at this address')).toBeInTheDocument()
  })

  it('without any place it asks for the address', () => {
    orderFixture.address = {}
    setList([])
    const view = renderListing(themeOf(layout, ['highest_rated']))
    expect(view.getByText('Add your address to see businesses near you')).toBeInTheDocument()
    expect(view.getByRole('button', { name: 'Add address' })).toBeInTheDocument()
  })

  it('the buttons of both states are the base Button', () => {
    setList([], { error: true })
    const failed = renderListing(themeOf(layout, ['highest_rated']))
    expect(failed.getByRole('button', { name: 'Retry' })).toHaveAttribute('data-slot', 'button')
    failed.unmount()
    setList([])
    const empty = renderListing(themeOf(layout, ['highest_rated']))
    expect(empty.getByRole('button', { name: 'Change address' })).toHaveAttribute('data-slot', 'button')
  })
})
