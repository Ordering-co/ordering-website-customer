import { describe, expect, it, vi } from 'vitest'
import { handleAgentSearch, isAgentSearchRequest } from '../../../worker/agent-search.js'
import { agentSearchCitation, agentSearchInstanceId, agentSearchSiteFromFirstLoad, resolveAgentSearchCatalogSite, resolveAgentSearchSite } from '../../../worker/agent-search-site.js'

const firstLoad = (host, { alias, projectId = 42, siteId = 15, code = 'pizzashop' } = {}) => ({
  store_private: false,
  website_search_scope: { project_id: projectId, project_code: 'orderingv1' },
  site: {
    id: siteId,
    code,
    domain: host,
    temporal_domain: alias,
    product_status: 'active',
    type: 'web_marketplace_26',
    deployment_provider_settings: { worker_name: 'website-marketplace-theming' }
  }
})
const envForSearch = ({ status = 204, chunks = [] } = {}) => {
  const search = vi.fn(async () => ({ chunks }))
  const fetch = vi.fn(async () => new Response(null, { status }))
  return {
    search,
    fetch,
    AGENT_SEARCH_JOBS: { idFromName: vi.fn(id => id), get: vi.fn(() => ({ fetch })) },
    AGENT_SEARCH_INDEXES: { get: vi.fn(() => ({ search })) },
    AGENT_SEARCH_RATE_LIMITER: { limit: vi.fn(async () => ({ success: true })) }
  }
}
const request = (host, query, options) => new Request(`https://${host}/api/search${query}`, {
  headers: { 'CF-Connecting-IP': '192.0.2.10', 'X-App-X': 'untrusted-other-site', 'X-Domain-X': 'https://other.example.com' },
  ...options
})

describe('agent search site authority', () => {
  it('uses one trusted fresh Core read with the request hostname and respects the project id', async () => {
    const domain = 'shop.example.com'
    const siteFromCore = firstLoad(domain)
    const fetch = vi.fn(async () => Response.json({ error: false, result: siteFromCore }))
    const site = await resolveAgentSearchSite(domain, { API_URL: 'https://api.example.com' }, fetch)
    expect(site).toMatchObject({ host: domain, origin: `https://${domain}`, projectId: 42, project: 'orderingv1', siteId: 15, siteCode: 'pizzashop' })
    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, init] = fetch.mock.calls[0]
    expect(new URL(url).pathname).toBe('/v400/en/_/frontends/first_load')
    expect(new URL(url).searchParams.get('project_cache')).toBe('disable')
    expect(new URL(url).searchParams.get('params')).toContain('website_search_scope')
    expect(init.headers).toEqual({ accept: 'application/json', origin: `https://${domain}`, referer: `https://${domain}/`, 'x-domain-x': `https://${domain}` })
    expect(init.redirect).toBe('manual')
  })

  it('reads a legacy catalog theme only for the same verified site and project', async () => {
    const host = 'franchise.example.com'
    const scope = firstLoad(host)
    scope.site.type = 'franchiseweb'
    scope.site.deployment_provider_settings.worker_name = 'website-franchises'
    const typed = payload => Response.json({ error: false, result: payload })
    const legacyTheme = { website_theme: { components: { franchise_slug: 'local-franchise' } } }
    const fetch = vi.fn()
      .mockResolvedValueOnce(typed(scope))
      .mockResolvedValueOnce(typed({ ...scope, theme: legacyTheme }))
    const env = { API_URL: 'https://api.example.com' }
    expect(await resolveAgentSearchCatalogSite(host, env, fetch)).toMatchObject({ legacyTheme })
    expect(fetch.mock.calls.map(([url]) => new URL(url).searchParams.get('theme_version'))).toEqual(['2', '1'])
    fetch.mockResolvedValueOnce(typed(scope)).mockResolvedValueOnce(typed({
      ...scope, website_search_scope: { project_id: 43, project_code: 'other' }
    }))
    await expect(resolveAgentSearchCatalogSite(host, env, fetch)).rejects.toThrow('site scope changed')
  })

  it('rejects mismatched, unverified, private, archived or differently routed sites', () => {
    const domain = 'shop.example.com'
    const live = firstLoad(domain)
    for (const value of [
      { ...live, store_private: true },
      { ...live, theme: { version: 2, values: { site: { tracking_only: true } } } },
      { ...live, store_private: undefined },
      { ...live, inactive_project: { reason: 'archived' } },
      { ...live, website_search_scope: undefined },
      { ...live, site: { ...live.site, domain: 'another.example.com' } },
      { ...live, site: { ...live.site, product_status: 'archived' } },
      { ...live, site: { ...live.site, type: 'dashboardweb' } },
      { ...live, site: { ...live.site, deployment_provider_settings: { worker_name: 'dashboard' } } }
    ]) expect(agentSearchSiteFromFirstLoad(domain, value)).toBeNull()
  })
})

