import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Route, Switch, useHistory, useLocation } from 'react-router-dom'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../../../__tests__/helpers/testUtils'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { CustomPage } from '..'
import { CUSTOM_PAGE_PATH, useCustomPageRoute } from '../useCustomPage'
import { fixedPageStays } from '../PageOrFixed'
import { InnerPageOrPages } from '../../InnerPages'
import { LocationsOrPages } from '../../Locations'
import { INNER_PATHS } from '../../InnerPages/routes'
import { ownPathOf, pagesSlugOf } from '../../InnerPages/pagesRoutes'
import { seedLanding } from '../../Landing/useFranchiseStores'
import { seedFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import '../../PageSections'
import { page } from './pageFixtures'

// the five addresses with a fixed page (/locations, /catering, /contact, /our-story, /franchising) show the site's
// page of the same slug when it has one. The harness is App's wiring: the hook's state, and the route over the fixed page.
vi.mock('../../Landing/chrome/Header', () => ({ LandingHeader: () => <header data-testid='header' /> }))
vi.mock('../../Landing/chrome/Footer', () => ({ LandingFooter: () => <footer data-testid='footer' /> }))
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: 'en' } }, (key, fallback) => fallback ?? key]
}))
vi.mock('~components/contexts/ApiContext', async () => {
  const { api } = await import('../../Landing/__tests__/landingFixtures')
  return { useApi: () => [{ ...api, language: 'en' }] }
})
vi.mock('~/components/HelmetTags', () => ({
  HelmetTags: ({ helmetMetaTags, canonicalUrl }) => <i data-testid='helmet-tags' data-title={helmetMetaTags.title} data-canonical={canonicalUrl ?? ''} />
}))
const navigationState = vi.hoisted(() => ({ navigation: null }))
vi.mock('~/utils/siteNavigation', () => ({ useSiteNavigation: () => ({ navigation: navigationState.navigation, loading: false }) }))
vi.mock('../../Landing/useFranchiseStores', async (original) => ({ ...(await original()), seedLanding: vi.fn() }))
vi.mock('~ui/src/components/StoreSelector/useFranchiseLocations', async (original) => ({ ...(await original()), seedFranchiseLocations: vi.fn() }))

const site = themeWithValues((values) => { values.site.experience = 'full_website'; values.site.mode = 'franchise'; values.site.franchise_id = 7; values.site.franchise_slug = '7'; values.site.name = 'Luna'; return values })
const marketplace = themeWithValues((values) => { values.site.experience = 'full_website'; values.site.mode = 'marketplace'; return values })
// the fixed pages are not the subject here: each says which one it is
vi.mock('../../Catering', () => ({ CateringPage: () => <p>the fixed catering page</p> }))
vi.mock('../../InnerPages/Contact', () => ({ ContactPage: () => <p>the fixed contact page</p> }))
vi.mock('../../InnerPages/OurStory', () => ({ OurStoryPage: () => <p>the fixed our-story page</p> }))
vi.mock('../../InnerPages/Franchising', () => ({ FranchisingPage: () => <p>the fixed franchising page</p> }))
vi.mock('../../Locations/View', () => ({ LocationsPageView: () => <p>the fixed locations page</p> }))

// App's wiring: /page/:slug resolves in App (useCustomPageRoute); the five addresses mount the lazy chunk of their fixed page, which
// reads the Pages page of its slug itself (PageOrFixed)
let lastHistory = null
const Routes = () => {
  const { pathname } = useLocation()
  lastHistory = useHistory()
  const pageState = useCustomPageRoute(pathname, true)
  return (
    <>
      {pageState.status === 'not_found' && <CustomPage pageState={pageState} />}
      <i data-testid='where' data-path={pathname} />
      <Switch>
      {pageState.status !== 'not_found' && <Route exact path={CUSTOM_PAGE_PATH}><CustomPage pageState={pageState} /></Route>}
      <Route exact path={['/locations', '/locations/:slug']}><LocationsOrPages /></Route>
      <Route exact path={INNER_PATHS} render={({ match }) => <InnerPageOrPages path={match.path} />} />
      <Route path='*'><p>elsewhere</p></Route>
      </Switch>
    </>
  )
}
const mount = (path, theme = site) => renderWithProviders(<Routes />, { theme, initialEntries: [path] })
const answer = (status, body) => vi.fn(async () => ({ ok: status >= 200 && status < 300, status, json: async () => body }))
// the page that takes an address over has a section of the new types; `older` has the old ones only and leaves the fixed page in place
const timeline = { id: 'story', type: 'timeline', order: 9, visible: true, settings: {}, text: { title: 'Our story', items: [{ year: '1962', title: 'First delivery' }] } }
const older = { ...page, slug: 'contact', name: 'Contact us', seo_title: '' }
const contact = { ...older, sections: [...page.sections, timeline] }

