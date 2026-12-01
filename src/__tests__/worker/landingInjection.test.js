import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { business, franchiseStores, landingFetch } from '../../pages/Landing/__tests__/landingFixtures.js'
import { FRANCHISE_MAX_PAGES, FRANCHISE_PAGE_SIZE } from '../../../worker/landingData.js'
import { FRANCHISE_STORE_FIELDS } from '../../../worker/landingSsr.js'

// The Worker's initial HTML for `/` of a Full Website: JSON-LD and the hero as og:image.
// first_load and the SEO API are mocked as in the other Worker suites; the store reads go through a
// stubbed fetch with the Landing fixtures, and the real landingData / structuredData / seo modules.
const workerMockState = vi.hoisted(() => ({ firstLoad: null, seoData: null, businessShareImages: null, bootI18n: null }))

// The SSR bundle (worker/generated/landing-ssr.mjs, `pnpm build`) is not in the repo: its loader
// (worker/landingSsrBundle.js) is mocked, and by default the bundle is
// "not built" (the page ships as without it, whatever is on this machine's disk); the server-render tests
// plug the real render of src/pages/Landing/ssr in its place and see what it is called with.
const ssrState = vi.hoisted(() => ({ render: null, calls: [] }))
vi.mock('../../../worker/landingSsrBundle.js', () => ({
  loadLandingSsr: async () => ({
    renderLanding: (args) => {
      ssrState.calls.push(args)
      if (!ssrState.render) throw new Error('not built')
      return ssrState.render(args)
    }
  })
}))

// src/setupTests.js mocks the contexts and a few hooks for the component tests; the render runs on the real ones.
vi.unmock('~components/contexts/LanguageContext')
vi.unmock('~components/contexts/ConfigContext')
vi.unmock('~components/contexts/SessionContext')
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/OrderContext')
vi.unmock('~components/contexts/UtilsContext')
vi.unmock('~components/contexts/SiteContext')
vi.unmock('~components/contexts/EventContext')
vi.unmock('~ui/hooks/useWindowSize')
vi.unmock('swiper/react')
vi.unmock('~ui/utils')
vi.unmock('react-loading-skeleton')
vi.unmock('~ui-icon')

// A menu the structured data cannot read (one test turns it on): the page must still ship, without JSON-LD
const poison = vi.hoisted(() => ({ menu: false }))
vi.mock('../../../worker/landingData.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchLandingData: async (...args) => {
      const data = await actual.fetchLandingData(...args)
      if (poison.menu && data) data.menu = [{ id: 1, name: 'Tacos', get dishes () { throw new Error('a menu that throws') } }]
      return data
    }
  }
})

vi.mock('../../../worker/seo.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchFirstLoad: vi.fn(async () => workerMockState.firstLoad),
    fetchSeo: vi.fn(async () => workerMockState.seoData),
    fetchBootI18n: vi.fn(async () => workerMockState.bootI18n),
    fetchSitemap: vi.fn(async () => null),
    fetchBusinessShareImages: vi.fn(async () => workerMockState.businessShareImages)
  }
})

const SHELL_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta property="og:image" content="https://shell.example/og.png" />
    <title>My Site</title>
  </head>
  <body>
    <noscript>You need to enable JavaScript to run this app.</noscript>
    <div id="root"></div>
    <script type="module" src="/src/index.js"></script>
  </body>
</html>`

class FakeHTMLRewriter {
  constructor () {
    this.handlers = []
  }

  on (selector, handler) {
    this.handlers.push({ selector, handler })
    return this
  }

  transform (response) {
    const doc = new JSDOM(globalThis.__testAssetHtml || '').window.document
    const facade = (el) => ({
      remove: () => el.remove(),
      setInnerContent: (content) => { el.textContent = content },
      append: (content) => el.insertAdjacentHTML('beforeend', content),
      before: (content) => el.insertAdjacentHTML('beforebegin', content)
    })
    for (const { selector, handler } of this.handlers) {
      doc.querySelectorAll(selector).forEach(el => handler.element?.(facade(el)))
    }
    return { body: `<!DOCTYPE html>\n${doc.documentElement.outerHTML}`, status: response.status, statusText: response.statusText, headers: response.headers }
  }
}

const buildEnv = () => ({
  PROJECT: 'synthetic-project',
  ASSETS: {
    fetch: async (request) => {
      const url = new URL(request.url)
      if (url.pathname === '/config.json') {
        return new Response(JSON.stringify({ project: 'synthetic-project', app_id: 'synthetic-app', api: { url: 'https://api.synthetic-fixture.invalid' } }), { headers: { 'content-type': 'application/json' } })
      }
      globalThis.__testAssetHtml = SHELL_HTML
      return new Response(SHELL_HTML, { headers: { 'content-type': 'text/html; charset=UTF-8' } })
    }
  }
})

const franchiseList = [
  { id: 5, name: 'Casa Lupita', slug: 'casa-lupita', address: '14277 Kuykendahl Rd, Tomball, TX', header: 'https://img.test/list-header.jpg' },
  { id: 9, name: 'Casa Lupita Norte', slug: 'casa-lupita-norte', header: 'https://img.test/norte.jpg' }
]

// the stores' reads: the fixtures' fetch, answered as real Responses
let storeFetch
// `list`: the stores, or a function of the URL (a page of them); `pagination`: what the API answers next to them
// the store's categories, which the menu is cut by (`overrides.categories` replaces them)
const storeCategories = [{ id: 3, name: 'Tacos', rank: 1, enabled: true }, { id: 4, name: 'Sides', rank: 2, enabled: true }, { id: 6, name: 'Meal Deals', rank: 3, enabled: true }]
const stubStoreFetch = (overrides, list = franchiseList, pagination) => {
  const inner = landingFetch(overrides)
  storeFetch = vi.fn(async (url, init) => {
    if (String(url).split('?')[0].endsWith('/categories')) return new Response(JSON.stringify({ error: false, result: overrides?.categories ?? storeCategories }))
    if (String(url).includes('/franchises/')) return new Response(JSON.stringify({ error: false, result: typeof list === 'function' ? list(String(url)) : list, ...(pagination && { pagination }) }))
    return new Response(JSON.stringify(await (await inner(url, init)).json()))
  })
  // the site's navigation (worker/siteNavigation.js) is not a read of the store: its own answer (none), outside `storeFetch`
  vi.stubGlobal('fetch', (url, init) => (String(url).includes('/site_content/') ? Promise.resolve(new Response('{}', { status: 404 })) : storeFetch(url, init)))
}

const fakeCaches = () => {
  const store = new Map()
  return { default: { match: async (request) => store.get(request.url)?.clone(), put: async (request, response) => { store.set(request.url, response) } } }
}

// `template`: the home page design the theme chose (components.landing.base.template); none, as a site that never chose
const firstLoadOf = (themeSite, { images, site, template } = {}) => ({
  site: { name: 'Synthetic Tenant', code: 'synthetic-app', ...site },
  theme: { version: 2, values: { site: { name: 'Synthetic Tenant', mode: 'single_store', business_slug: 'casa-lupita', ...themeSite }, ...(images && { images }), ...(template && { components: { landing: { base: { template } } } }) } }
})

const callWorker = async (pathname = '/', headers = {}, cf) => {
  vi.resetModules()
  const { default: worker } = await import('../../../worker/index.js')
  const request = new Request(`http://localhost${pathname}`, { headers: { accept: 'text/html', ...headers } })
  // Cloudflare's request properties (the visitor's zone): a plain Request has none
  if (cf) Object.defineProperty(request, 'cf', { value: cf })
  const pending = []
  const response = await worker.fetch(request, buildEnv(), { waitUntil: (promise) => pending.push(promise) })
  const html = await response.text()
  await Promise.all(pending)
  return html
}

