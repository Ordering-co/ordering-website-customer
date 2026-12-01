import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { page } from '../../pages/CustomPage/__tests__/pageFixtures.js'
import { INNER_PATHS } from '../../pages/InnerPages/routes.js'
import { OWN_PAGE_ROUTES, breadcrumbJsonLd, customPageSlug, pageRouteOf } from '../../../worker/pageSsr.js'
import { landingSsrGuard } from '../../../worker/landingSsr.js'

// The Worker's initial HTML for `/page/:slug` of a Full Website : content, title, description, share image and
// BreadcrumbList without JavaScript. first_load and the SEO API are mocked as in the other Worker suites; the page and the
// navigation go through a stubbed fetch, and the real pageSsr / siteNavigation / seo modules answer.
const workerMockState = vi.hoisted(() => ({ firstLoad: null, liveFirstLoad: undefined, seoData: null }))

// The SSR bundle (`pnpm build`) is not in the repo: its loader is mocked. `renderCustomPage` paints the page's name and records its arguments.
const ssrState = vi.hoisted(() => ({ calls: [], fail: false }))
vi.mock('../../../worker/landingSsrBundle.js', () => ({
  loadLandingSsr: async () => ({
    renderLanding: () => { throw new Error('not built') },
    renderLocations: () => ({ html: '<main><h1>Locations list</h1></main>', css: '', fonts: [], appearance: 'light' }),
    renderCustomPage: (args) => {
      ssrState.calls.push(args)
      if (ssrState.fail) throw new Error('render failed')
      return { html: `<main><h1>${args.page.name}</h1></main>`, css: '.x{color:red}', fonts: [], appearance: 'dark' }
    }
  })
}))

// The store reads of the home (fetchLandingData) are what a page with live sections asks for: recorded and answered from here
const landingState = vi.hoisted(() => ({ calls: [], data: null }))
vi.mock('../../../worker/landingData.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchLandingData: async (args) => {
    landingState.calls.push(args)
    return landingState.data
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

// `use_kiosk` is a kiosk's config: the page's route is not the client's there, so it is also the baseline of "the route as it was"
const configExtra = { use_kiosk: false }
const buildEnv = () => ({
  PROJECT: 'synthetic-project',
  ASSETS: {
    fetch: async (request) => {
      const url = new URL(request.url)
      if (url.pathname === '/config.json') {
        return new Response(JSON.stringify({ project: 'synthetic-project', app_id: 'synthetic-app', api: { url: 'https://api.synthetic-fixture.invalid' }, ...configExtra }), { headers: { 'content-type': 'application/json' } })
      }
      globalThis.__testAssetHtml = SHELL_HTML
      return new Response(SHELL_HTML, { headers: { 'content-type': 'text/html; charset=UTF-8' } })
    }
  }
})

const NAVIGATION = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [], faq: [] }

// the Cache API: entries by URL, as the Worker writes them
const cacheState = { store: new Map() }
const fakeCaches = () => ({
  default: {
    match: async (request) => cacheState.store.get(request.url)?.clone(),
    put: async (request, response) => { cacheState.store.set(request.url, response) }
  }
})

const STORES = [{ id: 1, name: 'Warren', slug: 'warren', timezone: 'America/Detroit', city: { id: 1, name: 'Warren' } }, { id: 2, name: 'Troy', slug: 'troy', timezone: 'America/Detroit' }]

let apiFetch
// `pageAnswer`: [status, body] of GET site_content/pages/{slug}; the navigation answers on its own
const stubApi = (pageAnswer = [200, { error: false, result: page }], navigation = [200, { error: false, result: NAVIGATION }]) => {
  apiFetch = vi.fn(async (url) => {
    // the franchise's stores (`/locations` and the store finder read them)
    if (String(url).includes('/franchises/')) return new Response(JSON.stringify({ error: false, result: STORES, pagination: { total_pages: 1 } }))
    const [status, body] = String(url).includes('/site_content/pages/') ? pageAnswer : navigation
    if (status === 'throw') throw new Error('offline')
    return new Response(JSON.stringify(body), { status })
  })
  vi.stubGlobal('fetch', apiFetch)
}
const pageCalls = () => apiFetch.mock.calls.filter(([url]) => String(url).includes('/site_content/pages/'))

const firstLoadOf = (themeSite = {}, extra = {}) => ({
  site: { name: 'Synthetic Tenant', code: 'synthetic-app' },
  theme: { version: 2, values: { site: { name: 'Luna', mode: 'marketplace', experience: 'full_website', ...themeSite } } },
  ...extra
})

const requestPage = async (pathname = '/page/our-kitchen', env = buildEnv()) => {
  vi.resetModules()
  const { default: worker } = await import('../../../worker/index.js')
  const request = new Request(`http://localhost${pathname}`, { headers: { accept: 'text/html' } })
  const pending = []
  const response = await worker.fetch(request, env, { waitUntil: (promise) => pending.push(promise) })
  const html = await response.text()
  await Promise.all(pending)
  return { html, response }
}
const callWorker = async (pathname) => (await requestPage(pathname)).html

const doc = (html) => new JSDOM(html).window.document
const meta = (html, selector) => [...doc(html).querySelectorAll(selector)].map((node) => node.getAttribute('content'))
const jsonLdOf = (html) => [...doc(html).querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent))
const titleOf = (html) => doc(html).querySelector('title').textContent

