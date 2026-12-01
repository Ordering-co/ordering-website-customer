import React, { useEffect } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent } from '@testing-library/react'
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
const configFixture = vi.hoisted(() => ({ advancedSearch: '1', preorder: '1' }))
vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{
    configs: {
      filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
      order_types_allowed: { value: '1|2' },
      advanced_business_search_enabled: { value: configFixture.advancedSearch },
      custom_order_enabled: { value: '1' },
      preorder_status_enabled: { value: configFixture.preorder }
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

// Schedule on a closed store follows the site's preorder setting, as the store page's closed card does
const DEFAULT_ORDER = ['all_businesses']
const themeOf = (layout) => themeWithValues((values) => {
  if (layout) values.components.business_listing_page.base.layout = layout
  values.pages.business_listing = { footer: null, sections: DEFAULT_ORDER.map((key) => ({ key, visible: true })) }
})
const store = (id, extra = {}) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, ...extra })
const renderListing = (theme) => {
  const view = renderWithProviders(<OriginalBusinessesListing onRedirectPage={vi.fn()} />, { theme, wrapper: ApiWrapper })
  // the list design folds the closed stores under "Closed now": open it so the closed store is on the page
  const folded = view.queryByRole('button', { name: /^Closed now/ })
  if (folded && folded.getAttribute('aria-expanded') === 'false') fireEvent.click(folded)
  return view
}

describe('store list: Schedule on a closed store follows the preorder setting', () => {
  beforeEach(() => {
    windowWidth.current = 1300
    configFixture.preorder = '1'
    window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
    global.fetch = vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ error: false, result: [], pagination: {} }) }))
    listingFixture.current.businessesList = { loading: false, error: null, businesses: [store(1), store(2, { open: false }), store(3), store(4), store(5)], fetched: true }
    listingFixture.current.paginationProps = { currentPage: 1, totalPages: 1, pageSize: 25, totalItems: 5 }
  })

  it.each([undefined, 'grid', 'showcase'])('%s design: with the setting on a closed store offers Schedule', (layout) => {
    const view = renderListing(themeOf(layout))
    expect(view.getByRole('button', { name: 'Schedule · Store 2' })).toBeInTheDocument()
  })

  it.each([undefined, 'grid', 'showcase'])('%s design: with the setting off (delivery) a closed store does not offer Schedule', (layout) => {
    configFixture.preorder = '0'
    const view = renderListing(themeOf(layout))
    expect(view.getAllByText(/Store 2/).length).toBeGreaterThan(0) // the closed store is on the page
    expect(view.queryByRole('button', { name: /^Schedule/ })).toBeNull()
    // nor does the page promise it
    expect(view.queryByText(/you can schedule your order/)).toBeNull()
  })

  it.each(['grid', 'showcase'])('%s design: with the setting on the group of closed stores says they can be scheduled', (layout) => {
    const view = renderListing(themeOf(layout))
    expect(view.getByText('1 closed now · you can schedule your order')).toBeInTheDocument()
  })
})