const doc = (html) => new JSDOM(html).window.document
const jsonLdOf = (html) => [...doc(html).querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent))
const ogImagesOf = (html) => [...doc(html).querySelectorAll('meta[property="og:image"]')].map((meta) => meta.getAttribute('content'))
// the page without its first_load payload, which carries the theme (and so the site type) itself
const withoutFirstLoad = (html) => html.replace(/<script>window\.__FIRST_LOAD__ = [\s\S]*?<\/script>/, '')

describe('worker: initial HTML of / on a Full Website', () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    vi.stubGlobal('caches', fakeCaches())
    stubStoreFetch()
    workerMockState.seoData = null
    workerMockState.businessShareImages = null
    workerMockState.firstLoad = null
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.__testAssetHtml
  })

  it('lets the normal storefront handle the app slug without an app ID', async () => {
    workerMockState.firstLoad = firstLoadOf({})
    const document = doc(await callWorker('/app'))
    expect(document.querySelector('#root')).not.toBeNull()
  })

  it.each(['/', '/order', '/page/visit'])('serves each site tracker once and keeps custom code client-only on %s', async (route) => {
    workerMockState.firstLoad = firstLoadOf({
      experience: 'full_website',
      tracking: { ga4_id: 'G-CODE123', gtm_id: 'GTM-CODE123', meta_pixel_id: '123456789012345' },
      third_party_code: {
        head: '<script src="https://www.googletagmanager.com/gtag/js?id=G-CODE123"></script><script>gtag("config", "G-CODE123")</script><script id="custom-head">window.customHead = true</script>',
        body: '<script>window.legacyGtm = "GTM-CODE123"</script><script>fbq("init", "123456789012345")</script><script id="custom-body">window.customBody = true</script>'
      }
    })
    const document = doc(await callWorker(route))
    for (const tracker of ['ga4', 'gtm', 'meta']) {
      expect(document.querySelectorAll(`script[data-site-tracking="${tracker}"]`)).toHaveLength(1)
    }
    expect(document.querySelectorAll('script[src*="/gtag/js?id=G-CODE123"]')).toHaveLength(1)
    expect([...document.scripts].filter(script => script.textContent.includes('window.legacyGtm') && !script.textContent.startsWith('window.__FIRST_LOAD__'))).toHaveLength(0)
    expect(document.querySelectorAll('#custom-head, #custom-body')).toHaveLength(0)
  })

  it('keeps #root when custom HTML contains unclosed script, style and comment tags', async () => {
    for (const head of ['<script>const unclosed = true', '<style>body { color: red', '<!-- unclosed']) {
      workerMockState.firstLoad = firstLoadOf({
        tracking: { ga4_id: 'G-CODE123' },
        third_party_code: { head }
      })
      const html = await callWorker('/order')
      const document = doc(html)
      expect(withoutFirstLoad(html)).not.toContain('unclosed')
      expect(document.getElementById('root')).not.toBeNull()
      expect(document.querySelectorAll('script[data-site-tracking="ga4"]')).toHaveLength(1)
    }
  })

  it('leaves an ambiguous duplicate to its original snippet while serving the other IDs', async () => {
    workerMockState.firstLoad = firstLoadOf({
      tracking: { ga4_id: 'G-CODE123', gtm_id: 'GTM-CODE123' },
      third_party_code: { head: '<script>if (ready) gtag("config", "G-CODE123");</script>' }
    })
    const html = await callWorker('/order')
    const page = doc(html)
    expect(page.querySelectorAll('script[data-site-tracking="ga4"]')).toHaveLength(0)
    expect(page.querySelectorAll('script[data-site-tracking="gtm"]')).toHaveLength(1)
    expect(withoutFirstLoad(html)).not.toContain('if (ready)')
  })

  it('leaves legacy tracking to the client when no dedicated ID exists or project consent applies', async () => {
    const head = '<script id="legacy-only">window.legacy = true</script>'
    workerMockState.firstLoad = firstLoadOf({ third_party_code: { head } })
    expect(doc(await callWorker('/order')).querySelector('#legacy-only')).toBeNull()
    workerMockState.firstLoad.theme.values.site.tracking = { ga4_id: 'G-CODE123' }
    workerMockState.firstLoad.configs = { cookie_consent_enabled: { value: '1' } }
    expect(doc(await callWorker('/order')).querySelector('[data-site-tracking]')).toBeNull()
  })

  it('one store: a valid Restaurant JSON-LD and a single og:image with the store header', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
    workerMockState.seoData = { metas: [{ name: 'description', content: 'Street tacos and bold Mexican plates.' }] }

    const html = await callWorker('/')
    const [ld, site, ...others] = jsonLdOf(html)

    expect(others).toHaveLength(0)
    expect(site).toEqual({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Synthetic Tenant', url: 'http://localhost/' })
    expect(ld.potentialAction).toMatchObject({ '@type': 'OrderAction', target: { urlTemplate: 'http://localhost/order' }, deliveryMethod: ['http://purl.org/goodrelations/v1#DeliveryModeOwnFleet', 'http://purl.org/goodrelations/v1#DeliveryModePickUp'] })
    expect(ld).toMatchObject({ '@context': 'https://schema.org', '@type': 'Restaurant', name: 'Casa Lupita', url: 'http://localhost/', hasMenu: { '@type': 'Menu', url: 'http://localhost/order' } })
    expect(ld.aggregateRating).toMatchObject({ ratingValue: 4.8, reviewCount: 212 })
    // never the reviews themselves
    expect(html).not.toMatch(/Laura|Handmade tortillas/)
    expect(ogImagesOf(html)).toEqual([business.header])
    expect(doc(html).querySelector('meta[name="twitter:image"]').getAttribute('content')).toBe(business.header)
  })

  describe('the description of / when the owner set none (the SEO API says «Online Ordering»)', () => {
    const GENERIC = { metas: [{ name: 'description', content: 'Online Ordering' }, { property: 'og:description', content: 'Online Ordering' }, { name: 'twitter:description', content: 'Online Ordering' }] }
    const descriptionsOf = (html) => {
      const page = doc(html)
      return ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]'].map((selector) => page.querySelector(selector)?.getAttribute('content'))
    }

    it('the store\'s own description in the three tags', async () => {
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
      workerMockState.seoData = GENERIC
      expect(descriptionsOf(await callWorker('/'))).toEqual(Array(3).fill(business.description))
    })

    it('a store without one: the site\'s name and the menu\'s sections', async () => {
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
      workerMockState.seoData = GENERIC
      stubStoreFetch({ business: { ...business, description: null, about: null } })
      expect(descriptionsOf(await callWorker('/'))).toEqual(Array(3).fill('Synthetic Tenant. The menu includes Tacos and Sides.'))
    })

    it('the description the owner configured wins: the theme\'s, the API site\'s, or a template', async () => {
      workerMockState.seoData = GENERIC
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', description: 'Our own words.' })
      expect(descriptionsOf(await callWorker('/'))[0]).toBe('Our own words.')
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' }, { site: { description: 'The API site\'s text.' } })
      expect(descriptionsOf(await callWorker('/'))[0]).toBe('The API site\'s text.')
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', seo: { description_template: 'Tacos from {name}.' } })
      expect(descriptionsOf(await callWorker('/'))[0]).toBe('Tacos from Synthetic Tenant.')
      // a real SEO API description (not the default) is the owner's too
      workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
      workerMockState.seoData = { metas: [{ name: 'description', content: 'Street tacos from the API.' }] }
      expect(descriptionsOf(await callWorker('/'))[0]).toBe('Street tacos from the API.')
    })

    it('a private store: no store data in the description, the page keeps what it had', async () => {
      workerMockState.firstLoad = { ...firstLoadOf({ experience: 'full_website' }), store_private: true }
      workerMockState.seoData = GENERIC
      const html = await callWorker('/')
      expect(html).not.toContain(business.description)
      expect(descriptionsOf(html)).toEqual(Array(3).fill('Online Ordering'))
    })

    it('Online Ordering Only keeps «Online Ordering»', async () => {
      workerMockState.firstLoad = firstLoadOf({ experience: 'ordering_only' })
      workerMockState.seoData = GENERIC
      expect(descriptionsOf(await callWorker('/'))).toEqual(Array(3).fill('Online Ordering'))
    })
  })

  it('a menu that makes the structured data throw: the page ships with no JSON-LD (fail-open), never as an error of the Worker', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
    poison.menu = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const html = await callWorker('/')
      expect(html).toContain('<div id="root">')
      expect(jsonLdOf(html)).toEqual([])
      // the rest of the page's head is intact: the hero is still the share image
      expect(ogImagesOf(html)).toEqual([business.header])
      expect(warn).toHaveBeenCalledWith('landing structured data failed', 'a menu that throws')
    } finally {
      poison.menu = false
      warn.mockRestore()
    }
  })

  it('one store: the header also reaches og:image when the share-image read of the store is not there', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
    workerMockState.businessShareImages = null
    expect(ogImagesOf(await callWorker('/'))).toEqual([business.header])
  })

  it('site.social_share, the owner\'s explicit choice, still wins over the hero', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' }, { site: { social_share: 'https://cdn.example.com/share.png' } })
    const html = await callWorker('/')
    expect(ogImagesOf(html)).toEqual(['https://cdn.example.com/share.png'])
    expect(jsonLdOf(html)).toHaveLength(2) // the graph and the WebSite
  })

  it('franchise: an Organization graph with its branches and the main store header as og:image', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', mode: 'franchise', franchise_id: 7, main_store: 5, business_slug: '' })
    const html = await callWorker('/')
    const [ld] = jsonLdOf(html)

    expect(ld['@graph'][0]).toMatchObject({ '@type': 'Organization', name: 'Synthetic Tenant' })
    expect(ld['@graph'].filter((node) => node['@type'] === 'Restaurant').map((node) => node.name)).toEqual(['Casa Lupita', 'Casa Lupita Norte'])
    expect(ogImagesOf(html)).toEqual([business.header])
  })

  it('marketplace: WebSite and Organization, and the theme\'s hero image as og:image', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', mode: 'marketplace', business_slug: '' }, { images: { home_hero: 'https://img.test/home-hero.jpg' } })
    const html = await callWorker('/')
    const [ld] = jsonLdOf(html)

    expect(ld['@graph'].map((node) => node['@type'])).toEqual(['WebSite', 'Organization'])
    expect(ogImagesOf(html)).toEqual(['https://img.test/home-hero.jpg'])
    expect(storeFetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/v400/en/synthetic-project/languages'])
  })

  it('Online Ordering Only and a Full Website on /order: no JSON-LD, no store reads, the same HTML as without the feature', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: undefined })
    const baseline = withoutFirstLoad(await callWorker('/'))
    const baselineOrder = withoutFirstLoad(await callWorker('/order'))

    workerMockState.firstLoad = firstLoadOf({ experience: 'ordering_only' })
    const orderingOnly = await callWorker('/')
    expect(withoutFirstLoad(orderingOnly)).toBe(baseline)
    expect(jsonLdOf(orderingOnly)).toHaveLength(0)

    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
    const order = await callWorker('/order')
    expect(withoutFirstLoad(order)).toBe(baselineOrder)
    expect(jsonLdOf(order)).toHaveLength(0)
    // tracking_only wins over full_website
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', tracking_only: true })
    expect(withoutFirstLoad(await callWorker('/'))).toBe(baseline)

    expect(baseline).not.toContain('ld+json')
    expect(storeFetch).not.toHaveBeenCalled()
  })

  it('the store API down: the page ships as it does without Full Website', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: undefined })
    const baseline = withoutFirstLoad(await callWorker('/'))

    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website' })
    const html = await callWorker('/')

    expect(withoutFirstLoad(html)).toBe(baseline)
    expect(jsonLdOf(html)).toHaveLength(0)
  })
})

