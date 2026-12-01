import { afterEach, describe, expect, it, vi } from 'vitest'
import { readAgentSearchCatalogPage } from '../../../worker/agent-search-catalog.js'

const origin = 'https://public.example.test'
const verifiedSite = {
  host: 'public.example.test',
  origin,
  project: 'tenant',
  projectId: 100,
  siteId: 56,
  siteCode: 'verified-site',
  site: { id: 56, name: 'Test Marketplace', code: 'verified-site', business: null, franchise: null },
  config: { project: 'tenant', app_id: 'generic-app', api: { url: 'https://core.example.test', language: 'en', version: 'v400' } }
}

const schedule = [null, { enabled: true, lapses: [{ open: { hour: 9, minute: 30 }, close: { hour: 14, minute: 0 } }] }]
const store = (slug, fields = {}) => ({
  id: 32,
  slug,
  name: slug === 'pizza_hut' ? 'Pizza Hut' : slug,
  enabled: true,
  snooze_until: null,
  online_ordering: true,
  schedule,
  timezone: 'America/Chicago',
  available_menus_count: 1,
  available_products_count: 1,
  categories: [{ id: 10, name: 'Pizzas', products: [{ id: 12, enabled: true, is_hidden: false, name: 'Pepperoni pizza' }] }],
  reviews: [{ name: 'private-reviewer', user: { email: 'private-review@example.test' } }],
  ...fields
})

const page = (result, { current = 1, size = 2, total = result.length } = {}) => Response.json({
  error: false,
  result,
  pagination: {
    current_page: current,
    page_size: size,
    total,
    total_pages: Math.max(1, Math.ceil(total / size)),
    from: total ? (current - 1) * size + 1 : 0,
    to: Math.min(current * size, total)
  }
})

const xml = (locs) => new Response(
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  locs.map((loc) => `<url><loc>${loc}</loc><priority>${loc === `${origin}/home` ? '1.0' : '0.8'}</priority></url>`).join('') + '</urlset>'
)

