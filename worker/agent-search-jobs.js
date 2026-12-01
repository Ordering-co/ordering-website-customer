import { agentSearchCitation, agentSearchInstanceId, agentSearchStatusStub, isAgentSearchEnabled, isAgentSearchHostname, resolveAgentSearchCatalogSite, resolveAgentSearchSite } from './agent-search-site.js'
import { AgentSearchCatalogChangedError, readAgentSearchCatalogPage } from './agent-search-catalog.js'
import { syncAgentSearchRewrites } from './agent-search-rewrite.js'
import { readJsonWithLimit } from './seo.js'

const INTERNAL_ORIGIN = 'https://agent-search.internal'
const INVENTORY = 'inventory'
const DEFERRED = 'deferred:'
const DEFERRED_CANDIDATE = 'candidate:'
const SWEEP_HOST = 'sweep-host:'
const LAST_REWRITE = 'last-rewrite'
const PUBLISHED = 'published-hosts:'
const PUBLISHED_PART_SIZE = 256
const TRANSIENT = 0
const EXCLUDED = 1
const READY = 2
const TARGET = 'site-target'
const SITE = 'site'
const PAGE = 'catalog-page'
const DOCUMENT = 'document:'
const BATCH_SIZE = 4
const MAX_HOSTS = 8
const CONTINUE_MS = 1000
const FIRST_RETRY_MS = 15_000
const MAX_RETRY_MS = 15 * 60_000
const POLL_MS = 15_000
const REFRESH_MS = 15 * 60_000
const ITEM_VISIBILITY_MS = 2 * 60_000
const SORTED_TIMESTAMP_LENGTH = 16
const STORAGE_DELETE_BATCH = 128
const CUSTOM_METADATA = ['path', 'title'].map(field => ({ field_name: field, data_type: 'text' }))

const ok = (status) => new Response(null, { status })
const isId = (value) => Number.isSafeInteger(value) && value > 0
const hasProviderError = (error, code) => String(error?.message).includes(code)
const delayFor = (failures) => Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** failures)

export async function startAgentSearchSweep (env) {
  if (!isAgentSearchEnabled(env) || !env.AGENT_SEARCH_JOBS || !env.AGENT_SEARCH_INDEXES || !env.WEBSITE_SEARCH_INVENTORY_KEY) return
  const result = await agentSearchStatusStub(env, INVENTORY).fetch(`${INTERNAL_ORIGIN}/start`, { method: 'POST' })
  if (!result.ok) throw new Error(`Agent Search inventory start failed (${result.status})`)
}

class InventoryFailure extends Error {
  constructor (phase, status = null) {
    super('Agent Search inventory unavailable')
    this.phase = phase
    this.status = status
  }
}

async function loadInventory (env, after) {
  let api
  try {
    api = new URL(env.API_URL)
  } catch {
    throw new InventoryFailure('configuration')
  }
  if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash) {
    throw new InventoryFailure('configuration')
  }
  const url = `${api.href.replace(/\/$/, '')}/v400/website_search/sites?after=${after}`
  let reply
  try {
    reply = await fetch(url, {
      headers: {
        accept: 'application/json',
        'user-agent': 'OrderingAgentSearchSync/1.0',
        'X-Website-Search-Inventory-Key': env.WEBSITE_SEARCH_INVENTORY_KEY
      },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000)
    })
  } catch {
    throw new InventoryFailure('transport')
  }
  if (!reply.ok) throw new InventoryFailure('http', reply.status)
  let page
  try {
    page = await readJsonWithLimit(reply, 128 * 1024)
  } catch {
    throw new InventoryFailure('body', reply.status)
  }
  if (!page || typeof page !== 'object') throw new InventoryFailure('body', reply.status)
  const { sites, next_after: nextAfter } = page
  if (!Array.isArray(sites) || sites.length > 100 || (nextAfter !== null && (!isId(nextAfter) || nextAfter <= after))) {
    throw new InventoryFailure('schema', reply.status)
  }
  let last = after
  const candidates = sites.map(row => {
    const { id, host, project_id: projectId, site_id: siteId } = row || {}
    if (!isId(id) || id <= last || !isId(projectId) || !isId(siteId) || typeof host !== 'string' || !host || host.length > 253) {
      throw new InventoryFailure('site', reply.status)
    }
    last = id
    return { id, host, project_id: projectId, site_id: siteId }
  })
  if (nextAfter !== null && nextAfter < last) throw new InventoryFailure('cursor', reply.status)
  return { sites: candidates, nextAfter }
}