describe('worker: /page/:slug of a Full Website', () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    stubApi()
    workerMockState.seoData = { metas: [{ name: 'description', content: 'The site description' }] }
    workerMockState.firstLoad = firstLoadOf()
    workerMockState.liveFirstLoad = undefined
    ssrState.calls = []
    ssrState.fail = false
    landingState.calls = []
    landingState.data = null
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.__testAssetHtml
  })

  it('answers without JavaScript: the page\'s content before #root, its title, description and share image', async () => {
    const html = await callWorker()
    const d = doc(html)
    expect(d.querySelector('#landing-ssr h1').textContent).toBe('Our kitchen')
    expect(d.querySelector('#landing-ssr').compareDocumentPosition(d.getElementById('root')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(titleOf(html)).toBe('Kitchen | Luna')
    expect(meta(html, 'meta[name="description"]')).toEqual(['Meet our kitchen'])
    expect(meta(html, 'meta[property="og:description"]')).toEqual(['Meet our kitchen'])
    expect(meta(html, 'meta[property="og:title"]')).toEqual(['Kitchen | Luna'])
    expect(meta(html, 'meta[property="og:image"]')).toEqual(['https://assets.example/share.jpg'])
    expect(meta(html, 'meta[name="twitter:image"]')).toEqual(['https://assets.example/share.jpg'])
    // the shell's notice would show above a page that works without JavaScript
    expect(d.querySelector('body > noscript')).toBeNull()
  })

  it('the BreadcrumbList: Home, then the page, with the site\'s absolute URLs', async () => {
    const html = await callWorker()
    expect(jsonLdOf(html)).toEqual([{
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'http://localhost/' },
        { '@type': 'ListItem', position: 2, name: 'Our kitchen', item: 'http://localhost/page/our-kitchen' }
      ]
    }])
    expect(breadcrumbJsonLd({ origin: 'https://luna.test', slug: 'a-b', name: 'A' }).itemListElement[1].item).toBe('https://luna.test/page/a-b')
  })

  it('emits one FAQPage with the valid questions of all visible FAQ sections, in display order', async () => {
    const answer = 'See /order. </script><script>unsafe</script>'
    const faq = (id, order, question, text = answer, visible = true) => ({
      id, type: 'faq', order, visible, text: { items: [{ question, answer: text }] }
    })
    const sections = [
      ...page.sections,
      faq('second', 3, 'Second?'),
      faq('hidden', 1, 'Hidden?', answer, false),
      faq('empty', 1, 'Missing answer', ''),
      faq('first', 2, ' First? ')
    ]
    stubApi([200, { error: false, result: { ...page, sections } }])
    const html = await callWorker()
    const jsonLd = jsonLdOf(html)
    expect(jsonLd.map((item) => item['@type'])).toEqual(['BreadcrumbList', 'FAQPage'])
    expect(jsonLd[1].mainEntity.map(({ name, acceptedAnswer }) => [name, acceptedAnswer.text]))
      .toEqual([['First?', answer], ['Second?', answer]])
    expect(html).not.toContain('<script>unsafe</script>')

    ssrState.fail = true
    expect(jsonLdOf(await callWorker()).map((item) => item['@type'])).toEqual(['BreadcrumbList'])
  })

  it('seeds the client with the page and the navigation it was painted with, and the guard knows the page\'s path', async () => {
    const html = await callWorker()
    expect(html).toContain(`window.__CUSTOM_PAGE__ = ${JSON.stringify({ ...page, language: 'en' }).replace(/</g, '\\u003c')}`)
    expect(html).toContain(`window.__SITE_NAVIGATION__ = ${JSON.stringify({ ...NAVIGATION, language: 'en' })}`)
    expect(html).toContain(landingSsrGuard('/page/our-kitchen'))
    expect(landingSsrGuard('/page/our-kitchen')).toContain("||'/')!=='/page/our-kitchen'")
    expect(landingSsrGuard()).toContain("||'/')!=='/'")
    // the render got what the client's first render reads: the theme, the page, the navigation, the translations
    expect(ssrState.calls).toHaveLength(1)
    expect(ssrState.calls[0]).toMatchObject({ page: { slug: 'our-kitchen' }, navigation: NAVIGATION, hostname: 'localhost', dictionary: { HOME: 'Inicio' } })
    expect(ssrState.calls[0].api.root).toBe('https://api.synthetic-fixture.invalid/v400/en/synthetic-project')
  })

  it('reads the site by its domain, with the site\'s identity', async () => {
    await callWorker()
    const [url, init] = pageCalls()[0]
    expect(url).toBe('https://api.synthetic-fixture.invalid/v400/en/synthetic-project/site_content/pages/our-kitchen')
    expect(init.headers['x-domain-x']).toBe('http://localhost')
    expect(init.headers['x-app-x']).toBe('synthetic-app')
    expect(apiFetch.mock.calls.map(([requestUrl]) => new URL(requestUrl).pathname).sort()).toEqual([
      '/v400/en/synthetic-project/site_content/navigation',
      '/v400/en/synthetic-project/site_content/pages/our-kitchen'
    ])
  })

  it('without an SEO title the title is "<site> - <name>"; without an SEO description or image the site\'s stay', async () => {
    stubApi([200, { error: false, result: { ...page, seo_title: '', seo_description: '', seo_image: '' } }])
    const html = await callWorker()
    expect(titleOf(html)).toBe('Luna - Our kitchen')
    expect(meta(html, 'meta[name="description"]')).toEqual(['The site description'])
    expect(meta(html, 'meta[property="og:image"]')).not.toContain('https://assets.example/share.jpg')
  })

  it('a page is cached for a short time: the next request does not ask the API again', async () => {
    await callWorker()
    await callWorker()
    expect(pageCalls()).toHaveLength(1)
    expect([...cacheState.store.keys()].some((key) => key.includes('custom-page'))).toBe(true)
  })

  describe('a cached page past its fresh time', () => {
    const MINUTE = 60 * 1000
    afterEach(() => vi.restoreAllMocks())
    const later = async (ms) => {
      await callWorker()
      const now = Date.now()
      vi.spyOn(Date, 'now').mockReturnValue(now + ms)
    }

    it('up to the max age it is served while the API is asked again', async () => {
      await later(3 * MINUTE)
      expect(doc(await callWorker()).querySelector('#landing-ssr h1').textContent).toBe('Our kitchen')
      expect(pageCalls()).toHaveLength(2)
    })

    it('past the max age it is not served: a page turned off meanwhile gets the shell', async () => {
      await later(10 * MINUTE)
      stubApi([404, { error: true, result: ['page.not_found'] }])
      const html = await callWorker()
      expect(doc(html).getElementById('landing-ssr')).toBeNull()
      expect(jsonLdOf(html)).toEqual([])
      expect(pageCalls()).toHaveLength(1)
    })
  })

  it('the render fails: the head is still right (title, description, BreadcrumbList) and the page goes out without the server markup', async () => {
    ssrState.fail = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const html = await callWorker()
      expect(doc(html).getElementById('landing-ssr')).toBeNull()
      expect(doc(html).getElementById('root')).not.toBeNull()
      expect(titleOf(html)).toBe('Kitchen | Luna')
      expect(jsonLdOf(html)).toHaveLength(1)
      expect(html).not.toContain('window.__CUSTOM_PAGE__')
    } finally {
      warn.mockRestore()
    }
  })

  it.each([
    ['a page the API does not have (404)', [404, { error: true, result: ['page.not_found'] }]],
    ['a failed read (500)', [500, { error: true, result: [] }]],
    ['a network failure', ['throw']],
    ['an error body with a 200', [200, { error: true, result: ['x'] }]]
  ])('%s: the shell as it is (the client paints the 404), nothing cached', async (_, answer) => {
    stubApi(answer)
    const html = await callWorker()
    const d = doc(html)
    expect(d.getElementById('landing-ssr')).toBeNull()
    expect(jsonLdOf(html)).toEqual([])
    expect(titleOf(html)).not.toBe('Kitchen | Luna')
    expect(d.getElementById('root')).not.toBeNull()
    expect([...cacheState.store.keys()].some((key) => key.includes('custom-page'))).toBe(false)
    expect(ssrState.calls).toEqual([])
  })

  it('a late page is the shell too: the API\'s time limit is the landing\'s', async () => {
    vi.stubGlobal('fetch', vi.fn((url, init) => new Promise((resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal.reason)))))
    const original = AbortSignal.timeout
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => original.call(AbortSignal, 20))
    const html = await callWorker()
    expect(doc(html).getElementById('landing-ssr')).toBeNull()
    expect(titleOf(html)).not.toBe('Kitchen | Luna')
  })

  it('a navigation that cannot be read does not stop the page: it is painted with the v1 chrome', async () => {
    stubApi(undefined, [500, { error: true, result: [] }])
    const html = await callWorker()
    expect(doc(html).querySelector('#landing-ssr h1').textContent).toBe('Our kitchen')
    expect(ssrState.calls[0].navigation).toBeNull()
    expect(html).not.toContain('window.__SITE_NAVIGATION__')
  })

  it('a site that is not a Full Website, or a private store, never asks for the page', async () => {
    workerMockState.firstLoad = firstLoadOf({ experience: 'online_ordering_only' })
    expect(doc(await callWorker()).getElementById('landing-ssr')).toBeNull()
    workerMockState.firstLoad = firstLoadOf({}, { store_private: true })
    expect(doc(await callWorker()).getElementById('landing-ssr')).toBeNull()
    expect(pageCalls()).toHaveLength(0)
  })

  it.each([true, false])('suppresses warm page and site data when the live privacy check fails (private: %s)', async (isPrivate) => {
    expect(await callWorker()).toContain('Our kitchen')
    workerMockState.liveFirstLoad = isPrivate ? firstLoadOf({}, { store_private: true }) : null
    const { html, response } = await requestPage()
    expect(html).not.toMatch(/landing-ssr|__CUSTOM_PAGE__|__SITE_NAVIGATION__|Synthetic Tenant|The site description|BreadcrumbList/)
    expect(response.headers.get('cache-control')).toContain('no-store')
    if (isPrivate) {
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
      expect(meta(html, 'meta[name="robots"]')).toEqual(['noindex, nofollow'])
    }
  })

  it('any other route keeps its head: no page read, no BreadcrumbList', async () => {
    for (const path of ['/', '/order', '/pages/privacy', '/page', '/page/Our_Kitchen', '/page/a/b']) {
      const html = await callWorker(path)
      expect(jsonLdOf(html).filter((ld) => ld['@type'] === 'BreadcrumbList')).toEqual([])
    }
    expect(pageCalls()).toHaveLength(0)
    expect(['/page/our-kitchen', '/page/our-kitchen/', '/page/a1-b'].map(customPageSlug)).toEqual(['our-kitchen', 'our-kitchen', 'a1-b'])
    expect(['/page/', '/page/a/b', '/page/A', '/pages/a', '/page/a_b'].map(customPageSlug)).toEqual([null, null, null, null, null])
  })
})

