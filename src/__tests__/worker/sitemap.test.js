import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import worker from '../../../worker/index.js'

const ORIGIN = 'http://localhost'
const BASE_XML = '<?xml version="1.0"?><urlset><url><loc>http://localhost/order</loc></url></urlset>'
const site = vi.hoisted(() => ({ settings: {}, private: false, live: undefined }))
vi.mock('../../../worker/seo.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchFirstLoad: async (_config, _env, _ctx, _origin, _url, options) => options?.fresh && site.live !== undefined
    ? site.live
    : ({
        site: { code: 'site-app' },
        theme: { version: 2, values: { site: { experience: 'full_website', ...site.settings } } },
        store_private: site.private
      })
}))

const env = {
  PROJECT: 'demo',
  SITEMAP_TTL: '90',
  ASSETS: {
    fetch: async () => Response.json({ api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' } })
  }
}

const lookup = (xml, selector) => [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll(selector)]
  .map((node) => node.textContent.trim())
const pageAnswer = (result, totalPages = 2) => Response.json({ error: false, result, pagination: { total_pages: totalPages } })

let entries
const upstream = (answerPage = (page) => pageAnswer([{ slug: page === 1 ? 'our-story' : 'contact-us' }]), xml = BASE_XML) => {
  const fetchMock = vi.fn(async (input) => {
    const url = new URL(input)
    if (url.pathname.endsWith('/xml/sitemap')) return new Response(xml)
    if (url.pathname !== '/v400/en/demo/site_content/pages') throw new Error(`unexpected path ${url.pathname}`)
    return answerPage(Number(url.searchParams.get('page')))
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

describe('Worker sitemap: custom pages', () => {
  beforeEach(() => {
    site.settings = {}
    site.private = false
    site.live = undefined
    entries = new Map()
    vi.stubGlobal('caches', {
      default: {
        match: async (request) => entries.get(request.url)?.clone(),
        put: async (request, response) => { entries.set(request.url, response) }
      }
    })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('preserves the upstream XML, walks all pages and caches the complete list with the sitemap TTL and host tag', async () => {
    const request = upstream((page) => pageAnswer([
      { slug: ['our-story', 'contact-us', 'terms'][page - 1] },
      { slug: 'our-story' },
      { slug: 'draft', public: false },
      { slug: 'disabled', enabled: false },
      { slug: '/unsafe' }
    ], 3))
    const { response, body } = await call()
    expect(response.headers.get('cache-control')).toContain('max-age=90')
    expect(lookup(body, 'urlset > url > loc')).toEqual(['/order', '/page/our-story', '/page/contact-us', '/page/terms'].map((path) => ORIGIN + path))

    const pages = request.mock.calls.filter(([url]) => new URL(url).pathname.endsWith('/site_content/pages'))
    expect(pages.map(([url]) => new URL(url).searchParams.get('page'))).toEqual(['1', '2', '3'])
    for (const [url, { headers }] of pages) {
      expect(headers).toMatchObject({ 'x-domain-x': ORIGIN, 'x-app-x': 'site-app' })
      expect(new URL(url).searchParams.get('page_size')).toBe('100')
    }
    expect([...entries.values()].map((entry) => [entry.headers.get('cache-tag'), entry.headers.get('cache-control')]))
      .toEqual([['host-localhost', 'public, s-maxage=90'], ['host-localhost', 'public, s-maxage=90']])
    expect((await call()).body).toBe(body)
    expect(request).toHaveBeenCalledTimes(4)
  })

  it('serves the original sitemap if a later page fails, then retries the list', async () => {
    const request = upstream((page) => page === 1 ? pageAnswer([{ slug: 'our-story' }]) : new Response(null, { status: 500 }))
    expect((await call()).body).toBe(BASE_XML)
    expect(request).toHaveBeenCalledTimes(3)
    expect([...entries.keys()].some((key) => key.includes('sitemap-pages'))).toBe(false)

    const retry = upstream()
    expect(lookup((await call()).body, 'urlset > url > loc')).toHaveLength(3)
    expect(retry).toHaveBeenCalledTimes(2)
  })

  it('links to a separate URL set when the upstream XML is an index', async () => {
    const request = upstream(undefined, '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>')
    expect(lookup((await call()).body, 'sitemapindex > sitemap > loc'))
      .toEqual([`${ORIGIN}/sitemap-stores.xml`, `${ORIGIN}/sitemap.xml?section=pages`])
    expect(lookup((await call('?section=pages')).body, 'urlset > url > loc'))
      .toEqual([`${ORIGIN}/page/our-story`, `${ORIGIN}/page/contact-us`])
    expect(request).toHaveBeenCalledTimes(3)
  })

  it.each([{ experience: 'ordering_only' }, { tracking_only: true }])('keeps the upstream sitemap and skips custom reads for %j', async (settings) => {
    site.settings = settings
    const request = upstream()
    expect((await call()).body).toBe(BASE_XML)
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('removes cached custom URLs from the index and its child immediately when the store turns private', async () => {
    upstream(undefined, '<sitemapindex><sitemap><loc>http://localhost/sitemap-stores.xml</loc></sitemap></sitemapindex>')
    expect((await call()).body).toContain('?section=pages')
    expect((await call('?section=pages')).body).toContain('/page/our-story')
    site.live = { store_private: true }
    for (const suffix of ['', '?section=pages']) {
      const { response, body } = await call(suffix)
      expect(lookup(body, 'loc')).toEqual([])
      expect(response.headers.get('cache-control')).toBe('private, no-store')
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    }
    site.live = null
    const { response, body } = await call()
    expect(response.status).toBe(503)
    expect(body).not.toContain('/page/')
  })

  it('keeps a private store sitemap empty, with no list read', async () => {
    site.private = true
    const request = upstream()
    const { response, body } = await call()
    expect(lookup(body, 'urlset > url')).toEqual([])
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(request).not.toHaveBeenCalled()
  })
})