describe('the five addresses of the fixed pages, over the site\'s Pages', () => {
  beforeEach(() => { delete window.__CUSTOM_PAGE__; navigationState.navigation = null })
  afterEach(() => {
    delete window.__CUSTOM_PAGE__
    delete window.__LANDING__
    delete window.__LOCATIONS__
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it.each(['locations', 'catering', 'contact', 'our-story', 'franchising'])('/%s paints the page of that slug, canonical at its own address', async (slug) => {
    const fetchMock = answer(200, { error: false, result: { ...contact, slug, name: `Page ${slug}` } })
    vi.stubGlobal('fetch', fetchMock)
    mount(`/${slug}`)
    expect(await screen.findByRole('heading', { level: 1, name: `Page ${slug}` })).toBeInTheDocument()
    // (a franchise's chrome reads its stores too)
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(`https://api.ordering.test/v400/en/demo/site_content/pages/${slug}`)
    expect(screen.getByTestId('header')).toBeInTheDocument()
    expect(screen.getByTestId('footer')).toBeInTheDocument()
    expect(screen.getByTestId('helmet-tags').dataset.canonical).toBe(`${window.location.origin}/${slug}`)
    expect(screen.getByText('Fresh every day.', { exact: false })).toBeInTheDocument()
  })

  it('shows the page\'s skeleton while it loads, then the page; a trailing slash is the same address', async () => {
    let release
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => { release = resolve })))
    const { container } = mount('/contact/')
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(screen.queryByText('the fixed contact page')).toBeNull()
    await waitFor(() => expect(release).toBeDefined())
    release({ ok: true, status: 200, json: async () => ({ error: false, result: contact }) })
    expect(await screen.findByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
  })

  it.each(['locations', 'catering', 'contact', 'our-story', 'franchising'])('/%s keeps the fixed page when its page has the older sections only', async (slug) => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...older, slug, name: `Page ${slug}` } }))
    mount(`/${slug}`)
    expect(await screen.findByText(`the fixed ${slug} page`)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: `Page ${slug}` })).toBeNull()
    expect(screen.queryByTestId('header')).toBeNull()
  })

  it('keeps the fixed page for a page whose new sections are all hidden', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...older, sections: [...older.sections, { ...timeline, visible: false }] } }))
    mount('/contact')
    expect(await screen.findByText('the fixed contact page')).toBeInTheDocument()
  })

  it('keeps the fixed page when the site has no page of that slug (404)', async () => {
    vi.stubGlobal('fetch', answer(404, { error: true }))
    mount('/contact')
    expect(await screen.findByText('the fixed contact page')).toBeInTheDocument()
    expect(screen.queryByTestId('header')).toBeNull()
  })

  it('keeps the fixed page when the read fails', async () => {
    vi.stubGlobal('fetch', answer(500, { error: true }))
    mount('/locations')
    expect(await screen.findByText('the fixed locations page')).toBeInTheDocument()
  })

  describe('the server\'s markup (#landing-ssr)', () => {
    const ssr = () => document.getElementById('landing-ssr')
    beforeEach(() => {
      const node = document.createElement('div')
      node.id = 'landing-ssr'
      document.body.appendChild(node)
    })
    afterEach(() => ssr()?.remove())

    it.each([[404], [500]])('stays under a fixed address whose Pages read answers %i, until its own page takes it out', async (status) => {
      vi.stubGlobal('fetch', answer(status, { error: true }))
      mount('/locations')
      expect(await screen.findByText('the fixed locations page')).toBeInTheDocument()
      expect(ssr()).not.toBeNull()
    })

    it('goes when /page/<slug> is not found (there is no fixed page to take over)', async () => {
      vi.stubGlobal('fetch', answer(404, { error: true }))
      mount('/page/missing')
      await waitFor(() => expect(ssr()).toBeNull())
    })

    it('stays under the fixed page of a page with the older sections only', async () => {
      vi.stubGlobal('fetch', answer(200, { error: false, result: older }))
      mount('/contact')
      expect(await screen.findByText('the fixed contact page')).toBeInTheDocument()
      expect(ssr()).not.toBeNull()
    })

    it('goes when the Pages page of a fixed address paints', async () => {
      vi.stubGlobal('fetch', answer(200, { error: false, result: contact }))
      mount('/contact')
      await screen.findByRole('heading', { level: 1, name: 'Contact us' })
      expect(ssr()).toBeNull()
    })
  })

  it('paints the page the Worker seeded on the first render, and asks for nothing', () => {
    const fetchMock = answer(200, { error: false, result: contact })
    vi.stubGlobal('fetch', fetchMock)
    window.__CUSTOM_PAGE__ = { ...contact, language: 'en' }
    mount('/contact')
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reads no Pages page for one store (/locations/<slug>) nor on a franchise without Full Website', async () => {
    const fetchMock = answer(200, { error: false, result: contact })
    vi.stubGlobal('fetch', fetchMock)
    const pagesReads = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('site_content/pages'))
    mount('/locations/downtown')
    expect(await screen.findByText('the fixed locations page')).toBeInTheDocument()
    mount('/locations', themeWithValues((values) => { values.site.mode = 'franchise'; values.site.franchise_id = 7; values.site.franchise_slug = '7'; return values }))
    await waitFor(() => expect(screen.getAllByText('the fixed locations page')).toHaveLength(2))
    expect(pagesReads()).toHaveLength(0)
  })

  it('/page/<slug> keeps working for the same slugs', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...contact, slug: 'locations', name: 'All our places' } }))
    mount('/page/locations')
    expect(await screen.findByRole('heading', { level: 1, name: 'All our places' })).toBeInTheDocument()
  })

  it('/page/<slug> of one of the five slugs is canonical at the address of its own, where the site has it', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...contact, slug: 'locations', name: 'All our places' } }))
    mount('/page/locations')
    await screen.findByRole('heading', { level: 1, name: 'All our places' })
    expect(screen.getByTestId('helmet-tags').dataset.canonical).toBe(`${window.location.origin}/locations`)
  })

  it.each(['locations', 'catering', 'contact', 'our-story', 'franchising'])('/page/%s of a page without a new section is canonical at itself, not at the address the fixed page keeps', async (slug) => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: { ...older, slug, name: `Page ${slug}` } }))
    mount(`/page/${slug}`)
    await screen.findByRole('heading', { level: 1, name: `Page ${slug}` })
    expect(screen.getByTestId('helmet-tags').dataset.canonical).toBe(`${window.location.origin}/page/${slug}`)
  })

  it('/page/<slug> has no canonical of its own for another slug, nor where the address is a store\'s', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: contact }))
    mount('/page/contact', marketplace)
    await screen.findByRole('heading', { level: 1, name: 'Contact us' })
    expect(screen.getByTestId('helmet-tags').dataset.canonical).toBe('')
  })

  it('/page/<slug> of another slug of the franchise has no canonical of its own either', async () => {
    vi.stubGlobal('fetch', answer(200, { error: false, result: page }))
    mount('/page/our-kitchen')
    await screen.findByRole('heading', { level: 1, name: 'Our kitchen' })
    expect(screen.getByTestId('helmet-tags').dataset.canonical).toBe('')
  })

  it('takes the data the Worker seeded for the live sections once, before the first render', () => {
    const stores = [{ id: 1, name: 'Downtown' }]
    window.__CUSTOM_PAGE__ = { ...contact, language: 'en' }
    window.__LANDING__ = { franchiseStores: stores, business: { id: 1 } }
    window.__LOCATIONS__ = { stores }
    mount('/contact')
    expect(screen.getByRole('heading', { level: 1, name: 'Contact us' })).toBeInTheDocument()
    expect(seedLanding).toHaveBeenCalledTimes(1)
    expect(seedLanding.mock.calls[0][2]).toEqual({ franchiseStores: stores, business: { id: 1 } })
    expect(seedFranchiseLocations).toHaveBeenCalledTimes(1)
    expect(seedFranchiseLocations.mock.calls[0][2]).toBe(stores)
    expect(window.__LANDING__).toBeUndefined()
    expect(window.__LOCATIONS__).toBeUndefined()
  })

  it('seeds the landing\'s list of stores from the locations\' when only those were seeded', () => {
    const stores = [{ id: 1, name: 'Downtown' }]
    window.__CUSTOM_PAGE__ = { ...contact, language: 'en' }
    window.__LOCATIONS__ = { stores }
    mount('/contact')
    expect(seedLanding).toHaveBeenCalledTimes(1)
    expect(seedLanding.mock.calls[0][2]).toEqual({ franchiseStores: stores })
  })

  it('has nothing to take without a seed', () => {
    window.__CUSTOM_PAGE__ = { ...contact, language: 'en' }
    mount('/contact')
    expect(seedLanding).not.toHaveBeenCalled()
    expect(seedFranchiseLocations).not.toHaveBeenCalled()
  })
})

