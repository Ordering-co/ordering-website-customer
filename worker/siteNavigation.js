// The site's navigation of a Full Website (`GET site_content/navigation`: `{ source, header, footer, faq }`,
// docs/FULL_WEBSITE.md "Navigation"), read by the Worker so the server's header and footer are the client's.
// Fail-open: a failed read, a non-2xx answer, a timeout or an invalid body is `null` and the page is painted
// with the v1 chrome (the client asks again). Only a valid answer is cached, and for a short time: a change in
// the Builder reaches the site within TTL seconds.
import { buildApiBase, buildLandingCacheKey, hostCacheTag, readJsonWithLimit, resolvePositiveInt, swrRead, swrWrite } from './seo.js'

const DEFAULT_NAVIGATION_TTL = 60
const DEFAULT_NAVIGATION_TIMEOUT_MS = 1500
const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024

const isNavigation = (value) => !!value && typeof value === 'object' && typeof value.source === 'string'

/**
 * @param {{ config: object, env?: object, ctx?: object, hostname: string, timeoutMs?: number }} args
 *   `config`: the request's config (api, project, app id); `hostname`: the site's domain, which the API resolves the site from;
 *   `timeoutMs`: the read's time limit (the landing's own, `LANDING_TIMEOUT_MS`, by default)
 * @returns {Promise<{ source: string, header: object[], footer: object[], faq: object[] }|null>}
 */
export const fetchSiteNavigation = async ({ config, env = {}, ctx, hostname, timeoutMs } = {}) => {
  if (!config?.api?.url || !hostname) return null
  const ttl = resolvePositiveInt(env.NAVIGATION_TTL, DEFAULT_NAVIGATION_TTL)
  const limit = timeoutMs ?? resolvePositiveInt(env.LANDING_TIMEOUT_MS, DEFAULT_NAVIGATION_TIMEOUT_MS)
  const maxBytes = resolvePositiveInt(env.MAX_RESPONSE_BYTES, DEFAULT_MAX_RESPONSE_BYTES)
  const key = buildLandingCacheKey(hostname, 'navigation', 'site', config)
  const origin = `https://${hostname}`

  const load = async () => {
    const headers = { accept: 'application/json', 'x-domain-x': origin, origin }
    if (config.app_id) headers['x-app-x'] = config.app_id
    try {
      const response = await fetch(`${buildApiBase(config)}/site_content/navigation`, { headers, signal: AbortSignal.timeout(limit) })
      if (!response.ok) return null
      const json = await readJsonWithLimit(response, maxBytes)
      if (!json || json.error || !isNavigation(json.result)) return null
      swrWrite(key, json.result, env, ctx, hostCacheTag(hostname))
      return json.result
    } catch (_) {
      return null
    }
  }

  try {
    const hit = await swrRead(key, env, ttl)
    if (isNavigation(hit?.data)) {
      if (hit.isStale) ctx?.waitUntil?.(load())
      return hit.data
    }
  } catch (_) {}
  return load()
}
