import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { landingSsrGuard } from '../../../worker/landingSsr.js'

// The Worker's initial HTML for `/tags/<slug>` of a Full Website: the category's page painted, title, description,
// canonical, JSON-LD and a real 404 for a category the menu lacks, without JavaScript. first_load and the SEO API are mocked as in the
// other Worker suites; the store, its menu and the navigation go through a stubbed fetch, and the real tagsSsr / landingData / siteNavigation /
// seo modules answer. The server render is the REAL one (src/pages/Landing/ssr/render.jsx), standing in for the bundle `pnpm build` makes.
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

const workerMockState = vi.hoisted(() => ({ firstLoad: null, liveFirstLoad: undefined, seoData: null, seoPaths: [] }))
const ssrState = vi.hoisted(() => ({ calls: [], fail: false }))
vi.mock('../../../worker/landingSsrBundle.js', () => ({
  loadLandingSsr: async () => {
    const { renderTagPage } = await import('../../pages/Landing/ssr/render.jsx')
    return {
      renderTagPage: (args) => {
        ssrState.calls.push(args)
        if (ssrState.fail) throw new Error('render failed')
        return renderTagPage(args)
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
    fetchSeo: vi.fn(async (_config, path) => { workerMockState.seoPaths.push(path); return workerMockState.seoData }),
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
const BUSINESS = { id: 5, name: 'Demo Kitchen', slug: 'demo-kitchen', address: '100 Example St, Brooklyn', locality: 'Brooklyn', phone: '555 010 0005', timezone: 'America/New_York', schedule: allDay, open: true, logo: 'https://img.test/logo.png', header: 'https://img.test/header.jpg' }
const CATEGORIES = [
  { id: 3, name: 'RAMEN 拉麵', rank: 1, enabled: true },
  { id: 4, name: 'Sides', rank: 2, enabled: true },
  { id: 6, name: 'Drinks', rank: 3, enabled: true },
  { id: 7, name: 'Empty', rank: 4, enabled: true }
]
const PRODUCTS = [
  { id: 1, name: 'Tonkotsu', description: 'Pork broth', price: 15.5, images: 'https://img.test/tonkotsu.jpg', slug: 'tonkotsu', category_id: 3 },
  { id: 2, name: 'Shoyu <b>', description: null, price: 14, images: null, slug: 'shoyu', category_id: 3 },
  { id: 3, name: 'Gyoza', price: 7, images: 'https://img.test/gyoza.jpg', slug: 'gyoza', category_id: 4 },
  { id: 4, name: 'Tea', price: 3, images: null, slug: 'tea', category_id: 6 }
]
const NAVIGATION = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [], faq: [] }
const FRANCHISE_STORES = [
  { id: 4, name: 'Other', slug: 'other', address: '9 Other St' },
  { id: 5, name: 'Demo Kitchen', slug: 'demo-kitchen', address: '100 Example St, Brooklyn' }
]

const cacheState = { store: new Map() }
const fakeCaches = () => ({
  default: {
    match: async (request) => cacheState.store.get(request.url)?.clone(),
    put: async (request, response) => { cacheState.store.set(request.url, response) }
  }
})

let apiFetch
const json = (result, status = 200) => new Response(JSON.stringify(status === 200 ? { error: false, result, pagination: { total_pages: 1 } } : { error: true, result: [] }), { status })
// `fail`: the reads of the store's products answer this status
const stubApi = ({ products = PRODUCTS, fail = 200 } = {}) => {
  apiFetch = vi.fn(async (url) => {
    const path = String(url).split('?')[0]
    if (path.endsWith('/site_content/navigation')) return json(NAVIGATION)
    if (path.includes('/franchises/')) return json(FRANCHISE_STORES)
    if (path.endsWith('/products')) return json(products, fail)
    if (path.endsWith('/categories')) return json(CATEGORIES)
    if (path.endsWith('/menus')) return json([{ id: 1, delivery: true, pickup: true, eatin: false, enabled: true }])
    if (path.endsWith('/reviews')) return json([])
    if (path.includes('/business/')) return json(BUSINESS)
    throw new Error(`unexpected ${path}`)
  })
  vi.stubGlobal('fetch', apiFetch)
}
const menuReads = () => apiFetch.mock.calls.filter(([url]) => String(url).split('?')[0].endsWith('/products'))

const envelope = (site) => ({
  version: 2,
  complete: false,
  product_type: 'marketplace_website',
  schema_version: '26.0',
  preset: null,
  site_theme_id: 41,
  updated_at: '2026-10-09 10:00:00',
  values: { site: { name: 'Demo Kitchen', mode: 'single_store', experience: 'full_website', business_slug: 'demo-kitchen', ...site } }
})
const firstLoadOf = (site = {}, extra = {}) => ({ site: { name: 'Synthetic Tenant', code: 'synthetic-app', business: { slug: 'demo-kitchen' } }, theme: envelope(site), configs: { format_number_currency: { value: 'USD' } }, ...extra })

const requestPage = async (pathname) => {
  vi.resetModules()
  const { default: worker } = await import('../../../worker/index.js')
  const pending = []
  const response = await worker.fetch(new Request(`http://localhost${pathname}`, { headers: { accept: 'text/html' } }), buildEnv(), { waitUntil: (promise) => pending.push(promise) })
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
describe('worker: /tags/<slug> of a Full Website', { timeout: 30000 }, () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    stubApi()
    workerMockState.seoData = { metas: [{ name: 'description', content: 'The site description' }, { property: 'og:image', content: 'https://site.example/share.png' }] }
    workerMockState.seoPaths = []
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

  it('the category is in the HTML before #root: its name, every dish with name, price and photo, and the link to order', async () => {
    const html = await callWorker('/tags/ramen')
    const d = doc(html)
    const section = painted(html)
    expect(section.compareDocumentPosition(d.getElementById('root')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(section.querySelector('h1').textContent).toBe('Ramen 拉麵')
    const dishes = [...section.querySelectorAll('[data-landing-section="tag"] li')].map((li) => li.textContent)
    expect(dishes).toHaveLength(2)
    expect(dishes[0]).toContain('Tonkotsu')
    // the price as the project's config formats it (parsePrice, the client's own)
    expect(dishes[0]).toMatch(/15[.,]50/)
    expect(section.querySelector('img[src="https://img.test/tonkotsu.jpg"]')).not.toBeNull()
    // a dish's name is text, never markup
    expect(dishes[1]).toContain('Shoyu <b>')
    expect(section.querySelectorAll('li b')).toHaveLength(0)
    expect(section.querySelector('a[href="/order"]')).not.toBeNull()
    // the shell's notice would show above a page that works without JavaScript; the home page's chrome comes drawn with the navigation
    expect(d.querySelector('body > noscript')).toBeNull()
    expect(section.querySelector('[data-landing-chrome="header"]')).not.toBeNull()
    expect(section.querySelector('a[href="/page/our-kitchen"]')).not.toBeNull()
  })

  it('title and description take the home page\'s template with the category where the cuisine goes; og:*, canonical and the photo are the page\'s', async () => {
    const html = await callWorker('/tags/ramen')
    expect(titleOf(html)).toBe('Best Ramen in Brooklyn | Demo Kitchen')
    const description = 'Order Ramen online from Demo Kitchen in Brooklyn. See the menu, opening hours and how to get your order.'
    expect(meta(html, 'meta[name="description"]')).toEqual([description])
    expect(meta(html, 'meta[property="og:description"]')).toEqual([description])
    expect(meta(html, 'meta[property="og:title"]')).toEqual(['Best Ramen in Brooklyn | Demo Kitchen'])
    expect(meta(html, 'meta[property="og:url"]')).toEqual(['http://localhost/tags/ramen'])
    expect(meta(html, 'meta[property="og:image"]')).toEqual(['https://img.test/tonkotsu.jpg'])
    expect(meta(html, 'meta[name="twitter:image"]')).toEqual(['https://img.test/tonkotsu.jpg'])
    expect(canonicalOf(html)).toEqual(['http://localhost/tags/ramen'])
    expect([...doc(html).querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute('data-react-helmet'))).toEqual(['true'])
  })

  it('the owner\'s title template applies when it names the category', async () => {
    workerMockState.firstLoad = firstLoadOf({ seo: { title_template: '{cuisine} to your door in {city} | {name}' } })
    expect(titleOf(await callWorker('/tags/ramen'))).toBe('Ramen to your door in Brooklyn | Demo Kitchen')
  })

  it('without a photo of its own the page keeps the site\'s share image', async () => {
    const html = await callWorker('/tags/sides')
    expect(meta(html, 'meta[property="og:image"]')).toEqual(['https://img.test/gyoza.jpg'])
    stubApi({ products: PRODUCTS.map((product) => ({ ...product, images: null })) })
    cacheState.store = new Map()
    expect(meta(await callWorker('/tags/sides'), 'meta[property="og:image"]')).toEqual(['https://site.example/share.png'])
  })

  it('JSON-LD: a Menu with the category as its section, each dish with photo and price, and the BreadcrumbList Home, category', async () => {
    const [menu, breadcrumb, ...others] = jsonLdOf(await callWorker('/tags/ramen'))
    expect(others).toEqual([])
    expect(menu).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Menu',
      name: 'RAMEN 拉麵',
      url: 'http://localhost/tags/ramen',
      hasMenuSection: [{
        '@type': 'MenuSection',
        name: 'RAMEN 拉麵',
        hasMenuItem: [
          { '@type': 'MenuItem', name: 'Tonkotsu', description: 'Pork broth', image: 'https://img.test/tonkotsu.jpg', offers: { '@type': 'Offer', price: '15.50', priceCurrency: 'USD' } },
          { '@type': 'MenuItem', name: 'Shoyu <b>', offers: { '@type': 'Offer', price: '14.00', priceCurrency: 'USD' } }
        ]
      }]
    })
    expect(breadcrumb).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'http://localhost/' },
        { '@type': 'ListItem', position: 2, name: 'RAMEN 拉麵', item: 'http://localhost/tags/ramen' }
      ]
    })
  })

  it('a dish\'s text cannot close the JSON-LD or the seed\'s script', async () => {
    stubApi({ products: [{ ...PRODUCTS[0], name: '</script><img src=x onerror=alert(1)>' }] })
    const html = await callWorker('/tags/ramen')
    const d = doc(html)
    expect(d.querySelector('img[src="x"]')).toBeNull()
    expect(JSON.stringify(jsonLdOf(html))).toContain('onerror=alert(1)')
    const seed = [...d.querySelectorAll('script')].find((script) => script.textContent.includes('window.__TAG__'))
    expect(seed.textContent).toContain('\\u003c/script>\\u003cimg')
  })

  it('seeds the client with the category and the store it was painted with, and the guard knows the page\'s path', async () => {
    const html = await callWorker('/tags/ramen')
    const seed = [...doc(html).querySelectorAll('script')].map((script) => script.textContent)
    const tag = JSON.parse(seed.find((text) => text.startsWith('window.__TAG__ = ')).replace(/^window\.__TAG__ = /, '').replace(/;$/, ''))
    expect(tag.slug).toBe('ramen')
    expect(tag.category.dishes.map((dish) => dish.name)).toEqual(['Tonkotsu', 'Shoyu <b>'])
    expect(seed.find((text) => text.startsWith('window.__LANDING__ = '))).toContain('"name":"Demo Kitchen"')
    expect(html).toContain(landingSsrGuard('/tags/ramen'))
    expect(ssrState.calls[0]).toMatchObject({ slug: 'ramen', hostname: 'localhost' })
  })

  it('a slug with another script or a repeated name is its own page', async () => {
    stubApi({ products: [...PRODUCTS, { id: 9, name: 'Mazesoba', price: 12, images: null, category_id: 8 }] })
    CATEGORIES.push({ id: 8, name: 'Ramen', rank: 5, enabled: true })
    try {
      expect(painted(await callWorker('/tags/ramen-8')).querySelector('h1').textContent).toBe('Ramen')
      expect(painted(await callWorker('/tags/ramen')).querySelectorAll('[data-landing-section="tag"] li')).toHaveLength(2)
    } finally {
      CATEGORIES.pop()
    }
  })

  it('a category the menu does not have, or that has no dishes, or is not food, is a 404 with the shell: no page, no head of its own', async () => {
    for (const slug of ['nowhere', 'empty', 'drinks', 'Ramen']) {
      const { html, response } = await requestPage(`/tags/${slug}`)
      expect(response.status).toBe(404)
      expect(response.headers.get('cache-control')).toContain('no-store')
      expect(painted(html)).toBeNull()
      expect(jsonLdOf(html)).toEqual([])
      expect(canonicalOf(html)).toEqual([])
      expect(titleOf(html)).not.toMatch(/Ramen/)
    }
    expect((await requestPage('/tags/ramen')).response.status).toBe(200)
  })

  it('a failed or late read of the menu is the shell with a 200, never a 404, and a menu that failed is not cached', async () => {
    stubApi({ fail: 500 })
    const { html, response } = await requestPage('/tags/ramen')
    expect(response.status).toBe(200)
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect([...cacheState.store.keys()].some((key) => key.includes('menu'))).toBe(false)
  })

  it('the SEO API is not asked for a store called "tags" on a site that has the pages', async () => {
    await callWorker('/tags/ramen')
    expect(workerMockState.seoPaths).toEqual(['/seo/general'])
  })

  it('the menu is read through the home\'s cache: the next page does not ask the API again', async () => {
    await callWorker('/tags/ramen')
    await callWorker('/tags/sides')
    expect(menuReads().length).toBeGreaterThan(0)
    const first = menuReads().length
    await callWorker('/tags/ramen')
    expect(menuReads()).toHaveLength(first)
  })

  it('the render fails: the head and the JSON-LD are still right and the page goes out without the server markup', async () => {
    ssrState.fail = true
    const html = await callWorker('/tags/ramen')
    expect(painted(html)).toBeNull()
    expect(doc(html).getElementById('root')).not.toBeNull()
    expect(titleOf(html)).toBe('Best Ramen in Brooklyn | Demo Kitchen')
    expect(jsonLdOf(html)).toHaveLength(2)
    expect(html).not.toContain('window.__TAG__')
  })

  it('a franchise: the main store\'s menu, painted with the stores for its header and footer; with several stores there is no city', async () => {
    workerMockState.firstLoad = firstLoadOf({ mode: 'franchise', franchise_id: 7, main_store: 5, business_slug: undefined })
    const html = await callWorker('/tags/ramen')
    expect(painted(html).querySelector('h1').textContent).toBe('Ramen 拉麵')
    expect(titleOf(html)).toBe('Ramen · Demo Kitchen')
    expect(html).toContain('window.__LANDING__ = ')
    expect(html).toContain('"franchiseStores":[')
    expect(apiFetch.mock.calls.some(([url]) => String(url).includes('/business/5?'))).toBe(true)
  })

  it.each([
    ['a marketplace', { mode: 'marketplace', business_slug: undefined }],
    ['a site that is not a Full Website', { experience: 'ordering_only' }],
    ['a tracking-only site', { tracking_only: true }]
  ])('%s: no change, no read of a menu, the route is a store\'s as ever', async (_, site) => {
    workerMockState.firstLoad = firstLoadOf(site)
    const { html, response } = await requestPage('/tags/ramen')
    expect(response.status).toBe(200)
    expect(painted(html)).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(canonicalOf(html)).toEqual([])
    expect(menuReads()).toHaveLength(0)
    expect(workerMockState.seoPaths).toEqual(['/seo/business/tags/category/ramen'])
  })

  it.each([true, false])('a private store gets no page, and a warm page is not served when the live privacy check fails (private: %s)', async (isPrivate) => {
    expect(painted(await callWorker('/tags/ramen'))).not.toBeNull()
    workerMockState.liveFirstLoad = isPrivate ? firstLoadOf({}, { store_private: true }) : null
    const { html, response } = await requestPage('/tags/ramen')
    expect(html).not.toMatch(/landing-ssr|__TAG__|Tonkotsu|Synthetic Tenant|The site description/)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
  })

  it('a store private in the cached first_load reads nothing', async () => {
    workerMockState.firstLoad = firstLoadOf({}, { store_private: true })
    const html = await callWorker('/tags/ramen')
    expect(painted(html)).toBeNull()
    expect(menuReads()).toHaveLength(0)
  })

  it('any other route keeps its head: no page', async () => {
    for (const path of ['/order', '/tags', '/tags/ramen/extra', '/tag/ramen', '/page/ramen']) {
      expect(painted(await callWorker(path))).toBeNull()
    }
  })
})
