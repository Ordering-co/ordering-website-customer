import { agentSearchCitation, agentSearchInstanceId, agentSearchStatusStub, isAgentSearchEnabled, resolveAgentSearchSite } from './agent-search-site.js'

export const SEARCH_PATH = '/api/search'
const WELL_KNOWN_SEARCH = '/.well-known/search'
const RESULT_LIMIT = 8
const QUERY_LIMIT = 500
const MANAGED_KEY = /^site-doc-[0-9a-f]{64}\.md$/

export const isAgentSearchRequest = url => url.pathname === SEARCH_PATH || url.pathname === WELL_KNOWN_SEARCH

const response = (body, status, extra = {}) => new Response(body, {
  status,
  headers: {
    'content-type': 'text/markdown; charset=UTF-8',
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
    'x-content-type-options': 'nosniff',
    ...extra
  }
})

const unavailable = () => response('Search is temporarily unavailable.\n', 503)

const isReady = async (env, id) => {
  const status = await agentSearchStatusStub(env, id).fetch('https://agent-search.internal/ready', { signal: AbortSignal.timeout(1000) })
  return status.status === 204
}

const formatResults = (site, chunks) => {
  const results = []
  for (const chunk of chunks.slice(0, RESULT_LIMIT)) {
    if (typeof chunk?.item?.key !== 'string' || !MANAGED_KEY.test(chunk.item.key)) continue
    const citation = agentSearchCitation(site, chunk.item.metadata?.path)
    if (!citation || typeof chunk.text !== 'string' || !chunk.text.trim()) continue
    const excerpt = chunk.text.trimEnd().split(/\r\n?|\n/).map(line => line ? `> ${line}` : '>').join('\n')
    results.push(`[Source](<${citation}>)\n\n${excerpt}`)
  }
  return `# Search results\n\n${results.length ? results.join('\n\n---\n\n') : 'No relevant results found.'}\n`
}

export async function handleAgentSearch (request, env, findSite = resolveAgentSearchSite) {
  if (!isAgentSearchEnabled(env)) return response('Search not found.\n', 404)
  if (request.method !== 'GET') {
    return response(request.method === 'HEAD' ? null : 'Use GET to search.\n', 405, { allow: 'GET' })
  }
  const requested = new URL(request.url)
  const queries = requested.searchParams.getAll('q')
  const query = queries[0]?.trim()
  if (queries.length !== 1 || !query || [...query].length > QUERY_LIMIT) {
    return response('Supply one nonempty q parameter of at most 500 characters.\n', 400)
  }
  const ip = request.headers.get('CF-Connecting-IP')
  if (!ip || !env.AGENT_SEARCH_INDEXES || !env.AGENT_SEARCH_JOBS || !env.AGENT_SEARCH_RATE_LIMITER) return unavailable()
  try {
    const limit = await env.AGENT_SEARCH_RATE_LIMITER.limit({ key: ip })
    if (!limit.success) return response('Too many search requests.\n', 429, { 'retry-after': '60' })
    const site = await findSite(requested.hostname, env)
    if (!site) return response('Search not found.\n', 404)
    const id = await agentSearchInstanceId(site)
    if (!(await isReady(env, id))) return unavailable()
    const result = await env.AGENT_SEARCH_INDEXES.get(id).search({
      messages: [{ role: 'user', content: query }],
      ai_search_options: {
        retrieval: { max_num_results: RESULT_LIMIT },
        query_rewrite: { enabled: false },
        cache: { enabled: false }
      }
    })
    if (!Array.isArray(result?.chunks)) return unavailable()
    return response(formatResults(site, result.chunks), 200)
  } catch {
    return unavailable()
  }
}
