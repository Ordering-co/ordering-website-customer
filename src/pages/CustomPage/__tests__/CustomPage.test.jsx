import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Helmet } from 'react-helmet'
import { Route, Switch, useLocation } from 'react-router-dom'
import { act, screen, waitFor, fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { CustomPage } from '..'
import { CUSTOM_PAGE_PATH, useCustomPageRoute } from '../useCustomPage'
import { CustomPageView } from '../View'
import { customPageOf, customPageTitle, readCustomPage } from '../customPageReads'
import { page } from './pageFixtures'

// The home page's chrome and designs have their own suites: here they show what the page hands them.
vi.mock('../../Landing/chrome/Header', () => ({
  LandingHeader: ({ navigation, store, sectionKeys }) => <header data-testid='header' data-links={navigation?.header?.length ?? 'none'} data-store={store ?? ''} data-anchors={sectionKeys?.length ?? 'all'} />
}))
vi.mock('../../Landing/chrome/Footer', () => ({
  LandingFooter: ({ navigation }) => <footer data-testid='footer' data-links={navigation?.footer?.length ?? 'none'} />
}))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: globalThis.__rootForTest?.split('/').at(-2) ?? 'en' } }, (key, fallback) => fallback ?? key]
}))
vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  // `__rootForTest`: the API root another language gives (the root has the language in it)
  return {
    useApi: () => {
      const root = globalThis.__rootForTest ?? api.root
      return [{ ...api, root, language: root.split('/').at(-2) }]
    }
  }
})
vi.mock('~/components/HelmetTags', () => ({
  HelmetTags: ({ helmetMetaTags, fullTitle }) => <i data-testid='helmet-tags' data-title={helmetMetaTags.title} data-description={helmetMetaTags.description ?? ''} data-full={String(!!fullTitle)} />
}))
const navigation = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [{ type: 'order', target: '/order', order: 0, label: 'Menu' }], faq: [] }
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: globalThis.__navigationForTest ?? null, loading: false }) }))
const reviewsHome = vi.fn(() => <section data-testid='home-reviews' />)
vi.mock('../../Landing/templates', () => ({ useLandingSections: () => ({ sections: { reviews: reviewsHome }, ready: true }) }))

const fullWebsite = themeWithValues((values) => { values.site.experience = 'full_website'; values.site.mode = 'marketplace'; values.site.name = 'Luna'; return values })
const PageRoutes = ({ enabled = true }) => {
  const { pathname } = useLocation()
  const pageState = useCustomPageRoute(pathname, enabled)
  return (
    <Switch>
      {enabled && pageState.status !== 'not_found' && <Route exact path={CUSTOM_PAGE_PATH}><CustomPage pageState={pageState} /></Route>}
      <Route exact path='/:business_slug/:category_slug' render={({ match }) => <p>{match.params.business_slug}: {match.params.category_slug}</p>} />
    </Switch>
  )
}
const mount = (slug = 'our-kitchen') => renderWithProviders(<PageRoutes />, { theme: fullWebsite, initialEntries: [`/page/${slug}`] })
const answer = (status, body) => vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }))

