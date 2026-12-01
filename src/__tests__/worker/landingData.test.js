import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FRANCHISE_MAX_PAGES, FRANCHISE_PAGE_SIZE, fetchLandingData, isFullWebsiteTheme, landingHeroImage, seedDesignOf } from '../../../worker/landingData.js'
import { buildLandingCacheKey } from '../../../worker/seo.js'
import { buildAppTheme } from '~/utils/appTheme'
import { landingTemplate } from '~/utils/siteSettings'
import { api, business, landingFetch, urlsOf } from '../../pages/Landing/__tests__/landingFixtures.js'

const config = { api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' }, project: 'demo', app_id: api.appId }
const HOST = 'tacos.example.com'

const themeOf = (site) => ({ version: 2, values: { site: { mode: 'single_store', experience: 'full_website', business_slug: 'casa-lupita', ...site } } })

const franchiseList = [
  { id: 5, name: 'Casa Lupita', slug: 'casa-lupita', header: 'https://img.test/header.jpg' },
  { id: 9, name: 'Casa Lupita Norte', slug: 'casa-lupita-norte', header: 'https://img.test/norte.jpg' }
]

// Stands in for the Cache API: entries by URL, as the Worker writes them.
const fakeCaches = () => {
  const store = new Map()
  return {
    store,
    default: {
      match: async (request) => store.get(request.url)?.clone(),
      put: async (request, response) => { store.set(request.url, response) }
    }
  }
}

// The fixtures' fetch answers `{ json }`; the Worker reads real Responses (size-limited), so adapt it.
// the store's categories, which the menu and the deals are cut by
const categories = [{ id: 3, name: 'Tacos', rank: 1, enabled: true }, { id: 4, name: 'Sides', rank: 2, enabled: true }, { id: 6, name: 'Meal Deals', rank: 3, enabled: true }]
const asWorkerFetch = (inner, overrides = {}) => vi.fn(async (url, init) => {
  const text = String(url)
  if (text.split('?')[0].endsWith('/categories')) {
    const list = overrides.categories ?? categories
    return new Response(JSON.stringify(list instanceof Error ? { error: true, result: [list.message] } : { error: false, result: list }))
  }
  if (text.includes('/franchises/')) {
    const list = overrides.franchise ?? franchiseList
    return new Response(JSON.stringify(list instanceof Error ? { error: true, result: [list.message] } : { error: false, result: list }))
  }
  return new Response(JSON.stringify(await (await inner(url, init)).json()))
})

let pending
const run = async (theme, extra = {}) => {
  const result = await fetchLandingData({
    config, theme, site: { business: { slug: 'from-first-load' } }, env: {}, hostname: HOST, ctx: { waitUntil: (promise) => pending.push(promise) }, ...extra
  })
  await Promise.all(pending)
  return result
}

describe('worker: fetchLandingData', () => {
  let inner
  let fetchMock

  const useFetch = (overrides = {}, franchiseOverrides = {}) => {
    inner = landingFetch(overrides)
    fetchMock = asWorkerFetch(inner, { categories: overrides.categories, ...franchiseOverrides })
    vi.stubGlobal('fetch', fetchMock)
  }

  // the ids or slugs of the stores asked for (`business/<store>?params=`)
  const storesAsked = () => fetchMock.mock.calls.map(([url]) => /\/business\/([^/?]+)\?/.exec(String(url))?.[1]).filter(Boolean)

  beforeEach(() => {
    pending = []
    vi.stubGlobal('caches', fakeCaches())
    useFetch()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('one store: the business, its featured dishes, services and reviews, through the browser hook reads', async () => {
    const data = await run(themeOf())

    expect(data.mode).toBe('single_store')
    expect(data.business).toMatchObject({ id: 5, name: 'Casa Lupita', header: 'https://img.test/header.jpg' })
    expect(data.featured.map((dish) => dish.name)).toEqual(['Birria Tacos', 'Horchata'])
    // the store flagged them: `auto` is false (the client keeps their order)
    expect(data.featuredAuto).toBe(false)
    expect(data.services).toEqual({ delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } })
    expect(data.reviews.count).toBe(212)
    // privacy: only the name and the initial of the last name leave the reads
    expect(data.reviews.recent[0]).toMatchObject({ author: 'Laura S.' })
    expect(JSON.stringify(data.reviews)).not.toMatch(/laura@example|photo|Smith/)
    expect(data.franchiseBusinesses).toBeNull()

    const [url, init] = fetchMock.mock.calls.find(([asked]) => String(asked).includes('/business/'))
    expect(String(url)).toMatch(new RegExp(`^${api.root}/business/casa-lupita\\?params=id,name,slug,logo,logo_dark,header`))
    expect(init.headers['X-App-X']).toBe(api.appId)
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('one store: without business_slug in the theme it uses the first_load business', async () => {
    await run(themeOf({ business_slug: '' }))
    expect(String(fetchMock.mock.calls.find(([url]) => String(url).includes('/business/'))[0])).toContain('/business/from-first-load?')
  })

  it('one store: without any store, or when the store fails, it is null', async () => {
    expect(await run(themeOf({ business_slug: '' }), { site: null })).toBeNull()
    useFetch({ business: new Error('not found') })
    expect(await run(themeOf())).toBeNull()
  })

  it('franchise with a main store: the list of stores plus the main store\'s own reads', async () => {
    const data = await run(themeOf({ mode: 'franchise', franchise_id: 7, main_store: 5 }))

    expect(data.mode).toBe('franchise')
    expect(data.franchiseBusinesses).toEqual(franchiseList)
    expect(data.business.id).toBe(5)
    expect(data.featured).toHaveLength(2)
    const listUrl = fetchMock.mock.calls.map(([url]) => String(url)).find((url) => url.includes('/franchises/'))
    expect(listUrl).toBe(`${api.root}/franchises/7/businesses?params=id,name,slug,address,address_notes,location,phone,schedule,timezone,logo,header,open,online_ordering,today,featured&page=1&page_size=100`)
    expect(storesAsked()[0]).toBe('5')
  })

  it('franchise: a list cached before `online_ordering` joined it (the old `franchise` key) is not read: the list is asked again and cached under its own key', async () => {
    const old = { __swr: true, storedAt: Date.now(), data: { stores: [{ id: 5, name: 'Casa Lupita', slug: 'casa-lupita' }], truncated: false } }
    await caches.default.put(new Request(buildLandingCacheKey(HOST, 'franchise', 7, config)), new Response(JSON.stringify(old)))
    const data = await run(themeOf({ mode: 'franchise', franchise_id: 7, main_store: 5 }))
    expect(data.franchiseBusinesses).toEqual(franchiseList)
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes('/franchises/'))).toBe(true)
    expect([...caches.store.keys()].some((key) => key.includes('resource=franchise_v2'))).toBe(true)
  })

  it('franchise: a main store that is not in the list falls to the first store of the list, without asking for the missing one', async () => {
    const data = await run(themeOf({ mode: 'franchise', franchise_id: 7, main_store: 99 }))
    expect(data.business.id).toBe(5)
    expect(storesAsked()).toEqual(['5'])
  })

  it('franchise: the main store is the list\'s store the site names, as text or number, whatever its place', async () => {
    useFetch({ business: (url) => ({ ...business, id: Number(/\/business\/(\d+)\?/.exec(url)[1]) }) })
    expect((await run(themeOf({ mode: 'franchise', franchise_id: 7, main_store: '9' }))).business.id).toBe(9)
    expect(storesAsked()).toEqual(['9'])
  })

  it('franchise without a main store: the first store of the list is read; without the list it is null', async () => {
    const data = await run(themeOf({ mode: 'franchise', franchise_id: 'my-franchise', main_store: null }))
    expect(data).toMatchObject({ mode: 'franchise', franchiseBusinesses: franchiseList })
    expect(data.business.id).toBe(5)
    expect(storesAsked()).toEqual(['5'])

    useFetch({}, { franchise: [] })
    expect(await run(themeOf({ mode: 'franchise', franchise_id: 7 }), { hostname: 'empty.example.com' })).toEqual({ mode: 'franchise', business: null, featured: null, services: null, reviews: null, menu: null, deals: null, franchiseBusinesses: [], franchiseTruncated: false })
    expect(storesAsked()).toHaveLength(0)

    useFetch({}, { franchise: new Error('nope') })
    expect(await run(themeOf({ mode: 'franchise', franchise_id: 7 }), { hostname: 'other.example.com' })).toBeNull()
  })

  it('marketplace: no store reads, and an unavailable language list leaves the landing available', async () => {
    const unavailable = vi.fn(async () => Response.json({ error: true, result: 'unavailable' }, { status: 503 }))
    vi.stubGlobal('fetch', unavailable)

    const data = await run(themeOf({ mode: 'marketplace' }))
    expect(data).toEqual({ mode: 'marketplace', business: null, featured: null, services: null, reviews: null, menu: null, deals: null, franchiseBusinesses: null })
    expect(unavailable.mock.calls.map(([url]) => new URL(url).pathname).sort()).toEqual([
      '/v400/en/demo/languages',
      '/v400/en/demo/site_content/navigation'
    ])
    expect(caches.store.size).toBe(0)
  })

  it.each(['single_store', 'franchise'])('%s: keeps the existing initial data when the API returns a usable payload with a non-2xx status', async (mode) => {
    const originalFetch = fetchMock
    vi.stubGlobal('fetch', async (url, init) => {
      const response = await originalFetch(url, init)
      return new Response(response.body, { status: 503 })
    })

    const data = await run(themeOf({ mode, franchise_id: 7, main_store: 5 }))
    expect(data?.business).toMatchObject({ id: 5, name: 'Casa Lupita' })
    expect(data.featured.map((dish) => dish.name)).toEqual(['Birria Tacos', 'Horchata'])
    expect(data.franchiseBusinesses).toEqual(mode === 'franchise' ? franchiseList : null)
    expect(originalFetch.mock.calls.some(([url]) => new URL(url).pathname.endsWith('/languages'))).toBe(false)
  })

  it('marketplace: retries a failed HTTP language response even when its JSON looks valid', async () => {
    const languages = [{ code: 'en', name: 'English' }, { code: 'es', name: 'Español' }]
    const languageRequest = vi.fn()
      .mockResolvedValueOnce(Response.json({ result: [] }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ result: languages }))
    vi.stubGlobal('fetch', (url) => new URL(url).pathname.endsWith('/languages')
      ? languageRequest()
      : Promise.resolve(Response.json({ error: true }, { status: 503 })))

    const theme = themeOf({ mode: 'marketplace' })
    expect((await run(theme)).enabledLanguages).toBeUndefined()
    expect((await run(theme)).enabledLanguages).toEqual(languages)
    expect((await run(theme)).enabledLanguages).toEqual(languages)
    expect(languageRequest).toHaveBeenCalledTimes(2)
  })

  it('marketplace: does not request languages on a platform where the theme hides that control', async () => {
    const theme = themeOf({ mode: 'marketplace' })
    theme.values.visibility = { 'header.language_selector': false }
    expect(await run(theme)).toMatchObject({ mode: 'marketplace' })
    expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/v400/en/demo/site_content/navigation'])

    fetchMock.mockClear()
    delete theme.values.visibility
    theme.values.platforms = { mobile_web: { visibility: { 'header.language_selector': false } } }
    expect(await run(theme, { mobile: true })).toMatchObject({ mode: 'marketplace' })
    expect(fetchMock.mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/v400/en/demo/site_content/navigation'])
  })

  it('marketplace without a language preview: only the site\'s navigation is requested', async () => {
    const data = await run(themeOf({ mode: 'marketplace' }), { includeLanguagePreview: false })
    expect(data).toEqual({ mode: 'marketplace', business: null, featured: null, services: null, reviews: null, menu: null, deals: null, franchiseBusinesses: null })
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(['https://api.ordering.test/v400/en/demo/site_content/navigation'])
  })

  it('the owner\'s FAQ: read for the site of the request\'s domain and cached; a failed read is null and not cached', async () => {
    const navigation = { source: 'custom', header: [], footer: [], faq: [{ order: 0, question: 'Do you cater?', answer: 'Yes, see /order.' }] }
    useFetch({ navigation })
    expect((await run(themeOf())).navigation).toEqual(navigation)
    const requests = fetchMock.mock.calls.filter(([asked]) => String(asked).endsWith('/site_content/navigation'))
    expect(requests).toHaveLength(1)
    expect(requests[0]).toEqual([
      'https://api.ordering.test/v400/en/demo/site_content/navigation',
      expect.objectContaining({ headers: expect.objectContaining({ 'x-domain-x': `https://${HOST}`, 'x-app-x': api.appId }) })
    ])
    const keys = () => [...caches.store.keys()].filter((key) => key.includes('resource=navigation'))
    expect(keys()).toHaveLength(1)

    caches.store.clear()
    useFetch({ navigation: new Error('page.not_found') })
    const failed = await run(themeOf())
    expect(failed.navigation).toBeUndefined()
    expect(failed.business.id).toBe(5)
    expect(keys()).toHaveLength(0)
  })

  it('ordering_only, tracking_only and a theme without site settings: null and no request', async () => {
    for (const theme of [
      themeOf({ experience: 'ordering_only' }),
      themeOf({ experience: undefined }),
      themeOf({ tracking_only: true }),
      { version: 2, values: {} },
      { site: 'nope' },
      null
    ]) {
      expect(await run(theme)).toBeNull()
    }
    expect(fetchMock).not.toHaveBeenCalled()
    expect(isFullWebsiteTheme(themeOf())).toBe(true)
  })

  it('reads the menu for every design and the deals only for the design that paints them (menu, the default)', async () => {
    const resourcesOf = () => [...caches.store.keys()].map((key) => /resource=(\w+)/.exec(key)[1]).sort()
    const themeWith = (template) => ({ version: 2, values: { site: themeOf().values.site, ...(template && { components: { landing: { base: { template } } } }) } })

    for (const [template, host] of [[undefined, 'default.example.com'], ['menu', 'menu.example.com'], ['classic', 'classic.example.com'], ['magazine', 'magazine.example.com']]) {
      caches.store.clear()
      const data = await run(themeWith(template), { hostname: host })
      expect(data.menu.map((category) => [category.name, category.count])).toEqual([['Tacos', 1], ['Sides', 1]])
      if (template === 'classic' || template === 'magazine') {
        expect(data.deals).toBeNull()
        expect(resourcesOf()).toEqual(['business', 'featured', 'menu', 'reviews', 'services'])
      } else {
        expect(data.deals).toEqual([])
        expect(resourcesOf()).toEqual(['business', 'deals', 'featured', 'menu', 'reviews', 'services'])
      }
    }
  })

  it('`readDeals` (a custom page\'s catering menu) reads the deals whatever the design; without it nothing changes', async () => {
    const resourcesOf = () => [...caches.store.keys()].map((key) => /resource=(\w+)/.exec(key)[1]).sort()
    const theme = { version: 2, values: { site: themeOf().values.site, components: { landing: { base: { template: 'classic' } } } } }
    caches.store.clear()
    expect((await run(theme, { hostname: 'plain.example.com' })).deals).toBeNull()
    expect(resourcesOf()).not.toContain('deals')
    caches.store.clear()
    expect((await run(theme, { hostname: 'deals.example.com', readDeals: true })).deals).toEqual([])
    expect(resourcesOf()).toContain('deals')
  })

  it('a franchise whose home is editorial reads the deals whatever the design, and seeds the `menu` form', async () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    const resourcesOf = () => [...caches.store.keys()].map((key) => /resource=(\w+)/.exec(key)[1]).sort()

    for (const [template, host] of [['classic', 'editorial-classic.example.com'], ['magazine', 'editorial-magazine.example.com']]) {
      caches.store.clear()
      const data = await run(themeWith(franchise, { template, franchise_home: 'editorial' }), { hostname: host })
      expect(data.deals).toEqual([])
      expect(resourcesOf()).toContain('deals')
    }
    // the brand home of the same design, and a one-store site with the value saved, do not
    caches.store.clear()
    expect((await run(themeWith(franchise, { template: 'classic', franchise_home: 'brand' }), { hostname: 'brand-classic.example.com' })).deals).toBeNull()
    caches.store.clear()
    expect((await run(themeWith({}, { template: 'classic', franchise_home: 'editorial' }), { hostname: 'store-classic.example.com' })).deals).toBeNull()

    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'editorial' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'my_store' }))).toBe('magazine')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'editorial' }))).toBe('classic')
  })

  it('a franchise whose home is party_shoppe reads the deals whatever the design and seeds the `menu` form too ', async () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    caches.store.clear()
    const data = await run(themeWith(franchise, { template: 'classic', franchise_home: 'party_shoppe' }), { hostname: 'party-classic.example.com' })
    expect(data.deals).toEqual([])
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'party_shoppe' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'party_shoppe' }))).toBe('classic')
  })

  it('a franchise whose home is deals reads the deals whatever the design and seeds the `menu` form too ', () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    expect(seedDesignOf(themeWith(franchise, { template: 'classic', franchise_home: 'deals' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'deals' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'deals' }))).toBe('classic')
  })

  it('a franchise whose home is hospitality reads the deals whatever the design and seeds the `menu` form too ', () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    expect(seedDesignOf(themeWith(franchise, { template: 'classic', franchise_home: 'hospitality' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'hospitality' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'hospitality' }))).toBe('classic')
  })

  it('a franchise whose home is mosaic reads the deals whatever the design and seeds the `menu` form too ', () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    expect(seedDesignOf(themeWith(franchise, { template: 'classic', franchise_home: 'mosaic' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'mosaic' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'mosaic' }))).toBe('classic')
  })

  it('a franchise whose home is neighborhood reads the deals whatever the design and seeds the `menu` form too ', () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    expect(seedDesignOf(themeWith(franchise, { template: 'classic', franchise_home: 'neighborhood' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'neighborhood' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'neighborhood' }))).toBe('classic')
  })

  it('a franchise whose home is daypart reads the deals whatever the design and seeds the `menu` form too ', () => {
    const franchise = { mode: 'franchise', franchise_id: 7, main_store: 5 }
    const themeWith = (site, base) => ({ version: 2, values: { site: themeOf(site).values.site, components: { landing: { base } } } })
    expect(seedDesignOf(themeWith(franchise, { template: 'classic', franchise_home: 'daypart' }))).toBe('menu')
    expect(seedDesignOf(themeWith(franchise, { template: 'magazine', franchise_home: 'daypart' }))).toBe('menu')
    expect(seedDesignOf(themeWith({}, { template: 'classic', franchise_home: 'daypart' }))).toBe('classic')
  })

  it('the menu and the deals of the store\'s own categories: "Meal Deals" are the band, not the menu', async () => {
    useFetch({
      products: [
        { id: 1, name: 'Birria Tacos', price: 14.99, featured: true, images: 'https://img.test/p1.jpg', slug: 'birria', category_id: 3, description: ' Slow cooked ' },
        { id: 7, name: 'Taco Combo', price: 19, images: 'https://img.test/c.jpg', slug: 'combo', category_id: 6 }
      ]
    })
    const data = await run(themeOf())
    expect(data.menu).toEqual([{ id: 3, name: 'Tacos', count: 1, dishes: [{ id: 1, name: 'Birria Tacos', description: 'Slow cooked', price: 14.99, image: 'https://img.test/p1.jpg', slug: 'birria', category_id: 3 }] }])
    expect(data.deals).toEqual([{ id: 6, name: 'Meal Deals', count: 1, dishes: [expect.objectContaining({ id: 7, name: 'Taco Combo' })] }])
  })

  it('a franchise reads the menu (and the deals) of its main store only', async () => {
    const data = await run(themeOf({ mode: 'franchise', franchise_id: 7, main_store: 5 }))
    expect(data.menu).toHaveLength(2)
    expect(data.deals).toEqual([])
    const asked = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => /\/products\?/.test(url))
    expect(asked.every((url) => url.includes('/business/5/'))).toBe(true)
  })

  it('featured, menu and deals share the store\'s products and categories: one request each per page load', async () => {
    await run(themeOf())
    const asked = (name) => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.split('?')[0].endsWith(name))
    expect(asked('/products')).toHaveLength(1)
    // the categories are read by the menu and the deals (the featured dishes are flagged: it needs none)
    expect(asked('/categories')).toHaveLength(1)
  })

  it('a large menu keeps the server paint: the products are read by v2 (only the fields the page reads), not as the default read sends them', async () => {
    // The default read ignores `params` and sends every field of each product (extras with their options…): 4.7 KB a
    // dish on nabe, so ~450 dishes pass the Worker's 2 MB limit and the featured dishes, menu and deals were all lost.
    // v2 honors `params`: 0.5 KB a dish.
    const dish = (n) => ({ id: n, name: `Dish ${n}`, description: 'A dish of the house', price: 9 + (n % 7), featured: false, images: `https://img.test/${n}.jpg`, slug: `dish-${n}`, category_id: n % 2 ? 3 : 4 })
    const everything = Array.from({ length: 450 }, (_, n) => dish(n + 1))
    const fat = (item) => ({ ...item, extras: [{ id: item.id, name: 'Extras', options: Array.from({ length: 20 }, (_, o) => ({ id: o, name: `Option ${o}`, suboptions: [{ id: o, name: 'x'.repeat(80), price: 1 }] })) }], seo_description: 'y'.repeat(1500) })
    const products = (url) => (url.includes('version=v2') ? everything : everything.map(fat))
    expect(JSON.stringify(everything.map(fat)).length).toBeGreaterThan(2 * 1024 * 1024)
    expect(JSON.stringify(everything).length).toBeLessThan(512 * 1024)

    useFetch({ products })
    const data = await run(themeOf({ business_slug: 'casa-lupita' }))
    expect(data.featured).toHaveLength(8)
    // none flagged by the store: the page picked them
    expect(data.featuredAuto).toBe(true)
    expect(data.menu.map((category) => category.count)).toEqual([225, 225])
    expect(data.menu).not.toBeNull()
    expect(data.deals).toEqual([])
  })

  it('a menu that fails leaves only its own field null, and is not cached', async () => {
    useFetch({ products: new Error('boom') })
    const data = await run(themeOf())
    expect(data.menu).toBeNull()
    expect(data.deals).toBeNull()
    expect(data.business.id).toBe(5)
    expect(data.reviews.count).toBe(212)
    expect([...caches.store.keys()].some((key) => /resource=(menu|deals)/.test(key))).toBe(false)
  })

  it('a store without a menu: [] (the sections have nothing to paint, they do not wait)', async () => {
    useFetch({ products: [] })
    const data = await run(themeOf())
    expect(data.menu).toEqual([])
    expect(data.deals).toEqual([])
  })

  it('the design is the client\'s: the raw theme reads the same as the theme the page builds from it', () => {
    for (const template of [undefined, 'classic', 'menu', 'magazine', 'unknown', null]) {
      const envelope = { version: 2, values: { site: { mode: 'single_store', experience: 'full_website' }, ...(template !== undefined && { components: { landing: { base: { template } } } }) } }
      expect(landingTemplate(envelope)).toBe(landingTemplate(buildAppTheme(undefined, envelope)))
    }
    expect(landingTemplate(null)).toBe('menu')
  })

  it('a menu and deals that arrive late are null inside the limit: the rest of the page\'s data is kept, and the late reads still write the cache', async () => {
    // the categories (the extra round trip of the menu and the deals) take longer than the limit; everything else answers at once
    vi.stubGlobal('fetch', async (url, init) => {
      if (String(url).split('?')[0].endsWith('/categories')) await new Promise((resolve) => setTimeout(resolve, 400))
      return fetchMock(url, init)
    })
    const started = Date.now()
    const data = await fetchLandingData({ config, theme: themeOf(), site: {}, env: { LANDING_TIMEOUT_MS: '250' }, hostname: HOST, ctx: { waitUntil: (promise) => pending.push(promise) } })
    expect(Date.now() - started).toBeLessThan(250)
    expect(data).not.toBeNull()
    expect(data.business.id).toBe(5)
    expect(data.featured.map((dish) => dish.name)).toEqual(['Birria Tacos', 'Horchata'])
    expect(data.reviews.count).toBe(212)
    expect(data.menu).toBeNull()
    expect(data.deals).toBeNull()
    // the reads in flight finish and fill the cache for the next request
    await Promise.all(pending)
    expect([...caches.store.keys()].filter((key) => /resource=(menu|deals)/.test(key))).toHaveLength(2)
  })

  it('the menu and the deals do not delay the rest: they answer in time and arrive with it', async () => {
    const data = await run(themeOf(), { env: { LANDING_TIMEOUT_MS: '250' } })
    expect(data.menu.map((category) => category.name)).toEqual(['Tacos', 'Sides'])
    expect(data.deals).toEqual([])
  })

  it('a timeout is null (fail-open)', async () => {
    // like a real fetch: it ends when its time limit (AbortSignal.timeout) fires
    fetchMock = vi.fn((url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason))))
    vi.stubGlobal('fetch', fetchMock)
    const started = Date.now()
    expect(await run(themeOf(), { env: { LANDING_TIMEOUT_MS: '30' } })).toBeNull()
    expect(Date.now() - started).toBeLessThan(1000)
  })

  it('a timeout does not cut the cache writes: the whole gather is handed to ctx.waitUntil and finishes', async () => {
    vi.stubGlobal('fetch', async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 40))
      return fetchMock(...args)
    })
    expect(await run(themeOf(), { env: { LANDING_TIMEOUT_MS: '30' } })).toBeNull()
    // the page already gave up, but the reads kept going and wrote business, featured, services, reviews, menu and deals (the default design's)
    for (let i = 0; i < 3; i++) await Promise.all(pending)
    expect(caches.store.size).toBe(6)
  })

  it('privacy: the business\'s reviews are reduced to { total, reviews_count } before they are cached or served', async () => {
    const user = { id: 70, name: 'Laura', lastname: 'Smith', email: 'laura@example.com', photo: 'https://img.test/laura.jpg' }
    useFetch({ business: { ...business, reviews: { total: 4.5, reviews: [{ id: 1, comment: 'Great', user }, { id: 2, comment: 'Good', user }] } } })
    const data = await run(themeOf())
    expect(data.business.reviews).toEqual({ total: 4.5, reviews_count: 2 })
    expect(data.reviews.count).toBe(2)
    const everything = JSON.stringify(data) + [...caches.store.values()].map((response) => response.url).join('')
    const cached = JSON.stringify(await Promise.all([...caches.store.values()].map((response) => response.clone().text())))
    for (const text of [everything, cached]) expect(text).not.toMatch(/lastname|laura@example|photo|"user"/)
  })

  it('a secondary read that fails leaves only its own field null', async () => {
    useFetch({ products: new Error('boom') })
    let data = await run(themeOf())
    expect(data.featured).toBeNull()
    expect(data.business.id).toBe(5)
    expect(data.services).not.toBeNull()
    expect(data.reviews.count).toBe(212)

    useFetch({ reviews: new Error('boom'), menus: new Error('boom') })
    data = await run(themeOf(), { hostname: 'other.example.com' })
    expect(data.reviews).toBeNull()
    expect(data.services).toBeNull()
    expect(data.featured).toHaveLength(2)
  })

  it('caches every read per host: the second request makes no fetch; another host asks again', async () => {
    const first = await run(themeOf())
    const calls = fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/')).length
    expect(calls).toBeGreaterThanOrEqual(4)

    const second = await run(themeOf())
    expect(second).toEqual(first)
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/'))).toHaveLength(calls)

    await run(themeOf(), { hostname: 'other.example.com' })
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/'))).toHaveLength(calls * 2)
  })

  it('tags the cache entries with the host and never stores an error', async () => {
    useFetch({ business: new Error('down') })
    expect(await run(themeOf())).toBeNull()
    expect(globalThis.caches.store.size).toBe(0)

    useFetch({ products: new Error('down') })
    await run(themeOf())
    const entries = [...globalThis.caches.store.entries()]
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.every(([key, response]) => key.includes('resource=') && response.headers.get('cache-tag') === `host-${HOST}`)).toBe(true)
    expect(entries.some(([key]) => key.includes('resource=featured'))).toBe(false)

    // the failed read is asked again, and now cached
    useFetch()
    expect((await run(themeOf())).featured).toHaveLength(2)
    expect(urlsOf(inner, 'products').length).toBeGreaterThan(0)
    expect(storesAsked()).toHaveLength(0)
  })

  it('honours LANDING_TTL: a stale entry is served and refreshed in the background', async () => {
    await run(themeOf())
    const calls = fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/')).length
    const stale = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 121_000)
    const data = await run(themeOf())
    stale.mockRestore()
    expect(data.business.id).toBe(5)
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/')).length).toBeGreaterThan(calls)
    // within the TTL set by the env, the same age is still fresh
    const fresh = fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/')).length
    const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 121_000)
    await run(themeOf(), { env: { LANDING_TTL: '600' } })
    later.mockRestore()
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).includes('/site_content/'))).toHaveLength(fresh)
  })
})