async function enqueueSite (env, candidate) {
  const { id, host, project_id: projectId, site_id: siteId } = candidate || {}
  if (!isId(id) || !isId(projectId) || !isId(siteId) || !isAgentSearchHostname(host)) return
  const trusted = await resolveAgentSearchSite(host, env)
  if (!trusted || trusted.projectId !== projectId || trusted.siteId !== siteId || !isAgentSearchHostname(trusted.host)) return
  const instanceId = await agentSearchInstanceId(trusted)
  const job = agentSearchStatusStub(env, instanceId)
  const reply = await job.fetch(`${INTERNAL_ORIGIN}/enqueue`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instanceId, host: trusted.host, projectId, siteId })
  })
  if (!reply.ok) throw new Error(`Agent Search site enqueue failed (${reply.status})`)
  return job
}

const deferredKey = (candidate, due) => `${DEFERRED}${String(due).padStart(SORTED_TIMESTAMP_LENGTH, '0')}:${candidate.id}`
const deferredCandidateKey = candidate => `${DEFERRED_CANDIDATE}${candidate.id}`
const rewriteConfigured = env => Boolean(env.AGENT_SEARCH_REWRITE_ZONE_ID?.trim() && env.AGENT_SEARCH_REWRITE_TOKEN?.trim())

async function storeDeferred (storage, candidate, failures) {
  const due = Date.now() + delayFor(failures)
  const key = deferredKey(candidate, due)
  await storage.put({ [key]: { candidate, due, failures }, [deferredCandidateKey(candidate)]: key })
}

async function retryCandidates (env, storage) {
  const queued = await storage.list({ prefix: DEFERRED, limit: BATCH_SIZE })
  const ready = [...queued].filter(([, retry]) => retry.due <= Date.now())
  await Promise.all(ready.map(async ([key, retry]) => {
    const slot = deferredCandidateKey(retry.candidate)
    if (await storage.get(slot) !== key) {
      await storage.delete(key)
      return
    }
    try {
      await enqueueSite(env, retry.candidate)
    } catch {
      await storeDeferred(storage, retry.candidate, retry.failures + 1)
      await storage.delete(key)
      return
    }
    await storage.delete([key, slot])
  }))
}

async function recordHost (storage, sweep, host, status) {
  if (!sweep.rewrite || !isAgentSearchHostname(host)) return
  const key = `${SWEEP_HOST}${host}`
  const previous = await storage.get(key)
  if (previous?.generation === sweep.generation && previous.status >= status) return
  await storage.put(key, { generation: sweep.generation, status })
}

async function visitCandidate (env, storage, candidate, sweep) {
  let status = EXCLUDED
  try {
    const target = await enqueueSite(env, candidate)
    if (target && sweep.rewrite) {
      const readiness = await target.fetch(`${INTERNAL_ORIGIN}/ready`)
      if (readiness.status === 204) status = READY
      else if (readiness.status !== 404) throw new Error(`Agent Search site readiness failed (${readiness.status})`)
    }
  } catch {
    // Let other tenants continue and retry the failed candidate independently.
    if (!(await storage.get(deferredCandidateKey(candidate)))) await storeDeferred(storage, candidate, 0)
    status = TRANSIENT
  }
  await recordHost(storage, sweep, candidate?.host, status)
}

const publishedPartKey = (generation, index) => `${PUBLISHED}${generation}:${index}`

async function publishRewrites (env, storage, sweep) {
  if (!sweep.rewrite || !rewriteConfigured(env)) return
  const entries = await storage.list({ prefix: SWEEP_HOST })
  try {
    const previous = await storage.get(LAST_REWRITE)
    if (previous?.generation !== sweep.generation) {
      const published = new Set()
      for (let i = 0; i < (previous?.parts || 0); i++) {
        const part = await storage.get(publishedPartKey(previous.generation, i))
        for (const host of part) published.add(host)
      }
      const readyHosts = []
      for (const [key, observation] of entries) {
        const host = key.slice(SWEEP_HOST.length)
        if (observation.generation === sweep.generation &&
          (observation.status === READY || (observation.status === TRANSIENT && published.has(host)))) readyHosts.push(host)
      }
      await syncAgentSearchRewrites(env, readyHosts)
      const parts = Math.ceil(readyHosts.length / PUBLISHED_PART_SIZE)
      for (let i = 0; i < parts; i++) {
        await storage.put(publishedPartKey(sweep.generation, i), readyHosts.slice(i * PUBLISHED_PART_SIZE, (i + 1) * PUBLISHED_PART_SIZE))
      }
      // The previous publication remains readable if saving the new copy is interrupted.
      await storage.put(LAST_REWRITE, { generation: sweep.generation, parts })
      for (let i = 0; i < (previous?.parts || 0); i++) await storage.delete(publishedPartKey(previous.generation, i))
    }
  } catch (error) {
    console.warn('[agent-search] Rewrite reconciliation will retry on the next inventory sweep', error?.name)
  }
  const keys = [...entries.keys()]
  for (let i = 0; i < keys.length; i += STORAGE_DELETE_BATCH) {
    await storage.delete(keys.slice(i, i + STORAGE_DELETE_BATCH))
  }
}

