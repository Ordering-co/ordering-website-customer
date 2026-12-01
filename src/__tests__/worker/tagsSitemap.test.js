import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../../../worker/index.js'

// The sitemap of a Full Website of one store or a franchise lists the page of each category of the main store's menu that has dishes;
// any other site's is as it was.
const ORIGIN = 'http://localhost'
const BASE_XML = '<?xml version="1.0"?><urlset><url><loc>http://localhost/order</loc></url></urlset>'
const site = vi.hoisted(() => ({ settings: {}, private: false }))
vi.mock('../../../worker/seo.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchFirstLoad: async () => ({
    site: { code: 'site-app', business: { slug: 'demo-kitchen' } },
    theme: { version: 2, values: { site: { experience: 'full_website', mode: 'single_store', business_slug: 'demo-kitchen', ...site.settings } } },
    store_private: site.private
  })
}))

const env = {
  PROJECT: 'demo',
  ASSETS: { fetch: async () => Response.json({ app_id: 'project-app', api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' } }) }
}

const lookup = (xml) => [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('loc')].map((node) => node.textContent.trim())
const answer = (result) => Response.json({ error: false, result, pagination: { total_pages: 1 } })

const CATEGORIES = [{ id: 3, name: 'RAMEN 拉麵', rank: 1 }, { id: 4, name: 'Sides', rank: 2 }, { id: 6, name: 'Drinks', rank: 3 }, { id: 7, name: 'Empty', rank: 4 }]
const PRODUCTS = [
  { id: 1, name: 'Tonkotsu', price: 15, category_id: 3 },
  { id: 3, name: 'Gyoza', price: 7, category_id: 4 },
  { id: 4, name: 'Tea', price: 3, category_id: 6 }
]

let entries
const upstream = ({ products = PRODUCTS, xml = BASE_XML } = {}) => {
  const fetchMock = vi.fn(async (input) => {
    const { pathname } = new URL(input)
    if (pathname.endsWith('/xml/sitemap')) return new Response(xml)
    if (pathname.endsWith('/site_content/pages')) return answer([])
    if (pathname.endsWith('/site_content/navigation')) return answer({ source: 'custom', header: [], footer: [], faq: [] })
    if (pathname.endsWith('/products')) return typeof products === 'function' ? products() : answer(products)
    if (pathname.endsWith('/categories')) return answer(CATEGORIES)
    if (pathname.endsWith('/menus')) return answer([{ id: 1, delivery: true, pickup: true, eatin: false, enabled: true }])
    if (pathname.endsWith('/reviews')) return answer([])
    if (pathname.includes('/franchises/')) return answer([{ id: 5, slug: 'demo-kitchen' }])
    if (pathname.includes('/business/')) return answer({ id: 5, name: 'Demo Kitchen', slug: 'demo-kitchen' })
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

describe('Worker sitemap: the category pages', () => {
  beforeEach(() => {
    site.settings = {}
    site.private = false
    entries = new Map()
    vi.stubGlobal('caches', {
      default: {
        match: async (request) => entries.get(request.url)?.clone(),
        put: async (request, response) => { entries.set(request.url, response) }
      }
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('lists the page of each food category with dishes, in the menu\'s order, after what the sitemap had', async () => {
    upstream()
    expect(lookup((await call()).body)).toEqual(['/order', '/tags/ramen', '/tags/sides'].map((path) => ORIGIN + path))
  })

  it('a franchise lists its locations and the main store\'s categories', async () => {
    site.settings = { mode: 'franchise', franchise_id: 7, main_store: 5, business_slug: undefined }
    upstream()
    expect(lookup((await call()).body)).toEqual(['/order', '/locations', '/locations/demo-kitchen', '/tags/ramen', '/tags/sides'].map((path) => ORIGIN + path))
  })

  it('with an index, the pages go in the child sitemap, the categories with them', async () => {
    upstream({ xml: '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>' })
    expect(lookup((await call()).body)).toEqual([`${ORIGIN}/sitemap-stores.xml`, `${ORIGIN}/sitemap.xml?section=pages`])
    expect(lookup((await call('?section=pages')).body)).toEqual(['/tags/ramen', '/tags/sides'].map((path) => ORIGIN + path))
  })

  it('a menu with no dishes lists none, and a menu that cannot be read keeps the sitemap it had, cached for a short time', async () => {
    upstream({ products: [] })
    expect(lookup((await call()).body)).toEqual([`${ORIGIN}/order`])
    entries.clear()
    upstream({ products: () => new Response(null, { status: 500 }) })
    const failed = await call()
    expect(lookup(failed.body)).toEqual([`${ORIGIN}/order`])
    expect(failed.response.headers.get('cache-control')).toBe('public, max-age=60, s-maxage=60')
    entries.clear()
    upstream()
    expect((await call()).response.headers.get('cache-control')).toBe('public, max-age=3600, s-maxage=3600')
  })

  it.each([
    ['a marketplace', { mode: 'marketplace' }],
    ['a site that is not a Full Website', { experience: 'ordering_only' }],
    ['a tracking-only site', { tracking_only: true }]
  ])('%s: the sitemap as it was, no read of a menu', async (_, settings) => {
    site.settings = settings
    const request = upstream()
    expect(lookup((await call()).body)).toEqual([`${ORIGIN}/order`])
    expect(request.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(false)
  })

  it('a private store lists nothing, and reads no menu', async () => {
    site.private = true
    const request = upstream()
    expect(lookup((await call()).body)).toEqual([])
    expect(request.mock.calls.some(([url]) => String(url).includes('/products'))).toBe(false)
  })
})