describe('worker: landingHeroImage', () => {
  it('one store: its header; franchise: the main store\'s header and never another store\'s; marketplace: images.home_hero', () => {
    expect(landingHeroImage(null, { mode: 'single_store', business })).toBe(business.header)
    expect(landingHeroImage(null, { mode: 'franchise', business: { header: 'https://img.test/main.jpg' }, franchiseBusinesses: franchiseList })).toBe('https://img.test/main.jpg')
    // a main store that could not be confirmed or read: no hero (og:image falls to the site's images), never the first branch's header
    expect(landingHeroImage(null, { mode: 'franchise', business: null, franchiseBusinesses: franchiseList })).toBeNull()
    const theme = { version: 2, values: { images: { home_hero: 'https://img.test/hero.jpg' } } }
    expect(landingHeroImage(theme, { mode: 'marketplace' })).toBe('https://img.test/hero.jpg')
    expect(landingHeroImage(null, { mode: 'marketplace' })).toBeNull()
    expect(landingHeroImage(theme, null)).toBeNull()
  })
})

describe('worker: landingHeroImage, the brand cover of a franchise', () => {
  const franchiseTheme = (brand) => themeOf({ mode: 'franchise', franchise_id: 7, brand })
  const franchise = { mode: 'franchise', business: { header: 'https://img.test/main.jpg' }, franchiseBusinesses: franchiseList }

  it('comes before the main store\'s header, and also when the main store could not be read', () => {
    expect(landingHeroImage(franchiseTheme({ cover: 'https://img.test/brand.jpg' }), franchise)).toBe('https://img.test/brand.jpg')
    expect(landingHeroImage(franchiseTheme({ cover: 'https://img.test/brand.jpg' }), { ...franchise, business: null })).toBe('https://img.test/brand.jpg')
  })

  it('an empty cover or none leaves the main store\'s header; a one-store site never reads a brand', () => {
    expect(landingHeroImage(franchiseTheme({ cover: '  ' }), franchise)).toBe('https://img.test/main.jpg')
    expect(landingHeroImage(franchiseTheme(undefined), franchise)).toBe('https://img.test/main.jpg')
    expect(landingHeroImage(themeOf({ brand: { cover: 'https://img.test/brand.jpg' } }), { mode: 'single_store', business })).toBe(business.header)
  })
})

