import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../../../worker/index.js'

// The sitemap of a franchise's site lists `/locations` and the page of each store ; any other site's is as it was.
const ORIGIN = 'http://localhost'
const BASE_XML = '<?xml version="1.0"?><urlset><url><loc>http://localhost/order</loc></url><url><loc>http://localhost/locations</loc></url></urlset>'
const site = vi.hoisted(() => ({ settings: {} }))
vi.mock('../../../worker/seo.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchFirstLoad: async () => ({
    site: { code: 'site-app' },
    theme: { version: 2, values: { site: { experience: 'full_website', mode: 'franchise', franchise_id: 7, ...site.settings } } },
    store_private: false
  })
}))

// the category pages' own reads (tagsSitemap.test.js) are not this suite's: it counts the calls the stores take
vi.mock('../../../worker/tagsSsr.js', async (importOriginal) => ({ ...(await importOriginal()), tagPaths: async () => [] }))

const env = {
  PROJECT: 'demo',
  ASSETS: { fetch: async () => Response.json({ app_id: 'project-app', api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' } }) }
}

const lookup = (xml) => [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('loc')].map((node) => node.textContent.trim())
const answer = (result) => Response.json({ error: false, result, pagination: { total_pages: 1 } })

let entries
const upstream = ({ stores = [{ id: 1, slug: 'warren' }, { id: 2, slug: 'troy' }, { id: 3 }], xml = BASE_XML, storesFail = false, storePage } = {}) => {
  const fetchMock = vi.fn(async (input) => {
    const { pathname } = new URL(input)
    if (pathname.endsWith('/xml/sitemap')) return new Response(xml)
    if (pathname.endsWith('/site_content/pages')) return answer([{ slug: 'our-story' }])
    if (pathname.endsWith('/franchises')) return answer([{ id: 7, slug: 'burgers' }, { id: 8, slug: 'other' }])
    if (pathname.includes('/franchises/7/businesses')) {
      if (storePage) return storePage(new URL(input).searchParams.get('page'))
      return storesFail ? new Response(null, { status: 500 }) : answer(stores)
    }
    throw new Error(`unexpected path ${pathname}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const call = async (suffix = '') => {
  const pending = []
  const response = await worker.fetch(new Request(`${ORIGIN}/sitemap.xml${suffix}`), env, { waitUntil: (promise) => pending.push(promise) })
  await Promise.all(pending)
  return { response, body: await response.text() }
}

describe('Worker sitemap: a franchise\'s locations', () => {
  beforeEach(() => {
    site.settings = {}
    entries = new Map()
    vi.stubGlobal('caches', {
      default: {
        match: async (request) => entries.get(request.url)?.clone(),
        put: async (request, response) => { entries.set(request.url, response) }
      }
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('adds the page of each store and the custom pages, without repeating what the upstream sitemap has', async () => {
    upstream()
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/page/our-story', '/locations/warren', '/locations/troy'].map((path) => ORIGIN + path))
  })

  it('adds /locations too when the upstream sitemap does not have it, and an Online Ordering Only franchise has them without custom pages', async () => {
    site.settings = { experience: 'ordering_only' }
    const request = upstream({ xml: '<urlset><url><loc>http://localhost/order</loc></url></urlset>' })
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/locations/warren', '/locations/troy'].map((path) => ORIGIN + path))
    expect(request.mock.calls.some(([url]) => String(url).includes('/site_content/pages'))).toBe(false)
  })

  it('with an index, the pages go in the child sitemap, the locations with them', async () => {
    upstream({ xml: '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>' })
    expect(lookup((await call()).body)).toEqual([`${ORIGIN}/sitemap-stores.xml`, `${ORIGIN}/sitemap.xml?section=pages`])
    expect(lookup((await call('?section=pages')).body)).toEqual(['/page/our-story', '/locations', '/locations/warren', '/locations/troy'].map((path) => ORIGIN + path))
  })

  it('a franchise whose stores cannot be read keeps the sitemap it had', async () => {
    upstream({ storesFail: true })
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/page/our-story'].map((path) => ORIGIN + path))
  })

  it('with an index and the stores unreadable, the child sitemap goes out with the custom pages and without the stores (no 503), cached for a short time', async () => {
    upstream({ xml: '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>', storesFail: true })
    const { response, body } = await call('?section=pages')
    expect(response.status).toBe(200)
    // never the index as the child
    expect(lookup(body)).toEqual([`${ORIGIN}/page/our-story`])
    expect(response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60')
    // the index itself still goes out, with the child of the custom pages
    expect(lookup((await call()).body)).toEqual([`${ORIGIN}/sitemap-stores.xml`, `${ORIGIN}/sitemap.xml?section=pages`])
  })

  it('a sitemap that lacks the stores because their read failed is cached for a short time, one with them for the sitemap\'s own', async () => {
    upstream({ storesFail: true })
    expect((await call()).response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60')
    entries.clear()
    upstream()
    expect((await call()).response.headers.get('cache-control')).toBe('public, max-age=3600, s-maxage=3600')
  })

  it('an Online Ordering Only franchise has the child sitemap with its stores, and with the read failed an empty one (not the index) for a short time', async () => {
    site.settings = { experience: 'ordering_only' }
    const index = '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>'
    upstream({ xml: index })
    expect(lookup((await call('?section=pages')).body)).toEqual(['/locations', '/locations/warren', '/locations/troy'].map((path) => ORIGIN + path))
    entries.clear()
    upstream({ xml: index, storesFail: true })
    const failed = await call('?section=pages')
    expect(failed.response.status).toBe(200)
    expect(lookup(failed.body)).toEqual([])
    expect(failed.response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60')
  })

  it('reads the pages of stores in parallel: every page after the first is asked before any answers', async () => {
    const pending = []
    const storePage = (page) => new Promise((resolve) => {
      pending.push(page)
      // the first page's answer says how many there are; the rest hold until all of them were asked
      const answerPage = () => resolve(Response.json({ error: false, result: [{ id: Number(page), slug: `s${page}` }], pagination: { total_pages: 4 } }))
      if (page === '1') answerPage()
      else { const wait = setInterval(() => { if (pending.length === 4) { clearInterval(wait); answerPage() } }, 1) }
    })
    upstream({ storePage })
    const { body } = await call()
    expect(lookup(body).filter((loc) => loc.includes('/locations/'))).toEqual([1, 2, 3, 4].map((page) => `${ORIGIN}/locations/s${page}`))
  })

  it('never lists a stale copy of the stores (one turned off meanwhile): older than the TTL it reads live', async () => {
    const request = upstream()
    await call()
    const [key] = [...entries.keys()].filter((entry) => entry.includes('franchise-locations'))
    const stale = JSON.parse(await entries.get(key).clone().text())
    stale.storedAt -= 120 * 1000
    stale.data.stores = [{ id: 9, slug: 'closed' }]
    entries.set(key, new Response(JSON.stringify(stale), { headers: { 'content-type': 'application/json' } }))
    const { body } = await call()
    expect(lookup(body)).toContain(`${ORIGIN}/locations/warren`)
    expect(lookup(body)).not.toContain(`${ORIGIN}/locations/closed`)
    expect(request.mock.calls.filter(([url]) => String(url).includes('/franchises/7/businesses'))).toHaveLength(2)
  })

  it('a franchise with only a slug: the Worker finds its id (one read, cached) and lists its stores', async () => {
    site.settings = { franchise_id: undefined, franchise_slug: 'burgers' }
    const request = upstream()
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/page/our-story', '/locations/warren', '/locations/troy'].map((path) => ORIGIN + path))
    await call()
    const idReads = request.mock.calls.filter(([url]) => new URL(url).pathname.endsWith('/franchises'))
    expect(idReads).toHaveLength(1)
    expect(decodeURIComponent(new URL(idReads[0][0]).searchParams.get('where'))).toBe('[{"attribute":"slug","value":"burgers"}]')
  })

  it('a franchise slug the project does not know lists no stores and the sitemap is the short-lived one', async () => {
    site.settings = { franchise_id: undefined, franchise_slug: 'nowhere' }
    upstream()
    const { response, body } = await call()
    expect(lookup(body)).toEqual(['/order', '/locations', '/page/our-story'].map((path) => ORIGIN + path))
    expect(response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60')
  })

  it('an Online Ordering Only franchise\'s sitemap request upstream is the one it was (the project\'s app id); only the stores are read with the site\'s', async () => {
    site.settings = { experience: 'ordering_only' }
    const request = upstream()
    await call()
    const appOf = (match) => request.mock.calls.filter(([url]) => String(url).includes(match)).map(([, init]) => init?.headers?.['x-app-x'] ?? init?.headers?.['X-App-X'])
    expect(appOf('/xml/sitemap')).toEqual(['project-app'])
    expect(appOf('/franchises/7/businesses')).toEqual(['site-app'])
  })

  it('a franchise with more stores than the Worker reads (1000) lists the ones it read, and no error', async () => {
    const storePage = (page) => Response.json({
      error: false,
      result: Array.from({ length: 100 }, (_, i) => ({ id: page * 1000 + i, slug: `s${page}-${i}` })),
      pagination: { total_pages: 12 }
    })
    upstream({ storePage })
    const { response, body } = await call()
    expect(response.status).toBe(200)
    const listed = lookup(body).filter((loc) => loc.includes('/locations/'))
    expect(listed).toHaveLength(1000)
    expect(listed).toContain(`${ORIGIN}/locations/s10-99`)
    expect(listed).not.toContain(`${ORIGIN}/locations/s11-0`)
  })

  it.each([
    ['a marketplace', { mode: 'marketplace' }],
    ['a single store', { mode: 'single_store', business_slug: 'casa' }]
  ])('%s: no store is read and nothing is added', async (_, settings) => {
    site.settings = settings
    const request = upstream()
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/page/our-story'].map((path) => ORIGIN + path))
    expect(request.mock.calls.some(([url]) => String(url).includes('/franchises/'))).toBe(false)
  })
})
