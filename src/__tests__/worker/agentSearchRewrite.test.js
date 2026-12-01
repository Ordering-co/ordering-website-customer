import { describe, expect, it, vi } from 'vitest'
import { syncAgentSearchRewrites } from '../../../worker/agent-search-rewrite.js'

const zoneId = 'a'.repeat(32)
const rulesetId = 'b'.repeat(32)
const phase = 'http_request_transform'
const root = `https://api.cloudflare.com/client/v4/zones/${zoneId}/rulesets`
const entrypoint = `${root}/phases/${phase}/entrypoint`
const rulesUrl = `${root}/${rulesetId}/rules`
const env = { AGENT_SEARCH_REWRITE_ZONE_ID: zoneId, AGENT_SEARCH_REWRITE_TOKEN: 'fixture-only-token' }
const ref = index => `ordering_agent_search_rewrite_v1_${index}`
const ruleId = index => index.toString(16).padStart(32, '0')
const apiReply = result => Response.json({ success: true, result })
const apiError = (status, errors = []) => Response.json({ success: false, errors }, { status })

const manualRule = {
  id: ruleId(99),
  ref: 'ordering_public_www_and_docs',
  enabled: true,
  action: 'rewrite',
  expression: 'http.host in {"www.ordering.co" "docs.ordering.co"}',
  action_parameters: { uri: { path: { value: '/api/search' } } }
}

function cloudflare (initialRules = [manualRule]) {
  let rules = structuredClone(initialRules)
  let nextId = 100
  const writes = []
  const reply = () => apiReply({ id: rulesetId, kind: 'zone', phase, rules })
  const fetchApi = vi.fn(async (url, init) => {
    expect(init.headers.Authorization).toBe(`Bearer ${env.AGENT_SEARCH_REWRITE_TOKEN}`)
    expect(init.redirect).toBe('manual')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    if (init.method === 'GET' && url === entrypoint) return reply()
    const { position, ...rule } = JSON.parse(init.body)
    writes.push({ method: init.method, url, rule, position })
    if (init.method === 'POST' && url === rulesUrl) {
      rules.unshift({ ...rule, id: ruleId(nextId++) })
    } else if (init.method === 'PATCH' && url.startsWith(`${rulesUrl}/`)) {
      const id = url.split('/').at(-1)
      expect(rules.some(existing => existing.id === id)).toBe(true)
      rules = rules.map(existing => existing.id === id ? { ...rule, id } : existing)
    } else {
      throw new Error(`Unexpected ${init.method} ${url}`)
    }
    return reply()
  })
  return { fetchApi, writes, rules: () => rules }
}

const longHosts = count => Array.from({ length: count }, (_, i) =>
  `${String(i).padStart(4, '0')}${'x'.repeat(59)}.${'y'.repeat(63)}.${'z'.repeat(63)}.example.com`
)

