import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { customNavigation, isLegalLink, navigationHref, resetSiteNavigationCache, useSiteNavigation } from '../siteNavigation'
// the page's API: only its root is read
// `__rootForTest`: the root another language gives (it has the language in it)
vi.mock('~components/contexts/LanguageContext', () => ({
  useLanguage: () => [{ language: { code: globalThis.__rootForTest?.split('/').at(-2) ?? 'en' } }, (key, fallback) => fallback ?? key]
}))
vi.mock('~components/contexts/ApiContext', () => ({
  useApi: () => {
    const root = globalThis.__rootForTest ?? 'https://api.test/v400/en/demo'
    return [{ root, language: root.split('/').at(-2), appId: 'app' }]
  }
}))

const link = (type, target, order, label = `${type}:${target}`) => ({ type, target, order, label })
const NAVIGATION = {
  source: 'custom',
  header: [link('order', '/order', 2, 'Order now'), link('page', 'our-story', 0), link('section', 'about', 1)],
  footer: [link('page', 'privacy', 3), link('order', '/order', 0), link('system', 'social', 2), link('page', 'our-story', 1)],
  faq: []
}

describe('customNavigation', () => {
  it('is null where the chrome stays as it was: no navigation, legacy and ordering only', () => {
    expect(customNavigation(null)).toBeNull()
    expect(customNavigation(undefined)).toBeNull()
    expect(customNavigation({ ...NAVIGATION, source: 'legacy' })).toBeNull()
    expect(customNavigation(NAVIGATION, { orderingOnly: true })).toBeNull()
  })

  it('orders the header and the footer by `order`, a tie keeping the API\'s order', () => {
    const { header, footer } = customNavigation({
      source: 'default',
      header: [link('page', 'b', 1), link('page', 'a', 0), link('page', 'c', 1), { target: 'no-type', order: 0 }],
      footer: [link('page', 'z', 5), link('page', 'y', 4)]
    })
    expect(header.map((l) => l.target)).toEqual(['a', 'b', 'c'])
    expect(footer.map((l) => l.target)).toEqual(['y', 'z'])
  })

  it('drops the links turned off (`enabled: false`) and keeps the ones that say nothing or are on', () => {
    const { header, footer } = customNavigation({
      source: 'custom',
      header: [{ ...link('page', 'off', 0), enabled: false }, { ...link('page', 'on', 1), enabled: true }, link('page', 'unsaid', 2)],
      footer: [{ ...link('page', 'off', 0), enabled: false }, link('page', 'unsaid', 1)]
    })
    expect(header.map((l) => l.target)).toEqual(['on', 'unsaid'])
    expect(footer.map((l) => l.target)).toEqual(['unsaid'])
  })

  it('keeps published legal links in the API order and with the API labels', () => {
    const { footer } = customNavigation(NAVIGATION)
    expect(footer.map((link) => `${link.type}:${link.target}`)).toEqual(['order:/order', 'page:our-story', 'system:social', 'page:privacy'])
    expect(footer.at(-1)).toBe(NAVIGATION.footer[0])
    for (const source of ['custom', 'default']) {
      expect(customNavigation({ source, header: [], footer: [] }).footer).toEqual([])
    }
  })

  it('knows the legal links', () => {
    expect(isLegalLink(link('page', 'terms', 0))).toBe(true)
    expect(isLegalLink(link('page', 'our-story', 0))).toBe(false)
    expect(isLegalLink(link('system', 'terms', 0))).toBe(false)
  })
})

