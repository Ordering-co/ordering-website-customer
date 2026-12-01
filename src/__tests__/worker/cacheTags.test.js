import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  hostCacheTag,
  validateProjectViaCurrent,
  fetchSeo,
  fetchSitemap,
  fetchFirstLoad,
  fetchBootI18n
} from '../../../worker/seo.js'

const config = { project: 'shop', api: { url: 'http://localhost:8080/', version: 'v400', language: 'en' } }
const ORIGIN = 'https://Shop.Example.com:8443'
const HOSTNAME = 'shop.example.com'
const TAG = 'host-shop.example.com'
const SITEMAP_XML = '<?xml version="1.0"?><urlset><url><loc>https://shop.example.com/</loc></url></urlset>'

const cache = { match: vi.fn(), put: vi.fn() }
const ctx = { waitUntil: vi.fn() }
const env = {}

beforeEach(() => {
  cache.match.mockReset().mockResolvedValue(undefined)
  cache.put.mockReset().mockResolvedValue(undefined)
  ctx.waitUntil.mockReset()
  vi.stubGlobal('caches', { default: cache })
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const jsonResponse = (json, status = 200) => new Response(JSON.stringify(json), { status, headers: { 'content-type': 'application/json' } })
const stubFetch = (makeResponse) => {
  const spy = vi.fn().mockImplementation(async (url) => makeResponse(String(url)))
  vi.stubGlobal('fetch', spy)
  return spy
}
const putTags = () => cache.put.mock.calls.map(([, res]) => res.headers.get('cache-tag'))
// an SWR entry older than any soft TTL: served, then refreshed in the background
const staleEntry = (data) => jsonResponse({ __swr: true, storedAt: Date.now() - 7 * 86400 * 1000, data })
const runBackgroundRefreshes = () => Promise.all(ctx.waitUntil.mock.calls.map(([p]) => p))

describe('hostCacheTag', () => {
  it('is host-<hostname>, lowercase, without scheme or port', () => {
    expect(hostCacheTag('shop.example.com')).toBe(TAG)
    expect(hostCacheTag('Shop.EXAMPLE.com')).toBe(TAG)
    expect(hostCacheTag('shop.example.com:3000')).toBe(TAG)
    expect(hostCacheTag('https://Shop.Example.com:8443')).toBe(TAG)
    expect(hostCacheTag('http://shop.example.com/some/path?x=1')).toBe(TAG)
    expect(hostCacheTag('shop.example.com.')).toBe(TAG)
  })

  it('is null without a host', () => {
    expect(hostCacheTag('')).toBeNull()
    expect(hostCacheTag(null)).toBeNull()
    expect(hostCacheTag(undefined)).toBeNull()
  })
})

describe('Cache-Tag on every per-host entry', () => {
  it('/current lookup: tagged with the hostname of its origin key', async () => {
    stubFetch(() => jsonResponse({ error: false, result: { code: 'shop' } }))
    const code = await validateProjectViaCurrent(config, '_', env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(code).toBe('shop')
    expect(cache.put).toHaveBeenCalledTimes(1)
    expect(cache.put.mock.calls[0][0].url).toContain(`origin=${encodeURIComponent(ORIGIN)}`)
    expect(putTags()).toEqual([TAG])
  })

  it('/current lookup: a background SWR refresh keeps the tag', async () => {
    cache.match.mockImplementation(async () => staleEntry({ code: 'shop' }))
    stubFetch(() => jsonResponse({ error: false, result: { code: 'shop' } }))
    expect(await validateProjectViaCurrent(config, '_', env, ctx, ORIGIN, `${ORIGIN}/`)).toBe('shop')
    await runBackgroundRefreshes()
    expect(putTags()).toEqual([TAG])
  })

  it('SEO: tagged with the hostname of its key', async () => {
    stubFetch(() => jsonResponse({ error: false, result: { title: { innerHtml: 'Shop' } } }))
    await fetchSeo(config, '/seo/general', env, ctx, 'Shop.Example.com')
    expect(putTags()).toEqual([TAG])
  })

  it('SEO: a background SWR refresh keeps the tag', async () => {
    cache.match.mockImplementation(async () => staleEntry({ title: { innerHtml: 'Old' } }))
    stubFetch(() => jsonResponse({ error: false, result: { title: { innerHtml: 'New' } } }))
    const seo = await fetchSeo(config, '/seo/general', env, ctx, HOSTNAME)
    expect(seo.title.innerHtml).toBe('Old')
    await runBackgroundRefreshes()
    expect(putTags()).toEqual([TAG])
    expect(await cache.put.mock.calls[0][1].clone().json()).toMatchObject({ __swr: true, data: { title: { innerHtml: 'New' } } })
  })

  it('first_load: tagged with the hostname of its origin key', async () => {
    stubFetch(() => jsonResponse({ error: false, result: { site: { id: 1 } } }))
    expect(await fetchFirstLoad(config, env, ctx, ORIGIN, `${ORIGIN}/`)).toEqual({ site: { id: 1 } })
    expect(putTags()).toEqual([TAG])
  })

  it('sitemap: keyed by host and tagged with it, keeping its own headers', async () => {
    const fetchSpy = stubFetch(() => new Response(SITEMAP_XML, { status: 200, headers: { 'content-type': 'application/xml' } }))
    const sitemap = await fetchSitemap(config, env, ctx, ORIGIN, `${ORIGIN}/sitemap.xml`)
    expect(sitemap.xml).toBe(SITEMAP_XML)

    const [requestUrl, requestInit] = fetchSpy.mock.calls[0]
    expect(requestUrl).toContain(`url=${encodeURIComponent(ORIGIN)}`)
    expect(requestInit.headers['x-domain-x']).toBe(ORIGIN)
    expect(requestInit.headers.origin).toBe(ORIGIN)
    expect(requestInit.headers.referer).toBe(`${ORIGIN}/sitemap.xml`)

    const [req, res] = cache.put.mock.calls[0]
    expect(req.url).toContain(`host=${HOSTNAME}`)
    expect(res.headers.get('cache-tag')).toBe(TAG)
    expect(res.headers.get('content-type')).toBe('text/xml; charset=UTF-8')
    expect(res.headers.get('cache-control')).toMatch(/s-maxage=\d+/)
    expect(await res.text()).toBe(SITEMAP_XML)
  })

  it('sitemap: two hosts get separate cache keys', async () => {
    stubFetch(() => new Response(SITEMAP_XML, { status: 200, headers: { 'content-type': 'application/xml' } }))
    await fetchSitemap(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    await fetchSitemap(config, env, ctx, 'https://other.example.com', 'https://other.example.com/')
    const keys = cache.put.mock.calls.map(([req]) => req.url)
    expect(keys[0]).toContain(`host=${HOSTNAME}`)
    expect(keys[1]).toContain('host=other.example.com')
    expect(keys[0]).not.toBe(keys[1])
  })

  it('sitemap: a cached entry for the host is served without calling the API again', async () => {
    cache.match.mockImplementation(async (request) =>
      request.url.includes(`host=${HOSTNAME}`) ? new Response(SITEMAP_XML) : undefined)
    const fetchSpy = stubFetch(() => new Response(SITEMAP_XML, { status: 200, headers: { 'content-type': 'application/xml' } }))
    const sitemap = await fetchSitemap(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(sitemap.xml).toBe(SITEMAP_XML)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('i18n (per project): no Cache-Tag', async () => {
    stubFetch(() => jsonResponse({ error: false, result: [] }))
    const i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n).toMatchObject({ project: 'shop' })
    expect(cache.put).toHaveBeenCalledTimes(2)
    expect(putTags()).toEqual([null, null])
  })

  // a project without a referral program answers 404; the page gets that answer as it is
  it('i18n: the referral conditions of a project without a program are injected, not left to a 404 in the browser', async () => {
    const notAvailable = { error: true, result: ['The referral program is not available.'], error_codes: ['referral_program.not_available'] }
    const fetchSpy = stubFetch((url) => url.includes('/referral_program/conditions') ? jsonResponse(notAvailable, 404) : jsonResponse({ error: false, result: [] }))
    const i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.referral_conditions).toEqual(notAvailable)
    expect(fetchSpy.mock.calls.some(([url]) => url.includes('/referral_program/conditions'))).toBe(true)
  })

  it('i18n: the referral conditions of a project with a program are injected too, and nothing else is taken for them', async () => {
    const program = { error: false, result: { status: 'active', coupon_mode: 'exclusive', participants: {} } }
    stubFetch((url) => url.includes('/referral_program/conditions') ? jsonResponse(program) : jsonResponse({ error: false, result: [] }))
    expect((await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)).referral_conditions).toEqual(program)

    // an answer that is not the conditions (what any other endpoint would say) is dropped
    stubFetch(() => jsonResponse({ error: false, result: [] }))
    expect((await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)).referral_conditions).toBeUndefined()
  })

  it('i18n: a 404 on the referral conditions that is not "no program" (an unknown route) is not injected', async () => {
    stubFetch((url) => url.includes('/referral_program/conditions') ? jsonResponse({ error: true, result: 'Not found' }, 404) : jsonResponse({ error: false, result: [] }))
    const i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.referral_conditions).toBeUndefined()
    expect(i18n.translations).toBeDefined()
  })
})

// after the rewards change in the Dashboard, a page never promises the old amounts for long
describe('boot i18n: referral conditions are never served stale while the API can answer', () => {
  const oldProgram = { error: false, result: { status: 'active', participants: { referrer: { amount: 5 } } } }
  const newProgram = { error: false, result: { status: 'active', participants: { referrer: { amount: 8 } } } }
  const translations = { error: false, result: { HOME: 'Home' } }
  const entryAged = (data, seconds) => jsonResponse({ __swr: true, storedAt: Date.now() - seconds * 1000, data })
  const isReferral = (url) => url.includes('/referral_program/conditions')
  const cachedAged = (seconds, { referral = oldProgram, i18n = translations } = {}) =>
    cache.match.mockImplementation(async (request) => request.url.includes('kind=referral_conditions')
      ? entryAged(referral, seconds)
      : entryAged(i18n, seconds))
  const referralFetches = (spy) => spy.mock.calls.filter(([url]) => isReferral(String(url))).length

  it('a fresh entry is served from the cache without asking the API', async () => {
    cachedAged(10)
    const fetchSpy = stubFetch(() => jsonResponse(newProgram))
    const i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.referral_conditions).toEqual(oldProgram)
    expect(i18n.translations).toEqual(translations)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(ctx.waitUntil).not.toHaveBeenCalled()
  })

  it('an entry older than 60 s (REFERRAL_CONDITIONS_TTL) is read again now and the new rewards are served', async () => {
    cachedAged(61)
    const fetchSpy = stubFetch((url) => isReferral(url) ? jsonResponse(newProgram) : jsonResponse(translations))
    const i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.referral_conditions).toEqual(newProgram)
    expect(referralFetches(fetchSpy)).toBe(1)
    // and the new answer replaces the cached one
    await runBackgroundRefreshes()
    const written = await Promise.all(cache.put.mock.calls
      .filter(([req]) => req.url.includes('kind=referral_conditions'))
      .map(([, res]) => res.clone().json()))
    expect(written).toEqual([expect.objectContaining({ __swr: true, data: newProgram })])
  })

  it('the soft TTL follows REFERRAL_CONDITIONS_TTL', async () => {
    cachedAged(20)
    const fetchSpy = stubFetch((url) => isReferral(url) ? jsonResponse(newProgram) : jsonResponse(translations))
    const i18n = await fetchBootI18n(config, { REFERRAL_CONDITIONS_TTL: '15' }, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.referral_conditions).toEqual(newProgram)
    expect(referralFetches(fetchSpy)).toBe(1)
  })

  it('a program turned off (404 not available) replaces a stale program at once', async () => {
    cachedAged(120)
    const notAvailable = { error: true, result: ['The referral program is not available.'], error_codes: ['referral_program.not_available'] }
    stubFetch((url) => isReferral(url) ? jsonResponse(notAvailable, 404) : jsonResponse(translations))
    expect((await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)).referral_conditions).toEqual(notAvailable)
  })

  it.each([
    ['a 503', () => jsonResponse({ error: true, result: 'down' }, 503)],
    ['a timeout or network failure', () => { throw new DOMException('The operation timed out.', 'TimeoutError') }],
    ['an answer that is not the conditions', () => jsonResponse({ error: false, result: [] })]
  ])('when the live read fails (%s), the stale rewards stand in and the failure is not cached', async (_, failure) => {
    cachedAged(120)
    stubFetch((url) => isReferral(url) ? failure() : jsonResponse(translations))
    expect((await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)).referral_conditions).toEqual(oldProgram)
    await runBackgroundRefreshes()
    expect(cache.put.mock.calls.some(([req]) => req.url.includes('kind=referral_conditions'))).toBe(false)
  })

  it('translations and languages keep stale-while-revalidate: past 60 s they are still fresh, past FIRST_LOAD_TTL served stale and refreshed in the background', async () => {
    const newTranslations = { error: false, result: { HOME: 'Inicio' } }
    cachedAged(120)
    let fetchSpy = stubFetch((url) => isReferral(url) ? jsonResponse(newProgram) : jsonResponse(newTranslations))
    let i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.translations).toEqual(translations)
    expect(fetchSpy.mock.calls.length).toBe(1) // only the referral conditions
    expect(ctx.waitUntil.mock.calls.length).toBeGreaterThan(0)

    cache.put.mockClear()
    ctx.waitUntil.mockReset()
    cachedAged(301)
    fetchSpy = stubFetch((url) => isReferral(url) ? jsonResponse(newProgram) : jsonResponse(newTranslations))
    i18n = await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(i18n.translations).toEqual(translations)
    expect(i18n.languages_default).toEqual(translations)
    expect(i18n.referral_conditions).toEqual(newProgram)
    await runBackgroundRefreshes()
    const refreshed = cache.put.mock.calls.filter(([req]) => /kind=(translations|languages_default)/.test(req.url))
    expect(refreshed).toHaveLength(2)
  })
})