// ---- a franchise's routes that a page of Pages takes over, live sections, the Builder's preview ----------------------------

const FRANCHISE = { mode: 'franchise', franchise_id: 7 }
const pageAt = (slug, extra = {}) => ({ ...page, slug, name: `Page ${slug}`, seo_title: `Title ${slug}`, ...extra })
// a page takes an own route over only with a section of the new types (pageTakesRoute); `pageAt` has the older ones only
const takeoverAt = (slug) => pageAt(slug, { sections: [...page.sections, { id: 'story', type: 'timeline', order: 9, visible: true, settings: {}, text: { title: 'Our story', items: [{ year: '1962', title: 'First delivery' }] } }] })
const canonicalOf = (html) => [...doc(html).querySelectorAll('link[rel="canonical"]')].map((link) => link.getAttribute('href'))
const painted = (html) => doc(html).getElementById('landing-ssr')
const LIVE_PAGE_SECTIONS = [...page.sections, { id: 'finder', type: 'store_finder', order: 5, visible: true, settings: {}, text: { title: 'Find us' } }]
const FRANCHISE_LANDING = {
  mode: 'franchise',
  business: { id: 1, slug: 'warren', name: 'Warren', timezone: 'America/Detroit', schedule: [] },
  featured: [],
  services: null,
  reviews: null,
  menu: [{ id: 9, name: 'Pizza', count: 15, dishes: Array.from({ length: 15 }, (_, i) => ({ id: i, name: `Dish ${i}`, price: 10 + i, description: 'd', image: null, extra: 'x' })) }],
  franchiseBusinesses: [{ id: 1, name: 'Warren', slug: 'warren', timezone: 'America/Detroit' }, { id: 2, name: 'Troy', slug: 'troy' }],
  franchiseTruncated: false
}
const OWN_ROUTES = [['/locations', 'locations'], ['/catering', 'catering'], ['/contact', 'contact'], ['/our-story', 'our-story'], ['/franchising', 'franchising']]

