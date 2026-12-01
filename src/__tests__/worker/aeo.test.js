import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONTENT_SIGNAL, buildLlmsTxt, withContentSignal } from '../../../worker/aeo.js'
import { fetchFirstLoad } from '../../../worker/seo.js'
import { fetchLandingData } from '../../../worker/landingData.js'
import { business } from '../../pages/Landing/__tests__/landingFixtures.js'

const state = vi.hoisted(() => ({ firstLoad: null, live: undefined, landing: null, reads: [] }))
vi.mock('../../../worker/seo.js', async (importOriginal) => ({
  ...(await importOriginal()),
  validateProjectViaCurrent: async (_config, project) => project,
  fetchFirstLoad: vi.fn(async (_config, _env, _ctx, _origin, _url, options) => (options?.fresh && state.live !== undefined ? state.live : state.firstLoad))
}))
vi.mock('../../../worker/landingData.js', async (importOriginal) => ({
  ...(await importOriginal()),
  fetchLandingData: vi.fn(async () => { state.reads.push('landing'); return state.landing })
}))

const day = (lapses) => ({ enabled: lapses.length > 0, lapses })
const landing = {
  mode: 'single_store',
  business: { ...business, schedule: [day([]), ...Array.from({ length: 6 }, () => day([{ open: { hour: 11, minute: 0 }, close: { hour: 22, minute: 0 } }]))] },
  services: { delivery: { enabled: true }, pickup: { enabled: true }, eatin: { enabled: false } },
  menu: [{ id: 3, name: 'Tacos', count: 2, dishes: [{ name: 'Birria\n## Tacos' }, { name: 'Carnitas' }] }],
  franchiseBusinesses: null,
  navigation: { faq: [{ order: 0, question: 'Do you cater?', answer: 'Yes, see /order.' }] }
}

const siteOf = (site) => ({
  theme: { version: 2, values: { site: { mode: 'single_store', experience: 'full_website', business_slug: 'casa-lupita', name: 'Casa Lupita', description: 'Street tacos.', ...site } } },
  site: { code: 'app', name: 'Casa Lupita' }
})

const assets = {
  fetch: async (request) => {
    const path = new URL(request.url).pathname
    if (path === '/config.json') return Response.json({ api: { url: 'https://api.ordering.test', version: 'v400', language: 'en' }, project: 'demo', app_id: 'app' })
    if (path === '/robots.txt') return new Response('# robots\nUser-agent: *\nDisallow:\n', { headers: { 'content-type': 'text/plain' } })
    return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
  }
}
const call = async (path) => {
  vi.resetModules()
  const { default: worker } = await import('../../../worker/index.js')
  const response = await worker.fetch(new Request(`https://tacos.example.com${path}`), { ASSETS: assets, PROJECT: 'demo' }, { waitUntil: vi.fn() })
  return { response, body: await response.text() }
}

beforeEach(() => {
  vi.clearAllMocks()
  state.firstLoad = siteOf()
  state.live = undefined
  state.landing = landing
  state.reads = []
})
afterEach(() => { vi.restoreAllMocks() })

describe('withContentSignal', () => {
  it('goes into the rules for everyone, once, and keeps rules that already declare one', () => {
    expect(withContentSignal('User-agent: *\nDisallow:\n')).toBe(`User-agent: *\n${CONTENT_SIGNAL}\nDisallow:\n`)
    expect(withContentSignal('User-agent: bot\nDisallow: /x\n')).toBe(`User-agent: *\n${CONTENT_SIGNAL}\nAllow: /\n\nUser-agent: bot\nDisallow: /x\n`)
    const own = 'User-agent: *\nContent-Signal: search=no\n'
    expect(withContentSignal(own)).toBe(own)
    expect(CONTENT_SIGNAL).toBe('Content-Signal: search=yes, ai-input=yes, ai-train=no')
  })
})