async function finishSweep (env, storage, state) {
  await publishRewrites(env, storage, state)
  await storage.put(INVENTORY, { ...state, active: false, finishing: false })
  return CONTINUE_MS
}

async function sweepInventory (env, storage) {
  await retryCandidates(env, storage)
  const state = await storage.get(INVENTORY)
  if (state.finishing) return finishSweep(env, storage, state)
  if (!state.active) {
    const queued = await storage.list({ prefix: DEFERRED, limit: 1 })
    const retry = queued.values().next().value
    return retry ? Math.max(CONTINUE_MS, retry.due - Date.now()) : null
  }

  let { after, page, offset } = state
  if (!page) {
    page = await loadInventory(env, after)
    await storage.put(INVENTORY, { ...state, page })
  }
  await Promise.all(page.sites.slice(offset, offset + BATCH_SIZE).map(candidate => visitCandidate(env, storage, candidate, state)))
  offset += BATCH_SIZE
  if (offset < page.sites.length) {
    await storage.put(INVENTORY, { ...state, page, offset })
  } else {
    after = page.nextAfter
    const next = { ...state, finishing: after === null, after, page: null, offset: 0 }
    await storage.put(INVENTORY, next)
    if (next.finishing) return finishSweep(env, storage, next)
  }
  return CONTINUE_MS
}

async function resolveTarget (target, env, resolveSite) {
  let failure
  for (const host of target.hosts) {
    try {
      const site = await resolveSite(host, env)
      if (site?.projectId === target.projectId && site.siteId === target.siteId && await agentSearchInstanceId(site) === target.instanceId) return site
    } catch (error) {
      failure = error
    }
  }
  if (failure) throw failure
  return null
}

async function catalogPage (site, state, storage) {
  const buffered = await storage.get(PAGE)
  if (buffered) {
    const documents = await Promise.all(Array.from({ length: buffered.count }, (_, i) => storage.get(`${PAGE}:${i}`)))
    return { documents, nextCursor: buffered.nextCursor }
  }

  const { documents, nextCursor } = await readAgentSearchCatalogPage(site, state.cursor)
  if (!Array.isArray(documents) || documents.length > BATCH_SIZE || nextCursor === undefined ||
    (nextCursor !== null && JSON.stringify(nextCursor) === JSON.stringify(state.cursor))) {
    throw new Error('Invalid catalog page')
  }
  const records = { [PAGE]: { count: documents.length, nextCursor } }
  for (const [i, document] of documents.entries()) {
    if (!document || typeof document.path !== 'string' || typeof document.title !== 'string' ||
      typeof document.markdown !== 'string' || !document.markdown.trim() || !agentSearchCitation(site, document.path) ||
      new TextEncoder().encode(document.markdown).byteLength > 96 * 1024) throw new Error('Invalid catalog document')
    records[`${PAGE}:${i}`] = document
  }
  await storage.put(records)
  return { documents, nextCursor }
}

async function openIndex (env, target, state, storage) {
  const indexes = env.AGENT_SEARCH_INDEXES
  const instance = indexes.get(target.instanceId)
  let info
  try {
    info = await instance.info()
  } catch (error) {
    if (!hasProviderError(error, 'ai_search_not_found')) throw error
    if (state.ready) await storage.put(SITE, { ...state, ready: false })
    try {
      await indexes.create({ id: target.instanceId, custom_metadata: CUSTOM_METADATA })
    } catch (error) {
      if (!hasProviderError(error, 'ai_search_with_this_name_already_exist')) throw error
    }
    info = await instance.info()
  }
  if (info.id !== target.instanceId || (info.type != null && info.type !== 'builtin') || !info.created_at || !CUSTOM_METADATA.every(field =>
    info.custom_metadata?.some(existing => existing.field_name === field.field_name && existing.data_type === field.data_type)
  )) {
    if (state.ready) await storage.put(SITE, { ...state, ready: false })
    throw new Error('Unexpected Agent Search instance configuration')
  }

  return { instance, version: info.created_at }
}