describe('CustomPage (/page/:slug)', () => {
  beforeEach(() => { globalThis.__navigationForTest = navigation })
  afterEach(() => {
    delete globalThis.__navigationForTest
    delete window.__CUSTOM_PAGE__
    delete globalThis.__rootForTest
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('a language change reads the page again in the new language; the seed was for the language it was read in', async () => {
    const fetchMock = vi.fn(async (url) => ({ ok: true, status: 200, json: async () => ({ error: false, result: { ...page, name: url.includes('/es/') ? 'Nuestra cocina' : page.name } }) }))
    vi.stubGlobal('fetch', fetchMock)
    window.__CUSTOM_PAGE__ = { ...page, language: 'en' }
    const { rerender } = mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Our kitchen' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    globalThis.__rootForTest = 'https://api.ordering.test/v400/es/demo'
    rerender(<PageRoutes />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Nuestra cocina' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.ordering.test/v400/es/demo/site_content/pages/our-kitchen')
  })

  it('discards a seed in another language on the first mount', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...page, name: 'Nuestra cocina' } }))
    globalThis.__rootForTest = 'https://api.ordering.test/v400/es/demo'
    window.__CUSTOM_PAGE__ = { ...page, language: 'en' }
    mount()
    expect(screen.queryByRole('heading', { name: 'Our kitchen' })).toBeNull()
    expect(await screen.findByRole('heading', { name: 'Nuestra cocina' })).toBeInTheDocument()
    expect(fetch.mock.calls[0][0]).toContain('/v400/es/demo/')
  })

  it('reads the page of its slug and paints it between the home page\'s header and footer, with the navigation', async () => {
    const fetchMock = answer(200, { error: false, result: page })
    vi.stubGlobal('fetch', fetchMock)
    mount()
    expect(await screen.findByRole('heading', { level: 1, name: 'Our kitchen' })).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.ordering.test/v400/en/demo/site_content/pages/our-kitchen')
    // one h1, the name; the sections' titles are h2
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByRole('heading', { level: 2, name: 'Our kitchen intro' })).toBeInTheDocument()
    expect(screen.getByText('Fresh every day.', { exact: false })).toBeInTheDocument()
    // the breadcrumb is the JSON-LD's: Home / <name>
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(crumbs).toHaveTextContent('Home')
    expect(crumbs.querySelector('[aria-current="page"]')).toHaveTextContent('Our kitchen')
    expect(screen.getByTestId('header')).toHaveAttribute('data-links', '1')
    expect(screen.getByTestId('footer')).toHaveAttribute('data-links', '1')
    // the header's links to the home page's sections do not exist on this page
    expect(screen.getByTestId('header')).toHaveAttribute('data-anchors', '0')
    // the order is the sections' `order`: the intro before the call to order; the hidden one is not there
    const sections = Array.from(document.querySelectorAll('[data-page-section]')).map((node) => node.dataset.pageSection)
    expect(sections).toEqual(['rich_text', 'order_cta'])
  })

  it('the head: the SEO title as it is, else "<site> - <name>"; the SEO description; the share image', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: page }))
    mount()
    const tags = await screen.findByTestId('helmet-tags')
    expect(tags).toHaveAttribute('data-title', 'Kitchen | Luna')
    expect(tags).toHaveAttribute('data-description', 'Meet our kitchen')
    expect(tags).toHaveAttribute('data-full', 'true')
    const state = Helmet.peek()
    expect(state.metaTags.find((meta) => meta.property === 'og:title').content).toBe('Kitchen | Luna')
    expect(state.metaTags.find((meta) => meta.property === 'og:image').content).toBe('https://assets.example/share.jpg')
    expect(customPageTitle({ name: 'Our kitchen' }, 'Luna')).toBe('Luna - Our kitchen')
    expect(customPageTitle({ name: 'Our kitchen', seo_title: '  ' }, '')).toBe('Our kitchen')
  })

  it('the page the Worker seeded paints on the first render and asks for nothing; the seed is for that page only', async () => {
    const fetchMock = answer(200, { error: false, result: { ...page, name: 'Fresh from the API' } })
    vi.stubGlobal('fetch', fetchMock)
    window.__CUSTOM_PAGE__ = { ...page, language: 'en' }
    mount()
    expect(screen.getByRole('heading', { level: 1, name: 'Our kitchen' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    await waitFor(() => expect(window.__CUSTOM_PAGE__).toBeUndefined())

    // a seed of another slug is not this page's
    window.__CUSTOM_PAGE__ = { ...page, slug: 'other', language: 'en' }
    mount('contact-us')
    await screen.findByRole('heading', { level: 1, name: 'Fresh from the API' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('leaves the route disabled while the app is booting or on an ordering-only site', () => {
    vi.stubGlobal('fetch', vi.fn())
    renderWithProviders(<PageRoutes enabled={false} />, { initialEntries: ['/page/burgers'] })
    expect(screen.getByText('page: burgers')).toBeInTheDocument()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('lets the business route handle /page/:slug when the custom page returns 404', async () => {
    vi.stubGlobal('fetch', answer(404, { error: true, result: ['page.not_found'] }))
    mount('burgers')
    expect(await screen.findByText('page: burgers')).toBeInTheDocument()
    expect(screen.queryByText('Page not found')).toBeNull()
    expect(screen.queryByTestId('header')).toBeNull()
    expect(screen.queryByTestId('footer')).toBeNull()
  })

  it('a failed read says so and retries in place', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue({ ok: true, status: 200, json: async () => ({ error: false, result: page }) })
    vi.stubGlobal('fetch', fetchMock)
    mount()
    expect(await screen.findByRole('alert')).toHaveTextContent('We could not load this page.')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Our kitchen' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('aborts a hanging body read after ten seconds and lets the visitor retry', async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn()
        .mockImplementationOnce(async (_url, { signal }) => ({
          status: 200,
          json: () => new Promise((_resolve, reject) => {
            signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
          })
        }))
        .mockResolvedValue({ status: 200, json: async () => ({ error: false, result: page }) })
      vi.stubGlobal('fetch', fetchMock)
      mount()
      await act(async () => vi.advanceTimersByTimeAsync(9999))
      expect(screen.queryByRole('alert')).toBeNull()
      await act(async () => vi.advanceTimersByTimeAsync(1))
      expect(screen.getByRole('alert')).toHaveTextContent('We could not load this page.')
      expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true)
      await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Retry' })))
      expect(screen.getByRole('heading', { level: 1, name: 'Our kitchen' })).toBeInTheDocument()
      expect(fetchMock).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reviews, visit and locations are the home page\'s sections, by the design the site chose', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...page, sections: [{ id: 'r', type: 'reviews', order: 0, visible: true, settings: {}, text: {} }, { id: 'v', type: 'visit', order: 1, visible: true, settings: {}, text: {} }] } }))
    mount()
    // `visit` is not in the (mocked) design's map: nothing, not an empty box
    expect(await screen.findByTestId('home-reviews')).toBeInTheDocument()
    expect(document.querySelectorAll('[data-testid="home-reviews"]')).toHaveLength(1)
  })
})

describe('CustomPageView and the reads', () => {
  it('without a navigation (the v1 chrome) and while loading, there is no page yet: the loading state, in the final layout', () => {
    renderWithProviders(<CustomPageView page={null} status='loading' navigation={null} />, { theme: fullWebsite })
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.getByTestId('header')).toHaveAttribute('data-links', 'none')
  })

  it('customPageOf: a page (its sections always a list), null for a 404, an error for any other answer', () => {
    expect(customPageOf(200, { error: false, result: { slug: 'a', name: 'A' } })).toEqual({ slug: 'a', name: 'A', sections: [] })
    expect(customPageOf(404, null)).toBeNull()
    for (const [status, body] of [[500, null], [200, { error: true, result: ['x'] }], [200, { error: false, result: [] }], [200, null]]) {
      expect(() => customPageOf(status, body)).toThrow()
    }
  })

  it('readCustomPage sends the site\'s identity and encodes the slug', async () => {
    const fetchMock = answer(200, { error: false, result: page })
    await readCustomPage({ root: 'https://api.test/v400/en/demo', appId: 'app-1', appInternalName: 'website' }, 'our kitchen', fetchMock)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.test/v400/en/demo/site_content/pages/our%20kitchen')
    expect(init.headers).toMatchObject({ 'X-App-X': 'app-1', 'X-INTERNAL-PRODUCT-X': 'website' })
  })
})