const upstream = (dispatch) => {
  vi.stubGlobal('fetch', async (input, init) => {
    const url = new URL(input)
    const headers = new Headers(init.headers)
    expect(url.origin).toBe('https://core.example.test')
    expect(url.pathname).toMatch(/^\/v400\/en\/tenant\//)
    expect(headers.get('x-app-x')).toBe('verified-site')
    expect(headers.get('x-domain-x')).toBeNull()
    expect(headers.get('origin')).toBeNull()
    expect(headers.get('authorization')).toBeNull()
    expect(headers.get('cookie')).toBeNull()
    expect(headers.get('x-preview-token-x')).toBeNull()
    expect(init.redirect).toBe('manual')
    return dispatch(url.pathname.slice('/v400/en/tenant/'.length), url.searchParams)
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('readAgentSearchCatalogPage', () => {
  it('indexes marketplace stores from the same-host sitemap with a distinct citation across pages', async () => {
    upstream((path, params) => {
      if (path === 'xml/sitemap') {
        expect(params.get('url')).toBe(origin)
        return xml([
          `${origin}/home`,
          `${origin}/store/pizza_hut?category=1&amp;product=2`,
          `${origin}/store/pizza_hut`,
          `${origin}/store/pizza_hut`,
          `${origin}/store/apple`,
          `${origin}/store/zebra`,
          'https://outside.example.test/store/foreign',
          `${origin}/store/bad%2fpath`,
          `${origin}/checkout/secret`,
          `${origin}/pages/public-page`
        ])
      }
      const slug = path.split('/')[1]
      expect(['pizza_hut', 'apple', 'zebra']).toContain(slug)
      expect(params.get('ignore_menu_schedule')).toBe('1')
      return Response.json({ error: false, result: store(slug) })
    })
    const first = await readAgentSearchCatalogPage(verifiedSite)
    const second = await readAgentSearchCatalogPage(verifiedSite, JSON.parse(JSON.stringify(first.nextCursor)))
    expect(first.documents.map(({ path }) => path)).toEqual(['/store/apple', '/store/pizza_hut'])
    expect(second.documents.map(({ path }) => path)).toEqual(['/store/zebra'])
    expect(second.nextCursor).toBeNull()
    const pizza = first.documents[1]
    expect(pizza.title).toBe('Pizza Hut')
    expect(pizza.markdown).toContain('Pepperoni pizza')
    expect(pizza.markdown).toContain('Monday: 09:30–14:00')
    expect(pizza.markdown).not.toContain('private-review')
  })

  it('uses the single-store scope and a single canonical menu path', async () => {
    const site = {
      ...verifiedSite,
      site: { ...verifiedSite.site, business: { id: 32, slug: 'pizza_hut' } },
      theme: { version: 2, values: { site: { mode: 'single_store', experience: 'full_website', business_slug: 'pizza_hut' } } }
    }
    upstream((path) => {
      expect(path).toBe('business/32')
      return Response.json({ error: false, result: store('pizza_hut') })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/pizza_hut'])
    expect(result.nextCursor).toBeNull()
  })

  it('gives the site sitemap more time than an individual store lookup', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout')
    upstream(path => {
      const isSitemap = path === 'xml/sitemap'
      expect(timeout).toHaveBeenLastCalledWith(isSitemap ? 15_000 : 8000)
      return isSitemap
        ? xml([`${origin}/home`, `${origin}/store/pizza_hut`])
        : Response.json({ error: false, result: store('pizza_hut') })
    })
    try {
      const result = await readAgentSearchCatalogPage(verifiedSite)
      expect(result.documents).toHaveLength(1)
    } finally {
      timeout.mockRestore()
    }
  })

  it('uses the configured store query only', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, business_url_template: '/store?restaurant=:business_slug' } }
    upstream((path) => {
      if (path === 'xml/sitemap') {
        return xml([
        `${origin}/home`,
        `${origin}/store?restaurant=pizza_hut`,
        `${origin}/store?restaurant=private&amp;integration_token=secret`,
        `${origin}/store?store=wrong-param`,
        `${origin}/store?restaurant=fragment#private`
        ])
      }
      expect(path).toBe('business/pizza_hut')
      return Response.json({ error: false, result: store('pizza_hut') })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store?restaurant=pizza_hut'])
  })

  it('uses a raw modern business id when the reverse relation is absent', async () => {
    const site = {
      ...verifiedSite,
      site: { ...verifiedSite.site, business_id: 32, franchise_id: null },
      theme: { version: 2, values: { site: { mode: 'single_store', business_slug: 'pizza_hut' } } }
    }
    upstream((path) => {
      expect(path).toBe('business/32')
      return Response.json({ error: false, result: store('pizza_hut') })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/pizza_hut'])
  })

  it('cites a legacy franchise store path without requiring a v2 theme', async () => {
    const site = {
      ...verifiedSite,
      site: {
        ...verifiedSite.site,
        type: 'franchiseweb',
        franchise: { id: 17, slug: 'brand' },
        deployment_provider_settings: { worker_name: 'website-franchises' }
      }
    }
    upstream((path) => {
      if (path === 'franchises/17/businesses') return page([{ id: 32, slug: 'west' }])
      expect(path).toBe('business/32')
      return Response.json({ error: false, result: store('west', { franchise_id: 17 }) })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/west'])
  })

  it('uses the published v1 single-store scope for a legacy Ordering website', async () => {
    const site = {
      ...verifiedSite,
      site: { ...verifiedSite.site, type: 'orderingweb', deployment_provider_settings: { worker_name: 'website-marketplace' } },
      legacyTheme: { values: { my_products: { components: { website_theme: { components: { type: 'single_store', business_slug: 'pizza_hut' } } } } } }
    }
    upstream((path) => {
      expect(path).toBe('business/pizza_hut')
      return Response.json({ error: false, result: store('pizza_hut') })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/pizza_hut'])
  })

  it('uses the franchise id injected into the v1 storefront runtime', async () => {
    const site = {
      ...verifiedSite,
      site: { ...verifiedSite.site, type: 'web_marketplace_26', deployment_provider_settings: { worker_name: 'website-marketplace-2' } },
      legacyTheme: { values: { my_products: { components: { website_theme: { components: { franchise_id: 17 } } } } } }
    }
    upstream((path) => {
      if (path === 'franchises/17/businesses') return page([{ id: 32, slug: 'west' }])
      expect(path).toBe('business/32')
      return Response.json({ error: false, result: store('west', { franchise_id: 17 }) })
    })
    const result = await readAgentSearchCatalogPage(site)
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/west'])
  })

  it('cannot fall back to a marketplace for an unbound legacy franchise', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, type: 'franchiseweb' } }
    upstream(() => { throw new Error('A franchise without a binding cannot enumerate the project') })
    await expect(readAgentSearchCatalogPage(site)).rejects.toThrow(/scope/)
  })

  const legacyFranchiseWorkerSite = {
    ...verifiedSite,
    site: {
      ...verifiedSite.site,
      type: 'franchiseweb',
      deployment_provider_settings: { worker_name: 'website-franchises' }
    },
    theme: { version: 2, values: { site: { mode: 'marketplace', business_slug: '', franchise_id: null, franchise_slug: '' } } }
  }
  const legacyThemeWith = (components) => ({ my_products: { components: { website_theme: { components } } } })

  it.each([
    null,
    legacyThemeWith({ type: 'marketplace', business_slug: '', franchise_slug: '' })
  ])('uses only the verified public sitemap for an unbound legacy marketplace', async (legacyTheme) => {
    upstream((path) => {
      if (path === 'xml/sitemap') {
        return xml([`${origin}/home`, `${origin}/store/pizza_hut`, 'https://outside.example.test/store/foreign'])
      }
      expect(path).toBe('business/pizza_hut')
      return Response.json({ error: false, result: store('pizza_hut') })
    })
    const result = await readAgentSearchCatalogPage({ ...legacyFranchiseWorkerSite, legacyTheme })
    expect(result.documents.map(({ path }) => path)).toEqual(['/store/pizza_hut'])
  })

  it.each([
    undefined,
    legacyThemeWith({ type: 'franchise' }),
    legacyThemeWith({ type: 'marketplace', franchise_slug: 'other-franchise' }),
    legacyThemeWith({ type: 'marketplace', business_slug: 'other-store' })
  ])('rejects unverified or conflicting legacy marketplace settings', async (legacyTheme) => {
    const fetchCore = vi.fn()
    vi.stubGlobal('fetch', fetchCore)
    await expect(readAgentSearchCatalogPage({ ...legacyFranchiseWorkerSite, legacyTheme })).rejects.toThrow(/scope/)
    expect(fetchCore).not.toHaveBeenCalled()
  })

  it('uses authoritative franchise pagination and location routes', async () => {
    const site = {
      ...verifiedSite,
      site: { ...verifiedSite.site, franchise: { id: 17, slug: 'brand' } },
      theme: { version: 2, values: { site: { mode: 'franchise', experience: 'full_website', franchise_id: 17 } } }
    }
    upstream((path, params) => {
      if (path === 'franchises/17/businesses') {
        const current = Number(params.get('page'))
        return current === 1
          ? page([{ id: 30, slug: 'east' }, { id: 31, slug: 'north' }], { total: 3 })
          : page([{ id: 32, slug: 'west' }], { current: 2, total: 3 })
      }
      const id = Number(path.split('/')[1])
      const slug = { 30: 'east', 31: 'north', 32: 'west' }[id]
      expect(slug).toBeTruthy()
      return Response.json({ error: false, result: store(slug, { id, franchise_id: 17 }) })
    })
    const first = await readAgentSearchCatalogPage(site)
    const second = await readAgentSearchCatalogPage(site, first.nextCursor)
    expect(first.documents.map(({ path }) => path)).toEqual(['/locations/east', '/locations/north'])
    expect(second.documents.map(({ path }) => path)).toEqual(['/locations/west'])
    expect(second.nextCursor).toBeNull()
  })

  it('reports marketplace membership drift when resuming an older cursor', async () => {
    let locs = [`${origin}/home`, `${origin}/store/apple`, `${origin}/store/middle`, `${origin}/store/zebra`]
    upstream(path => path === 'xml/sitemap'
      ? xml(locs)
      : Response.json({ error: false, result: store(path.split('/')[1]) }))
    const first = await readAgentSearchCatalogPage(verifiedSite)
    locs = [...locs, `${origin}/store/added-behind-the-cursor`]
    await expect(readAgentSearchCatalogPage(verifiedSite, first.nextCursor)).rejects.toMatchObject({
      name: 'AgentSearchCatalogChangedError'
    })
  })

  it('reports when the franchise count changes before a continuation', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, franchise: { id: 17, slug: 'brand' } } }
    let total = 3
    upstream((path, params) => {
      if (path === 'franchises/17/businesses') {
        return Number(params.get('page')) === 1
          ? page([{ id: 30, slug: 'east' }, { id: 31, slug: 'north' }], { total })
          : page([{ id: 32, slug: 'west' }, { id: 33, slug: 'south' }], { current: 2, total })
      }
      const id = Number(path.split('/')[1])
      return Response.json({ error: false, result: store({ 30: 'east', 31: 'north' }[id], { id, franchise_id: 17 }) })
    })
    const first = await readAgentSearchCatalogPage(site)
    total = 4
    await expect(readAgentSearchCatalogPage(site, first.nextCursor)).rejects.toMatchObject({
      name: 'AgentSearchCatalogChangedError'
    })
  })

  it('throws on a silent partial franchise page', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, franchise: { id: 17, slug: 'brand' } } }
    upstream(() => page([{ id: 32, slug: 'west' }], { total: 3 }))
    await expect(readAgentSearchCatalogPage(site)).rejects.toThrow(/pagination/)
  })

  it('throws when a scoped business read fails', async () => {
    upstream((path) => path === 'xml/sitemap'
      ? xml([`${origin}/home`, `${origin}/store/pizza_hut`])
      : new Response(null, { status: 503 }))
    await expect(readAgentSearchCatalogPage(verifiedSite)).rejects.toThrow(/503/)
  })

  it('rejects a response for a different store id', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, business: { id: 32, slug: 'pizza_hut' } } }
    upstream(() => Response.json({ error: false, result: store('pizza_hut', { id: 88 }) }))
    await expect(readAgentSearchCatalogPage(site)).rejects.toThrow(/scope/)
  })

  it('throws when Core falls back to a project-wide sitemap', async () => {
    upstream(() => new Response(`<urlset><url><loc>${origin}/home</loc></url><url><loc>${origin}/store/pizza_hut</loc></url></urlset>`))
    await expect(readAgentSearchCatalogPage(verifiedSite)).rejects.toThrow(/sitemap/)
  })

  it('omits tracking-only sites without reading marketplace candidates', async () => {
    const site = {
      ...verifiedSite,
      theme: { version: 2, values: { site: { mode: 'marketplace', tracking_only: true } } }
    }
    upstream(() => { throw new Error('Tracking-only sites cannot read the public catalog') })
    await expect(readAgentSearchCatalogPage(site)).resolves.toEqual({ documents: [], nextCursor: null })
  })

  it('throws if Core omits products from a complete menu response', async () => {
    const site = { ...verifiedSite, site: { ...verifiedSite.site, business: { id: 32, slug: 'pizza_hut' } } }
    upstream(() => Response.json({ error: false, result: store('pizza_hut', { available_products_count: 2 }) }))
    await expect(readAgentSearchCatalogPage(site)).rejects.toThrow(/incomplete public menu/)
  })

  it('throws on a truncated sitemap even after receiving valid rows', async () => {
    upstream(() => new Response(`<urlset><url><loc>${origin}/home</loc></url><url><loc>${origin}/store/pizza_hut</loc></url>`))
    await expect(readAgentSearchCatalogPage(verifiedSite)).rejects.toThrow(/sitemap/)
  })
})