async function documentKey ({ path, title, markdown }) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([path, title, markdown])))
  const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  return `site-doc-${hex}.md`
}

async function findItem (items, key) {
  const { result } = await items.list({ search: key, source: 'builtin', per_page: 50 })
  return result.find(item => item.key === key)
}

async function deleteItem (items, id) {
  try {
    await items.delete(id)
  } catch (error) {
    if (!hasProviderError(error, 'item_not_found')) throw error
  }
}

async function reconcileDocument (document, key, version, generation, items, storage) {
  const storageKey = `${DOCUMENT}${key}`
  let record = await storage.get(storageKey)
  if (record?.version !== version) record = null
  record = { version, ...record, generation }
  if (record.confirmed) {
    await storage.put(storageKey, record)
    return true
  }

  let item
  if (record.id) {
    try {
      item = await items.get(record.id).info()
    } catch (error) {
      if (!hasProviderError(error, 'item_not_found')) throw error
      if (record.checkAfter > Date.now()) return false
      record.id = null
    }
  }
  if (!item && record.checkAfter) {
    item = await findItem(items, key)
    if (item && item.id === record.deletedId) return false
    if (!item && record.checkAfter > Date.now()) return false
  }
  if (!item) {
    record.checkAfter = Date.now() + ITEM_VISIBILITY_MS
    await storage.put(storageKey, record)
    const created = await items.upload(key, document.markdown, { metadata: { path: document.path, title: document.title } })
    if (created.key !== key || !created.id) throw new Error('Unexpected upload response')
    await storage.put(storageKey, { ...record, id: created.id })
    return false
  }
  if (item.key !== key || !item.id) throw new Error('Unexpected item metadata')
  if (item.status === 'completed' && item.chunks_count > 0 && item.metadata?.path === document.path) {
    await storage.put(storageKey, { generation, version, id: item.id, confirmed: true })
    return true
  }
  if (['error', 'skipped', 'outdated'].includes(item.status) || (item.status === 'completed' && record.checkAfter < Date.now())) {
    // This item never entered a usable revision. Retry after deletion is visible.
    await deleteItem(items, item.id)
    await storage.put(storageKey, { generation, version, deletedId: item.id, checkAfter: Date.now() + POLL_MS })
    return false
  }
  await storage.put(storageKey, { ...record, id: item.id })
  return false
}

async function scanCatalog (env, site, target, state, storage) {
  const { documents, nextCursor } = await catalogPage(site, state, storage)
  if (documents.length) {
    let instance
    if (!state.checkedIndex) {
      const index = await openIndex(env, target, state, storage)
      instance = index.instance
      state = { ...state, checkedIndex: true, version: index.version, ready: state.ready && state.version === index.version }
      await storage.put(SITE, state)
    } else {
      instance = env.AGENT_SEARCH_INDEXES.get(target.instanceId)
    }
    const keyed = new Map(await Promise.all(documents.map(async document => [await documentKey(document), document])))
    const results = await Promise.allSettled([...keyed].map(([key, document]) => reconcileDocument(document, key, state.version, state.generation, instance.items, storage)))
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason
    }
    if (results.some(result => !result.value)) return POLL_MS
  }

  const hasDocuments = state.hasDocuments || documents.length > 0
  const complete = nextCursor === null
  const next = complete
    ? { ...state, ready: hasDocuments, phase: 'prune', pruneAfter: '' }
    : { ...state, hasDocuments, cursor: nextCursor }
  await storage.put({ [SITE]: next, [PAGE]: null })
  if (documents.length) await storage.delete(documents.map((_, i) => `${PAGE}:${i}`))
  return CONTINUE_MS
}

async function pruneDocuments (env, target, state, storage) {
  const records = await storage.list({ prefix: DOCUMENT, startAfter: state.pruneAfter || DOCUMENT, limit: BATCH_SIZE })
  const instance = env.AGENT_SEARCH_INDEXES.get(target.instanceId)
  let after = state.pruneAfter
  for (const [key, item] of records) {
    if (item.generation !== state.generation) {
      if (item.version === state.version) {
        if (item.id) await deleteItem(instance.items, item.id)
        else if (item.checkAfter > Date.now()) return POLL_MS
        else if (item.checkAfter) {
          const pending = await findItem(instance.items, key.slice(DOCUMENT.length))
          if (pending) await deleteItem(instance.items, pending.id)
        }
      }
      await storage.delete(key)
    }
    after = key
  }
  const complete = records.size < BATCH_SIZE
  await storage.put(SITE, { ...state, phase: complete ? 'idle' : 'prune', pruneAfter: after })
  return complete ? REFRESH_MS : CONTINUE_MS
}

