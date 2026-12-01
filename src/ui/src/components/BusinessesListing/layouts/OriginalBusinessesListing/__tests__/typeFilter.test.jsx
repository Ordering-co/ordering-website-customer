import React, { useEffect } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../../../../../__tests__/helpers/testUtils'
import { ApiProvider } from '~components/contexts/ApiContext'
import { OriginalBusinessesListing } from '../index'
import { themeWithValues } from '../../../../../styles/__tests__/themeTestUtils'

// The API provider is the submodule's own here: the dishes are asked of its root
vi.unmock('~components/contexts/ApiContext')
// (jsdom has no PointerEvent, which Base UI builds to click the hidden input of a radio)
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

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

// the store types of the three designs filter against the API. Here the list controller is the real one
// (BusinessList of ordering-components, not a stand-in) and so is the controller of the types (BusinessTypeFilter): the
// API is `fetch`, answered below like api-core answers `/business_types` and `/businesses` with a `types` filter.
const changeType = vi.hoisted(() => vi.fn())
const orderFixture = vi.hoisted(() => ({ type: 1, address: { address: '1 Main St', location: { lat: 1, lng: 2 } } }))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{
    options: { type: orderFixture.type, user_id: 1, address: orderFixture.address },
    carts: {},
    loading: false
  }, { changeType, changeCityFilter: vi.fn(), refreshOrderOptions: vi.fn() }]
}))

const DEFAULT_ORDER = ['order_context', 'order_progress', 'custom_order_banner', 'categories', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'all_businesses']
const themeOf = (layout, hidden = []) => themeWithValues((values) => {
  values.components.business_listing_page.base.layout = layout
  values.pages.business_listing = { footer: null, sections: DEFAULT_ORDER.map((key) => ({ key, visible: !hidden.includes(key) })) }
})

const PIZZA = { id: 1, name: 'Pizza' }
const SUSHI = { id: 2, name: 'Sushi' }
const store = (id, types) => ({ id, name: `Store ${id}`, slug: `store-${id}`, open: true, featured: false, types })
const STORES = [store(1, [PIZZA]), store(2, [SUSHI]), store(3, [PIZZA]), store(4, [SUSHI]), store(5, [PIZZA]), store(6, [SUSHI])]
// the API's types: Vegan is one no store of the page has (the types of the stores loaded would not show it)
const API_TYPES = [{ ...PIZZA, enabled: true, image: null }, { ...SUSHI, enabled: true, image: null }, { id: 3, name: 'Vegan', enabled: true, image: null }]

const requests = []
// the API's types for the order type that is asked (a pickup has no Sushi here)
let typesByOrder = {}
const answer = (body) => Promise.resolve({ ok: true, json: async () => body })
const installApi = (stores = STORES, { failBusinesses = false } = {}) => {
  requests.length = 0
  typesByOrder = {}
  global.fetch = vi.fn((input) => {
    const url = new URL(String(input))
    requests.push(url)
    if (url.pathname.endsWith('/business_types')) {
      const result = typesByOrder[url.searchParams.get('order_type_id')] || API_TYPES
      return answer({ error: false, result, pagination: { current_page: 1, total_pages: 1, total: result.length } })
    }
    if (url.pathname.endsWith('/businesses')) {
      if (failBusinesses) return answer({ error: true, result: ['Server error'] })
      const where = url.searchParams.get('where') ? JSON.parse(url.searchParams.get('where')) : null
      const typeId = where?.conditions?.find((condition) => condition.attribute === 'types')?.conditions?.[0]?.value
      const result = typeId ? stores.filter((item) => item.types.some((type) => type.id === typeId)) : stores
      return answer({ error: false, result, pagination: { current_page: 1, total_pages: 1, page_size: 20, total: result.length } })
    }
    return answer({ error: false, result: [], pagination: {} })
  })
}
const businessRequests = () => requests.filter((url) => url.pathname.endsWith('/businesses'))
const typeRequests = () => requests.filter((url) => url.pathname.endsWith('/business_types'))
const typeOf = (url) => JSON.parse(url.searchParams.get('where') || 'null')?.conditions?.find((condition) => condition.attribute === 'types')?.conditions?.[0]?.value

const renderPage = (theme, props = {}) => renderWithProviders(
  <OriginalBusinessesListing onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} avoidRefreshUserInfo businessUrlTemplate='/store/:business_slug' propsToFetch={['id', 'name', 'slug', 'open', 'types', 'featured']} {...props} />,
  { theme, wrapper: ApiWrapper }
)
// the control of a type, in any design: a chip, or a radio of the column of filters
const typeControl = (view, name) => view.queryAllByRole('button', { name }).concat(view.queryAllByRole('radio', { name: new RegExp(`^${name}`) }))
const storeNames = (view) => view.queryAllByRole('link', { name: /^Store \d$/ }).map((link) => link.textContent)

