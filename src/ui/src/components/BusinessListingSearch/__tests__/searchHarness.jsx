import React from 'react'
import { vi } from 'vitest'
import { useLocation } from 'react-router-dom'
import { ApiProvider } from '~components/contexts/ApiContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { BusinessListingSearch } from '../index'

// The shared setup of the tests of the two designs of the search page: the real controllers of the submodule
// (`BusinessSearchList`, `BusinessTypeFilter`, `SingleProductCard`, `BusinessController`), the real API provider, session
// and configuration contexts; only the network is simulated (`fetch`), with the shape of the answers of the public project
// orderingv1 (`GET /search`, `/business_types`, `/franchises`).

export const SETTINGS = { url: 'https://api.example.test', version: 'v400', project: 'demo', language: 'en', appId: 'web-app', appInternalName: 'website' }

export const TYPES = [{ id: 1, name: 'Pizza', enabled: true }, { id: 2, name: 'Sandwich', enabled: true }, { id: 3, name: 'Sushi', enabled: true }]

const store = (id, extra = {}) => ({
  id,
  name: `Store ${id}`,
  slug: `store-${id}`,
  open: true,
  enabled: true,
  featured: false,
  types: [],
  location: { lat: 40.7, lng: -74 },
  ...extra
})
const category = (id, products) => ({ id, slug: `cat-${id}`, products })
const product = (id, name, price, extra = {}) => ({ id, name, price, images: `https://img.test/${id}`, slug: `p-${id}`, ...extra })

// What `/search` answers without a term (`excludes=categories`): the stores around, each without products
export const AROUND = [
  store(1, { name: "Dono's Pies", slug: 'donos', logo: 'https://img.test/logo-1', featured: true, delivery_time: '00:30', delivery_price: 0, distance: 2.1, types: [{ id: 1, name: 'Pizza' }], reviews: { total: 4.6, reviews_count: 12 } }),
  // no time, no fee and a distance of 353: none of it is painted
  store(2, { name: 'Wrap House', slug: 'wraps', delivery_time: '00:00', delivery_price: null, distance: 353, types: [{ id: 2, name: 'Sandwich' }] }),
  store(3, { name: 'Closed Pizzeria', slug: 'closed', open: false, schedule: null, types: [{ id: 1, name: 'Pizza' }] }),
  store(4, { name: 'Subway', slug: 'subway', delivery_time: '00:20', delivery_price: 3, distance: 0.8, types: [{ id: 2, name: 'Sandwich' }] })
]

// What it answers for a term: the stores that matched, with their categories and the products of them
export const FOR_TERM = {
  pizza: [
    { ...AROUND[0], categories: [category(57, [product(590, 'Blazed BBQ Pizza', 13.79), product(591, 'Margherita Pizza', 11, { in_offer: true, offer_price: 9.5 }), product(592, 'Pizza Salad Bowl', 7), product(593, 'Pizza Fries', 4), product(594, 'Garlic Bread', 3)])] },
    { ...AROUND[1], categories: [category(3, [product(700, 'Pizza Wrap', 8.25)])] },
    { ...AROUND[2], categories: [] }
  ],
  subway: [
    { ...AROUND[3], categories: [category(9, [product(900, 'Italian BMT', 9), product(901, 'Veggie Delite', 7.5), product(902, 'Meatball Marinara', 8), product(903, 'Cold Cut', 6.5)])] }
  ],
  dono: [{ ...AROUND[0], categories: [category(57, [product(590, 'Blazed BBQ Pizza', 13.79), product(591, 'Margherita Pizza', 11)])] }],
  lasaña: []
}

export const pagination = (count) => ({ current_page: 1, total_pages: 1, total: count, page_size: 25 })

/** `fetch` answering the project's endpoints; `searches` keeps the `/search` URLs asked, `calls` every request. */
export const mockApi = ({ failSearch = false, searchFor = FOR_TERM, around = AROUND, hasMore = false } = {}) => {
  const searches = []
  const calls = []
  global.fetch = vi.fn((input, init = {}) => {
    const url = String(input)
    calls.push({ url, method: init.method || 'GET', body: init.body })
    const answer = (body) => Promise.resolve({ ok: true, json: async () => body })
    if (url.includes('/business_types')) return answer({ error: false, result: TYPES })
    if (url.includes('/franchises')) return answer({ error: false, result: [{ id: 7, name: 'Brand A', enabled: true }, { id: 8, name: 'Brand B', enabled: true }] })
    if (url.includes('/countries')) return answer({ error: false, result: [] })
    if (url.includes('/favorite_products')) return answer({ error: false, result: {} })
    if (url.includes('/search?')) {
      searches.push(url)
      if (failSearch) return Promise.reject(new Error('socket hang up at 10.0.0.3:443'))
      const term = new URL(url).searchParams.get('term')
      const result = term ? (searchFor[term] ?? []) : around
      return answer({ error: false, result, pagination: hasMore ? { current_page: 1, total_pages: 2, total: result.length + 5, page_size: 25 } : pagination(result.length) })
    }
    return answer({ error: false, result: {} })
  })
  return { searches, calls }
}

export const CONFIGS = {
  filter_search_options: { value: 'price_range|brands|max_delivery_fee|max_delivery_time|max_distance|business_categories' },
  distance_unit: { value: 'mi' },
  format_number_currency: { value: '$' },
  order_types_allowed: { value: '1|2' },
  preorder_status_enabled: { value: '1' }
}

export const searchTheme = (template, mutate = (values) => values) => themeWithValues((values) => {
  values.components.business_search.base.template = template
  return mutate(values)
})

const Where = () => {
  const { pathname, search } = useLocation()
  return <span data-testid='where'>{pathname + search}</span>
}

export const baseProps = (extra = {}) => ({
  defaultTerm: '',
  isShowMap: false,
  customLocation: null,
  businessUrlTemplate: '/store/:business_slug',
  onBusinessClick: vi.fn(),
  onRedirectPage: vi.fn(),
  onProductRedirect: vi.fn(),
  ...extra
})

/** The search page with its real controller: `props` are the page's, `session` the customer's (a guest by default). */
export const renderSearch = ({ template, props, session = { auth: false, token: 'guest-token', user: null }, configs = CONFIGS, mutate, entry = '/business_search' } = {}) => {
  const Wrapper = ({ children }) => (
    <ApiProvider settings={SETTINGS}>
      <SessionContext.Provider value={[session, { login: vi.fn() }]}>
        <ConfigContext.Provider value={[{ configs }, {}]}>
          {children}
        </ConfigContext.Provider>
      </SessionContext.Provider>
    </ApiProvider>
  )
  const given = baseProps(props)
  const view = renderWithProviders(<><BusinessListingSearch {...given} /><Where /></>, {
    theme: searchTheme(template, mutate),
    wrapper: Wrapper,
    initialEntries: [entry]
  })
  return { ...view, props: given }
}