describe('worker: the landing painted on the server (render-and-swap)', () => {
  let renderLanding
  // The first import transforms the whole landing tree (every design and franchise home): on a loaded CI
  // runner that alone passed the 10 s hook timeout, so it is paid once, here, with room to spare.
  beforeAll(async () => {
    renderLanding = (await import('../../pages/Landing/ssr/render.jsx')).renderLanding
  }, 60_000)

  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    vi.stubGlobal('caches', fakeCaches())
    stubStoreFetch()
    workerMockState.seoData = null
    workerMockState.businessShareImages = null
    ssrState.calls = []
    ssrState.render = renderLanding
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    workerMockState.bootI18n = null
    delete globalThis.__testAssetHtml
  })

  // the story these tests read is the classic design's; `template: null` is a site that never chose (the menu design)
  const fullWebsite = (themeSite, template = 'classic') => { workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', ...themeSite }, { template }) }
  const landingNode = (html) => doc(html).getElementById('landing-ssr')

  it('one store: the page comes with the sections\' real markup in #landing-ssr, right before #root', async () => {
    fullWebsite()
    const html = await callWorker('/')
    const page = doc(html)
    const node = page.getElementById('landing-ssr')

    expect(node).not.toBeNull()
    // style, markup, the page's data and the guard, then #root
    expect([...node.parentElement.children].map((el) => el.id || el.tagName).slice(-7)).toEqual(['landing-ssr-style', 'SCRIPT', 'landing-ssr', 'SCRIPT', 'SCRIPT', 'root', 'SCRIPT'])
    expect(node.textContent).toContain('Handmade corn tortillas and slow-cooked birria')
    expect(node.querySelector('[data-landing-chrome="header"]')).not.toBeNull()
    expect(node.querySelectorAll('h1')).toHaveLength(1)
    expect(node.querySelector('h1').textContent).toContain('Casa Lupita')
    expect(node.querySelector('img[src="https://img.test/g1.jpg"][alt]')).not.toBeNull()
    expect(node.querySelector('a[href="/order"]')).not.toBeNull()
    expect(page.querySelectorAll('h1')).toHaveLength(1)
    // its style hides #root and carries the CSS, in the same tag the client removes
    const style = page.getElementById('landing-ssr-style')
    expect(style.textContent.startsWith('#root{display:none}')).toBe(true)
    expect(style.textContent.length).toBeGreaterThan(500)
    expect(style.nextElementSibling.nextElementSibling).toBe(node) // between them, the script that drops the light sheet for a visitor in dark
    // no <style data-styled>: the client's styled-components would take it as its own and remove it
    expect(html).not.toContain('data-styled')
  })

  describe('the site\'s navigation', () => {
    const navigation = (source) => ({ source, header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }, { type: 'order', target: '/order', order: 1, label: 'Order online' }], footer: [], faq: [] })
    const withNavigation = (answer) => {
      const read = vi.fn(() => Promise.resolve(new Response(JSON.stringify(answer), { status: answer.error ? 404 : 200 })))
      vi.stubGlobal('fetch', (url, init) => (String(url).includes('/site_content/navigation') ? read(url, init) : storeFetch(url, init)))
      return read
    }
    const seedOf = (html) => /window\.__SITE_NAVIGATION__ = (\{.*?\});<\/script>/.exec(html)?.[1]

    it('a custom one paints the server\'s header and goes to the client in window.__SITE_NAVIGATION__', async () => {
      fullWebsite()
      const nav = { ...navigation('custom'), faq: [{ question: 'Do you cater?', answer: 'Yes, see /order.' }] }
      const read = withNavigation({ error: false, result: nav })
      const html = await callWorker('/')
      const header = landingNode(html).querySelector('[data-landing-chrome="header"]')
      expect(header.querySelector('a[href="/page/our-kitchen"]').textContent).toBe('Kitchen')
      expect(header.querySelector('a[href="/order"]').textContent).toBe('Order online')
      expect(JSON.parse(seedOf(html))).toEqual({ ...nav, language: 'en' })
      expect(read).toHaveBeenCalledTimes(1)
      expect(landingNode(html).querySelector('#landing-faq details').textContent).toContain('Do you cater?')
      const landingSeed = /window\.__LANDING__ = (\{.*?\});<\/script>/.exec(html)?.[1]
      expect(JSON.parse(landingSeed)).not.toHaveProperty('navigation')
    })

    it.each([
      ['single_store', 'custom'],
      ['franchise', 'default'],
      ['marketplace', 'custom'],
      ['marketplace', 'default']
    ])('paints Builder links in the %s home header and footer (%s)', async (mode, source) => {
      fullWebsite({ mode, ...(mode === 'franchise' && { franchise_id: 4, main_store: 7 }) }, 'magazine')
      const nav = navigation(source)
      nav.header.unshift({ type: 'external', target: 'https://example.com/blog', order: 2, label: 'Blog' })
      nav.footer = [{ type: 'page', target: 'our-kitchen', order: 1, label: 'About the kitchen' }]
      withNavigation({ error: false, result: nav })
      const page = landingNode(await callWorker('/'))
      const header = page.querySelector('header')
      expect([...header.querySelectorAll('nav a')].map((link) => link.textContent)).toEqual(['Kitchen', 'Blog'])
      const orderHref = mode === 'marketplace' ? '/?start_order=1' : '/order'
      expect(header.querySelector(`a[href="${orderHref}"]`).textContent).toBe('Order online')
      expect(header.querySelector('a[href="https://example.com/blog"]').target).toBe('_blank')
      expect(page.querySelector('footer a[href="/page/our-kitchen"]').textContent).toBe('About the kitchen')
      expect(page.querySelector('footer a[href="/page/privacy"]')).toBeNull()
    })

    it.each(['single_store', 'marketplace'])('keeps the %s legacy home chrome', async (mode) => {
      fullWebsite({ mode }, 'magazine')
      const nav = navigation('legacy')
      nav.footer = [{ type: 'page', target: 'our-kitchen', order: 1, label: 'About the kitchen' }]
      withNavigation({ error: false, result: nav })
      const page = landingNode(await callWorker('/'))
      const orderHref = mode === 'marketplace' ? '/?start_order=1' : '/order'
      expect(page.querySelector(`header a[href="${orderHref}"]`).textContent).toBe('Order now')
      expect(page.querySelectorAll('header a[href^="/page/"], footer a[href^="/page/"]')).toHaveLength(0)
      expect(!!page.querySelector('footer')).toBe(mode === 'single_store')
    })

    it('a legacy one leaves the header as it was, and the client does not ask for it', async () => {
      fullWebsite()
      withNavigation({ error: false, result: navigation('legacy') })
      const html = await callWorker('/')
      const header = landingNode(html).querySelector('[data-landing-chrome="header"]')
      expect(header.querySelector('a[href="/page/our-kitchen"]')).toBeNull()
      expect(JSON.parse(seedOf(html)).source).toBe('legacy')
    })

    it('one that cannot be read leaves the header as it was and no seed', async () => {
      fullWebsite()
      withNavigation({ error: true, result: ['site.not_found'] })
      const html = await callWorker('/')
      expect(landingNode(html).querySelector('[data-landing-chrome="header"] a[href="/page/our-kitchen"]')).toBeNull()
      expect(html).not.toContain('__SITE_NAVIGATION__')
    })
  })

  it('a site that never chose a design gets the menu one painted on the server, not the classic story', async () => {
    fullWebsite(undefined, null)
    const node = landingNode(await callWorker('/'))
    expect(node).not.toBeNull()
    expect(node.querySelector('[data-landing-order-panel]')).not.toBeNull()
    expect(node.querySelector('#landing-about')).toBeNull()
    expect(node.textContent).not.toContain('Handmade corn tortillas and slow-cooked birria')
    expect(node.querySelectorAll('h1')).toHaveLength(1)
    // the design chosen is the one painted
    fullWebsite()
    const classic = landingNode(await callWorker('/'))
    expect(classic.querySelector('[data-landing-order-panel]')).toBeNull()
    expect(classic.querySelector('#landing-about')).not.toBeNull()
  })

  it('the client gets the store\'s data (public reads only) and the guard, after the markup and before the app', async () => {
    fullWebsite()
    const html = await callWorker('/')
    const page = doc(html)
    const scripts = [...page.querySelectorAll('body script')]
    const seed = scripts.find((script) => script.textContent.startsWith('window.__LANDING__'))
    const guard = scripts.find((script) => script.textContent.includes('data-font-name'))
    const data = JSON.parse(seed.textContent.replace(/^window\.__LANDING__ = /, '').replace(/;$/, ''))

    expect(Object.keys(data).sort()).toEqual(['business', 'featured', 'featuredAuto', 'menu', 'reviews', 'services'])
    // the store flagged its dishes: the client keeps their order (`featured.auto` is false)
    expect(data.featuredAuto).toBe(false)
    expect(data.business.slug).toBe('casa-lupita')
    expect(data.featured.map((dish) => dish.name)).toEqual(['Birria Tacos', 'Horchata'])
    expect(data.reviews.recent[0]).toEqual({ id: 1, author: 'Laura S.', comment: 'Handmade tortillas and great salsa.', rating: 5, createdAt: '2026-11-09 10:00:00' })
    // never the reviewers' whole user
    expect(seed.textContent).not.toMatch(/laura@example|Smith|laura\.jpg|user_id/)
    expect(guard.textContent).toContain('location.pathname')
    expect(page.getElementById('landing-ssr').compareDocumentPosition(seed) & 4).toBeTruthy() // the data after the markup…
    expect(seed.compareDocumentPosition(page.querySelector('script[type=module]')) & 4).toBeTruthy() // …before the app
  })

  it('the shell\'s noscript notice goes: without JavaScript the page is the markup', async () => {
    fullWebsite()
    expect(doc(await callWorker('/')).querySelector('noscript')).toBeNull()
  })

  it('a marketplace paints its own sections, with no store data to hand over', async () => {
    fullWebsite({ mode: 'marketplace', business_slug: '' })
    const html = await callWorker('/')
    expect(landingNode(html)).not.toBeNull()
    expect(landingNode(html).querySelector('main')).not.toBeNull()
    expect(html).not.toContain('__LANDING__')
    expect(storeFetch.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/v400/en/synthetic-project/languages'])
  })

  it('reserves the language selector before startup only when the marketplace has multiple enabled languages', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'full_website', mode: 'marketplace', business_slug: '', name: '' }, { site: { name: 'Market Brand from API' } })
    const english = { id: 1, code: 'en', name: 'English', enabled: true }
    const spanish = { id: 2, code: 'es', name: 'Español', enabled: true }
    const navigation = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [], faq: [] }
    workerMockState.bootI18n = { languages_default: { error: false, result: [spanish] } }
    const answer = (languages) => {
      vi.stubGlobal('caches', fakeCaches())
      vi.stubGlobal('fetch', vi.fn(async (url) => {
        const request = new URL(url)
        if (request.pathname.endsWith('/site_content/navigation')) return Response.json({ error: false, result: navigation })
        expect(request.pathname.endsWith('/languages')).toBe(true)
        expect(JSON.parse(request.searchParams.get('where'))).toEqual([{ attribute: 'enabled', value: true }])
        return Response.json({ error: false, result: languages })
      }))
    }

    answer([english, spanish])
    const html = await callWorker('/')
    const header = landingNode(html).querySelector('header')
    expect(header.textContent).toContain('Market Brand from API')
    const selector = header.querySelector('[role="combobox"]')
    expect(selector?.textContent).toBe('ES')
    expect(selector?.closest('[inert]')).not.toBeNull()
    const seed = [...doc(html).scripts].find((script) => script.textContent.startsWith('window.__LANDING__'))
    expect(JSON.parse(seed.textContent.replace(/^window\.__LANDING__ = /, '').replace(/;$/, ''))).toEqual({
      enabledLanguages: [{ code: 'en', name: 'English' }, { code: 'es', name: 'Español' }]
    })
    expect(header.querySelector('a[href="/page/our-kitchen"]').textContent).toBe('Kitchen')
    const navigationSeed = [...doc(html).scripts].find((script) => script.textContent.startsWith('window.__SITE_NAVIGATION__'))
    expect(JSON.parse(navigationSeed.textContent.replace(/^window\.__SITE_NAVIGATION__ = /, '').replace(/;$/, ''))).toEqual({ ...navigation, language: 'en' })

    answer([english])
    const oneLanguage = await callWorker('/')
    expect(landingNode(oneLanguage).querySelector('header [role="combobox"]')).toBeNull()
    expect(oneLanguage).not.toContain('__LANDING__')
  })

  it('the call carries what the page needs: the API root, the store, the first_load configs, the translations and the phone', async () => {
    workerMockState.firstLoad = { ...firstLoadOf({ experience: 'full_website' }), configs: { format_number_currency: { value: '€' } }, features: {} }
    await callWorker('/', { 'sec-ch-ua-mobile': '?1' })
    await callWorker('/', { 'sec-ch-ua-mobile': '?0', 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' })
    await callWorker('/', { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148' })
    await callWorker('/', { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' })

    expect(ssrState.calls.map((call) => call.mobile)).toEqual([true, false, true, false])
    expect(ssrState.calls[0]).toMatchObject({
      api: { root: 'https://api.synthetic-fixture.invalid/v400/en/synthetic-project', appId: 'synthetic-app' },
      store: 'casa-lupita',
      configs: { format_number_currency: { value: '€' } },
      language: 'en'
    })
    expect(ssrState.calls[0].envelope.values.site.business_slug).toBe('casa-lupita')
  })

  it('Online Ordering Only, /order and any other route: the page as it ships without the feature', async () => {
    ssrState.render = () => { throw new Error('must not be called') }
    workerMockState.firstLoad = firstLoadOf({ experience: undefined })
    const baseline = withoutFirstLoad(await callWorker('/'))
    const baselineOrder = withoutFirstLoad(await callWorker('/order'))
    const baselineStore = withoutFirstLoad(await callWorker('/store/casa-lupita'))

    workerMockState.firstLoad = firstLoadOf({ experience: 'ordering_only' })
    expect(withoutFirstLoad(await callWorker('/'))).toBe(baseline)
    fullWebsite()
    expect(withoutFirstLoad(await callWorker('/order'))).toBe(baselineOrder)
    expect(withoutFirstLoad(await callWorker('/store/casa-lupita'))).toBe(baselineStore)
    expect(ssrState.calls).toHaveLength(0)
  })

  it('a render that throws (or a bundle that is not there): the page ships as without it, JSON-LD included', async () => {
    fullWebsite()
    ssrState.render = () => { throw new Error('boom') }
    const failed = await callWorker('/')
    ssrState.render = null
    const unbuilt = await callWorker('/')

    for (const html of [failed, unbuilt]) {
      expect(landingNode(html)).toBeNull()
      expect(html).not.toMatch(/landing-ssr|__LANDING__/)
      expect(doc(html).getElementById('root')).not.toBeNull()
      expect(jsonLdOf(html)).toHaveLength(2) // the graph and the WebSite
      expect(doc(html).querySelector('noscript')).not.toBeNull()
    }
    expect(withoutFirstLoad(failed)).toBe(withoutFirstLoad(unbuilt))
  })

  it('keeps footer_html in the boot payload and writes the trackers outside the real SSR markup', async () => {
    workerMockState.firstLoad = firstLoadOf({
      experience: 'full_website',
      tracking: { ga4_id: 'G-CODE123' },
      footer_html: '<p id="custom-footer">Custom footer text</p>'
    })
    const document = doc(await callWorker('/'))
    expect(document.getElementById('landing-ssr')).not.toBeNull()
    const payload = [...document.scripts].find(script => script.textContent.startsWith('window.__FIRST_LOAD__ = '))
    expect(JSON.parse(payload.textContent.slice('window.__FIRST_LOAD__ = '.length, -1)).theme.values.site.footer_html)
      .toBe('<p id="custom-footer">Custom footer text</p>')
    expect(document.head.querySelectorAll('script[data-site-tracking="ga4"]')).toHaveLength(1)
    expect(document.querySelector('#landing-ssr script[data-site-tracking]')).toBeNull()
  })

  describe('the three designs of the home page', () => {
    const products = [
      { id: 1, name: 'Birria Tacos', price: 14.99, featured: true, images: 'https://img.test/p1.jpg', slug: 'birria', category_id: 3, description: 'Slow cooked' },
      { id: 2, name: 'Al Pastor', price: 12, featured: false, images: 'https://img.test/p2.jpg', slug: 'pastor', category_id: 3, description: 'With pineapple' },
      { id: 3, name: 'Horchata', price: 4.5, featured: true, images: null, slug: 'horchata', category_id: 4 },
      { id: 7, name: 'Taco Combo', price: 19, images: 'https://img.test/combo.jpg', slug: 'combo', category_id: 6, description: 'Three tacos and a drink' }
    ]
    const seedOf = (html) => {
      const seed = [...doc(html).querySelectorAll('body script')].find((script) => script.textContent.startsWith('window.__LANDING__'))
      return JSON.parse(seed.textContent.replace(/^window\.__LANDING__ = /, '').replace(/;$/, ''))
    }
    const design = (template, themeSite, extra) => { workerMockState.firstLoad = { ...firstLoadOf({ experience: 'full_website', ...themeSite }, { template, ...extra }), configs: {}, features: {} } }
    const franchiseSite = { mode: 'franchise', franchise_id: 7, main_store: 5, business_slug: '' }

    beforeEach(() => stubStoreFetch({ products }))

    it.each([['classic'], ['menu'], ['magazine'], [null]])('%s: the menu is in the markup and in the seed; no section is left loading', async (template) => {
      design(template)
      const html = await callWorker('/')
      const node = landingNode(html)
      const data = seedOf(html)
      const painted = template ?? 'menu'

      expect(node.querySelectorAll('h1')).toHaveLength(1)
      expect(node.querySelectorAll('[aria-busy="true"]')).toHaveLength(0)
      expect(data.menu.map((category) => [category.name, category.count])).toEqual([['Tacos', 2], ['Sides', 1]])
      // only the design that paints the deals reads them
      expect('deals' in data).toBe(painted === 'menu')
      if (painted === 'classic') {
        // the classic design counts the dishes ("See all N dishes") and lists none of them
        expect(node.textContent).toContain('See all 3 dishes')
        expect(data.menu.every((category) => category.dishes.length === 0)).toBe(true)
      }
      if (painted === 'menu') {
        expect(node.querySelector('[role="tablist"]')).not.toBeNull()
        expect(node.textContent).toContain('Al Pastor')
        expect(node.textContent).toContain('Taco Combo')
        // the dishes it lists, with what the rows read and not what they do not
        expect(data.menu[0].dishes[0]).toEqual({ id: 1, name: 'Birria Tacos', description: 'Slow cooked', price: 14.99, image: 'https://img.test/p1.jpg' })
        expect(data.deals).toEqual([{ id: 6, name: 'Meal Deals', count: 1, dishes: [{ id: 7, name: 'Taco Combo', description: 'Three tacos and a drink', price: 19, image: 'https://img.test/combo.jpg' }] }])
      }
      if (painted === 'magazine') {
        expect(node.querySelector('#landing-menu')).not.toBeNull()
        expect(data.menu[0].dishes[0]).toEqual({ id: 1, name: 'Birria Tacos', price: 14.99 })
      }
    })

    it.each([['classic'], ['menu'], ['magazine']])('%s: the JSON-LD has the menu\'s sections and dishes, no cuisines, and prices when the currency is known', async (template) => {
      workerMockState.firstLoad = { ...firstLoadOf({ experience: 'full_website' }, { template }), configs: { format_number_currency: { value: '€' } }, features: {} }
      const [ld] = jsonLdOf(await callWorker('/'))
      expect(ld['@type']).toBe('Restaurant')
      expect(ld).not.toHaveProperty('servesCuisine')
      expect(ld.hasMenu).toMatchObject({ '@type': 'Menu', url: 'http://localhost/order' })
      expect(ld.hasMenu.hasMenuSection.map((section) => [section.name, section.hasMenuItem.map((item) => item.name)])).toEqual([['Tacos', ['Birria Tacos', 'Al Pastor']], ['Sides', ['Horchata']]])
      expect(ld.hasMenu.hasMenuSection[0].hasMenuItem[0]).toEqual({ '@type': 'MenuItem', name: 'Birria Tacos', description: 'Slow cooked', offers: { '@type': 'Offer', price: '14.99', priceCurrency: 'EUR' } })
      // the meal deals are not the menu's sections
      expect(JSON.stringify(ld)).not.toContain('Taco Combo')
    })

    it('the same JSON-LD whatever the design, and without a known currency no price at all', async () => {
      const lds = []
      for (const template of ['classic', 'menu', 'magazine']) {
        design(template)
        lds.push(jsonLdOf(await callWorker('/'))[0])
      }
      expect(lds[1]).toEqual(lds[0])
      expect(lds[2]).toEqual(lds[0])
      expect(JSON.stringify(lds[0])).not.toMatch(/Offer|priceCurrency/)
    })

    it('without the store\'s header, og:image is the photo of its lead dish; with it, the header', async () => {
      stubStoreFetch({ products, business: { ...business, header: null } })
      design('classic')
      // the featured dishes are the flagged ones (Birria Tacos with a photo, Horchata without): the lead dish with a photo
      expect(ogImagesOf(await callWorker('/'))).toEqual(['https://img.test/p1.jpg'])
      const [ld] = jsonLdOf(await callWorker('/'))
      expect(ld.image).toBe('https://img.test/p1.jpg')

      // the Worker's cache holds the headerless store: a fresh one reads it again
      vi.stubGlobal('caches', fakeCaches())
      stubStoreFetch({ products })
      expect(ogImagesOf(await callWorker('/'))).toEqual([business.header])
    })

    it('a store with neither header nor dish photos keeps the ladder it had (the site\'s images, then the generic one)', async () => {
      stubStoreFetch({ products: products.map((product) => ({ ...product, images: null })), business: { ...business, header: null, logo: null } })
      design('magazine', undefined, { site: { logo: 'https://cdn.example.com/site-logo.png' } })
      expect(ogImagesOf(await callWorker('/'))).toEqual([expect.stringContaining('site-logo.png')])
    })

    it.each([['classic'], ['menu'], ['magazine']])('franchise, %s: the main store\'s menu in the seed and in the markup, and on its branch of the JSON-LD', async (template) => {
      stubStoreFetch({ products }, franchiseStores)
      design(template, franchiseSite)
      const html = await callWorker('/')
      const node = landingNode(html)
      expect(node.querySelectorAll('h1')).toHaveLength(1)
      expect(node.querySelectorAll('[aria-busy="true"]')).toHaveLength(0)
      expect(seedOf(html).menu.map((category) => category.name)).toEqual(['Tacos', 'Sides'])
      expect(storeFetch.mock.calls.map(([url]) => String(url)).filter((url) => /\/products\?/.test(url)).every((url) => url.includes('/business/5/'))).toBe(true)

      const [ld] = jsonLdOf(html)
      const branches = ld['@graph'].filter((node) => node['@type'] === 'Restaurant')
      expect(branches.map((node) => [node.name, !!node.hasMenu])).toEqual([['Downtown', false], ['Casa Lupita', true], ['Katy', false]])
      expect(branches[1]).not.toHaveProperty('servesCuisine')
    })

    it('a menu that could not be read: the page still paints (that section loads), and the JSON-LD keeps the link to the menu', async () => {
      stubStoreFetch({ products: new Error('boom') })
      design('menu')
      const html = await callWorker('/')
      expect(landingNode(html)).not.toBeNull()
      expect(seedOf(html).menu).toBeNull()
      expect(jsonLdOf(html)[0].hasMenu).toBe('http://localhost/order')
    })
  })

  describe('franchise', () => {
    const franchiseSite = { mode: 'franchise', franchise_id: 7, main_store: 5, business_slug: '' }
    const seedOf = (html) => {
      const seed = [...doc(html).querySelectorAll('body script')].find((script) => script.textContent.startsWith('window.__LANDING__'))
      return JSON.parse(seed.textContent.replace(/^window\.__LANDING__ = /, '').replace(/;$/, ''))
    }

    beforeEach(() => stubStoreFetch(undefined, franchiseStores))

    it('the main store\'s sections and a card per store in #landing-ssr, with the stores for the client in window.__LANDING__', async () => {
      // the Houston store opens until 21:00 in its zone: at noon there (18:00 UTC) its card says so, whatever the hour of the run
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-11-24T18:00:00Z'))
      onTestFinished(() => vi.useRealTimers())
      fullWebsite(franchiseSite)
      const html = await callWorker('/')
      const node = landingNode(html)

      expect(node).not.toBeNull()
      expect(node.querySelectorAll('h1')).toHaveLength(1)
      expect(node.textContent).toContain('Handmade corn tortillas and slow-cooked birria')
      expect([...node.querySelectorAll('#landing-locations h3')].map((h) => h.textContent)).toEqual(['Downtown', 'Tomball', 'Katy'])
      expect(node.textContent).toContain('1 Main St, Houston, TX')
      // a card's state in its own zone: open until 21:00 in Houston
      expect(node.textContent).toMatch(/Open now.{0,3}until 21:00/)
      expect(html).not.toContain('data-styled')

      const data = seedOf(html)
      expect(Object.keys(data).sort()).toEqual(['business', 'featured', 'featuredAuto', 'franchiseStores', 'menu', 'reviews', 'services'])
      expect(data.business.id).toBe(5)
      expect(data.franchiseStores.map((store) => store.id)).toEqual([2, 5, 9])
      // only the fields the client reads of each store: the list's header stays out; the phone is the Call button's
      data.franchiseStores.forEach((store) => expect(FRANCHISE_STORE_FIELDS).toEqual(expect.arrayContaining(Object.keys(store))))
      expect(data.franchiseStores[0]).toMatchObject({ name: 'Downtown', timezone: 'America/Chicago', open: true, phone: '(713) 555-0100' })
      expect(JSON.stringify(data.franchiseStores)).not.toMatch(/header|img\.test\/header/)
      // never the reviewers' whole user
      expect(html).not.toMatch(/laura@example|Smith|user_id/)
    })

    it('the render is told the visitor\'s zone (request.cf.timezone); an unknown one, or none, is not passed', async () => {
      fullWebsite(franchiseSite)
      await callWorker('/', {}, { timezone: 'Asia/Tokyo' })
      await callWorker('/', {}, { timezone: 'Not/AZone' })
      await callWorker('/')
      expect(ssrState.calls.map((call) => call.visitorZone)).toEqual(['Asia/Tokyo', undefined, undefined])
      expect(ssrState.calls[0].landing.franchiseStores).toHaveLength(3)
    })

    it('a franchise without stores is not painted: the page as it ships without it', async () => {
      stubStoreFetch(undefined, [])
      fullWebsite(franchiseSite)
      const html = await callWorker('/')
      expect(landingNode(html)).toBeNull()
      expect(html).not.toMatch(/landing-ssr|__LANDING__/)
      expect(doc(html).querySelector('noscript')).not.toBeNull()
      expect(ssrState.calls).toHaveLength(0)
    })

    const stores = (count, from = 0) => Array.from({ length: count }, (_, index) => ({ ...franchiseStores[0], id: 100 + from + index, name: `Store ${from + index}` }))

    it('a list the Worker stops reading (its page cap) may be cut: no server paint (the client\'s refresh would change the cards)', async () => {
      fullWebsite(franchiseSite)
      // a 4th page exists, but the Worker reads 3: the list it holds is a cut one
      stubStoreFetch(undefined, (url) => stores(FRANCHISE_PAGE_SIZE, (Number(/page=(\d+)/.exec(url)[1]) - 1) * FRANCHISE_PAGE_SIZE), { total_pages: FRANCHISE_MAX_PAGES + 1 })
      const cut = await callWorker('/')
      expect(landingNode(cut)).toBeNull()
      expect(cut).not.toMatch(/landing-ssr|__LANDING__/)
      expect(ssrState.calls).toHaveLength(0)
    })

    it('more stores than one page (the client\'s 100) but all read: painted, the list whole', async () => {
      fullWebsite(franchiseSite)
      stubStoreFetch(undefined, (url) => (/page=1&/.test(url) ? stores(FRANCHISE_PAGE_SIZE) : stores(5, FRANCHISE_PAGE_SIZE)), { total_pages: 2 })
      const html = await callWorker('/')
      expect(landingNode(html).querySelectorAll('#landing-locations h3')).toHaveLength(FRANCHISE_PAGE_SIZE + 5)
      expect(seedOf(html).franchiseStores).toHaveLength(FRANCHISE_PAGE_SIZE + 5)
    })

    it('one store fewer than the page is the whole list: painted', async () => {
      fullWebsite(franchiseSite)
      stubStoreFetch(undefined, stores(FRANCHISE_PAGE_SIZE - 1))
      expect(landingNode(await callWorker('/')).querySelectorAll('#landing-locations h3')).toHaveLength(FRANCHISE_PAGE_SIZE - 1)
    })

    it('the seed keeps only objects and each id once, the first one winning, as the client\'s read leaves them', async () => {
      stubStoreFetch(undefined, [franchiseStores[0], null, 'x', { ...franchiseStores[0], name: 'Repeated' }, franchiseStores[1]])
      fullWebsite(franchiseSite)
      const html = await callWorker('/')
      expect(seedOf(html).franchiseStores.map((store) => [store.id, store.name])).toEqual([[2, 'Downtown'], [5, 'Tomball']])
      expect([...landingNode(html).querySelectorAll('#landing-locations h3')].map((h) => h.textContent)).toEqual(['Downtown', 'Tomball'])
    })

    it('a main store that could not be read leaves its sections to load, and the locations are still painted', async () => {
      stubStoreFetch({ business: new Error('not found') }, franchiseStores)
      fullWebsite(franchiseSite)
      const html = await callWorker('/')
      expect(landingNode(html).querySelectorAll('#landing-locations h3')).toHaveLength(3)
      expect(seedOf(html)).toMatchObject({ business: null, featured: null, franchiseStores: expect.any(Array) })
    })

    it('a render that throws: the page ships as without it, JSON-LD included', async () => {
      fullWebsite(franchiseSite)
      ssrState.render = () => { throw new Error('boom') }
      const html = await callWorker('/')
      expect(landingNode(html)).toBeNull()
      expect(html).not.toMatch(/landing-ssr|__LANDING__/)
      expect(jsonLdOf(html)).toHaveLength(2) // the graph and the WebSite
      expect(doc(html).getElementById('root')).not.toBeNull()
    })
  })

  it('a store that could not be read paints no landing', async () => {
    fullWebsite()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down') }))
    expect(landingNode(await callWorker('/'))).toBeNull()
  })
})