describe('nothing is cached from a failed upstream answer', () => {
  const failures = [404, 500, 503]

  it.each(failures)('/current: not cached on %i', async (status) => {
    stubFetch(() => jsonResponse({ error: true, result: 'x' }, status))
    await validateProjectViaCurrent(config, '_', env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(cache.put).not.toHaveBeenCalled()
  })

  it.each(failures)('SEO: not cached on %i', async (status) => {
    stubFetch(() => jsonResponse({ error: false, result: { title: {} } }, status))
    expect(await fetchSeo(config, '/seo/general', env, ctx, HOSTNAME)).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it.each(failures)('first_load: not cached on %i', async (status) => {
    stubFetch(() => jsonResponse({ error: false, result: { site: {} } }, status))
    expect(await fetchFirstLoad(config, env, ctx, ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it.each(failures)('sitemap: not cached on %i', async (status) => {
    stubFetch(() => new Response(SITEMAP_XML, { status }))
    expect(await fetchSitemap(config, env, ctx, ORIGIN, `${ORIGIN}/sitemap.xml`)).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it.each(failures)('i18n: not cached on %i', async (status) => {
    stubFetch(() => jsonResponse({ error: false, result: [] }, status))
    expect(await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('first_load: a 200 answering error: true is not cached', async () => {
    stubFetch(() => jsonResponse({ error: true, result: 'Project not found' }))
    expect(await fetchFirstLoad(config, env, ctx, ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('/current, SEO and i18n: a 200 answering error: true is not cached', async () => {
    stubFetch(() => jsonResponse({ error: true, result: ['ERROR'] }))
    await validateProjectViaCurrent(config, '_', env, ctx, ORIGIN, `${ORIGIN}/`)
    await fetchSeo(config, '/seo/general', env, ctx, HOSTNAME)
    await fetchBootI18n(config, env, ctx, ORIGIN, `${ORIGIN}/`)
    expect(cache.put).not.toHaveBeenCalled()
  })

  it('a failed background SWR refresh keeps the stale entry instead of caching the failure', async () => {
    cache.match.mockImplementation(async () => staleEntry({ title: { innerHtml: 'Old' } }))
    stubFetch(() => jsonResponse({ error: true, result: 'down' }, 502))
    expect((await fetchSeo(config, '/seo/general', env, ctx, HOSTNAME)).title.innerHtml).toBe('Old')
    await runBackgroundRefreshes()
    expect(ctx.waitUntil).toHaveBeenCalled()
    expect(cache.put).not.toHaveBeenCalled()
  })
})