// /page/<from> of a page turned off goes to the page its content moved to (the navigation's `redirects`), replacing the address
describe('/page/<from> over the navigation\'s redirects', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); navigationState.navigation = null })
  const redirectsTo = (to, from = 'old') => { navigationState.navigation = { source: 'custom', header: [], footer: [], faq: [], redirects: [{ from, to }] } }
  const where = () => screen.getByTestId('where').dataset.path

  it('replaces the address by /page/<to>, so back does not return to the page that is gone', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => (String(url).endsWith('/pages/old') ? { ok: false, status: 404, json: async () => ({ error: true }) } : { ok: true, status: 200, json: async () => ({ error: false, result: { ...older, slug: 'new', name: 'The new one' } }) })))
    redirectsTo('new')
    mount('/page/old')
    expect(await screen.findByRole('heading', { level: 1, name: 'The new one' })).toBeInTheDocument()
    expect(where()).toBe('/page/new')
    expect(lastHistory.length).toBe(1)
  })

  it.each(['locations', 'catering', 'contact', 'our-story', 'franchising'])('to %s: the route of its own on a franchise\'s Full Website', async (slug) => {
    vi.stubGlobal('fetch', answer(404, { error: true }))
    redirectsTo(slug)
    mount('/page/old')
    await waitFor(() => expect(where()).toBe(`/${slug}`))
  })

  it('to one of the five where the site has no such route (a marketplace): /page/<to>', async () => {
    vi.stubGlobal('fetch', answer(404, { error: true }))
    redirectsTo('contact')
    mount('/page/old', marketplace)
    await waitFor(() => expect(where()).toBe('/page/contact'))
  })

  it('without `redirects`, or with one that is not a list or is for another slug: the address stays', async () => {
    vi.stubGlobal('fetch', answer(404, { error: true }))
    for (const navigation of [null, { source: 'custom', header: [] }, { source: 'custom', redirects: 'old' }, { source: 'custom', redirects: [{ from: 'other', to: 'new' }] }, { source: 'custom', redirects: [{ from: 'old', to: 'Not a slug' }] }]) {
      navigationState.navigation = navigation
      mount('/page/old')
      await waitFor(() => expect(screen.getByText('elsewhere')).toBeInTheDocument())
      expect(where()).toBe('/page/old')
      document.body.innerHTML = ''
    }
  })
})

