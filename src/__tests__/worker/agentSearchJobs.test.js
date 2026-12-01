import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { webcrypto } from 'node:crypto'
import { AgentSearchJobs, startAgentSearchSweep } from '../../../worker/agent-search-jobs.js'
import { resolveAgentSearchSite } from '../../../worker/agent-search-site.js'
import { AgentSearchCatalogChangedError, readAgentSearchCatalogPage } from '../../../worker/agent-search-catalog.js'
import { syncAgentSearchRewrites } from '../../../worker/agent-search-rewrite.js'

vi.mock('../../../worker/agent-search-site.js', async (load) => {
  const resolveAgentSearchSite = vi.fn()
  return {
    ...await load(),
    resolveAgentSearchSite,
    resolveAgentSearchCatalogSite: resolveAgentSearchSite,
    agentSearchCitation: (site, path) => path.startsWith('/') ? `https://${site.host}${path}` : null,
    agentSearchInstanceId: async (site) => `site-${site.projectId}-${site.siteId}`
  }
})
vi.mock('../../../worker/agent-search-catalog.js', async (load) => ({ ...await load(), readAgentSearchCatalogPage: vi.fn() }))
vi.mock('../../../worker/agent-search-rewrite.js', () => ({ syncAgentSearchRewrites: vi.fn() }))

const origin = 'https://internal-agent-search.test'
const candidate = (id, host, projectId = 1, siteId = 2) => ({ id, host, project_id: projectId, site_id: siteId })
const trusted = ({ host, project_id: projectId, site_id: siteId }) => ({ host, projectId, siteId })
const doc = (path, title, markdown) => ({ path, title, markdown })
const catalog = (documents = [], nextCursor = null) => ({ documents, nextCursor })
const notFound = (message) => Object.assign(new Error(message), { name: 'AiSearchNotFoundError' })

function memoryStorage () {
  const records = new Map()
  const save = (key, value) => records.set(key, structuredClone(value))
  let time = null
  return {
    get: async key => structuredClone(records.get(key)),
    put: async (key, value) => {
      if (typeof key === 'string') save(key, value)
      else for (const [name, value] of Object.entries(key)) save(name, value)
    },
    delete: async key => {
      for (const name of [key].flat()) records.delete(name)
    },
    list: async ({ prefix = '', startAfter = '', limit = Infinity } = {}) => new Map(
      [...records.keys()].filter(key => key.startsWith(prefix) && key > startAfter).sort().slice(0, limit).map(key => [key, structuredClone(records.get(key))])
    ),
    setAlarm: async value => { time = value },
    getAlarm: async () => time,
    runAlarm: () => { time = null }
  }
}

function fakeIndexes () {
  const instances = new Map()
  const operations = []
  let failUpload = false
  let uploadStatus = 'queued'
  let nextId = 0
  const executable = name => {
    const instance = instances.get(name)
    if (!instance) throw notFound('ai_search_not_found')
    return instance
  }
  return {
    instances,
    operations,
    failUploadAfterAccepting: () => { failUpload = true },
    setUploadStatus: value => { uploadStatus = value },
    create: async params => {
      operations.push(['create', params])
      instances.set(params.id, { ...params, created_at: new Date().toISOString(), items: new Map() })
    },
    get: name => ({
      info: async () => ({ id: executable(name).id, type: null, custom_metadata: executable(name).custom_metadata, created_at: executable(name).created_at }),
      items: {
        list: async ({ search, source }) => ({ result: [...executable(name).items.values()].filter(item => item.key.includes(search) && item.source_id === source), result_info: { total_count: executable(name).items.size } }),
        upload: async (key, content, { metadata }) => {
          const items = executable(name).items
          operations.push(['upload', name, key, content, metadata])
          if ([...items.values()].some(item => item.key === key)) throw new Error('item_key_already_exist')
          const id = String(++nextId)
          items.set(id, { id, key, content, metadata, source_id: 'builtin', status: uploadStatus, chunks_count: uploadStatus === 'completed' ? 1 : 0 })
          if (failUpload) {
            failUpload = false
            throw new Error('provider request interrupted')
          }
          return { id, key }
        },
        get: id => ({
          info: async () => {
            const item = executable(name).items.get(id)
            if (!item) throw notFound('item_not_found')
            return { ...item }
          }
        }),
        delete: async id => {
          operations.push(['delete', name, id])
          if (!executable(name).items.delete(id)) throw notFound('item_not_found')
        }
      }
    })
  }
}

