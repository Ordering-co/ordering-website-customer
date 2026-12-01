import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchSiteNavigation } from '../../../worker/siteNavigation.js'
import { buildLandingCacheKey } from '../../../worker/seo.js'

const config = { api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' }, project: 'demo', app_id: 'app-1' }
const HOST = 'tacos.example.com'
const NAVIGATION = { source: 'custom', header: [{ type: 'order', target: '/order', order: 0, label: 'Order now' }], footer: [], faq: [] }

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

describe('worker: fetchSiteNavigation', () => {
  let cache
  let pending
  const ctx = { waitUntil: (promise) => pending.push(promise) }
  const run = async (extra = {}) => {
    const result = await fetchSiteNavigation({ config, env: {}, ctx, hostname: HOST, ...extra })
    await Promise.all(pending)
    return result
  }
  const answer = (body, init) => vi.fn(async () => new Response(JSON.stringify(body), init))

  beforeEach(() => {
    cache = fakeCaches()
    pending = []
    vi.stubGlobal('caches', cache)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('reads the navigation of the domain, with the site\'s identity, and caches it', async () => {
    const fetchMock = answer({ error: false, result: NAVIGATION })
    vi.stubGlobal('fetch', fetchMock)
    expect(await run()).toEqual(NAVIGATION)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.ordering.test/v400/en/demo/site_content/navigation')
    expect(init.headers['x-domain-x']).toBe(`https://${HOST}`)
    expect(init.headers['x-app-x']).toBe('app-1')
    const entry = cache.store.get(buildLandingCacheKey(HOST, 'navigation', 'site', config))
    expect(entry.headers.get('cache-control')).toMatch(/s-maxage=/)
  })

  it('answers from the cache without asking again', async () => {
    const fetchMock = answer({ error: false, result: NAVIGATION })
    vi.stubGlobal('fetch', fetchMock)
    await run()
    expect(await run()).toEqual(NAVIGATION)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a 404', { error: true, result: ['site.not_found'] }, { status: 404 }],
    ['a 500', { error: true, result: [] }, { status: 500 }],
    ['an error body with a 200', { error: true, result: ['x'] }, undefined],
    ['a body that is not a navigation', { error: false, result: [] }, undefined]
  ])('%s: null, and nothing is cached', async (_, body, init) => {
    vi.stubGlobal('fetch', answer(body, init))
    expect(await run()).toBeNull()
    expect(cache.store.size).toBe(0)
  })

  it('a timeout or a network failure is null', async () => {
    vi.stubGlobal('fetch', vi.fn((url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)))))
    expect(await run({ timeoutMs: 20 })).toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect(await run()).toBeNull()
  })

  it('without an API or a domain it does not ask', async () => {
    const fetchMock = answer({ error: false, result: NAVIGATION })
    vi.stubGlobal('fetch', fetchMock)
    expect(await run({ config: {} })).toBeNull()
    expect(await run({ hostname: '' })).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