describe('pagesSlugOf and fixedPageStays', () => {
  it('knows the five addresses, with or without the trailing slash, and nothing else', () => {
    expect(['/locations', '/catering/', '/contact', '/our-story', '/franchising/'].map(pagesSlugOf)).toEqual(['locations', 'catering', 'contact', 'our-story', 'franchising'])
    for (const path of ['/locations/downtown', '/page/contact', '/', '/contact/us', '', null, undefined]) expect(pagesSlugOf(path)).toBeNull()
  })

  it('ownPathOf is the address of the slug only on a franchise\'s Full Website', () => {
    expect(['locations', 'catering', 'contact', 'our-story', 'franchising'].map((slug) => ownPathOf(slug, site, {}))).toEqual(['/locations', '/catering', '/contact', '/our-story', '/franchising'])
    expect(ownPathOf('our-kitchen', site, {})).toBeNull()
    expect(ownPathOf('contact', marketplace, {})).toBeNull()
    expect(ownPathOf('locations', marketplace, {})).toBeNull()
  })

  it('the fixed page stays for a missing page, a failed read and a page without a new section; the page takes the address otherwise', () => {
    expect([
      { status: 'not_found', page: null },
      { status: 'error', page: null },
      { status: 'loading', page: null },
      { status: 'ready', page: older },
      { status: 'ready', page: contact }
    ].map(fixedPageStays)).toEqual([true, true, false, true, false])
  })
})