describe('navigationHref', () => {
  it.each([
    [link('page', 'our-kitchen', 0), {}, '/page/our-kitchen'],
    [link('section', 'about', 0), {}, '/#landing-about'],
    [link('order', '/order', 0), {}, '/order'],
    [link('order', '/order', 0), { menuPath: '/menu' }, '/menu'],
    [link('system', '/gift-cards', 0), {}, '/gift-cards'],
    [link('external', 'https://example.com/x?a=1', 0), {}, 'https://example.com/x?a=1']
  ])('%j → %s', (item, options, href) => {
    expect(navigationHref(item, options)).toBe(href)
  })

  it('has no href for the footer\'s own elements nor for a target that is not safe', () => {
    expect(navigationHref(link('system', 'social', 0))).toBeNull()
    expect(navigationHref(link('system', 'app_badges', 0))).toBeNull()
    expect(navigationHref(link('external', 'javascript:alert(1)', 0))).toBeNull()
    expect(navigationHref(link('system', '//evil.example', 0))).toBeNull()
    expect(navigationHref(link('system', '/\\evil.example', 0))).toBeNull()
    expect(navigationHref(link('system', '/a b', 0))).toBeNull()
    expect(navigationHref(link('system', '/a\\b', 0))).toBeNull()
    expect(navigationHref(link('page', '', 0))).toBeNull()
    expect(navigationHref(link('unknown', 'x', 0))).toBeNull()
    expect(navigationHref(null)).toBeNull()
  })

  it('a page slug and a section key cannot carry a path or markup', () => {
    expect(navigationHref(link('page', 'a/b?c', 0))).toBe('/page/a%2Fb%3Fc')
    expect(navigationHref(link('section', 'a"><b', 0))).toBe('/#landing-ab')
  })
})

describe('useSiteNavigation', () => {
  const root = 'https://api.test/v400/en/demo'
  const answer = (result, init = {}) => vi.fn(async () => ({ ok: true, json: async () => ({ error: false, result }), ...init }))

  beforeEach(() => resetSiteNavigationCache())
  afterEach(() => {
    delete window.__SITE_NAVIGATION__
    delete globalThis.__rootForTest
    vi.unstubAllGlobals()
  })

  it('starts with what the Worker painted and asks for nothing', () => {
    window.__SITE_NAVIGATION__ = { ...NAVIGATION, language: 'en' }
    const fetchMock = answer(NAVIGATION)
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useSiteNavigation())
    expect(result.current).toEqual({ navigation: NAVIGATION, loading: false })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('the Worker\'s seed is for the language the page started in: another language reads the navigation again', async () => {
    window.__SITE_NAVIGATION__ = { ...NAVIGATION, language: 'en' }
    const spanish = { ...NAVIGATION, header: [link('page', 'nuestra-cocina', 0)] }
    const fetchMock = answer(spanish)
    vi.stubGlobal('fetch', fetchMock)
    const { result, rerender } = renderHook(() => useSiteNavigation())
    expect(result.current).toEqual({ navigation: NAVIGATION, loading: false })
    globalThis.__rootForTest = 'https://api.test/v400/es/demo'
    rerender()
    expect(result.current.loading).toBe(true)
    await waitFor(() => expect(result.current.navigation).toEqual(spanish))
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/v400/es/demo/site_content/navigation')
    // back to the first language: the seed's answer is kept, nothing asked
    globalThis.__rootForTest = undefined
    rerender()
    expect(result.current).toEqual({ navigation: NAVIGATION, loading: false })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('discards a navigation seed in another language at mount', async () => {
    window.__SITE_NAVIGATION__ = { ...NAVIGATION, language: 'en' }
    globalThis.__rootForTest = 'https://api.test/v400/es/demo'
    const spanish = { ...NAVIGATION, header: [link('page', 'nuestra-cocina', 0)] }
    const fetchMock = answer(spanish)
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useSiteNavigation())
    expect(result.current).toEqual({ navigation: null, loading: true })
    await waitFor(() => expect(result.current.navigation).toEqual(spanish))
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.test/v400/es/demo/site_content/navigation')
  })

  it('asks site_content/navigation once for two callers and keeps the answer for the session', async () => {
    const fetchMock = answer(NAVIGATION)
    vi.stubGlobal('fetch', fetchMock)
    const both = renderHook(() => [useSiteNavigation(), useSiteNavigation()])
    expect(both.result.current[0]).toEqual({ navigation: null, loading: true })
    await waitFor(() => expect(both.result.current[0].navigation).toEqual(NAVIGATION))
    expect(both.result.current[1].navigation).toEqual(NAVIGATION)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toBe(`${root}/site_content/navigation`)

    const later = renderHook(() => useSiteNavigation())
    expect(later.result.current).toEqual({ navigation: NAVIGATION, loading: false })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('a failed read is no navigation, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    const { result } = renderHook(() => useSiteNavigation())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.navigation).toBeNull()
  })

  it('an answer that is not a navigation is no navigation', async () => {
    vi.stubGlobal('fetch', answer([]))
    const { result } = renderHook(() => useSiteNavigation())
    await act(async () => {})
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.navigation).toBeNull()
  })
})