describe('worker: landingHeroImage, without a header', () => {
  const dishes = [
    { id: 1, name: 'Side', price: 3, image: 'https://img.test/side.jpg' },
    { id: 2, name: 'Main', price: 15, image: 'https://img.test/main.jpg' },
    { id: 3, name: 'Plate without a photo', price: 40, image: null }
  ]

  it('the header first; else the photo of the lead dish (the first at or above the median price, among those with a photo); else none', () => {
    expect(landingHeroImage(null, { mode: 'single_store', business, featured: dishes })).toBe(business.header)
    expect(landingHeroImage(null, { mode: 'single_store', business: { ...business, header: null }, featured: dishes })).toBe('https://img.test/main.jpg')
    expect(landingHeroImage(null, { mode: 'single_store', business: { ...business, header: '  ' }, featured: dishes })).toBe('https://img.test/main.jpg')
    expect(landingHeroImage(null, { mode: 'single_store', business: { ...business, header: null }, featured: [dishes[2]] })).toBeNull()
    expect(landingHeroImage(null, { mode: 'single_store', business: { ...business, header: null }, featured: null })).toBeNull()
  })

  it('a franchise: the main store\'s dish, and none without a confirmed main store', () => {
    expect(landingHeroImage(null, { mode: 'franchise', business: { ...business, header: null }, featured: dishes, franchiseBusinesses: franchiseList })).toBe('https://img.test/main.jpg')
    expect(landingHeroImage(null, { mode: 'franchise', business: null, featured: null, franchiseBusinesses: franchiseList })).toBeNull()
  })
})