function setup () {
  const objects = new Map()
  const indexes = fakeIndexes()
  const env = {
    API_URL: 'https://api.example.test/',
    WEBSITE_SEARCH_INVENTORY_KEY: 'sample-token',
    AGENT_SEARCH_INDEXES: indexes,
    AGENT_SEARCH_JOBS: {
      idFromName: name => name,
      get: name => ({ fetch: (input, init) => get(name).job.fetch(new Request(input, init)) })
    }
  }
  function get (name) {
    if (!objects.has(name)) {
      const storage = memoryStorage()
      const job = new AgentSearchJobs({ storage, id: { toString: () => name } }, env)
      objects.set(name, { job, storage })
    }
    return objects.get(name)
  }
  const fire = async name => {
    const { job, storage } = get(name)
    const time = await storage.getAlarm()
    expect(time).not.toBeNull()
    vi.setSystemTime(new Date(Math.max(time, Date.now())))
    storage.runAlarm()
    await job.alarm()
  }
  const fireUntil = async (name, predicate, limit = 30) => {
    for (let i = 0; i < limit && !(await predicate()); i++) await fire(name)
    expect(await predicate()).toBe(true)
  }
  const ready = async name => (await get(name).job.fetch(new Request(`${origin}/ready`))).status
  return { env, indexes, get, fire, fireUntil, ready, objects }
}

