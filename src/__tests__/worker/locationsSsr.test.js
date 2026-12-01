import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { locationsRoute } from '../../pages/Locations/locationsRoutes.js'
import { landingSsrGuard } from '../../../worker/landingSsr.js'
import { franchiseRef, locationsFranchise, locationsSite } from '../../../worker/locationsSsr.js'

// The Worker's initial HTML for `/locations` and `/locations/<slug>` of a franchise's site : the list or the store's page painted,
// title, description, canonical, JSON-LD, without JavaScript. first_load and the SEO API are mocked as in the other Worker suites; the stores and the
// navigation go through a stubbed fetch, and the real locationsSsr / siteNavigation / seo modules answer. The server render is the REAL one
// (src/pages/Locations/ssr.jsx), standing in for the bundle `pnpm build` makes.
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

const workerMockState = vi.hoisted(() => ({ firstLoad: null, liveFirstLoad: undefined, seoData: null }))
const ssrState = vi.hoisted(() => ({ calls: [], fail: false }))
vi.mock('../../../worker/landingSsrBundle.js', () => ({
  loadLandingSsr: async () => {
    const { renderLocations } = await import('../../pages/Locations/ssr.jsx')
    return {
      renderLocations: (args) => {
        ssrState.calls.push(args)
        if (ssrState.fail) throw new Error('render failed')
        return renderLocations(args)
      }
    }
  }
}))

vi.mock('../../../worker/seo.js', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    fetchFirstLoad: vi.fn(async (_config, _env, _ctx, _origin, _url, options) =>
      options?.fresh && workerMockState.liveFirstLoad !== undefined ? workerMockState.liveFirstLoad : workerMockState.firstLoad),
    fetchSeo: vi.fn(async () => workerMockState.seoData),
    fetchBootI18n: vi.fn(async () => ({ translations: { result: { HOME: 'Inicio' } } })),
    fetchSitemap: vi.fn(async () => null),
    fetchBusinessShareImages: vi.fn(async () => null)
  }
})

const SHELL_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="description" content="Shell description" />
    <title>My Site</title>
  </head>
  <body>
    <noscript>You need to enable JavaScript to run this app.</noscript>
    <div id="root"></div>
    <script type="module" src="/src/index.js"></script>
  </body>
</html>`

class FakeHTMLRewriter {
  constructor () { this.handlers = [] }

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

const allDay = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const STORES = [
  {
    id: 1,
    name: 'Warren – Hoover Rd',
    slug: 'warren',
    address: '1 Hoover Rd, Warren',
    phone: '(555) 010-0001',
    location: { lat: 42.5, lng: -83 },
    timezone: 'America/Detroit',
    schedule: allDay,
    open: true,
    online_ordering: true,
    logo: 'https://assets.example/warren.png',
    city: { id: 1, name: 'Warren' }
  },
  {
    id: 2,
    name: 'Troy',
    slug: 'troy',
    address: '2 Big Beaver, Troy',
    phone: '555 010 0002',
    location: { lat: 42.6, lng: -83.1 },
    timezone: 'America/Detroit',
    schedule: allDay,
    open: true,
    online_ordering: false,
    logo: null
  }
]
const NAVIGATION = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [], faq: [] }

const cacheState = { store: new Map() }
const fakeCaches = () => ({
  default: {
    match: async (request) => cacheState.store.get(request.url)?.clone(),
    put: async (request, response) => { cacheState.store.set(request.url, response) }
  }
})

let apiFetch
// `storesAnswer`: [status, body] of GET franchises/7/businesses; the navigation answers on its own, and the list of franchises (the id behind a slug)
const stubApi = (storesAnswer = [200, { error: false, result: STORES, pagination: { total_pages: 1 } }], navigation = [200, { error: false, result: NAVIGATION }]) => {
  apiFetch = vi.fn(async (url) => {
    // the site has no page of Pages with the slug `locations` (a 404): `/locations` is the list of stores
    const [status, body] = String(url).includes('/site_content/pages/')
      ? [404, { error: true, result: ['page.not_found'] }]
      : /\/franchises\?/.test(String(url))
        ? [200, { error: false, result: [{ id: 7, slug: 'burgers' }, { id: 9, slug: 'tacos' }] }]
        : String(url).includes('/franchises/') ? storesAnswer : navigation
    if (status === 'throw') throw new Error('offline')
    return new Response(JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', apiFetch)
}
const storeCalls = () => apiFetch.mock.calls.filter(([url]) => String(url).includes('/franchises/'))
const idCalls = () => apiFetch.mock.calls.filter(([url]) => /\/franchises\?/.test(String(url)))

const envelope = (site) => ({
  version: 2,
  complete: false,
  product_type: 'marketplace_website',
  schema_version: '26.0',
  preset: null,
  site_theme_id: 41,
  updated_at: '2026-10-09 10:00:00',
  values: { site: { name: 'Luna', mode: 'franchise', experience: 'full_website', franchise_id: 7, ...site } }
})
const firstLoadOf = (site = {}, extra = {}) => ({ site: { name: 'Synthetic Tenant', code: 'synthetic-app' }, theme: envelope(site), ...extra })

const requestPage = async (pathname = '/locations', cf) => {
  vi.resetModules()
  const { default: worker } = await import('../../../worker/index.js')
  const request = new Request(`http://localhost${pathname}`, { headers: { accept: 'text/html' } })
  if (cf) Object.defineProperty(request, 'cf', { value: cf })
  const pending = []
  const response = await worker.fetch(request, buildEnv(), { waitUntil: (promise) => pending.push(promise) })
  const html = await response.text()
  await Promise.all(pending)
  return { html, response }
}
const callWorker = async (pathname) => (await requestPage(pathname)).html