describe('worker: a franchise of more stores than one page', () => {
  const store = (id) => ({ id, name: `Store ${id}`, slug: `store-${id}`, header: `https://img.test/header-${id}.jpg` })
  const pageOf = (page) => Array.from({ length: FRANCHISE_PAGE_SIZE }, (_, index) => store((page - 1) * FRANCHISE_PAGE_SIZE + index + 1))
  let fetchMock
  let pending

  // `franchisePages(page)` is the API's answer for that page: its stores and its `pagination`
  const useStores = (franchisePages) => {
    const inner = landingFetch({ business: (url) => ({ ...business, id: Number(/\/business\/(\d+)\?/.exec(url)[1]), header: `https://img.test/header-${/\/business\/(\d+)\?/.exec(url)[1]}.jpg` }) })
    fetchMock = vi.fn(async (url, init) => {
      if (!String(url).includes('/franchises/')) return new Response(JSON.stringify(await (await inner(url, init)).json()))
      const { result, pagination } = franchisePages(Number(/page=(\d+)/.exec(String(url))[1]))
      return new Response(JSON.stringify({ error: false, result, pagination }))
    })
    vi.stubGlobal('fetch', fetchMock)
  }
  const franchiseUrls = () => fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/franchises/'))
  const run = async (mainStore, hostname) => {
    const data = await fetchLandingData({
      config, theme: themeOf({ mode: 'franchise', franchise_id: 7, main_store: mainStore }), site: null, env: {}, hostname, ctx: { waitUntil: (promise) => pending.push(promise) }
    })
    await Promise.all(pending)
    return data
  }

  beforeEach(() => {
    pending = []
    vi.stubGlobal('caches', fakeCaches())
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reads the pages as the client does (100 per page) and resolves a main store that sits on page 2', async () => {
    useStores((page) => ({ result: page === 1 ? pageOf(1) : [store(150)], pagination: { total_pages: 2 } }))
    const data = await run(150, 'a.example.com')

    expect(franchiseUrls().map((url) => /page=(\d+)&page_size=(\d+)$/.exec(url).slice(1))).toEqual([['1', '100'], ['2', '100']])
    expect(data.franchiseBusinesses).toHaveLength(FRANCHISE_PAGE_SIZE + 1)
    expect(data.franchiseTruncated).toBe(false)
    expect(data.business.id).toBe(150)
    expect(landingHeroImage(null, data)).toBe('https://img.test/header-150.jpg')
  })

  it('a store that pagination repeats on the next page is listed once, the first one kept', async () => {
    useStores((page) => ({ result: page === 1 ? pageOf(1) : [{ ...store(100), name: 'Repeated' }, store(150)], pagination: { total_pages: 2 } }))
    const data = await run(null, 'dup.example.com')
    expect(data.franchiseBusinesses).toHaveLength(FRANCHISE_PAGE_SIZE + 1)
    expect(data.franchiseBusinesses.filter((s) => s.id === 100)).toEqual([store(100)])
  })

  it('without `pagination`, a full page asks for the next one; a short page ends the list', async () => {
    useStores((page) => ({ result: page === 1 ? pageOf(1) : [store(150)] }))
    const data = await run(null, 'b.example.com')
    expect(franchiseUrls()).toHaveLength(2)
    expect(data.franchiseBusinesses).toHaveLength(FRANCHISE_PAGE_SIZE + 1)
    expect(data.franchiseTruncated).toBe(false)
  })

  it('stops at the cap: the list is flagged cut; the named main store beyond it is NOT confirmed, so no store is read and the hero is not a branch\'s', async () => {
    useStores((page) => ({ result: pageOf(page), pagination: { total_pages: FRANCHISE_MAX_PAGES + 2 } }))
    const data = await run(999, 'c.example.com')

    expect(franchiseUrls()).toHaveLength(FRANCHISE_MAX_PAGES)
    expect(data.franchiseTruncated).toBe(true)
    expect(data.business).toBeNull()
    expect(fetchMock.mock.calls.some(([url]) => /\/business\/\d+\?/.test(String(url)))).toBe(false)
    // without the confirmed main store the share image has no hero (og:image falls to the site's images), never store 1's header
    expect(landingHeroImage(null, data)).toBeNull()
    expect(data.franchiseBusinesses[0].header).toBe('https://img.test/header-1.jpg')
  })

  it('a cut list with no named main store still resolves it: the first store, as the client\'s', async () => {
    useStores((page) => ({ result: pageOf(page), pagination: { total_pages: FRANCHISE_MAX_PAGES + 2 } }))
    const data = await run(null, 'd.example.com')
    expect(data.franchiseTruncated).toBe(true)
    expect(data.business.id).toBe(1)
  })

  it('a complete list without the named main store falls to the first store, as the client\'s resolveMainStore', async () => {
    useStores(() => ({ result: [store(1), store(2)], pagination: { total_pages: 1 } }))
    const data = await run(999, 'e.example.com')
    expect(data.franchiseTruncated).toBe(false)
    expect(data.business.id).toBe(1)
  })
})

