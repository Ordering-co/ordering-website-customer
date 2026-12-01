import { FIRST_LOAD_PRODUCT_TYPE, THEME_SCHEMA_VERSION, readJsonWithLimit } from './seo.js'

const STOREFRONT_WORKERS = new Set([
  'website-marketplace-theming', 'website-marketplace-2', 'website-marketplace', 'website-franchises'
])
const STOREFRONT_TYPES = new Set(['web_marketplace_26', 'orderingweb', 'franchiseweb'])
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const SITE_CODE = /^[a-zA-Z0-9_-]{1,128}$/
const MAX_SCOPE_BYTES = 2 * 1024 * 1024
const SEARCH_SCOPE_PARAMS = 'site(id,code,domain,temporal_domain,type,product_type,product_status,name,ssl_status,business_id,franchise_id,business_url_template,deployment_provider_settings,business(id,slug),franchise(id,slug)),theme,website_search_scope'

const numericId = value => Number.isSafeInteger(value) && value > 0
const validCode = value => typeof value === 'string' && SITE_CODE.test(value)
const matchesHost = (value, host) => typeof value === 'string' && value.toLowerCase() === host

export const isAgentSearchEnabled = env => env.AGENT_SEARCH_ENABLED !== 'false'

export const isAgentSearchHostname = hostname => {
  if (typeof hostname !== 'string' || hostname.length > 253 || hostname.endsWith('.workers.dev')) return false
  const labels = hostname.split('.')
  return labels.length >= 2 && /[a-z]/.test(labels.at(-1)) && labels.every(label => HOST_LABEL.test(label))
}

/** Core resolves the project and site together. Request headers and query parameters cannot supply either identity. */
export function agentSearchSiteFromFirstLoad (host, result) {
  const site = result?.site
  const scope = result?.website_search_scope
  if (!isAgentSearchHostname(host) || !site || !scope || result.store_private !== false || result.inactive_project) return null
  if (!numericId(scope.project_id) || !numericId(site.id) || !validCode(scope.project_code) || !validCode(site.code)) return null
  if (!STOREFRONT_WORKERS.has(site.deployment_provider_settings?.worker_name) || !STOREFRONT_TYPES.has(site.type)) return null
  if (site.product_status != null && site.product_status !== 'active') return null
  if (result.theme?.version === 2 && result.theme.values?.site?.tracking_only === true) return null
  if (!matchesHost(site.domain, host) && !matchesHost(site.temporal_domain, host)) return null
  return { projectId: scope.project_id, project: scope.project_code, siteId: site.id, siteCode: site.code }
}

async function readAgentSearchSite (host, env, fetchSite, themeVersion) {
  if (!isAgentSearchHostname(host)) return null
  const api = new URL(env.API_URL)
  if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash) {
    throw new Error('Invalid Ordering API base URL')
  }
  const origin = `https://${host}`
  const path = new URL(`${api.href.replace(/\/$/, '')}/v400/en/_/frontends/first_load`)
  path.search = new URLSearchParams({
    params: SEARCH_SCOPE_PARAMS,
    project_cache: 'disable',
    theme_version: themeVersion,
    ...(themeVersion === '2' && {
      product_type: FIRST_LOAD_PRODUCT_TYPE,
      theme_schema_version: THEME_SCHEMA_VERSION
    })
  }).toString()

  const response = await fetchSite(path.href, {
    headers: { accept: 'application/json', origin, referer: `${origin}/`, 'x-domain-x': origin },
    redirect: 'manual',
    signal: AbortSignal.timeout(4500)
  })
  if ([401, 403, 404, 410].includes(response.status)) return null
  if (!response.ok) throw new Error('Ordering API site scope unavailable')
  const payload = await readJsonWithLimit(response, MAX_SCOPE_BYTES)
  if (payload?.error !== false || !payload.result) throw new Error('Ordering API site scope unavailable')
  const identity = agentSearchSiteFromFirstLoad(host, payload.result)
  if (!identity) return null
  return {
    ...identity,
    host,
    origin,
    site: payload.result.site,
    theme: payload.result.theme,
    config: {
      api: { url: api.href.replace(/\/$/, ''), version: 'v400', language: 'en' },
      project: identity.project,
      app_id: identity.siteCode
    }
  }
}

export function resolveAgentSearchSite (host, env, fetchSite = fetch) {
  return readAgentSearchSite(host, env, fetchSite, '2')
}

export async function resolveAgentSearchCatalogSite (host, env, fetchSite = fetch) {
  const resolved = await resolveAgentSearchSite(host, env, fetchSite)
  if (!resolved) return null
  const { site } = resolved
  const worker = site.deployment_provider_settings.worker_name
  if (worker === 'website-marketplace-theming' || site.business_id || site.franchise_id || site.business?.id || site.franchise?.id) {
    return resolved
  }
  // Older storefronts can keep their only store/franchise association in the active v1 theme.
  const legacy = await readAgentSearchSite(host, env, fetchSite, '1')
  if (!legacy) return null
  if (legacy.projectId !== resolved.projectId || legacy.project !== resolved.project ||
    legacy.siteId !== resolved.siteId || legacy.siteCode !== resolved.siteCode ||
    legacy.site.deployment_provider_settings.worker_name !== worker) throw new Error('Ordering API site scope changed')
  return { ...resolved, legacyTheme: legacy.theme }
}

export async function agentSearchInstanceId ({ projectId, siteId, siteCode }) {
  const key = new TextEncoder().encode(JSON.stringify([projectId, siteId, siteCode]))
  const digest = await crypto.subtle.digest('SHA-256', key)
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
  return `site-${hex.slice(0, 56)}`
}

/** A citation is always built on the request's verified site origin. */
export function agentSearchCitation (site, path) {
  if (typeof path !== 'string' || !path.startsWith('/') || /[\s\\#<>]/u.test(path)) return null
  const url = new URL(path, site.origin)
  if (url.origin !== site.origin || url.pathname + url.search !== path) return null
  if (url.search) {
    const template = /^\/?store\?([a-zA-Z0-9_]{1,48})=:business_slug$/.exec(site.site?.business_url_template ?? '')
    const entries = Array.from(url.searchParams)
    const slug = entries[0]?.[1]
    if (!template || url.pathname !== '/store' || entries.length !== 1 ||
      entries[0][0] !== template[1] || !/^[a-zA-Z0-9_-]{1,255}$/.test(slug) || url.search !== `?${template[1]}=${slug}`) return null
  }
  return url.href
}

export function agentSearchStatusStub (env, instanceId) {
  return env.AGENT_SEARCH_JOBS.get(env.AGENT_SEARCH_JOBS.idFromName(instanceId))
}