function inventory (pages) {
  const calls = []
  vi.stubGlobal('fetch', vi.fn(async (input, init) => {
    const req = new Request(input, { headers: init.headers })
    const url = new URL(req.url)
    expect(url.origin + url.pathname).toBe('https://api.example.test/v400/website_search/sites')
    expect(req.headers.get('X-Website-Search-Inventory-Key')).toBe('sample-token')
    expect(init.redirect).toBe('manual')
    const after = Number(url.searchParams.get('after'))
    calls.push(after)
    const page = pages.get(after)
    if (Array.isArray(page)) return page.shift()
    return Response.json(page)
  }))
  return calls
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-27T00:00:00Z'))
  vi.resetAllMocks()
  vi.stubGlobal('crypto', webcrypto)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Agent Search inventory sweep', () => {
  it('stops new sweeps and pending alarms while storefront search is off', async () => {
    const { env, indexes, get, fire, ready, objects } = setup()
    const row = candidate(1, 'public.example.test')
    await startAgentSearchSweep(env)
    await get('site-1-2').job.fetch(new Request(`${origin}/enqueue`, {
      method: 'POST',
      body: JSON.stringify({ host: row.host, projectId: 1, siteId: 2, instanceId: 'site-1-2' })
    }))
    const calls = inventory(new Map([[0, Response.json({ sites: [], next_after: null })]]))

    env.AGENT_SEARCH_ENABLED = 'false'
    await fire('inventory')
    await fire('site-1-2')
    await startAgentSearchSweep(env)
    expect(await ready('site-1-2')).toBe(404)
    expect(await get('inventory').storage.getAlarm()).toBeNull()
    expect(await get('site-1-2').storage.getAlarm()).toBeNull()
    expect(objects.size).toBe(2)
    expect(calls).toEqual([])
    expect(resolveAgentSearchSite).not.toHaveBeenCalled()
    expect(indexes.operations).toEqual([])
  })

  it('reports a safe phase for an invalid body and retries the inventory', async () => {
    const { env, fire } = setup()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const calls = inventory(new Map([
        [0, [new Response('<html>Unexpected response</html>'), Response.json({ sites: [], next_after: null })]]
      ]))
      await startAgentSearchSweep(env)
      await fire('inventory')
      expect(warn).toHaveBeenCalledWith('[agent-search] Background job will retry', 'inventory', {
        phase: 'body', status: 200
      })
      await fire('inventory')
      expect(calls).toEqual([0, 0])
    } finally {
      warn.mockRestore()
    }
  })

  it('rejects a redirect before resolving or enqueuing any site', async () => {
    const { env, fire, objects } = setup()
    const calls = inventory(new Map([
      [0, [new Response(null, { status: 307, headers: { Location: 'https://other.example.test/' } })]]
    ]))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await startAgentSearchSweep(env)
      await fire('inventory')
      expect(calls).toEqual([0])
      expect(resolveAgentSearchSite).not.toHaveBeenCalled()
      expect([...objects.keys()]).toEqual(['inventory'])
      expect(warn).toHaveBeenCalledWith('[agent-search] Background job will retry', 'inventory', {
        phase: 'http', status: 307
      })
    } finally {
      warn.mockRestore()
    }
  })

  it('resumes after an upstream error and empty page, validates site IDs, and deduplicates aliases', async () => {
    const a = candidate(1, 'a.example.test')
    const alias = candidate(4, 'alias.example.test')
    const wrong = candidate(5, 'mismatch.example.test', 55)
    const { env, fire, fireUntil, ready, objects, indexes } = setup()
    const calls = inventory(new Map([
      [0, [new Response(null, { status: 503 }), Response.json({ sites: [a], next_after: 1 })]],
      [1, { sites: [], next_after: 3 }],
      [3, { sites: [alias, wrong], next_after: null }]
    ]))
    resolveAgentSearchSite.mockImplementation(async host => trusted({ ...a, host }))
    readAgentSearchCatalogPage.mockResolvedValue(catalog([doc('/store/example', 'Menu', '# Menu')]))
    indexes.setUploadStatus('completed')

    await startAgentSearchSweep(env)
    await fire('inventory')
    await startAgentSearchSweep(env)
    await fireUntil('inventory', () => calls.includes(3))
    await fireUntil('site-1-2', async () => (await ready('site-1-2')) === 204)

    expect(calls).toEqual([0, 0, 1, 3])
    expect([...objects.keys()]).toEqual(['inventory', 'site-1-2'])
    expect([...indexes.instances.keys()]).toEqual(['site-1-2'])
  })

  it('continues with healthy sites when one resolver is temporarily unavailable and retries the affected row', async () => {
    const a = candidate(1, 'retry.example.test')
    const b = candidate(2, 'healthy.example.test', 2, 3)
    const { env, fireUntil, objects } = setup()
    inventory(new Map([[0, { sites: [a, b], next_after: null }]]))
    let pending = true
    resolveAgentSearchSite.mockImplementation(async host => {
      if (host === b.host) return trusted(b)
      if (pending) {
        pending = false
        throw new Error('Core timed out')
      }
      return trusted(a)
    })

    await startAgentSearchSweep(env)
    await fireUntil('inventory', () => objects.has('site-2-3'))
    expect(objects.has('site-1-2')).toBe(false)
    await fireUntil('inventory', () => objects.has('site-1-2'))
  })

  it('publishes ready aliases and carries forward only previously published hosts when a row is transient', async () => {
    const host = candidate(1, 'main.example.test')
    const alias = candidate(2, 'alias.example.test')
    const impaired = candidate(3, 'unavailable.example.test')
    const { env, indexes, fire, fireUntil, ready, objects } = setup()
    const pages = new Map([[0, { sites: [host], next_after: null }]])
    const calls = inventory(pages)
    resolveAgentSearchSite.mockImplementation(async name => trusted({ ...host, host: name }))
    readAgentSearchCatalogPage.mockResolvedValue(catalog([doc('/store/example', 'Menu', '# Menu')]))
    indexes.setUploadStatus('completed')

    await startAgentSearchSweep(env)
    await fireUntil('inventory', () => objects.has('site-1-2'))
    await fireUntil('site-1-2', async () => (await ready('site-1-2')) === 204)
    expect(syncAgentSearchRewrites).not.toHaveBeenCalled()

    env.AGENT_SEARCH_REWRITE_ZONE_ID = 'zone'
    env.AGENT_SEARCH_REWRITE_TOKEN = 'rewrite-token'
    pages.set(0, { sites: [host], next_after: 1 })
    pages.set(1, { sites: [alias], next_after: null })
    syncAgentSearchRewrites.mockImplementationOnce(async () => { await startAgentSearchSweep(env) })
    await startAgentSearchSweep(env)
    await fire('inventory')
    expect(syncAgentSearchRewrites).not.toHaveBeenCalled()
    await fireUntil('inventory', () => syncAgentSearchRewrites.mock.calls.length > 0)
    expect(syncAgentSearchRewrites.mock.calls[0][1]).toEqual(['alias.example.test', 'main.example.test'])
    await fire('inventory')
    expect(calls).toEqual([0, 0, 1])

    pages.set(1, { sites: [impaired], next_after: null })
    resolveAgentSearchSite.mockRejectedValueOnce(new Error('Core unavailable'))
    await startAgentSearchSweep(env)
    await fire('inventory')
    await fire('inventory')
    await fire('inventory')
    expect(syncAgentSearchRewrites).toHaveBeenCalledTimes(2)
    expect(syncAgentSearchRewrites.mock.calls[1][1]).toEqual(['main.example.test', 'unavailable.example.test'])

    pages.set(1, [
      new Response(null, { status: 503 }),
      Response.json({ sites: [{ ...alias, id: 0 }], next_after: null }),
      Response.json({ sites: [alias], next_after: null })
    ])
    await startAgentSearchSweep(env)
    await fire('inventory')
    await fire('inventory')
    await fire('inventory')
    expect(syncAgentSearchRewrites).toHaveBeenCalledTimes(2)
    await fireUntil('inventory', () => syncAgentSearchRewrites.mock.calls.length === 3)
    expect(syncAgentSearchRewrites.mock.calls[2][1]).toEqual(['alias.example.test', 'main.example.test'])
  })
})