const doc = (html) => new JSDOM(html).window.document
const meta = (html, selector) => [...doc(html).querySelectorAll(selector)].map((node) => node.getAttribute('content'))
const jsonLdOf = (html) => [...doc(html).querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent))
const titleOf = (html) => doc(html).querySelector('title').textContent
const painted = (html) => doc(html).getElementById('landing-ssr')
const canonicalOf = (html) => [...doc(html).querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute('href'))

// the first test imports the whole worker cold: under CI's load that alone passed 5 s
describe('worker: /locations of a franchise', { timeout: 30000 }, () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    stubApi()
    workerMockState.seoData = { metas: [{ name: 'description', content: 'The site description' }] }
    workerMockState.firstLoad = firstLoadOf()
    workerMockState.liveFirstLoad = undefined
    ssrState.calls = []
    ssrState.fail = false
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    delete globalThis.__testAssetHtml
  })

  it('the list is in the HTML before #root: every store with its name, address, phone and a link to its page', async () => {
    const html = await callWorker('/locations')
    const d = doc(html)
    const section = painted(html)
    expect(section.compareDocumentPosition(d.getElementById('root')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(section.querySelector('h1').textContent).toBe('Our locations')
    const links = [...section.querySelectorAll('[data-store-card] .name a')].map((a) => [a.textContent, a.getAttribute('href')])
    expect(links).toEqual([['Troy', '/locations/troy'], ['Warren – Hoover Rd', '/locations/warren']])
    expect(section.textContent).toContain('1 Hoover Rd, Warren')
    expect(section.querySelector('a[href="tel:5550100001"]')).not.toBeNull()
    // the shell's notice would show above a page that works without JavaScript
    expect(d.querySelector('body > noscript')).toBeNull()
    // the home page's chrome of a full website, drawn with the site's navigation
    expect(section.querySelector('[data-landing-chrome="header"]')).not.toBeNull()
    expect(section.querySelector('a[href="/page/our-kitchen"]')).not.toBeNull()
  })

  it('a phone-only store has "Call" and no way to order', async () => {
    const section = painted(await callWorker('/locations'))
    const [troy, warren] = ['troy', 'warren'].map((slug) => section.querySelector(`[data-store-card] a[href="/locations/${slug}"]`).closest('[data-store-card]'))
    expect(troy.textContent).toContain('Phone orders only')
    expect(troy.querySelector('[data-doc-control="store-selector-call"]')).not.toBeNull()
    expect(troy.querySelector('[data-doc-control="store-selector-order"]')).toBeNull()
    expect(warren.querySelector('[data-doc-control="store-selector-order"]').textContent).toBe('Order here')
  })

  it('title, description, canonical and og:url are the page\'s', async () => {
    const html = await callWorker('/locations')
    expect(titleOf(html)).toBe('Locations · Luna')
    expect(meta(html, 'meta[name="description"]')).toEqual(['Addresses, hours and phone numbers for every Luna location.'])
    expect(meta(html, 'meta[property="og:description"]')).toEqual(['Addresses, hours and phone numbers for every Luna location.'])
    expect(meta(html, 'meta[property="og:title"]')).toEqual(['Locations · Luna'])
    expect(meta(html, 'meta[property="og:url"]')).toEqual(['http://localhost/locations'])
    expect(canonicalOf(html)).toEqual(['http://localhost/locations'])
  })

  it('the canonical is Helmet\'s to replace: it carries the attribute react-helmet manages, so the client never leaves two', async () => {
    for (const path of ['/locations', '/locations/warren']) {
      const links = [...doc(await callWorker(path)).querySelectorAll('link[rel="canonical"]')]
      expect(links.map((link) => link.getAttribute('data-react-helmet'))).toEqual(['true'])
    }
  })

  it('JSON-LD: an ItemList of Restaurants with the url of each page, valid schema.org without empty fields', async () => {
    const html = await callWorker('/locations')
    const [list, ...others] = jsonLdOf(html)
    expect(others).toEqual([])
    expect(list).toMatchObject({ '@context': 'https://schema.org', '@type': 'ItemList' })
    const [first, second] = list.itemListElement
    expect([first.position, second.position]).toEqual([1, 2])
    const warren = list.itemListElement.map(({ item }) => item).find((item) => item.name === 'Warren – Hoover Rd')
    expect(warren).toMatchObject({
      '@type': 'Restaurant',
      url: 'http://localhost/locations/warren',
      telephone: '(555) 010-0001',
      image: 'https://assets.example/warren.png',
      address: { '@type': 'PostalAddress', streetAddress: '1 Hoover Rd, Warren', addressLocality: 'Warren' },
      geo: { '@type': 'GeoCoordinates', latitude: 42.5, longitude: -83 }
    })
    expect(warren.openingHoursSpecification[0]).toMatchObject({ '@type': 'OpeningHoursSpecification', opens: '00:00', closes: '23:59' })
    const troy = list.itemListElement.map(({ item }) => item).find((item) => item.name === 'Troy')
    // a store without a logo has no image field, not an empty one
    expect(troy).not.toHaveProperty('image')
    expect(JSON.stringify(list)).not.toMatch(/null|:""|:\[\]/)
  })

  it('a store\'s page: its name, address, hours, map, ways to order, directions and the link to all of them', async () => {
    const html = await callWorker('/locations/warren')
    const section = painted(html)
    expect(section.querySelector('h1').textContent).toBe('Warren – Hoover Rd')
    expect(section.textContent).toContain('1 Hoover Rd, Warren')
    expect(section.querySelector('a[href="tel:5550100001"]')).not.toBeNull()
    expect(section.textContent).toContain('every day')
    expect(section.querySelector('[data-doc-control="location-order"]').textContent).toBe('Order here')
    expect(section.querySelector('[data-doc-control="location-directions"]').getAttribute('href')).toBe('https://www.google.com/maps/dir/?api=1&destination=42.5%2C-83')
    expect(section.querySelector('a[href="/locations"]')).not.toBeNull()
    expect(titleOf(html)).toBe('Warren – Hoover Rd · Luna')
    expect(meta(html, 'meta[name="description"]')).toEqual(['Warren – Hoover Rd. Address: 1 Hoover Rd, Warren. Phone: (555) 010-0001.'])
    expect(meta(html, 'meta[property="og:url"]')).toEqual(['http://localhost/locations/warren'])
    expect(canonicalOf(html)).toEqual(['http://localhost/locations/warren'])
  })

  it('JSON-LD of a store: its Restaurant and the BreadcrumbList Home, Locations, the store', async () => {
    const [restaurant, breadcrumb] = jsonLdOf(await callWorker('/locations/warren'))
    expect(restaurant).toMatchObject({ '@context': 'https://schema.org', '@type': 'Restaurant', name: 'Warren – Hoover Rd', url: 'http://localhost/locations/warren' })
    expect(breadcrumb).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'http://localhost/' },
        { '@type': 'ListItem', position: 2, name: 'Locations', item: 'http://localhost/locations' },
        { '@type': 'ListItem', position: 3, name: 'Warren – Hoover Rd', item: 'http://localhost/locations/warren' }
      ]
    })
  })

  it('a phone-only store has its page too: "Call", "Phone orders only" and no way to order', async () => {
    const html = await callWorker('/locations/troy')
    const section = painted(html)
    expect(section.querySelector('h1').textContent).toBe('Troy')
    expect(section.textContent).toContain('Phone orders only')
    expect(section.querySelector('[data-doc-control="location-call"]')).not.toBeNull()
    expect(section.querySelector('[data-doc-control="location-order"]')).toBeNull()
    expect(jsonLdOf(html)[0]).toMatchObject({ '@type': 'Restaurant', name: 'Troy' })
  })

  it('seeds the client with the stores and the navigation it was painted with, and the guard knows the page\'s path', async () => {
    const html = await callWorker('/locations/warren')
    expect(html).toContain(`window.__LOCATIONS__ = ${JSON.stringify({ stores: STORES }).replace(/</g, '\\u003c')}`)
    expect(html).toContain(`window.__SITE_NAVIGATION__ = ${JSON.stringify({ ...NAVIGATION, language: 'en' })}`)
    expect(html).toContain(landingSsrGuard('/locations/warren'))
    expect(ssrState.calls[0]).toMatchObject({ slug: 'warren', hostname: 'localhost' })
  })

  it('the render gets the visitor\'s zone (Cloudflare\'s), as the landing\'s does, and none when it is missing or not a zone', async () => {
    await requestPage('/locations', { timezone: 'Europe/Paris' })
    await requestPage('/locations', { timezone: 'Not/AZone' })
    await requestPage('/locations')
    expect(ssrState.calls.map((call) => call.visitorZone)).toEqual(['Europe/Paris', undefined, undefined])
  })

  it('a store\'s coordinates as text are numbers in the JSON-LD, and no point at all (none, 0,0) is no geo', async () => {
    const result = [
      { ...STORES[0], location: { lat: '42.5', lng: '-83' } },
      { ...STORES[1], location: { lat: '0', lng: '0' } },
      { ...STORES[1], id: 3, name: 'Novi', slug: 'novi', location: { lat: null, lng: '' } }
    ]
    stubApi([200, { error: false, result, pagination: { total_pages: 1 } }])
    const [list] = jsonLdOf(await callWorker('/locations'))
    const byName = Object.fromEntries(list.itemListElement.map(({ item }) => [item.name, item]))
    expect(byName['Warren – Hoover Rd'].geo).toEqual({ '@type': 'GeoCoordinates', latitude: 42.5, longitude: -83 })
    expect(byName.Troy).not.toHaveProperty('geo')
    expect(byName.Novi).not.toHaveProperty('geo')
  })

  it('what a store says cannot close the script, break out of an attribute or add markup: HTML, JSON-LD and the seed', async () => {
    const name = '</script><img src=x onerror=alert(1)>'
    const address = '1 "Main" St, <b>Warren</b>'
    stubApi([200, { error: false, result: [{ ...STORES[0], name, address }], pagination: { total_pages: 1 } }])
    for (const path of ['/locations', '/locations/warren']) {
      const html = await callWorker(path)
      const d = doc(html)
      // nothing was injected as an element, and the text is there as text
      expect(d.querySelector('img[src="x"]')).toBeNull()
      expect(d.querySelector('[onerror]')).toBeNull()
      expect(painted(html).textContent).toContain(name)
      expect(painted(html).textContent).toContain(address)
      expect(d.querySelectorAll('b')).toHaveLength(0)
      // the JSON-LD and the seed are data: they parse back whole, and a store's text never closes their script
      const ld = JSON.stringify(jsonLdOf(html))
      expect(ld).toContain('onerror=alert(1)')
      const seed = [...d.querySelectorAll('script')].find((script) => script.textContent.includes('window.__LOCATIONS__'))
      expect(seed.textContent).toContain('\\u003c/script>\\u003cimg')
      expect(JSON.parse(seed.textContent.replace(/^window\.__LOCATIONS__ = /, '').replace(/;$/, '')).stores[0]).toMatchObject({ name, address })
      expect(titleOf(html)).toBe(path === '/locations' ? 'Locations · Luna' : `${name} · Luna`)
      expect(d.querySelectorAll('title')).toHaveLength(1)
    }
  })

  it('reads the stores of the franchise with the fields the client reads', async () => {
    await callWorker('/locations')
    const [url] = storeCalls()[0]
    expect(url).toContain('/franchises/7/businesses?params=id,name,slug,address,location,schedule,timezone,logo,open,today,phone,online_ordering,city&page=1&page_size=100')
  })

  it('a site that is not a Full Website paints the content alone: the app\'s own layout brings the header and the footer', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'ordering_only' })
    const html = await callWorker('/locations')
    expect(painted(html).querySelectorAll('[data-store-card]')).toHaveLength(2)
    expect(painted(html).querySelector('[data-landing-chrome]')).toBeNull()
    expect(html).not.toContain('window.__SITE_NAVIGATION__')
    expect(apiFetch.mock.calls.some(([url]) => String(url).includes('/site_content/navigation'))).toBe(false)
  })

  it('the stores are cached for a short time: the next request does not ask the API again', async () => {
    await callWorker('/locations')
    await callWorker('/locations/troy')
    expect(storeCalls()).toHaveLength(1)
    expect([...cacheState.store.keys()].some((key) => key.includes('franchise-locations'))).toBe(true)
  })

  it('the render fails: the head is still right and the page goes out without the server markup', async () => {
    ssrState.fail = true
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = await callWorker('/locations/warren')
    expect(painted(html)).toBeNull()
    expect(doc(html).getElementById('root')).not.toBeNull()
    expect(titleOf(html)).toBe('Warren – Hoover Rd · Luna')
    expect(jsonLdOf(html)).toHaveLength(2)
    expect(html).not.toContain('window.__LOCATIONS__')
  })

  it('a store the COMPLETE list does not have is a 404 with the shell (the client paints its "not found"): no page, no head of its own, never cached', async () => {
    const { html, response } = await requestPage('/locations/nowhere')
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toContain('no-store')
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect(titleOf(html)).not.toMatch(/Locations|nowhere/)
    expect(doc(html).getElementById('root')).not.toBeNull()
    // the list itself and a store it has are still 200
    expect((await requestPage('/locations')).response.status).toBe(200)
    expect((await requestPage('/locations/troy')).response.status).toBe(200)
  })

  it('a list that is cut or failed never says a store does not exist: 200 with the shell', async () => {
    const page = (n) => ({ error: false, result: Array.from({ length: 100 }, (_, i) => ({ ...STORES[0], id: n * 1000 + i, slug: `s${n * 1000 + i}` })), pagination: { total_pages: 11 } })
    apiFetch = vi.fn(async (url) => (String(url).includes('/franchises/')
      ? new Response(JSON.stringify(page(Number(new URL(url).searchParams.get('page')))))
      : new Response(JSON.stringify({ error: false, result: NAVIGATION }))))
    vi.stubGlobal('fetch', apiFetch)
    expect((await requestPage('/locations/nowhere')).response.status).toBe(200)
    stubApi([500, { error: true, result: [] }])
    cacheState.store = new Map()
    expect((await requestPage('/locations/nowhere')).response.status).toBe(200)
    stubApi(['throw'])
    expect((await requestPage('/locations/nowhere')).response.status).toBe(200)
  })

  it.each([
    ['a franchise without stores', '/locations', [200, { error: false, result: [], pagination: { total_pages: 1 } }]],
    ['a failed read (500)', '/locations', [500, { error: true, result: [] }]],
    ['a network failure', '/locations/warren', ['throw']],
    ['an error body with a 200', '/locations', [200, { error: true, result: ['x'] }]]
  ])('%s: the shell as it is (the client paints it), nothing cached when it failed', async (_, path, answer) => {
    if (answer) stubApi(answer)
    const html = await callWorker(path)
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect(titleOf(html)).not.toMatch(/Locations · Luna|· Luna/)
    expect(doc(html).getElementById('root')).not.toBeNull()
    if (answer && answer[0] !== 200) expect([...cacheState.store.keys()].some((key) => key.includes('franchise-locations'))).toBe(false)
  })

  it('a franchise that answers with no stores is not cached: the next request asks again', async () => {
    stubApi([200, { error: false, result: [], pagination: { total_pages: 1 } }])
    await callWorker('/locations')
    await callWorker('/locations')
    expect(storeCalls()).toHaveLength(2)
    expect([...cacheState.store.keys()].some((key) => key.includes('franchise-locations'))).toBe(false)
  })

  it('more than 300 stores are read page by page until the list is complete, and a store of the last page is painted', async () => {
    const page = (id) => ({ error: false, result: Array.from({ length: 100 }, (_, i) => ({ ...STORES[0], id: id * 1000 + i, slug: `s${id * 1000 + i}`, name: `Store ${id * 1000 + i}` })), pagination: { total_pages: 5 } })
    apiFetch = vi.fn(async (url) => (String(url).includes('/franchises/')
      ? new Response(JSON.stringify(page(Number(new URL(url).searchParams.get('page')))))
      : new Response(JSON.stringify({ error: false, result: NAVIGATION }))))
    vi.stubGlobal('fetch', apiFetch)
    expect(painted(await callWorker('/locations/s5099'))).not.toBeNull()
    expect(storeCalls().map(([url]) => new URL(url).searchParams.get('page')).sort()).toEqual(['1', '2', '3', '4', '5'])
  })

  it('a list cut at the Worker\'s page limit (1000 stores) is not painted (it would change after the swap), and a store of the first pages is', async () => {
    const page = (id) => ({ error: false, result: Array.from({ length: 100 }, (_, i) => ({ ...STORES[0], id: id * 1000 + i, slug: `s${id * 1000 + i}`, name: `Store ${id * 1000 + i}` })), pagination: { total_pages: 11 } })
    apiFetch = vi.fn(async (url) => (String(url).includes('/franchises/')
      ? new Response(JSON.stringify(page(Number(new URL(url).searchParams.get('page')))))
      : new Response(JSON.stringify({ error: false, result: NAVIGATION }))))
    vi.stubGlobal('fetch', apiFetch)
    expect(painted(await callWorker('/locations'))).toBeNull()
    expect(painted(await callWorker('/locations/s1000'))).not.toBeNull()
    expect(storeCalls().length).toBeGreaterThan(0)
  })

  it.each([
    ['a marketplace', { mode: 'marketplace' }],
    ['a single store', { mode: 'single_store', business_slug: 'casa' }],
    ['a tracking-only site', { tracking_only: true }]
  ])('%s: no change, no store read', async (_, site) => {
    workerMockState.firstLoad = firstLoadOf(site)
    const html = await callWorker('/locations')
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect(storeCalls()).toHaveLength(0)
  })

  it.each([true, false])('a private store gets no page, and a warm page is not served when the live privacy check fails (private: %s)', async (isPrivate) => {
    expect(painted(await callWorker('/locations'))).not.toBeNull()
    workerMockState.liveFirstLoad = isPrivate ? firstLoadOf({}, { store_private: true }) : null
    const { html, response } = await requestPage('/locations')
    expect(html).not.toMatch(/landing-ssr|__LOCATIONS__|Warren|Synthetic Tenant|The site description/)
    expect(response.headers.get('cache-control')).toContain('no-store')
  })

  it('any other route keeps its head: no read of the stores', async () => {
    // (`/` of a Full Website paints the landing, which reads the stores on its own)
    for (const path of ['/order', '/location', '/locations/a/b', '/page/locations']) {
      const html = await callWorker(path)
      expect(painted(html)).toBeNull()
    }
    expect(storeCalls()).toHaveLength(0)
  })

  it('a cached first_load of another franchise is never published for the live one: the stores read for it are not painted', async () => {
    workerMockState.firstLoad = firstLoadOf({ franchise_id: 7 })
    workerMockState.liveFirstLoad = firstLoadOf({ franchise_id: 9 })
    const { html } = await requestPage('/locations')
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect(html).not.toContain('__LOCATIONS__')
    // the same franchise on both sides (a text id too) is painted
    workerMockState.liveFirstLoad = firstLoadOf({ franchise_id: '7' })
    expect(painted(await callWorker('/locations'))).not.toBeNull()
  })

  it('a franchise that has only its slug: the Worker finds the id (the project\'s list of franchises, cached) and paints', async () => {
    workerMockState.firstLoad = firstLoadOf({ franchise_id: undefined, franchise_slug: 'burgers' })
    expect(painted(await callWorker('/locations'))).not.toBeNull()
    expect(painted(await callWorker('/locations/troy'))).not.toBeNull()
    expect(idCalls()).toHaveLength(1)
    expect(decodeURIComponent(new URL(idCalls()[0][0]).searchParams.get('where'))).toBe('[{"attribute":"slug","value":"burgers"}]')
    expect(storeCalls()[0][0]).toContain('/franchises/7/businesses')
    // the cached first_load says one franchise, the live one another by its slug: not painted
    workerMockState.liveFirstLoad = firstLoadOf({ franchise_id: undefined, franchise_slug: 'tacos' })
    expect(painted(await callWorker('/locations'))).toBeNull()
  })

  it('a slug the project does not know is not painted and not cached: the client says it', async () => {
    workerMockState.firstLoad = firstLoadOf({ franchise_id: undefined, franchise_slug: 'nowhere' })
    const { html, response } = await requestPage('/locations/troy')
    expect(response.status).toBe(200)
    expect(painted(html)).toBeNull()
    expect(storeCalls()).toHaveLength(0)
    expect([...cacheState.store.keys()].some((key) => key.includes('franchise-id'))).toBe(false)
  })

  it('`locations` is a franchise\'s route, never a store\'s slug: its SEO is the site\'s, not a store\'s; any other site keeps reading the store', async () => {
    const { mapSeoEndpoint } = await import('../../../worker/seo.js')
    expect(['/locations', '/locations/warren', '/locations/'].map((path) => mapSeoEndpoint(path, new URLSearchParams(), { franchise: true }))).toEqual(['/seo/general', '/seo/general', '/seo/general'])
    // the long form of a store with that slug, and every other store, are as ever
    expect(['/store/locations', '/store/locations/pizzas', '/warren'].map((path) => mapSeoEndpoint(path, new URLSearchParams(), { franchise: true }))).toEqual(['/seo/business/locations', '/seo/business/locations/category/pizzas', '/seo/business/warren'])
    expect(['/locations', '/locations/warren'].map((path) => mapSeoEndpoint(path, new URLSearchParams()))).toEqual(['/seo/business/locations', '/seo/business/locations/category/warren'])

    // the Worker asks the SEO API for the site's, and for the share image of no store
    await callWorker('/locations/warren')
    let seo = await import('../../../worker/seo.js')
    expect(seo.fetchSeo.mock.calls.at(-1)[1]).toBe('/seo/general')
    expect(seo.fetchBusinessShareImages.mock.calls.at(-1)[1]).toBeNull()
    workerMockState.firstLoad = firstLoadOf({ mode: 'marketplace' })
    await callWorker('/locations')
    seo = await import('../../../worker/seo.js')
    expect(seo.fetchSeo.mock.calls.at(-1)[1]).toBe('/seo/business/locations')
  })

  it('a store without an address has no Restaurant on its page (the breadcrumb stays), and in the list it is a ListItem with its url and name', async () => {
    stubApi([200, { error: false, result: [STORES[0], { ...STORES[1], address: '' }], pagination: { total_pages: 1 } }])
    const page = jsonLdOf(await callWorker('/locations/troy'))
    expect(page).toHaveLength(1)
    expect(page[0]).toMatchObject({ '@type': 'BreadcrumbList' })
    const [list] = jsonLdOf(await callWorker('/locations'))
    expect(list.itemListElement).toEqual([
      expect.objectContaining({ '@type': 'ListItem', position: 1, item: expect.objectContaining({ '@type': 'Restaurant', name: 'Warren – Hoover Rd' }) }),
      { '@type': 'ListItem', position: 2, url: 'http://localhost/locations/troy', name: 'Troy' }
    ])
  })

  it('the routes: /locations, /locations/<slug> (decoded, trailing slash allowed), nothing else', () => {
    expect(['/locations', '/locations/', '/locations/warren', '/locations/a%20b/', '/locations/%E0%A4%A'].map(locationsRoute)).toEqual([
      { slug: null }, { slug: null }, { slug: 'warren' }, { slug: 'a b' }, null
    ])
    expect(['/location', '/locations/a/b', '/x/locations'].map(locationsRoute)).toEqual([null, null, null])
  })

  it('which sites it paints: a franchise with an integer id (as a number or text) or only its slug, as the client reads them', () => {
    const site = (values) => envelope(values)
    const sites = [site({}), site({ franchise_id: '12' }), site({ franchise_id: 'burgers' }), site({ franchise_id: undefined, franchise_slug: '15' }), site({ franchise_id: undefined, franchise_slug: ' tacos ' }), site({ mode: 'marketplace' }), site({ tracking_only: true }), site({ franchise_id: undefined })]
    expect(sites.map(locationsFranchise)).toEqual(['7', '12', null, '15', null, null, null, null])
    expect(sites.map(franchiseRef)).toEqual([{ id: '7' }, { id: '12' }, { slug: 'burgers' }, { id: '15' }, { slug: 'tacos' }, null, null, null])
    expect(sites.map(locationsSite)).toEqual([true, true, true, true, true, false, false, false])
  })
})