describe('agent search endpoint', () => {
  const shop = 'shop.example.com'
  const alias = 'shop-market.my-sites.app'
  const other = 'other.example.com'
  const verified = firstLoad(shop, { alias })
  const otherVerified = firstLoad(other, { projectId: 43 })
  const findSite = async (host) => ({
    origin: `https://${host}`,
    ...agentSearchSiteFromFirstLoad(host, host === other ? otherVerified : verified)
  })

  it('turns off both public search paths before resolving a site or querying Cloudflare', async () => {
    const env = { ...envForSearch(), AGENT_SEARCH_ENABLED: 'false' }
    const resolveSite = vi.fn(findSite)
    for (const path of ['/api/search', '/.well-known/search']) {
      const response = await handleAgentSearch(new Request(`https://${shop}${path}?q=pizza`), env, resolveSite)
      expect(response.status).toBe(404)
    }
    expect(resolveSite).not.toHaveBeenCalled()
    expect(env.AGENT_SEARCH_RATE_LIMITER.limit).not.toHaveBeenCalled()
    expect(env.search).not.toHaveBeenCalled()
  })

  it('uses the resolved site index for each request and shares it across the same site aliases', async () => {
    const managedKey = `site-doc-${'a'.repeat(64)}.md`
    const readFrom = envForSearch({
      chunks: [
        { item: { key: managedKey, metadata: { path: '/store/pizza' } }, text: 'Pizza on the menu' },
        { item: { key: managedKey, metadata: { path: '//other.example.com/private' } }, text: 'Never include this' },
        { item: { key: 'legacy.md', metadata: { path: '/other' } }, text: 'Never include this' }
      ]
    })
    for (const host of [shop, alias, other]) {
      const result = await handleAgentSearch(request(host, '?q=+pizza+'), readFrom, findSite)
      expect(result.status).toBe(200)
      expect(result.headers.get('content-type')).toBe('text/markdown; charset=UTF-8')
      expect(result.headers.get('cache-control')).toBe('no-store')
      expect(result.headers.get('x-robots-tag')).toBe('noindex')
      const body = await result.text()
      expect(body).toContain(`[Source](<https://${host}/store/pizza>)`)
      expect(body).not.toContain('Never include this')
    }
    const siteId = await agentSearchInstanceId(await findSite(shop))
    const otherId = await agentSearchInstanceId(await findSite(other))
    expect(readFrom.AGENT_SEARCH_INDEXES.get.mock.calls).toEqual([[siteId], [siteId], [otherId]])
    expect(siteId).not.toBe(otherId)
    expect(readFrom.search).toHaveBeenCalledWith({
      messages: [{ role: 'user', content: 'pizza' }],
      ai_search_options: { retrieval: { max_num_results: 8 }, query_rewrite: { enabled: false }, cache: { enabled: false } }
    })
  })

  it('does not contact the index for invalid queries, rate limits, private sites or pending indexes', async () => {
    const ready = envForSearch({ status: 404 })
    expect((await handleAgentSearch(request(shop, ''), ready, findSite)).status).toBe(400)
    expect((await handleAgentSearch(request(shop, '?q=un&q=deux'), ready, findSite)).status).toBe(400)
    expect((await handleAgentSearch(request(shop, '?q=x', { method: 'POST' }), ready, findSite)).headers.get('allow')).toBe('GET')
    expect(ready.AGENT_SEARCH_RATE_LIMITER.limit).not.toHaveBeenCalled()
    expect((await handleAgentSearch(request(shop, '?q=pizza'), ready, async () => null)).status).toBe(404)
    expect(ready.fetch).not.toHaveBeenCalled()
    expect((await handleAgentSearch(request(shop, '?q=pizza'), ready, findSite)).status).toBe(503)
    ready.AGENT_SEARCH_RATE_LIMITER.limit.mockResolvedValueOnce({ success: false })
    expect((await handleAgentSearch(request(shop, '?q=pizza'), ready, findSite)).status).toBe(429)
    expect(ready.search).not.toHaveBeenCalled()
    expect(ready.AGENT_SEARCH_INDEXES.get).not.toHaveBeenCalled()
  })

  it('handles only its two exact paths', () => {
    expect(isAgentSearchRequest(new URL(`https://${shop}/.well-known/search?q=pizza`))).toBe(true)
    expect(isAgentSearchRequest(new URL(`https://${shop}/api/search?q=pizza`))).toBe(true)
    expect(isAgentSearchRequest(new URL(`https://${shop}/.well-known/security.txt`))).toBe(false)
    expect(isAgentSearchRequest(new URL(`https://${shop}/api/search/`))).toBe(false)
  })

  it('only permits the configured store query in a legacy citation', () => {
    const site = { origin: `https://${shop}`, site: { business_url_template: '/store?slug=:business_slug' } }
    const citation = agentSearchCitation(site, '/store?slug=pizza_hut')
    expect(citation).toBe(`https://${shop}/store?slug=pizza_hut`)
    for (const path of [
      '/store?next=pizza_hut', '/store?slug=pizza_hut&next=elsewhere', '/other?slug=pizza_hut',
      '/store?slug=pizza_hut#menu', '/store?slug=%2fparty', '//elsewhere.example.com/store?slug=pizza_hut'
    ]) expect(agentSearchCitation(site, path)).toBeNull()
  })

  it('supports verified franchise sites on the legacy storefront worker', () => {
    const live = firstLoad(shop)
    live.site.deployment_provider_settings.worker_name = 'website-franchises'
    live.site.type = 'franchiseweb'
    expect(agentSearchSiteFromFirstLoad(shop, live)).toMatchObject({ projectId: 42, siteId: 15 })
  })
})