describe('worker /robots.txt', () => {
  it('a Full Website gets the content signal and the sitemap', async () => {
    const { body } = await call('/robots.txt')
    expect(body).toBe(`# robots\nUser-agent: *\n${CONTENT_SIGNAL}\nDisallow:\n\nSitemap: https://tacos.example.com/sitemap.xml\n`)
  })

  it.each([
    ['ordering only', siteOf({ experience: 'ordering_only' })],
    ['tracking only', siteOf({ tracking_only: true })],
    ['a private store', { ...siteOf(), store_private: true }],
    ['no first_load', null]
  ])('%s: as before', async (_label, firstLoad) => {
    state.firstLoad = firstLoad
    expect((await call('/robots.txt')).body).toBe('# robots\nUser-agent: *\nDisallow:\n\nSitemap: https://tacos.example.com/sitemap.xml\n')
  })
})

describe('worker /llms.txt', () => {
  it('a Full Website: who it is, how to order, where, when, the menu and the owner\'s questions, as plain text', async () => {
    const { response, body } = await call('/llms.txt')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/plain; charset=UTF-8')
    expect(body).toMatch(/^# Casa Lupita\n\n> Street tacos\.\n/)
    expect(body).toContain('- [Menu and online ordering](https://tacos.example.com/order): delivery, pickup')
    expect(body).toContain(`- Address: ${business.address}`)
    expect(body).toContain('- Monday: 11:00-22:00')
    expect(body).toContain('- Sunday: Closed')
    // a store's text never makes a heading of its own
    expect(body).toContain('- Tacos: Birria ## Tacos, Carnitas')
    expect(body).toContain('## Questions and answers\n\n### Do you cater?\n\nYes, see /order.\n')
  })

  it('reads first_load once and uses only its live name, description, business slug and site code', async () => {
    state.live = {
      ...siteOf({ name: 'Fresh Kitchen', description: 'Fresh menu.', business_slug: 'fresh-kitchen' }),
      site: { code: 'fresh-app' }
    }
    const { body } = await call('/llms.txt')
    expect(body).toMatch(/^# Fresh Kitchen\n\n> Fresh menu\.\n/)
    expect(fetchFirstLoad).toHaveBeenCalledTimes(1)
    expect(fetchFirstLoad.mock.calls[0][5]).toMatchObject({ fresh: true })
    expect(fetchLandingData).toHaveBeenCalledWith(expect.objectContaining({
      config: expect.objectContaining({ app_id: 'fresh-app' }),
      theme: state.live.theme,
      site: state.live.site
    }))
  })

  it('a private store, a failed live read or no data: nothing of the store, never cached', async () => {
    for (const [live, status] of [[{ ...siteOf(), store_private: true }, 404], [null, 503]]) {
      state.live = live
      const { response, body } = await call('/llms.txt')
      expect(response.status).toBe(status)
      expect(response.headers.get('cache-control')).toContain('no-store')
      expect(body).not.toContain('Casa')
    }
    expect(state.reads).toEqual([])
    state.live = undefined
    state.landing = null
    expect((await call('/llms.txt')).response.status).toBe(503)
  })

  it('any other site: the assets answer, as before', async () => {
    state.firstLoad = siteOf({ experience: 'ordering_only' })
    const { body } = await call('/llms.txt')
    expect(body).toBe('<!doctype html>')
    expect(state.reads).toEqual([])
  })
})

describe('buildLlmsTxt', () => {
  it('a franchise lists its locations; a marketplace only how to order', () => {
    const franchise = buildLlmsTxt({ origin: 'https://x.test', name: 'Taco [Group]', data: { mode: 'franchise', franchiseBusinesses: [{ name: 'Down]town', slug: 'down town', address: '1 Main' }] } })
    expect(franchise).toContain('## Locations\n\n- [Downtown](https://x.test/down%20town): 1 Main')
    const market = buildLlmsTxt({ origin: 'https://x.test', name: 'Eats', data: { mode: 'marketplace' } })
    expect(market).toBe('# Eats\n\n## Order online\n\n- [Stores and online ordering](https://x.test/order)\n- [Home page](https://x.test/)\n')
  })
})
