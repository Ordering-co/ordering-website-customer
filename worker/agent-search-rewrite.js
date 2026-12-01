const API = 'https://api.cloudflare.com/client/v4'
const PHASE = 'http_request_transform'
const REF_PREFIX = 'ordering_agent_search_rewrite_v1_'
const OWNED_REF = /^ordering_agent_search_rewrite_v1_[1-9][0-9]*$/
const CLOUDFLARE_ID = /^[a-f0-9]{32}$/i
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const EXPRESSION_START = 'http.request.method eq "GET" and http.request.uri.path eq "/.well-known/search" and http.host in {'
const EXPRESSION_LIMIT = 4096
const TARGET_PATH = '/api/search'

const isCloudflareId = value => typeof value === 'string' && CLOUDFLARE_ID.test(value)

function desiredRules (readyHosts) {
  if (!Array.isArray(readyHosts)) throw new Error('Agent Search rewrite invalid inventory')
  const hosts = new Set()
  for (const host of readyHosts) {
    const labels = typeof host === 'string' ? host.split('.') : []
    if (labels.length < 2 || host.length > 253 || !labels.every(label => HOST_LABEL.test(label)) ||
      !/[a-z]/i.test(labels.at(-1))) throw new Error('Agent Search rewrite invalid hostname')
    hosts.add(host.toLowerCase())
  }

  const rules = []
  let expression = EXPRESSION_START
  for (const host of [...hosts].sort()) {
    const literal = `"${host}"`
    if (expression.length + literal.length + 2 > EXPRESSION_LIMIT) {
      rules.push(ruleDefinition(rules.length + 1, `${expression}}`))
      expression = EXPRESSION_START
    }
    if (expression !== EXPRESSION_START) expression += ' '
    expression += literal
  }
  if (expression !== EXPRESSION_START) rules.push(ruleDefinition(rules.length + 1, `${expression}}`))
  return rules
}

function ruleDefinition (index, expression, enabled = true) {
  return {
    ref: `${REF_PREFIX}${index}`,
    description: `Ordering storefront Agent Search (${index})`,
    enabled,
    action: 'rewrite',
    expression,
    action_parameters: { uri: { path: { value: TARGET_PATH } } }
  }
}

async function cloudflareRequest (fetchApi, token, operation, url, method = 'GET', body, allowMissing = false) {
  let response
  try {
    response = await fetchApi(url, {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) })
    })
  } catch {
    throw new Error(`Agent Search rewrite ${operation} request failed`)
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    if (allowMissing && response.status === 404) return null
    throw new Error(`Agent Search rewrite ${operation} failed (HTTP ${response.status})`)
  }
  const envelope = await response.json().catch(() => null)
  if (envelope?.success !== true || envelope.result == null) throw new Error(`Agent Search rewrite ${operation} invalid API response`)
  return envelope.result
}

function readManagedRules (ruleset) {
  if (!isCloudflareId(ruleset?.id) || ruleset.kind !== 'zone' || ruleset.phase !== PHASE || !Array.isArray(ruleset.rules)) {
    throw new Error('Agent Search rewrite invalid ruleset')
  }
  const ids = new Set()
  const managed = new Map()
  for (const rule of ruleset.rules) {
    if (!isCloudflareId(rule?.id) || ids.has(rule.id)) throw new Error('Agent Search rewrite invalid ruleset')
    ids.add(rule.id)
    if (typeof rule.ref !== 'string' || !OWNED_REF.test(rule.ref)) continue
    if (managed.has(rule.ref) || typeof rule.expression !== 'string') throw new Error('Agent Search rewrite invalid ruleset')
    managed.set(rule.ref, rule)
  }
  return managed
}

function sameRule (current, desired) {
  const uri = current?.action_parameters?.uri
  return current?.expression === desired.expression && current.description === desired.description &&
    (current.enabled !== false) === desired.enabled && current.action === 'rewrite' &&
    uri?.path?.value === TARGET_PATH && uri.path.expression == null && uri.query == null
}

