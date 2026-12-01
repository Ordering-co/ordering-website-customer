import React from 'react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route } from 'react-router-dom'
import { resetStoreLandingCache } from '~/pages/Landing/useStoreLanding'
import { PlatformThemeProvider, themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { TagPage } from '..'

// The page reads the store's menu through the home's own hook (useStoreLanding) over a stubbed fetch; what the page asks of its
// contexts is stood in for as the Locations suite does.
const scene = vi.hoisted(() => ({ order: null }))

vi.mock('~components/contexts/OrderContext', () => ({
  OrderContext: { Provider: ({ children }) => children },
  useOrder: () => [scene.order, { changeType: vi.fn(async () => {}) }]
}))
vi.mock('~components/contexts/ApiContext', () => ({ useApi: () => [{ root: 'https://api.ordering.test/v400/en/demo', appId: 'test', appInternalName: 'website', language: 'en' }] }))
vi.mock('~/components/HelmetTags', () => ({
  HelmetTags: ({ helmetMetaTags, fullTitle, canonicalUrl }) => <i data-testid='helmet-tags' data-title={helmetMetaTags.title} data-description={helmetMetaTags.description} data-full={String(!!fullTitle)} data-canonical={canonicalUrl} />
}))
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: null, loading: false }) }))
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header data-testid='header' /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='footer' /> }))

const BUSINESS = { id: 5, name: 'Demo Kitchen', slug: 'demo-kitchen', locality: 'Brooklyn', open: true }
const CATEGORIES = [{ id: 3, name: 'RAMEN 拉麵', rank: 1, enabled: true }, { id: 4, name: 'Sides', rank: 2, enabled: true }]
const PRODUCTS = [
  { id: 1, name: 'Tonkotsu', description: 'Pork broth', price: 15.5, images: 'https://img.test/tonkotsu.jpg', category_id: 3 },
  { id: 2, name: 'Shoyu', price: 14, images: null, category_id: 3 },
  { id: 3, name: 'Gyoza', price: 7, images: null, category_id: 4 }
]

const theme = () => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'single_store', experience: 'full_website', business_slug: 'demo-kitchen', name: 'Demo Kitchen' }
  return values
})

const reply = (result) => ({ ok: true, status: 200, json: async () => ({ error: false, result }) })
// `products`: what the products read answers (a function, to fail or wait)
const stubFetch = ({ products = () => reply(PRODUCTS) } = {}) => vi.fn(async (url) => {
  const path = String(url).split('?')[0]
  if (path.endsWith('/products')) return products()
  if (path.endsWith('/categories')) return reply(CATEGORIES)
  return reply(BUSINESS)
})

let at
const mount = (path, fetch = stubFetch()) => {
  scene.order = { loading: false, options: { type: 2 }, carts: {} }
  global.fetch = fetch
  const view = render(
    <PlatformThemeProvider theme={theme()}>
      <MemoryRouter initialEntries={[path]}>
        <Route exact path='/tags/:slug'><TagPage /></Route>
        <Route render={({ location }) => { at = location.pathname; return null }} />
      </MemoryRouter>
    </PlatformThemeProvider>
  )
  return { ...view, fetch }
}
const head = () => screen.getByTestId('helmet-tags').dataset

beforeEach(() => {
  resetStoreLandingCache()
  window.__TAG__ = undefined
  window.__LANDING__ = undefined
})
afterEach(() => { delete window.__TAG__; delete window.__LANDING__ })

describe('/tags/:slug', () => {
  it('a skeleton while the menu loads, then the category: its name as the only h1, every dish and the way to order', async () => {
    const { container } = mount('/tags/ramen')
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 1, name: 'Ramen 拉麵' })).toBeTruthy()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
    expect(screen.getByText('Tonkotsu')).toBeTruthy()
    expect(screen.getByText('Pork broth')).toBeTruthy()
    expect(screen.getByText('Shoyu')).toBeTruthy()
    // the other categories' dishes are not here
    expect(screen.queryByText('Gyoza')).toBeNull()
    expect(screen.getByRole('link', { name: 'Order now' }).getAttribute('href')).toBe('/order')
    expect(screen.getByTestId('header')).toBeTruthy()
    expect(screen.getByTestId('footer')).toBeTruthy()
  })

  it('the head tags say what the Worker\'s do: the home page\'s template with the category, and the canonical', async () => {
    mount('/tags/ramen')
    await screen.findByRole('heading', { level: 1 })
    expect(head()).toMatchObject({
      title: 'Best Ramen in Brooklyn | Demo Kitchen',
      description: 'Order Ramen online from Demo Kitchen in Brooklyn. See the menu, opening hours and how to get your order.',
      canonical: `${window.location.origin}/tags/ramen`,
      full: 'true'
    })
  })

  it('a category the menu has no page for is the web\'s 404, not a blank page', async () => {
    mount('/tags/nowhere')
    expect(await screen.findByText('PAGE NOT FOUND')).toBeTruthy()
    expect(screen.queryByTestId('helmet-tags')).toBeNull()
  })

  it('a category without dishes has no page', async () => {
    mount('/tags/empty')
    expect(await screen.findByText('PAGE NOT FOUND')).toBeTruthy()
  })

  it('what the Worker painted (window.__TAG__) is the first render, without waiting for the menu, and it is taken once', async () => {
    const category = { id: 3, name: 'RAMEN 拉麵', count: 1, dishes: [{ id: 1, name: 'Tonkotsu', price: 15.5, image: null }] }
    window.__TAG__ = { slug: 'ramen', category }
    mount('/tags/ramen', stubFetch({ products: () => new Promise(() => {}) }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ramen 拉麵' })).toBeTruthy()
    expect(screen.getByText('Tonkotsu')).toBeTruthy()
    expect(window.__TAG__).toBeUndefined()
    await act(async () => {})
  })

  it('a seed for another slug is not used', async () => {
    window.__TAG__ = { slug: 'sides', category: { id: 4, name: 'Sides', dishes: [{ id: 3, name: 'Gyoza', price: 7 }] } }
    const { container } = mount('/tags/ramen', stubFetch({ products: () => new Promise(() => {}) }))
    expect(container.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(screen.queryByText('Gyoza')).toBeNull()
    await act(async () => {})
  })

  it('the fresh menu wins over the seed: a category the store removed since is a 404', async () => {
    window.__TAG__ = { slug: 'drinks', category: { id: 6, name: 'Drinks', dishes: [{ id: 4, name: 'Tea', price: 3 }] } }
    mount('/tags/drinks')
    expect(await screen.findByText('PAGE NOT FOUND')).toBeTruthy()
  })

  it('a menu that cannot be read ends in an error with "Retry", and the retry asks again', async () => {
    // the read tries the three order types before it fails
    let calls = 0
    const { container } = mount('/tags/ramen', stubFetch({ products: () => { calls += 1; return calls <= 3 ? { ok: true, status: 200, json: async () => ({ error: true, result: ['boom'] }) } : reply(PRODUCTS) } }))
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ramen 拉麵' })).toBeTruthy()
    expect(container.querySelector('[role="alert"]')).toBeNull()
    await waitFor(() => expect(at).toBe('/tags/ramen'))
  })
})