describe('worker: the landing cache key (buildLandingCacheKey)', () => {
  const base = { project: 'demo', app_id: 'app-1', api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' } }
  const keyOf = (overrides = {}, host = HOST, resource = 'business', id = 5) => buildLandingCacheKey(host, resource, id, { ...base, ...overrides, api: { ...base.api, ...overrides.api } })

  it('same host, API root, site identity, resource and id: the same key; it is versioned and keeps the host in it for the purge tag', () => {
    expect(keyOf()).toBe(keyOf())
    expect(keyOf()).toContain('v=2')
  })

  it('misses when any of host, project, API version, language, API url, app_id, resource or id changes (repeated ids included)', () => {
    const keys = new Set([
      keyOf(),
      keyOf({}, 'other.example.com'),
      keyOf({ project: 'other' }),
      keyOf({ api: { version: 'v500' } }),
      keyOf({ api: { language: 'es' } }),
      keyOf({ api: { url: 'https://api.other.test' } }),
      keyOf({ app_id: 'app-2' }),
      keyOf({}, HOST, 'featured'),
      keyOf({}, HOST, 'business', 9)
    ])
    expect(keys.size).toBe(9)
  })

  it('through the Worker\'s cache: a hit with everything equal, a miss for each field that changes, with the same store ids', async () => {
    vi.stubGlobal('caches', fakeCaches())
    const inner = landingFetch()
    const fetchMock = vi.fn(async (url, init) => new Response(JSON.stringify(await (await inner(url, init)).json())))
    // the site's navigation (worker/siteNavigation.js) is not a read of the store: its own answer (none), outside `fetchMock`
    vi.stubGlobal('fetch', (url, init) => (String(url).includes('/site_content/') ? Promise.resolve(new Response('{}', { status: 404 })) : fetchMock(url, init)))
    const pending = []
    const read = async (overrides = {}, hostname = HOST) => {
      await fetchLandingData({
        config: { ...config, ...overrides, api: { ...config.api, ...overrides.api } }, theme: themeOf(), site: null, env: {}, hostname, ctx: { waitUntil: (promise) => pending.push(promise) }
      })
      await Promise.all(pending)
    }
    await read()
    const calls = fetchMock.mock.calls.length
    await read()
    expect(fetchMock).toHaveBeenCalledTimes(calls) // all equal: every read is a hit

    let expected = calls
    for (const [overrides, hostname] of [
      [{ project: 'other' }, HOST],
      [{ api: { version: 'v500' } }, HOST],
      [{ api: { language: 'es' } }, HOST],
      [{ app_id: 'other-app' }, HOST],
      [{}, 'other.example.com']
    ]) {
      await read(overrides, hostname)
      expected += calls
      expect(fetchMock).toHaveBeenCalledTimes(expected) // each changed field asks the API again for the same store
    }
    vi.unstubAllGlobals()
  })
})