function confirmWrite (ruleset, rule, rulesetId = ruleset?.id, ruleId) {
  const saved = readManagedRules(ruleset).get(rule.ref)
  if (ruleset.id !== rulesetId || !sameRule(saved, rule) || (ruleId && saved.id !== ruleId)) {
    throw new Error('Agent Search rewrite rule was not confirmed')
  }
}

// Run only with the verified, indexed hosts from a complete inventory sweep.
export async function syncAgentSearchRewrites (env, readyHosts, fetchApi = fetch) {
  const zone = env.AGENT_SEARCH_REWRITE_ZONE_ID?.trim()
  const token = env.AGENT_SEARCH_REWRITE_TOKEN?.trim()
  if (!zone || !token) return
  if (!isCloudflareId(zone)) throw new Error('Agent Search rewrite invalid zone ID')
  // Set the budget to the zone's URL Rewrite capacity when it differs from Free.
  const limit = Number(env.AGENT_SEARCH_REWRITE_RULE_LIMIT ?? 10)
  if (!Number.isInteger(limit) || limit < 1 || limit > 300) throw new Error('Agent Search rewrite invalid rule limit')
  const desired = desiredRules(readyHosts)
  const capacityError = () => new Error('Agent Search rewrite rule limit exceeded')
  if (desired.length > limit) throw capacityError()

  const root = `${API}/zones/${zone}/rulesets`
  const request = (operation, url, method, body, allowMissing) => cloudflareRequest(fetchApi, token, operation, url, method, body, allowMissing)
  const ruleset = await request('read entrypoint', `${root}/phases/${PHASE}/entrypoint`, 'GET', undefined, true)
  if (ruleset === null) {
    if (!desired.length) return
    const rulesets = await request('list rulesets', root)
    if (!Array.isArray(rulesets) || rulesets.some(item => !isCloudflareId(item?.id) || typeof item.phase !== 'string' || typeof item.kind !== 'string')) {
      throw new Error('Agent Search rewrite invalid ruleset list')
    }
    if (rulesets.some(item => item.kind === 'zone' && item.phase === PHASE)) {
      throw new Error('Agent Search rewrite read entrypoint failed (HTTP 404)')
    }
    // POST creates the unique phase entrypoint. PUT could replace a concurrently created one.
    const created = await request('create entrypoint', root, 'POST', { name: 'URL Rewrite Rules', kind: 'zone', phase: PHASE, rules: desired })
    for (const rule of desired) confirmWrite(created, rule)
    return
  }

  const managed = readManagedRules(ruleset)
  const active = ruleset.rules.filter(rule => rule.enabled !== false)
  const hasActiveRule = rule => managed.has(rule.ref) && managed.get(rule.ref).enabled !== false
  const newActive = desired.filter(rule => !hasActiveRule(rule)).length
  if (newActive > 0 && active.length + newActive > limit) throw capacityError()

  const base = `${root}/${ruleset.id}/rules`
  // Establish new coverage before editing or retiring active chunks.
  const planned = desired.sort((a, b) => Number(hasActiveRule(a)) - Number(hasActiveRule(b)))
  for (const rule of planned) {
    const current = managed.get(rule.ref)
    managed.delete(rule.ref)
    if (!current) {
      // Later rules in this phase take precedence, so pre-existing rules keep priority.
      const updated = await request('create rule', base, 'POST', { ...rule, position: { before: '' } })
      confirmWrite(updated, rule, ruleset.id)
    } else if (!sameRule(current, rule)) {
      const updated = await request('update rule', `${base}/${current.id}`, 'PATCH', rule)
      confirmWrite(updated, rule, ruleset.id, current.id)
    }
  }
  for (const rule of managed.values()) {
    if (rule.enabled !== false) {
      const disabled = ruleDefinition(rule.ref.slice(REF_PREFIX.length), rule.expression, false)
      const updated = await request('disable rule', `${base}/${rule.id}`, 'PATCH', disabled)
      confirmWrite(updated, disabled, ruleset.id, rule.id)
    }
  }
}