beforeEach(() => {
  windowWidth.current = 390
  orderFixture.type = 1
  configFixture.advancedSearch = '0'
  orderFixture.address = { address: '1 Main St', location: { lat: 1, lng: 2 } }
  window.localStorage.setItem('user-customer', JSON.stringify({ id: 99 }))
  installApi()
})

describe.each([
  ['list on a phone', 'list', 390],
  ['list with columns', 'list', 1300],
  ['grid', 'grid', 390],
  ['showcase', 'showcase', 390]
])('store types, %s, with the real list controller', (_name, layout, size) => {
  it('the chips are the API\'s types (with the one no loaded store has), once: the page\'s own section is not drawn', async () => {
    windowWidth.current = size
    const view = renderPage(themeOf(layout))
    expect(await view.findAllByRole('link', { name: /^Store \d$/ })).toHaveLength(6)
    await waitFor(() => expect(typeControl(view, 'Vegan')).toHaveLength(1))
    for (const name of ['Pizza', 'Sushi']) expect(typeControl(view, name), `${name} is one control`).toHaveLength(1)
    expect(view.queryByTestId('business-types')).toBeNull()
    expect(typeRequests()).toHaveLength(1)
  })

  it('choosing a type asks /businesses with that type, every page: the stores are the API\'s, the chip is the controller\'s', async () => {
    windowWidth.current = size
    const view = renderPage(themeOf(layout))
    await waitFor(() => expect(typeControl(view, 'Sushi')).toHaveLength(1))
    expect(businessRequests().map(typeOf)).toEqual([undefined])
    fireEvent.click(typeControl(view, 'Sushi')[0])
    await waitFor(() => expect(businessRequests().map(typeOf)).toEqual([undefined, 2]))
    await waitFor(() => expect(storeNames(view)).toEqual(['Store 2', 'Store 4', 'Store 6']))
    const sushi = typeControl(view, 'Sushi')[0]
    if (sushi.getAttribute('role') === 'radio') expect(sushi).toBeChecked()
    else expect(sushi).toHaveAttribute('aria-pressed', 'true')
    expect(typeControl(view, 'Pizza')).toHaveLength(1)
    expect(view.queryByTestId('business-types')).toBeNull()
    // the same type again, or "All", goes back to every store
    if (sushi.getAttribute('role') === 'radio') fireEvent.click(view.getByRole('radio', { name: /^All/ }))
    else fireEvent.click(sushi)
    await waitFor(() => expect(businessRequests().map(typeOf)).toEqual([undefined, 2, undefined]))
    await waitFor(() => expect(storeNames(view)).toHaveLength(6))
  })

  it('a type none of the stores has keeps the chips and says so; Clear filters asks for every type again', async () => {
    windowWidth.current = size
    const view = renderPage(themeOf(layout))
    await waitFor(() => expect(typeControl(view, 'Vegan')).toHaveLength(1))
    fireEvent.click(typeControl(view, 'Vegan')[0])
    expect(await view.findByRole('heading', { name: 'No store matches' })).toBeInTheDocument()
    expect(businessRequests().map(typeOf)).toEqual([undefined, 3])
    expect(typeControl(view, 'Sushi')).toHaveLength(1)
    fireEvent.click(view.getByRole('button', { name: 'Clear filters' }))
    await waitFor(() => expect(storeNames(view)).toHaveLength(6))
    expect(businessRequests().map(typeOf)).toEqual([undefined, 3, undefined])
  })
})

describe('store types, where the design does not draw them', () => {
  it('a list of three stores or fewer has no controls: the page\'s own section of types stays', async () => {
    installApi(STORES.slice(0, 3))
    const view = renderPage(themeOf('list'))
    expect(await view.findAllByRole('link', { name: /^Store \d$/ })).toHaveLength(3)
    expect(view.getByTestId('business-types')).toBeInTheDocument()
    expect(typeControl(view, 'Pizza')).toHaveLength(0)
    // the types are asked once for the page and its designs
    expect(typeRequests()).toHaveLength(1)
  })

  it('the call center keeps the page\'s section and the designs ask for no types', async () => {
    const view = renderPage(themeOf('grid'), { isCustomerMode: true })
    expect(await view.findAllByTestId('business-card')).toHaveLength(6)
    expect(view.getByTestId('business-types')).toBeInTheDocument()
    expect(typeRequests()).toHaveLength(0)
  })

  it('a theme that hides the section of types has no chips of them in the design either', async () => {
    const view = renderPage(themeOf('showcase', ['categories']))
    expect(await view.findAllByRole('link', { name: /^Store \d$/ })).toHaveLength(6)
    expect(view.queryByTestId('business-types')).toBeNull()
    expect(typeControl(view, 'Pizza')).toHaveLength(0)
    expect(typeRequests()).toHaveLength(0)
  })
})