describe('worker: the route of a page that takes over /locations, /catering, /contact, /our-story or /franchising', () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    workerMockState.seoData = { metas: [{ name: 'description', content: 'The site description' }] }
    workerMockState.firstLoad = firstLoadOf(FRANCHISE)
    workerMockState.liveFirstLoad = undefined
    ssrState.calls = []
    ssrState.fail = false
    landingState.calls = []
    landingState.data = null
    configExtra.use_kiosk = false
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.__testAssetHtml
  })

  it('has the same routes as the client\'s inner pages, plus /locations', () => {
    expect(Object.keys(OWN_PAGE_ROUTES).sort()).toEqual(['/locations', ...INNER_PATHS].sort())
    expect(Object.entries(OWN_PAGE_ROUTES).every(([path, slug]) => path === `/${slug}`)).toBe(true)
  })

  it('pageRouteOf: /page/:slug anywhere, the own routes only on a franchise\'s full website', () => {
    const franchise = firstLoadOf(FRANCHISE).theme
    expect(pageRouteOf('/page/our-kitchen', franchise)).toEqual({ slug: 'our-kitchen', path: '/page/our-kitchen', own: false })
    expect(pageRouteOf('/contact/', franchise)).toEqual({ slug: 'contact', path: '/contact', own: true })
    expect(pageRouteOf('/locations', franchise)).toEqual({ slug: 'locations', path: '/locations', own: true })
    expect(['/locations/warren', '/contact/us', '/order', '/', '/Contact'].map((path) => pageRouteOf(path, franchise))).toEqual([null, null, null, null, null])
    expect(pageRouteOf('/contact', firstLoadOf().theme)).toBeNull()
    expect(pageRouteOf('/contact', firstLoadOf({ ...FRANCHISE, experience: 'online_ordering_only' }).theme)).toBeNull()
    expect(pageRouteOf('/contact', firstLoadOf({ mode: 'single_store', business_slug: 'a' }).theme)).toBeNull()
  })

  it.each(OWN_ROUTES)('%s with a page of that slug: it is painted like a custom page, with its own route as canonical, breadcrumb and guard', async (path, slug) => {
    stubApi([200, { error: false, result: takeoverAt(slug) }])
    const html = await callWorker(path)
    expect(painted(html).querySelector('h1').textContent).toBe(`Page ${slug}`)
    expect(titleOf(html)).toBe(`Title ${slug}`)
    expect(canonicalOf(html)).toEqual([`http://localhost${path}`])
    expect(meta(html, 'meta[property="og:url"]')).toEqual([`http://localhost${path}`])
    expect(meta(html, 'meta[property="og:title"]')).toEqual([`Title ${slug}`])
    expect(jsonLdOf(html)[0].itemListElement[1].item).toBe(`http://localhost${path}`)
    expect(html).toContain(landingSsrGuard(path))
    expect(html).toContain(`window.__CUSTOM_PAGE__ = ${JSON.stringify({ ...takeoverAt(slug), language: 'en' }).replace(/</g, '\\u003c')}`)
    expect(ssrState.calls.at(-1)).toMatchObject({ path, page: { slug } })
    expect(pageCalls().map(([url]) => String(url))).toContain(`https://api.synthetic-fixture.invalid/v400/en/synthetic-project/site_content/pages/${slug}`)
    // a page with no live section reads nothing of the stores for the home
    expect(landingState.calls).toEqual([])
  })

  it.each(OWN_ROUTES.filter(([path]) => path !== '/locations'))('%s without a page (404) or with a failed read: the shell as it was, no page painted, nothing cached', async (path) => {
    for (const answer of [[404, { error: true, result: ['page.not_found'] }], [500, { error: true, result: [] }], ['throw']]) {
      stubApi(answer)
      const html = await callWorker(path)
      expect(painted(html)).toBeNull()
      expect(doc(html).getElementById('root')).not.toBeNull()
      expect(canonicalOf(html)).toEqual([])
      expect(jsonLdOf(html)).toEqual([])
      expect(titleOf(html)).not.toMatch(/^Title /)
      expect(html).not.toMatch(/__CUSTOM_PAGE__|__LANDING__|__SITE_NAVIGATION__/)
    }
    expect(ssrState.calls).toEqual([])
    expect([...cacheState.store.keys()].some((key) => key.includes('custom-page'))).toBe(false)
  })

  it.each(OWN_ROUTES.filter(([path]) => path !== '/locations'))('%s without a page: the very same response as the route had before (a kiosk never reads the page)', async (path) => {
    stubApi([404, { error: true, result: ['page.not_found'] }])
    const withRead = await callWorker(path)
    expect(pageCalls()).toHaveLength(1)
    configExtra.use_kiosk = true
    const before = await callWorker(path)
    expect(pageCalls()).toHaveLength(1)
    expect(withRead).toBe(before)
  })

  it.each(OWN_ROUTES.filter(([path]) => path !== '/locations'))('%s with a page of the older sections only: the very same response as without a page (the client paints them under the fixed page)', async (path, slug) => {
    stubApi([404, { error: true, result: ['page.not_found'] }])
    const without = await callWorker(path)
    stubApi([200, { error: false, result: pageAt(slug) }])
    const html = await callWorker(path)
    expect(pageCalls()).toHaveLength(1)
    expect(html).toBe(without)
    expect(painted(html)).toBeNull()
    expect(html).not.toMatch(/__CUSTOM_PAGE__|__SITE_NAVIGATION__/)
    expect(ssrState.calls).toEqual([])
  })

  it('/locations with a page of the older sections only: the list of stores, as before', async () => {
    stubApi([200, { error: false, result: pageAt('locations') }])
    const html = await callWorker('/locations')
    expect(painted(html).querySelector('h1').textContent).toBe('Locations list')
    expect(canonicalOf(html)).toEqual(['http://localhost/locations'])
    expect(jsonLdOf(html).map((item) => item['@type'])).toEqual(['ItemList'])
    expect(html).not.toMatch(/__CUSTOM_PAGE__|Page locations/)
    expect(ssrState.calls).toEqual([])
  })

  it('/page/<slug> always paints the page, with or without a new section', async () => {
    for (const result of [pageAt('contact'), takeoverAt('contact')]) {
      stubApi([200, { error: false, result }])
      expect(painted(await callWorker('/page/contact')).querySelector('h1').textContent).toBe('Page contact')
    }
  })

  it('/locations without a page: the list of stores, as before (the page read changes nothing)', async () => {
    stubApi([404, { error: true, result: ['page.not_found'] }])
    const html = await callWorker('/locations')
    expect(painted(html).querySelector('h1').textContent).toBe('Locations list')
    expect(canonicalOf(html)).toEqual(['http://localhost/locations'])
    expect(jsonLdOf(html).map((item) => item['@type'])).toEqual(['ItemList'])
    expect(html).toContain('window.__LOCATIONS__')
    expect(ssrState.calls).toEqual([])
    expect(landingState.calls).toEqual([])
    // the page and the stores were both asked
    expect(pageCalls()).toHaveLength(1)
    expect(apiFetch.mock.calls.some(([url]) => String(url).includes('/franchises/7/businesses'))).toBe(true)
  })

  it('/locations/:slug is never a page\'s: its own page, with no read of the page', async () => {
    stubApi([200, { error: false, result: takeoverAt('locations') }])
    const html = await callWorker('/locations/warren')
    expect(painted(html).querySelector('h1').textContent).toBe('Locations list')
    expect(pageCalls()).toHaveLength(0)
  })

  it('the page\'s route is its own only on a franchise\'s full website: elsewhere it never asks for the page', async () => {
    stubApi([200, { error: false, result: takeoverAt('contact') }])
    for (const firstLoad of [firstLoadOf(), firstLoadOf({ ...FRANCHISE, experience: 'online_ordering_only' }), firstLoadOf({ mode: 'single_store', business_slug: 'a' })]) {
      workerMockState.firstLoad = firstLoad
      expect(painted(await callWorker('/contact'))).toBeNull()
    }
    expect(pageCalls()).toHaveLength(0)
  })

  it('a private store, or a live read that fails, keeps the route as it was: the page is not painted', async () => {
    stubApi([200, { error: false, result: takeoverAt('contact') }])
    workerMockState.firstLoad = firstLoadOf(FRANCHISE, { store_private: true })
    expect(painted(await callWorker('/contact'))).toBeNull()
    workerMockState.firstLoad = firstLoadOf(FRANCHISE)
    for (const liveFirstLoad of [null, firstLoadOf(FRANCHISE, { store_private: true })]) {
      workerMockState.liveFirstLoad = liveFirstLoad
      const html = await callWorker('/contact')
      expect(painted(html)).toBeNull()
      expect(html).not.toMatch(/__CUSTOM_PAGE__|Page contact/)
    }
  })

  it.each(OWN_ROUTES.filter(([path]) => path !== '/locations'))('%s with a public cached first_load and a private live one (no page): the response of a private site, never the cached identity', async (path) => {
    stubApi([404, { error: true, result: ['page.not_found'] }])
    const publicResponse = await requestPage(path)
    expect(publicResponse.response.headers.get('x-robots-tag')).toBeNull()
    expect(publicResponse.html).toContain('Synthetic Tenant')
    workerMockState.liveFirstLoad = { site: { name: 'Private Tenant', code: 'synthetic-app' }, theme: workerMockState.firstLoad.theme, store_private: true }
    const { html, response } = await requestPage(path)
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(html).not.toContain('Synthetic Tenant')
    expect(painted(html)).toBeNull()
  })

  it('/contact with a public cached first_load and an inactive project in the live one: the inactive page', async () => {
    stubApi([404, { error: true, result: ['page.not_found'] }])
    workerMockState.liveFirstLoad = { inactive_project: { reason: 'inactive', id: 42, name: 'Cha Sha', logo: null } }
    const { html, response } = await requestPage('/contact')
    expect(response.headers.get('x-robots-tag')).toBe('noindex')
    expect(html).toContain('Cha Sha')
    expect(html).not.toContain('id="root"')
  })

  it('/page/<one of the five slugs> is canonical at the route of its own where the site has it, and nowhere else', async () => {
    stubApi([200, { error: false, result: takeoverAt('contact') }])
    expect(canonicalOf(await callWorker('/page/contact'))).toEqual(['http://localhost/contact'])
    // (og:url stays the page's own: only the canonical points to the route)
    expect(meta(await callWorker('/page/contact'), 'meta[property="og:url"]')).toEqual(['http://localhost/page/contact'])
    stubApi([200, { error: false, result: pageAt('our-kitchen') }])
    expect(canonicalOf(await callWorker('/page/our-kitchen'))).toEqual([])
    stubApi([200, { error: false, result: takeoverAt('contact') }])
    workerMockState.firstLoad = firstLoadOf()
    expect(canonicalOf(await callWorker('/page/contact'))).toEqual([])
  })

  it.each(OWN_ROUTES)('/page/%s of a page without a new section (it does not take the route) is canonical at itself', async (path, slug) => {
    stubApi([200, { error: false, result: pageAt(slug) }])
    expect(canonicalOf(await callWorker(`/page/${slug}`))).toEqual([`http://localhost/page/${slug}`])
    // where the site has no such route the page has no canonical of its own, as ever
    workerMockState.firstLoad = firstLoadOf()
    expect(canonicalOf(await callWorker(`/page/${slug}`))).toEqual([])
  })

  it('/locations with a page: the page wins over the list of stores', async () => {
    stubApi([200, { error: false, result: takeoverAt('locations') }])
    const html = await callWorker('/locations')
    expect(painted(html).querySelector('h1').textContent).toBe('Page locations')
    expect(canonicalOf(html)).toEqual(['http://localhost/locations'])
    expect(jsonLdOf(html).map((item) => item['@type'])).toEqual(['BreadcrumbList'])
    expect(html).not.toContain('Locations list')
  })

  describe('a page with live sections', () => {
    const livePage = (slug) => pageAt(slug, { sections: LIVE_PAGE_SECTIONS })

    it('reads the home\'s data once and the render gets it: the stores, the main store with its menu (every dish), the franchise\'s locations, the zone', async () => {
      landingState.data = FRANCHISE_LANDING
      stubApi([200, { error: false, result: livePage('contact') }])
      const html = await callWorker('/contact')
      expect(landingState.calls).toHaveLength(1)
      expect(landingState.calls[0]).toMatchObject({ hostname: 'localhost', site: { code: 'synthetic-app' }, mobile: false, includeLanguagePreview: false })
      expect(landingState.calls[0].theme).toEqual(workerMockState.firstLoad.theme)
      const [call] = ssrState.calls
      expect(call.landing.business.slug).toBe('warren')
      expect(call.landing.franchiseStores.map((store) => store.id)).toEqual([1, 2])
      // the catering menu's dishes, all of them and only what a row paints
      expect(call.landing.menu[0].dishes).toHaveLength(15)
      expect(call.landing.menu[0].dishes[0]).toEqual({ id: 0, name: 'Dish 0', price: 10, description: 'd', image: null })
      expect(call.store).toBe('warren')
      expect(call.locations.stores.map((store) => store.id)).toEqual([1, 2])
      expect(call.path).toBe('/contact')
      // the client starts from the same data
      expect(html).toContain(`window.__LANDING__ = ${JSON.stringify(call.landing)}`)
      expect(html).toContain(`window.__LOCATIONS__ = ${JSON.stringify(call.locations)}`)
    })

    it('a catering menu with no category also reads and seeds the main store\'s deals; with a category, or another live section, no deals are read', async () => {
      const deals = [{ id: 30, name: 'Meal deals', count: 1, dishes: [{ id: 31, name: 'Family Meal Deal', price: 30, description: 'd', image: null, extra: 'x' }] }]
      landingState.data = { ...FRANCHISE_LANDING, deals }
      const catering = (settings) => ({ id: 'trays', type: 'catering_menu', order: 5, visible: true, settings, text: {} })
      stubApi([200, { error: false, result: pageAt('contact', { sections: [...page.sections, catering({})] }) }])
      const html = await callWorker('/contact')
      expect(landingState.calls[0].readDeals).toBe(true)
      expect(ssrState.calls[0].landing.deals).toEqual([{ id: 30, name: 'Meal deals', count: 1, dishes: [{ id: 31, name: 'Family Meal Deal', price: 30, description: 'd', image: null }] }])
      expect(html).toContain('window.__LANDING__')
      // a hidden one, one with a category and a page with another live section ask for nothing more than before
      for (const sections of [[{ ...catering({}), visible: false }, ...LIVE_PAGE_SECTIONS], [catering({ category_id: 9 })], LIVE_PAGE_SECTIONS]) {
        landingState.calls = []
        ssrState.calls = []
        landingState.data = FRANCHISE_LANDING
        // (the page read is cached by slug)
        cacheState.store = new Map()
        stubApi([200, { error: false, result: pageAt('contact', { sections }) }])
        await callWorker('/contact')
        expect(landingState.calls[0].readDeals).toBe(false)
        expect(ssrState.calls[0].landing).not.toHaveProperty('deals')
      }
    })

    it('/page/:slug takes the same way', async () => {
      landingState.data = FRANCHISE_LANDING
      stubApi([200, { error: false, result: livePage('our-kitchen') }])
      const html = await callWorker('/page/our-kitchen')
      expect(landingState.calls).toHaveLength(1)
      expect(ssrState.calls[0]).toMatchObject({ path: '/page/our-kitchen', store: 'warren' })
      expect(ssrState.calls[0].landing.franchiseStores).toHaveLength(2)
      expect(html).toContain('window.__LANDING__')
    })

    it('a single store\'s page gets its data and no franchise locations', async () => {
      workerMockState.firstLoad = firstLoadOf({ mode: 'single_store', business_slug: 'casa-lupita' })
      landingState.data = { ...FRANCHISE_LANDING, mode: 'single_store', franchiseBusinesses: null }
      stubApi([200, { error: false, result: livePage('our-kitchen') }])
      const html = await callWorker('/page/our-kitchen')
      expect(ssrState.calls[0].landing.business.slug).toBe('warren')
      expect(ssrState.calls[0].store).toBe('casa-lupita')
      expect(ssrState.calls[0].locations).toBeNull()
      expect(html).toContain('window.__LANDING__')
      expect(html).not.toContain('window.__LOCATIONS__')
    })

    it('a marketplace has no store: nothing is read and nothing is seeded', async () => {
      workerMockState.firstLoad = firstLoadOf()
      stubApi([200, { error: false, result: livePage('our-kitchen') }])
      const html = await callWorker('/page/our-kitchen')
      expect(landingState.calls).toEqual([])
      expect(ssrState.calls[0].landing).toBeUndefined()
      expect(html).not.toMatch(/__LANDING__|__LOCATIONS__/)
      expect(painted(html)).not.toBeNull()
    })

    it('without data (the read failed, a franchise cut at its page cap) the page is still painted: those sections load in the browser', async () => {
      stubApi([200, { error: false, result: livePage('contact') }])
      for (const data of [null, { ...FRANCHISE_LANDING, franchiseTruncated: true }, { ...FRANCHISE_LANDING, franchiseBusinesses: [] }]) {
        landingState.data = data
        ssrState.calls = []
        const html = await callWorker('/contact')
        expect(painted(html).querySelector('h1').textContent).toBe('Page contact')
        expect(ssrState.calls[0].landing).toBeNull()
        expect(html).not.toContain('window.__LANDING__')
        // the locations come from their own read
        expect(html).toContain('window.__LOCATIONS__')
      }
    })

    it('stores read for another franchise than the live first_load\'s are not seeded', async () => {
      stubApi([200, { error: false, result: livePage('contact') }])
      workerMockState.liveFirstLoad = firstLoadOf({ ...FRANCHISE, franchise_id: 9 })
      const html = await callWorker('/contact')
      expect(html).not.toContain('window.__LOCATIONS__')
    })

    it('the stores and the menu are only seeded while the live first_load names the same franchise too', async () => {
      landingState.data = FRANCHISE_LANDING
      stubApi([200, { error: false, result: livePage('contact') }])
      workerMockState.liveFirstLoad = firstLoadOf({ ...FRANCHISE, franchise_id: 9 })
      const html = await callWorker('/contact')
      expect(landingState.calls).toEqual([])
      expect(ssrState.calls[0].landing).toBeUndefined()
      expect(html).not.toMatch(/__LANDING__|__LOCATIONS__/)
      expect(painted(html)).not.toBeNull()
    })

    it('the dishes and deals of a catering menu keep the category_id "Add" opens the product with', async () => {
      const dish = { id: 31, name: 'Tray', price: 30, description: 'd', image: null, category_id: 9, extra: 'x' }
      landingState.data = { ...FRANCHISE_LANDING, menu: [{ id: 9, name: 'Trays', count: 1, dishes: [dish] }], deals: [{ id: 30, name: 'Deals', count: 1, dishes: [{ ...dish, id: 32, category_id: 30 }] }] }
      const catering = { id: 'trays', type: 'catering_menu', order: 5, visible: true, settings: {}, text: {} }
      stubApi([200, { error: false, result: pageAt('contact', { sections: [...page.sections, catering] }) }])
      await callWorker('/contact')
      const [{ landing }] = ssrState.calls
      expect(landing.menu[0].dishes).toEqual([{ id: 31, name: 'Tray', price: 30, description: 'd', image: null, category_id: 9 }])
      expect(landing.deals[0].dishes).toEqual([{ id: 32, name: 'Tray', price: 30, description: 'd', image: null, category_id: 30 }])
    })
  })
})