describe('Agent Search site ingestion', () => {
  async function queueSite () {
    const a = candidate(1, 'shop.example.test')
    const name = 'site-1-2'
    const harness = setup()
    inventory(new Map([[0, { sites: [a], next_after: null }]]))
    resolveAgentSearchSite.mockResolvedValue(trusted(a))
    await startAgentSearchSweep(harness.env)
    await harness.fireUntil('inventory', () => harness.objects.has(name))
    return { ...harness, name, siteReady: () => harness.ready(name) }
  }

  it('waits for chunks and the final authoritative page before serving, and reuses an accepted upload after a failed response', async () => {
    const first = doc('/store/example', 'Example menu', '# Example menu')
    const cursor = { after: 1 }
    const { name, indexes, fire, fireUntil, siteReady } = await queueSite()
    readAgentSearchCatalogPage.mockImplementation(async (_site, position) => position === null ? catalog([first], cursor) : catalog())
    indexes.failUploadAfterAccepting()
    await fireUntil(name, () => indexes.instances.get(name)?.items.size === 1)
    expect(await siteReady()).toBe(404)
    await fire(name)
    expect(await siteReady()).toBe(404)
    const [item] = indexes.instances.get(name).items.values()
    item.status = 'completed'
    await fire(name)
    expect(await siteReady()).toBe(404)
    item.chunks_count = 1
    delete item.metadata.path
    await fire(name)
    await fire(name)
    expect(await siteReady()).toBe(404)
    expect(readAgentSearchCatalogPage.mock.calls.map(call => call[1])).toEqual([null])
    item.metadata.path = first.path
    await fireUntil(name, async () => (await siteReady()) === 204)
    expect(readAgentSearchCatalogPage.mock.calls.map(call => call[1])).toEqual([null, cursor])
    expect(indexes.operations.filter(([type]) => type === 'upload')).toEqual([
      ['upload', name, expect.stringMatching(/\.md$/), '# Example menu', { path: '/store/example', title: 'Example menu' }]
    ])
    expect(indexes.instances.get(name).custom_metadata).toEqual([
      { field_name: 'path', data_type: 'text' }, { field_name: 'title', data_type: 'text' }
    ])
  })

  it('keeps the last usable revision until the new full pass is indexed, then removes earlier managed items', async () => {
    const unchanged = doc('/store/other', 'Other menu', '# Other restaurant')
    const { name, indexes, fireUntil, siteReady } = await queueSite()
    indexes.setUploadStatus('completed')
    readAgentSearchCatalogPage.mockResolvedValue(catalog([doc('/store/example', 'Example', '# Old menu'), unchanged]))
    await fireUntil(name, async () => (await siteReady()) === 204)
    const items = indexes.instances.get(name).items
    const old = [...items.values()].find(item => item.content === '# Old menu')
    indexes.setUploadStatus('queued')
    readAgentSearchCatalogPage.mockResolvedValue(catalog([doc('/store/example', 'Example', '# New menu'), unchanged]))
    await fireUntil(name, () => items.size === 3)

    expect(await siteReady()).toBe(204)
    expect(items.has(old.id)).toBe(true)
    const current = [...items.values()].find(item => item.content === '# New menu')
    Object.assign(current, { status: 'completed', chunks_count: 2 })
    await fireUntil(name, () => !items.has(old.id))
    expect(await siteReady()).toBe(204)
    expect([...items.values()].map(item => item.content).sort()).toEqual(['# New menu', '# Other restaurant'])
    expect(indexes.operations.filter(([type]) => type === 'upload')).toHaveLength(3)
  })

  it('restarts a full catalog pass if the provider instance disappears mid-sync', async () => {
    const { name, indexes, fire, fireUntil, siteReady } = await queueSite()
    const first = doc('/store/first', 'First menu', '# First menu')
    const second = doc('/store/second', 'Second menu', '# Second menu')
    const cursor = { after: 1 }
    indexes.setUploadStatus('completed')
    readAgentSearchCatalogPage.mockImplementation(async (_site, position) => position === null ? catalog([first], cursor) : catalog([second]))
    await fireUntil(name, () => indexes.instances.get(name)?.items.size === 1)
    await fire(name)
    indexes.instances.delete(name)
    await fireUntil(name, async () => (await siteReady()) === 204)

    expect([...indexes.instances.get(name).items.values()].map(item => item.metadata.path).sort()).toEqual(['/store/first', '/store/second'])
  })

  it('restarts when the catalog cursor detects a changed source and prunes the abandoned generation', async () => {
    const { name, indexes, fireUntil, siteReady } = await queueSite()
    const cursor = { after: 1 }
    let drifted = false
    readAgentSearchCatalogPage.mockImplementation(async (_site, position) => {
      if (!drifted && position === null) return catalog([doc('/store/old', 'Old', '# Old')], cursor)
      if (!drifted) {
        drifted = true
        throw new AgentSearchCatalogChangedError()
      }
      return catalog([doc('/store/new', 'New', '# New')])
    })
    indexes.setUploadStatus('completed')
    await fireUntil(name, async () => (await siteReady()) === 204)
    const items = indexes.instances.get(name).items
    await fireUntil(name, () => items.size === 1)
    expect(readAgentSearchCatalogPage.mock.calls.map(call => call[1])).toEqual([null, cursor, null])
    expect([...items.values()].map(item => item.metadata.path)).toEqual(['/store/new'])
  })

  it('withdraws readiness on scheduled revalidation when the site is no longer public', async () => {
    const { name, indexes, fireUntil, siteReady } = await queueSite()
    indexes.setUploadStatus('completed')
    readAgentSearchCatalogPage.mockResolvedValue(catalog([doc('/store/example', 'Example', '# Menu')]))
    await fireUntil(name, async () => (await siteReady()) === 204)
    resolveAgentSearchSite.mockResolvedValue(null)
    await fireUntil(name, async () => (await siteReady()) === 404)
    expect(indexes.operations.filter(([type]) => type === 'upload')).toHaveLength(1)
  })
})