describe('Agent Search URL rewrite reconciliation', () => {
  it('makes no API requests if the zone or token is missing', async () => {
    const fetchApi = vi.fn()
    await syncAgentSearchRewrites({ AGENT_SEARCH_REWRITE_ZONE_ID: zoneId }, ['store.example.com'], fetchApi)
    await syncAgentSearchRewrites({ AGENT_SEARCH_REWRITE_TOKEN: 'fixture' }, ['store.example.com'], fetchApi)
    expect(fetchApi).not.toHaveBeenCalled()
  })

  it('creates an exact-host path-only GET rule before existing rules and avoids repeat writes', async () => {
    const fixture = cloudflare()
    await syncAgentSearchRewrites(env, ['Second.example.com', 'first.example.com', 'second.example.com'], fixture.fetchApi)
    expect(fixture.writes).toEqual([{
      method: 'POST',
      url: rulesUrl,
      position: { before: '' },
      rule: {
        ref: ref(1),
        description: 'Ordering storefront Agent Search (1)',
        enabled: true,
        action: 'rewrite',
        expression: 'http.request.method eq "GET" and http.request.uri.path eq "/.well-known/search" and http.host in {"first.example.com" "second.example.com"}',
        action_parameters: { uri: { path: { value: '/api/search' } } }
      }
    }])
    expect(fixture.rules().at(-1)).toEqual(manualRule)
    await syncAgentSearchRewrites(env, ['first.example.com', 'second.example.com'], fixture.fetchApi)
    expect(fixture.writes).toHaveLength(1)
  })

  it('chunks the complete unique host list within the Cloudflare expression limit and disables only obsolete managed refs', async () => {
    const fixture = cloudflare([manualRule, { ...manualRule, id: ruleId(98), ref: `${ref(1)}_other` }])
    const hosts = longHosts(46)
    await syncAgentSearchRewrites(env, hosts, fixture.fetchApi)
    const originals = [...fixture.rules()]
    const { writes } = fixture
    expect(writes.map(({ rule }) => rule.ref)).toEqual([ref(1), ref(2), ref(3)])
    expect(writes.every(({ rule }) => rule.expression.length <= 4096)).toBe(true)
    expect(writes.flatMap(({ rule }) => [...rule.expression.matchAll(/"([a-z0-9.-]+\.example\.com)"/g)].map(match => match[1]))).toEqual(hosts)

    await syncAgentSearchRewrites(env, ['changed.example.com'], fixture.fetchApi)
    expect(writes.slice(3).map(({ method, url, rule }) => [method, url, rule.ref, rule.enabled])).toEqual([
      ['PATCH', `${rulesUrl}/${ruleId(100)}`, ref(1), true],
      ['PATCH', `${rulesUrl}/${ruleId(102)}`, ref(3), false],
      ['PATCH', `${rulesUrl}/${ruleId(101)}`, ref(2), false]
    ])
    expect(fixture.rules().slice(-2)).toEqual(originals.slice(-2))

    await syncAgentSearchRewrites(env, [], fixture.fetchApi)
    await syncAgentSearchRewrites(env, [], fixture.fetchApi)
    expect(writes.slice(6).map(({ method, rule }) => [method, rule.ref, rule.enabled])).toEqual([
      ['PATCH', ref(1), false]
    ])
  })

  it.each(['*.example.com', 'one..example.com', '-bad.example.com', 'bad-.example.com', 'https://store.example.com',
    'shop.example.com"', 'shop.example.com\n', '127.0.0.1', 'x'.repeat(64) + '.example.com', null])('rejects malformed hostname %j before API calls', async host => {
    const fetchApi = vi.fn()
    await expect(syncAgentSearchRewrites(env, ['store.example.com', host], fetchApi)).rejects.toThrow('invalid hostname')
    expect(fetchApi).not.toHaveBeenCalled()
  })

  it('preflights available slots including active manual rules before the first write', async () => {
    const fixture = cloudflare()
    await expect(syncAgentSearchRewrites({ ...env, AGENT_SEARCH_REWRITE_RULE_LIMIT: '2' }, longHosts(25), fixture.fetchApi))
      .rejects.toThrow('rule limit exceeded')
    expect(fixture.fetchApi).toHaveBeenCalledTimes(1)
    expect(fixture.writes).toEqual([])
  })

  it('stops on failed required writes before disabling obsolete rules and never includes provider messages in the error', async () => {
    const obsoleteRule = { ...manualRule, id: ruleId(93), ref: ref(2) }
    const fixture = cloudflare([manualRule, obsoleteRule])
    const fetchApi = vi.fn(async (url, init) => init.method === 'POST'
      ? apiError(400, [{ code: 1234, message: `Untrusted error with ${env.AGENT_SEARCH_REWRITE_TOKEN}` }])
      : fixture.fetchApi(url, init))
    await expect(syncAgentSearchRewrites(env, ['store.example.com'], fetchApi)).rejects.toThrow(/^Agent Search rewrite create rule failed \(HTTP 400\)$/)
    expect(fetchApi.mock.calls.map(([, init]) => init.method)).toEqual(['GET', 'POST'])
    expect(fixture.rules()).toEqual([manualRule, obsoleteRule])
  })

  it('creates new chunks before changing active chunks during a catalog expansion', async () => {
    const fixture = cloudflare()
    const hosts = longHosts(19)
    await syncAgentSearchRewrites(env, hosts, fixture.fetchApi)
    expect(fixture.writes).toHaveLength(1)

    const fetchApi = vi.fn(async (url, init) => init.method === 'POST'
      ? apiError(503)
      : fixture.fetchApi(url, init))
    const earlier = hosts[0].replace(/^0000x/, '0000a')
    await expect(syncAgentSearchRewrites(env, [...hosts, earlier], fetchApi)).rejects.toThrow('HTTP 503')
    expect(fetchApi.mock.calls.map(([, init]) => init.method)).toEqual(['GET', 'POST'])
    expect(fixture.writes).toHaveLength(1)
  })

  it('requires the provider to confirm the new rule before disabling obsolete ones', async () => {
    const obsoleteRule = { ...manualRule, id: ruleId(93), ref: ref(2) }
    const fixture = cloudflare([manualRule, obsoleteRule])
    const fetchApi = vi.fn(async (url, init) => init.method === 'POST'
      ? apiReply({ id: rulesetId, kind: 'zone', phase, rules: [manualRule, obsoleteRule] })
      : fixture.fetchApi(url, init))
    await expect(syncAgentSearchRewrites(env, ['store.example.com'], fetchApi)).rejects.toThrow('rule was not confirmed')
    expect(fetchApi.mock.calls.map(([, init]) => init.method)).toEqual(['GET', 'POST'])
  })

  it('refuses ambiguous ownership in a ruleset before mutations', async () => {
    const fixture = cloudflare([
      { ...manualRule, id: ruleId(91), ref: ref(1) },
      { ...manualRule, id: ruleId(92), ref: ref(1) }
    ])
    await expect(syncAgentSearchRewrites(env, ['store.example.com'], fixture.fetchApi)).rejects.toThrow('invalid ruleset')
    expect(fixture.writes).toEqual([])
  })

  it('verifies an absent phase from the ruleset list before creating a zone entrypoint', async () => {
    const fetchApi = vi.fn()
      .mockResolvedValueOnce(apiError(404))
      .mockResolvedValueOnce(apiReply([{ id: ruleId(80), phase: 'http_request_origin', kind: 'zone' }]))
      .mockImplementationOnce(async (_url, init) => apiReply({
        id: rulesetId, kind: 'zone', phase, rules: JSON.parse(init.body).rules.map((rule, index) => ({ ...rule, id: ruleId(index + 1) }))
      }))
    await syncAgentSearchRewrites(env, ['store.example.com'], fetchApi)
    expect(fetchApi.mock.calls.map(([url, { method }]) => [method, url])).toEqual([
      ['GET', entrypoint], ['GET', root], ['POST', root]
    ])
    const request = JSON.parse(fetchApi.mock.calls[2][1].body)
    expect(request).toMatchObject({ kind: 'zone', phase, rules: [{ ref: ref(1), action: 'rewrite' }] })
  })

  it('avoids ruleset creation when the phase already exists but its entrypoint cannot be read', async () => {
    const fetchApi = vi.fn()
      .mockResolvedValueOnce(apiError(404))
      .mockResolvedValueOnce(apiReply([{ id: rulesetId, kind: 'zone', phase }]))
    await expect(syncAgentSearchRewrites(env, ['store.example.com'], fetchApi)).rejects.toThrow('read entrypoint failed')
    expect(fetchApi.mock.calls.map(([, { method }]) => method)).toEqual(['GET', 'GET'])
  })
})