describe('store types, what the page keeps up with', () => {
  it('a type that is chosen and the API no longer has for this address and order type is let go: every type is asked again', async () => {
    const view = renderPage(themeOf('grid'))
    await waitFor(() => expect(typeControl(view, 'Sushi')).toHaveLength(1))
    fireEvent.click(typeControl(view, 'Sushi')[0])
    await waitFor(() => expect(businessRequests().map(typeOf)).toEqual([undefined, 2]))
    await waitFor(() => expect(storeNames(view)).toHaveLength(3))
    // a pickup: the API has no Sushi for it
    typesByOrder['2'] = API_TYPES.filter((type) => type.id !== 2)
    orderFixture.type = 2
    view.rerender(<OriginalBusinessesListing onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} avoidRefreshUserInfo businessUrlTemplate='/store/:business_slug' propsToFetch={['id', 'name', 'slug', 'open', 'types', 'featured']} />)
    await waitFor(() => expect(typeControl(view, 'Sushi')).toHaveLength(0))
    await waitFor(() => expect(businessRequests().map(typeOf).at(-1)).toBeUndefined())
    await waitFor(() => expect(storeNames(view)).toHaveLength(6))
    expect(typeControl(view, 'Pizza')[0]).toHaveAttribute('aria-pressed', 'false')
  })

  it('a type that is still among the API\'s is kept when the order type changes', async () => {
    const view = renderPage(themeOf('grid'))
    await waitFor(() => expect(typeControl(view, 'Pizza')).toHaveLength(1))
    fireEvent.click(typeControl(view, 'Pizza')[0])
    await waitFor(() => expect(businessRequests().map(typeOf)).toEqual([undefined, 1]))
    orderFixture.type = 2
    view.rerender(<OriginalBusinessesListing onRedirectPage={vi.fn()} onBusinessClick={vi.fn()} avoidRefreshUserInfo businessUrlTemplate='/store/:business_slug' propsToFetch={['id', 'name', 'slug', 'open', 'types', 'featured']} />)
    await waitFor(() => expect(typeRequests()).toHaveLength(2))
    await waitFor(() => expect(businessRequests().map(typeOf).at(-1)).toBe(1))
    expect(typeControl(view, 'Pizza')[0]).toHaveAttribute('aria-pressed', 'true')
  })

  // below 1200px the page's own filters (Price, Brands…) are chips at the end of the design's row of chips; where the design
  // has no row on screen (no stores yet, none, an error) the page draws them itself
  const priceChips = (view) => view.getAllByRole('button', { name: 'Price' })
  const inResults = (chip) => !!chip.closest('[data-doc-section="business-list-results"]')

  it('with stores the filters are chips of the design\'s own row, once', async () => {
    const view = renderPage(themeOf('list'))
    await view.findAllByRole('link', { name: /^Store \d$/ })
    expect(priceChips(view)).toHaveLength(1)
    expect(inResults(priceChips(view)[0])).toBe(true)
  })

  it.each([['an error', STORES, { failBusinesses: true }], ['no stores', [], {}]])('with %s the page draws the filter chips itself, once, not the design', async (_name, stores, options) => {
    installApi(stores, options)
    const view = renderPage(themeOf('list'))
    await waitFor(() => expect(view.container.querySelector('[data-doc-section="businesses-list"]')).not.toHaveAttribute('data-doc-state', 'loading'))
    expect(priceChips(view)).toHaveLength(1)
    expect(inResults(priceChips(view)[0])).toBe(false)
    expect(priceChips(view)[0].closest('[data-doc-section="business-list-filters"]')).not.toBeNull()
  })

  it('with a type chosen and the API failing the design keeps its row, with the types and the filters, and the problem under it', async () => {
    const view = renderPage(themeOf('grid'))
    await waitFor(() => expect(typeControl(view, 'Sushi')).toHaveLength(1))
    installApi(STORES, { failBusinesses: true })
    fireEvent.click(typeControl(view, 'Sushi')[0])
    expect(await view.findByRole('button', { name: 'Retry' })).toBeInTheDocument()
    expect(typeControl(view, 'Sushi')[0]).toHaveAttribute('aria-pressed', 'true')
    expect(view.queryByRole('heading', { name: 'No store matches' })).toBeNull()
    expect(priceChips(view)).toHaveLength(1)
    expect(inResults(priceChips(view)[0])).toBe(true)
  })
})