describe('worker: /__preview/page (the Builder\'s preview)', () => {
  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    stubApi()
    workerMockState.seoData = { metas: [{ name: 'description', content: 'The site description' }] }
    workerMockState.firstLoad = firstLoadOf(FRANCHISE)
    workerMockState.liveFirstLoad = undefined
    ssrState.calls = []
    landingState.calls = []
    landingState.data = FRANCHISE_LANDING
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.__testAssetHtml
  })

  it('is the shell, never painted, never cached, never indexed, and it asks for no page', async () => {
    for (const path of ['/__preview/page', '/__preview/page/']) {
      const { html, response } = await requestPage(path)
      expect(response.headers.get('cache-control')).toContain('no-store')
      expect(response.headers.get('cdn-cache-control')).toBe('no-store')
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
      expect(meta(html, 'meta[name="robots"]')).toEqual(['noindex, nofollow'])
      expect(painted(html)).toBeNull()
      expect(doc(html).getElementById('root')).not.toBeNull()
      expect(html).not.toMatch(/__CUSTOM_PAGE__|__LANDING__|__LOCATIONS__|BreadcrumbList/)
    }
    expect(pageCalls()).toHaveLength(0)
    expect(landingState.calls).toEqual([])
    expect(ssrState.calls).toEqual([])
    expect([...cacheState.store.keys()].some((key) => key.includes('custom-page'))).toBe(false)
  })

  it('is not asked as a store: its SEO is the site\'s', async () => {
    const { fetchSeo } = await import('../../../worker/seo.js')
    await requestPage('/__preview/page')
    expect(fetchSeo.mock.calls.at(-1)[1]).toBe('/seo/general')
  })

  it('lets the Dashboards frame it (frame-ancestors), and no other route says anything of frames', async () => {
    const { response } = await requestPage('/__preview/page')
    expect(response.headers.get('content-security-policy')).toBe("frame-ancestors 'self' https://dashboard.ordering.co")
    expect(response.headers.has('x-frame-options')).toBe(false)
    const other = await requestPage('/page/our-kitchen')
    expect(other.response.headers.has('content-security-policy')).toBe(false)
    expect(other.response.headers.has('x-frame-options')).toBe(false)
  })

  it('the Dashboards it lets frame it are the origins it takes messages from: url_dashboard and page_preview_origins join the default', async () => {
    configExtra.url_dashboard = 'https://dashboard.example.com/some/path'
    configExtra.page_preview_origins = ['https://builder.example.com', 'nonsense']
    try {
      const { response } = await requestPage('/__preview/page/')
      expect(response.headers.get('content-security-policy')).toBe("frame-ancestors 'self' https://dashboard.ordering.co https://dashboard.example.com https://builder.example.com")
    } finally {
      delete configExtra.url_dashboard
      delete configExtra.page_preview_origins
    }
  })

  it('the shell served with no site config (the early returns) is also never indexed nor cached, and can be framed by the Dashboard', async () => {
    const env = { ASSETS: { fetch: async () => new Response(SHELL_HTML, { headers: { 'content-type': 'text/html; charset=UTF-8' } }) } }
    for (const [path, guarded] of [['/__preview/page', true], ['/__preview/page/', true], ['/__preview', false]]) {
      const { response } = await requestPage(path, env)
      expect(response.headers.get('x-robots-tag')).toBe(guarded ? 'noindex, nofollow' : null)
      expect(response.headers.get('cache-control')).toBe(guarded ? 'private, no-store' : null)
      expect(response.headers.get('content-security-policy')).toBe(guarded ? "frame-ancestors 'self' https://dashboard.ordering.co" : null)
    }
  })

  it('a path that only starts like it is an ordinary route: indexable', async () => {
    const { response } = await requestPage('/__preview')
    expect(response.headers.get('x-robots-tag')).toBeNull()
  })
})