async function syncSite (env, target, storage) {
  let state = await storage.get(SITE)
  const resolveSite = state?.phase === 'prune' ? resolveAgentSearchSite : resolveAgentSearchCatalogSite
  const site = await resolveTarget(target, env, resolveSite)
  if (!site) {
    await storage.put({ [SITE]: { ready: false, generation: state?.generation || 0, version: state?.version }, [PAGE]: null })
    await storage.delete(Array.from({ length: BATCH_SIZE }, (_, i) => `${PAGE}:${i}`))
    return null
  }
  try {
    if (state?.phase === 'prune') return await pruneDocuments(env, target, state, storage)
    if (state?.phase !== 'scan') {
      state = { phase: 'scan', ready: !!state?.ready, version: state?.version, generation: (state?.generation || 0) + 1, cursor: null }
      await storage.put({ [SITE]: state, [PAGE]: null })
    }
    return await scanCatalog(env, site, target, state, storage)
  } catch (error) {
    if (hasProviderError(error, 'ai_search_not_found')) {
      // A replacement instance needs the entire catalog, including completed earlier pages.
      await storage.put({ [SITE]: { ready: false, generation: state.generation }, [PAGE]: null })
    } else if (error instanceof AgentSearchCatalogChangedError) {
      await storage.put({ [SITE]: { ready: state.ready, generation: state.generation, version: state.version }, [PAGE]: null })
    }
    throw error
  }
}

export class AgentSearchJobs {
  constructor (state, env) {
    this.storage = state.storage
    this.env = env
  }

  async fetch (request) {
    if (!isAgentSearchEnabled(this.env)) return ok(404)
    const path = new URL(request.url).pathname
    if (request.method === 'GET' && path === '/ready') return ok((await this.storage.get(SITE))?.ready ? 204 : 404)
    if (request.method !== 'POST') return ok(404)
    let starting = false
    if (path === '/start') {
      const previous = await this.storage.get(INVENTORY)
      if (!previous?.active) {
        await this.storage.put(INVENTORY, { active: true, after: 0, page: null, offset: 0, generation: (previous?.generation || 0) + 1, rewrite: rewriteConfigured(this.env) })
        starting = true
      }
    } else if (path === '/enqueue') {
      const { instanceId, host, projectId, siteId } = await request.json()
      if (!isAgentSearchHostname(host) || !isId(projectId) || !isId(siteId) || !instanceId) return ok(400)
      const previous = await this.storage.get(TARGET)
      if (previous && (previous.instanceId !== instanceId || previous.projectId !== projectId || previous.siteId !== siteId)) return ok(409)
      if (!previous?.hosts.includes(host)) {
        const hosts = [host, ...(previous?.hosts || [])].slice(0, MAX_HOSTS)
        await this.storage.put(TARGET, { instanceId, hosts, projectId, siteId })
      }
    } else return ok(404)

    const alarm = await this.storage.getAlarm()
    if (alarm === null || (starting && alarm > Date.now() + CONTINUE_MS)) {
      await this.storage.setAlarm(Date.now() + CONTINUE_MS)
    }
    return ok(204)
  }

  async alarm () {
    if (!isAgentSearchEnabled(this.env)) return
    const target = await this.storage.get(TARGET)
    const inventory = !target && await this.storage.get(INVENTORY)
    if (!target && !inventory) return
    const failures = (await this.storage.get('failures')) || 0
    let delay
    try {
      delay = target ? await syncSite(this.env, target, this.storage) : await sweepInventory(this.env, this.storage)
      if (failures) await this.storage.delete('failures')
    } catch (error) {
      delay = delayFor(failures)
      await this.storage.put('failures', failures + 1)
      const failure = error instanceof InventoryFailure ? { phase: error.phase, status: error.status } : error?.name
      console.warn('[agent-search] Background job will retry', target ? target.instanceId : INVENTORY, failure)
    }
    if (delay !== null) await this.storage.setAlarm(Date.now() + delay)
  }
}