// ---- the redirects of the navigation: /page/<from> of a page turned off goes to the page its content moved to --------------

describe('worker: /page/<from> redirects to the page the navigation says (301)', () => {
  const NOT_FOUND = [404, { error: true, result: ['page.not_found'] }]
  const navigationWith = (redirects) => [200, { error: false, result: { ...NAVIGATION, ...(redirects !== undefined && { redirects }) } }]
  const navigationCalls = () => apiFetch.mock.calls.filter(([url]) => String(url).includes('/site_content/navigation'))

  beforeEach(() => {
    vi.stubGlobal('HTMLRewriter', FakeHTMLRewriter)
    cacheState.store = new Map()
    vi.stubGlobal('caches', fakeCaches())
    workerMockState.seoData = { metas: [] }
    workerMockState.firstLoad = firstLoadOf()
    workerMockState.liveFirstLoad = undefined
    ssrState.calls = []
    ssrState.fail = false
    landingState.calls = []
    configExtra.use_kiosk = false
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    delete globalThis.__testAssetHtml
  })

  it('answers 301 to /page/<to>, with the Location and the cache-control of the pages, and asks for nothing more', async () => {
    stubApi(NOT_FOUND, navigationWith([{ from: 'old-kitchen', to: 'our-kitchen' }]))
    const { response, html } = await requestPage('/page/old-kitchen')
    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('http://localhost/page/our-kitchen')
    expect(response.headers.get('cache-control')).toBe('private, no-store, no-cache, must-revalidate, max-age=0')
    expect(response.headers.get('cdn-cache-control')).toBe('no-store')
    expect(html).toBe('')
    // the page and the navigation the route already asked for, once each
    expect(pageCalls()).toHaveLength(1)
    expect(navigationCalls()).toHaveLength(1)
  })

  it.each([['/page/old-kitchen/'], ['/page/old-kitchen']])('%s: a trailing slash is the same page', async (path) => {
    stubApi(NOT_FOUND, navigationWith([{ from: 'old-kitchen', to: 'our-kitchen' }]))
    expect((await requestPage(path)).response.headers.get('location')).toBe('http://localhost/page/our-kitchen')
  })

  it.each(OWN_ROUTES)('to %s: the route of its own on a franchise\'s site, /page/%s where the site has none', async (path, slug) => {
    stubApi(NOT_FOUND, navigationWith([{ from: 'old', to: slug }]))
    workerMockState.firstLoad = firstLoadOf(FRANCHISE)
    expect((await requestPage('/page/old')).response.headers.get('location')).toBe(`http://localhost${path}`)
    workerMockState.firstLoad = firstLoadOf()
    expect((await requestPage('/page/old')).response.headers.get('location')).toBe(`http://localhost/page/${slug}`)
  })

  it('without `redirects`, with something that is not a list, or without a pair for the slug: the route as it was (no redirect)', async () => {
    for (const redirects of [undefined, null, 'old-kitchen', { from: 'old-kitchen', to: 'our-kitchen' }, [], [{ from: 'another', to: 'our-kitchen' }], [null, 3, { from: 'old-kitchen' }]]) {
      stubApi(NOT_FOUND, navigationWith(redirects))
      const { response, html } = await requestPage('/page/old-kitchen')
      expect(response.status).toBe(200)
      expect(response.headers.get('location')).toBeNull()
      expect(painted(html)).toBeNull()
    }
  })

  it('ignores a destination that is not a slug of the API, and a pair to itself', async () => {
    for (const to of ['Our Kitchen', 'a/b', '//evil.test', '', 7, 'old-kitchen']) {
      stubApi(NOT_FOUND, navigationWith([{ from: 'old-kitchen', to }]))
      expect((await requestPage('/page/old-kitchen')).response.status).toBe(200)
    }
  })

  it('a page that exists is painted, not redirected, when no pair is for it', async () => {
    stubApi([200, { error: false, result: page }], navigationWith([{ from: 'old-kitchen', to: 'our-kitchen' }]))
    const { response, html } = await requestPage('/page/our-kitchen')
    expect(response.status).toBe(200)
    expect(painted(html).querySelector('h1').textContent).toBe('Our kitchen')
  })

  it('a private store, or a live read that fails, does not redirect', async () => {
    stubApi(NOT_FOUND, navigationWith([{ from: 'old-kitchen', to: 'our-kitchen' }]))
    for (const liveFirstLoad of [null, firstLoadOf({}, { store_private: true })]) {
      workerMockState.liveFirstLoad = liveFirstLoad
      expect((await requestPage('/page/old-kitchen')).response.status).not.toBe(301)
    }
  })

  it('other routes read no navigation for it: /contact on a franchise redirects nothing', async () => {
    workerMockState.firstLoad = firstLoadOf(FRANCHISE)
    stubApi(NOT_FOUND, navigationWith([{ from: 'contact', to: 'our-kitchen' }]))
    expect((await requestPage('/contact')).response.status).toBe(200)
    expect((await requestPage('/')).response.status).not.toBe(301)
  })
})
