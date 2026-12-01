// Fresh, anonymous Core reads for the search index. The verified first_load
// resolves the site; nothing from the search request becomes an API header.
import { readPage, nextOpenMoment } from '../src/pages/Landing/landingReads.js'
import { locationPath } from '../src/pages/Locations/locationsRoutes.js'
import { buildApiBase, getThemeSite, mapSeoEndpoint } from './seo.js'
import { dayRanges } from './structuredData.js'

const PAGE_SIZE = 2
const MAX_SITEMAP_BYTES = 8 * 1024 * 1024
const MAX_JSON_BYTES = 8 * 1024 * 1024
const MAX_MARKDOWN_BYTES = 96 * 1024
const TIMEOUT_MS = 8000
const SITEMAP_TIMEOUT_MS = 15_000
const ORDER_TYPES = [1, 2, 3] // Delivery, pickup and dine-in, as in the storefront landing menu.
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const SLUG = /^[a-zA-Z0-9_-]+$/
const QUERY_TEMPLATE = /^\/?store\?([a-zA-Z0-9_]{1,48})=:business_slug$/
const LEGACY_WORKERS = new Set(['website-marketplace', 'website-marketplace-2', 'website-franchises'])
const RESERVED_SHORT_PATHS = new Set(['acceso', 'account', 'locations', 'login', 'order', 'order_types', 'reset_password'])
const STORE_FIELDS = 'id,slug,name,enabled,snooze_until,online_ordering,address,description,schedule,timezone,franchise_id,available_products_count,lazy_load_products_recommended,categories'
const PRODUCT_FIELDS = 'id,name,description,category_id,enabled,is_hidden'
const encoder = new TextEncoder()

const positiveId = (value) => (
  (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value))) &&
  Number.isSafeInteger(Number(value)) && Number(value) > 0
    ? Number(value)
    : null
)
const slugOf = (value) => typeof value === 'string' && value.length <= 255 && SLUG.test(value) ? value : null
const unsetSlug = value => value == null || value === ''
const textLine = (value, max) => typeof value === 'string'
  ? value.replace(/<[^>]*>/g, ' ').replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim().slice(0, max)
  : ''
const markdownText = (value) => value.replace(/[\\`*_{}[\]()<>#!|]/g, '\\$&')
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const unavailable = (message) => new Error(`Agent search catalog: ${message}`)

export class AgentSearchCatalogChangedError extends Error {
  constructor (message) {
    super(`Agent search catalog: ${message}`)
    this.name = 'AgentSearchCatalogChangedError'
  }
}

const isPublicStore = (store) => {
  if (!store.enabled || store.snooze_until === null) return store.enabled
  const until = typeof store.snooze_until === 'string' ? Date.parse(store.snooze_until) : NaN
  if (!Number.isFinite(until)) throw unavailable('invalid public store availability')
  return until < Date.now()
}

const readText = async (response, limit) => {
  if (Number(response.headers.get('content-length')) > limit || !response.body) {
    throw unavailable('invalid or oversized Core response')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0
  let body = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return body + decoder.decode()
      bytes += value.byteLength
      if (bytes > limit) throw unavailable('oversized Core response')
      body += decoder.decode(value, { stream: true })
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
}

const coreReader = ({ config, origin, siteCode }) => {
  const ordering = { root: buildApiBase(config), appId: siteCode, appInternalName: 'website' }
  const fetchCore = async (url, init, timeout = TIMEOUT_MS) => {
    const response = await fetch(url, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeout),
      // Core gives host headers precedence over X-App-X. The project and
      // verified site code are pinned even if an alias is reassigned.
      credentials: 'omit'
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => {})
      throw unavailable(`Core returned HTTP ${response.status}`)
    }
    return response
  }
  return {
    page: (path, query) => readPage(ordering, `${path}?${new URLSearchParams(query)}`, async (url, init) => {
      const response = await fetchCore(url, init)
      const body = JSON.parse(await readText(response, MAX_JSON_BYTES))
      if (body?.error !== false || !Object.hasOwn(body, 'result')) throw unavailable('invalid Core catalog response')
      return { json: async () => body }
    }),
    sitemap: async () => {
      const query = new URLSearchParams({ url: origin })
      const response = await fetchCore(`${ordering.root}/xml/sitemap?${query}`, {
        method: 'GET', headers: { accept: 'application/xml', 'X-App-X': siteCode }
      }, SITEMAP_TIMEOUT_MS)
      return readText(response, MAX_SITEMAP_BYTES)
    }
  }
}

const siteScope = (verified) => {
  const { host, origin, project, projectId, siteId, siteCode, site, config, theme, legacyTheme } = verified ?? {}
  if (!site || !config?.api?.url || typeof project !== 'string' || !SLUG.test(project) || project !== config.project ||
    !positiveId(projectId) || !positiveId(siteId) || positiveId(site.id) !== positiveId(siteId) || !slugOf(siteCode) || siteCode !== site.code ||
    !host || `https://${host}` !== origin || new URL(origin).hostname !== host) {
    throw unavailable('unverified site scope')
  }

  const worker = site.deployment_provider_settings?.worker_name
  const legacy = LEGACY_WORKERS.has(worker) || (!worker && site.type === 'franchiseweb')
  const settings = getThemeSite(theme)
  const oldTheme = legacy ? (legacyTheme ?? theme) : null
  const oldSettings = (oldTheme?.values ?? oldTheme)?.my_products?.components?.website_theme?.components
  const oldBusiness = oldSettings?.type === 'single_store' ? oldSettings.business_slug : null
  const oldFranchise = oldSettings?.franchise_id ||
    (oldSettings?.type === 'franchise' ? oldSettings.franchise_slug || oldSettings.business_slug : null)
  const businessId = positiveId(site.business_id) ?? positiveId(site.business?.id)
  const franchiseId = positiveId(site.franchise_id) ?? positiveId(site.franchise?.id)
  const businessSlug = slugOf(settings?.business_slug) ?? slugOf(site.business?.slug)
  const legacyBusinessId = positiveId(oldBusiness)
  const business = businessId
    ? { id: businessId, slug: businessSlug }
    : oldSettings?.type === 'single_store' ? { id: legacyBusinessId, slug: legacyBusinessId ? null : slugOf(oldBusiness) } : null
  const franchise = franchiseId
    ? { id: franchiseId }
    : oldFranchise ? { id: positiveId(oldFranchise), slug: slugOf(oldFranchise) } : null
  const mode = business ? 'single_store' : franchise ? 'franchise' : 'marketplace'
  // The legacy franchises Worker also serves generic marketplaces. Require
  // both scoped first_load reads to agree before using the site's sitemap.
  const verifiedLegacyMarketplace = legacy && settings?.mode === 'marketplace' &&
    settings.business_id == null && unsetSlug(settings.business_slug) &&
    settings.franchise_id == null && unsetSlug(settings.franchise_slug) &&
    site.business_id == null && site.franchise_id == null && site.business == null && site.franchise == null &&
    (legacyTheme === null || (legacyTheme && oldSettings?.type === 'marketplace' &&
      oldSettings.business_id == null && unsetSlug(oldSettings.business_slug) &&
      oldSettings.franchise_id == null && unsetSlug(oldSettings.franchise_slug)))
  if ((business && franchise) || (!legacy && settings?.mode && settings.mode !== mode) ||
    (business && !business.id && !business.slug) ||
    (businessId && site.business?.id != null && positiveId(site.business.id) !== businessId) ||
    (franchiseId && site.franchise?.id != null && positiveId(site.franchise.id) !== franchiseId) ||
    (franchise && !franchise.id && !franchise.slug) ||
    ((worker === 'website-franchises' || site.type === 'franchiseweb') && mode === 'marketplace' && !verifiedLegacyMarketplace) ||
    (!legacy && settings?.franchise_id != null && positiveId(settings.franchise_id) !== franchiseId)) {
    throw unavailable('unverified store or franchise scope')
  }
  return { mode, business, franchise, legacy, tracking: settings?.tracking_only === true }
}

const businessPrefix = (site) => {
  const template = site.business_url_template
  if (template == null || template === '' || template === 'store/:business_slug' || template === '/store/:business_slug') return '/store/'
  if (template === '/:business_slug' || template === ':business_slug') return '/'
  const parameter = QUERY_TEMPLATE.exec(template)?.[1]
  if (parameter) return `/store?${parameter}=`
  throw unavailable('unsupported store URL template')
}

const storePath = (prefix, slug) => {
  if (prefix !== '/') return `${prefix}${slug}`
  // Account, ordering and navigation routes take precedence over the
  // short store route on one or more generations of the storefront.
  const lower = slug.toLowerCase()
  if (RESERVED_SHORT_PATHS.has(lower) || mapSeoEndpoint(`/${lower}`, new URLSearchParams(), { franchise: true }) !== `/seo/business/${lower}`) {
    return `/store/${slug}`
  }
  return `/${slug}`
}

const xmlEntity = (entity) => ({ amp: '&', lt: '<', gt: '>', apos: "'", quot: '"' })[entity]

const sitemapStores = (xml, origin, prefix) => {
  // Core's XML controller emits one URL set. An index, broken XML, or a
  // response missing the scope anchor cannot declare the end of the sweep.
  const outer = /^(?:<\?xml[^>]*\?>\s*)?<urlset(?:\s+[^<>]*)?>\s*([\s\S]*?)\s*<\/urlset>$/.exec(xml.trim())
  if (!outer) throw unavailable('invalid Core sitemap')
  const rows = /\s*<url>\s*<loc>([^<>]+)<\/loc>(?:\s*<(lastmod|changefreq|priority)>[^<>]*<\/\2>)*\s*<\/url>/gy
  const slugs = new Set()
  let seenHome = false
  let end = 0
  let row
  while ((row = rows.exec(outer[1]))) {
    end = rows.lastIndex
    const loc = row[1].trim().replace(/&(amp|lt|gt|apos|quot);/g, (_match, entity) => xmlEntity(entity))
    if ((loc === `${origin}/home` || loc === `${origin}/`) && row[0].includes('<priority>1.0</priority>')) {
      seenHome = true
      continue
    }
    if (!loc.startsWith(`${origin}${prefix}`)) continue
    const slug = slugOf(loc.slice(origin.length + prefix.length))
    if (slug) slugs.add(slug)
  }
  if (end !== outer[1].length || !seenHome) throw unavailable('incomplete Core sitemap')
  return Array.from(slugs).sort()
}

const readPagination = (result, pagination, page, maxPageSize) => {
  if (!Array.isArray(result) || !pagination) throw unavailable('invalid Core pagination')
  const { current_page: current, page_size: size, total, total_pages: pages, from, to } = pagination
  if (!total && page === 1 && current === 1 && size === 0 && total === 0 && pages === 1 &&
    from === 0 && to === 0 && result.length === 0) return false
  if (!Number.isSafeInteger(total) || total < 1 || current !== page || !Number.isSafeInteger(size) || size < 1 ||
    size > maxPageSize || pages !== Math.ceil(total / size) || page > pages ||
    from !== (page - 1) * size + 1 || to !== Math.min(page * size, total) || result.length !== to - from + 1) {
    throw unavailable('inconsistent Core pagination')
  }
  return page < pages
}

const matchesStore = (store, ref, franchiseId) => (
  store && positiveId(store.id) && (!ref.id || positiveId(store.id) === positiveId(ref.id)) &&
  slugOf(store.slug) && (!ref.slug || store.slug === ref.slug) && (!franchiseId || positiveId(store.franchise_id) === franchiseId)
)

const menuProduct = (product) => {
  if (!product || typeof product.enabled !== 'boolean' || typeof product.is_hidden !== 'boolean') {
    throw unavailable('missing public product flags')
  }
  if (!product.enabled || product.is_hidden) return null
  const id = positiveId(product.id)
  const name = textLine(product.name, 140)
  if (!id || !name) throw unavailable('missing public product fields')
  return { id, name, description: textLine(product.description, 200) }
}

const collectMenu = (categories, products, depth = 0) => {
  if (!Array.isArray(categories) || depth > 6) throw unavailable('invalid public menu tree')
  for (const category of categories) {
    if (!category || !positiveId(category.id)) throw unavailable('invalid public menu category')
    if (category.enabled === false) continue
    const group = textLine(category.name, 120)
    if (category.products != null && !Array.isArray(category.products)) throw unavailable('invalid public menu products')
    for (const product of category.products ?? []) {
      const item = menuProduct(product)
      if (item && !products.has(item.id)) products.set(item.id, { ...item, group })
    }
    if (category.subcategories != null) collectMenu(category.subcategories, products, depth + 1)
  }
}

// The storefront's large-menu response gives category counts and strips many
// product fields. Its paginated products endpoint supplies a bounded excerpt.
const addLargeMenuExcerpt = async (read, store, type, products) => {
  const query = { params: PRODUCT_FIELDS, version: 'v2', type, orderBy: 'id', page: '1', page_size: '100' }
  const load = () => read.page(`business/${store.id}/products`, query)
  let { result, pagination } = await load()
  readPagination(result, pagination, 1, 100)
  if (!result.length) {
    const next = nextOpenMoment(store)
    if (next) {
      query.timestamp = String(next)
      ;({ result, pagination } = await load())
      readPagination(result, pagination, 1, 100)
    }
  }
  for (const product of result) {
    const item = menuProduct(product)
    if (item && !products.has(item.id)) products.set(item.id, item)
  }
}

const storeDocument = (store, path, products, excerpt) => {
  const title = textLine(store.name, 200)
  if (!title) throw unavailable('missing public store name')
  const lines = [`# ${markdownText(title)}`]
  const address = textLine(store.address, 350)
  const description = textLine(store.description, 1500)
  if (description) lines.push('', markdownText(description))
  if (address) lines.push('', `Address: ${markdownText(address)}`)

  const hours = WEEK.flatMap((day, index) => {
    const ranges = dayRanges(store.schedule, index).slice(0, 12)
    if (!ranges.length) return []
    const times = ranges.map(({ from, to }) => `${clock(from)}–${clock(to)}${to < from ? ' next day' : ''}`)
    return [`- ${day}: ${times.join(', ')}`]
  })
  if (hours.length) {
    const timezone = textLine(store.timezone, 100)
    lines.push('', `## Opening hours (${timezone ? markdownText(timezone) : 'store local time'})`, '', ...hours)
  }

  const dishes = []
  let bytes = encoder.encode(lines.join('\n')).byteLength
  for (const { name, description, group } of products.values()) {
    const row = `- ${markdownText(name)}${group ? ` (${markdownText(group)})` : ''}${description ? ` — ${markdownText(description)}` : ''}`
    bytes += encoder.encode(row).byteLength + 1
    if (bytes > MAX_MARKDOWN_BYTES - 128) {
      excerpt = true
      break
    }
    dishes.push(row)
  }
  if (dishes.length) lines.push('', excerpt ? '## Menu highlights' : '## Menu', '', ...dishes)
  return { path, title, markdown: `${lines.join('\n')}\n` }
}

const readStore = async (read, ref, pathOf, franchiseId) => {
  const products = new Map()
  let store
  let excerpt = false
  for (const type of ORDER_TYPES) {
    const { result } = await read.page(`business/${ref.id ?? ref.slug}`, {
      version: 'v2', type, ignore_menu_schedule: '1', params: STORE_FIELDS
    })
    // Core's anonymous single-business response is null for a disabled,
    // snoozed or deleted store. A scope mismatch is a failed read.
    if (result === null && !store) return null
    if (!matchesStore(result, store ?? ref, franchiseId) || typeof result.enabled !== 'boolean') {
      throw unavailable('Core returned a mismatched store scope')
    }
    if (!isPublicStore(result)) {
      if (store) throw unavailable('store visibility changed during its catalog read')
      return null
    }
    store ??= result
    if (store.online_ordering === false) break
    if (result.lazy_load_products_recommended === true) {
      excerpt = true
      await addLargeMenuExcerpt(read, store, type, products)
    } else {
      if (!Number.isSafeInteger(result.available_products_count) || result.available_products_count < 0) {
        throw unavailable('missing public menu count')
      }
      const menu = new Map()
      collectMenu(result.categories, menu)
      if (menu.size !== result.available_products_count) throw unavailable('incomplete public menu')
      for (const [id, item] of menu) {
        if (!products.has(id)) products.set(id, item)
      }
    }
  }
  return storeDocument(store, pathOf(store.slug), products, excerpt)
}

const franchisePage = async (read, cursor, franchiseId) => {
  const page = cursor?.page ?? 1
  const load = (page) => read.page(`franchises/${franchiseId}/businesses`, {
    params: 'id,slug', page, page_size: PAGE_SIZE
  })
  const { result, pagination } = await load(page)
  if (cursor && Number.isSafeInteger(pagination?.total) && pagination.total !== cursor.total) {
    throw new AgentSearchCatalogChangedError('franchise membership count changed')
  }
  const more = readPagination(result, pagination, page, PAGE_SIZE)
  if (cursor) {
    // A replacement can keep the total unchanged while shifting the page
    // boundary. Read back the last row of the preceding page before advancing.
    const previous = await load(page - 1)
    if (Number.isSafeInteger(previous.pagination?.total) && previous.pagination.total !== cursor.total) {
      throw new AgentSearchCatalogChangedError('franchise membership count changed')
    }
    readPagination(previous.result, previous.pagination, page - 1, PAGE_SIZE)
    const anchor = previous.result.at(-1)
    if (positiveId(anchor?.id) !== cursor.lastId || anchor.slug !== cursor.lastSlug) {
      throw new AgentSearchCatalogChangedError('franchise page boundary changed')
    }
  }
  let lastId = cursor?.lastId ?? 0
  let lastSlug = null
  const slugs = new Set()
  for (const ref of result) {
    const id = positiveId(ref?.id)
    const slug = slugOf(ref?.slug)
    if (!id || !slug || slugs.has(slug)) throw unavailable('inconsistent franchise pagination')
    if (id <= lastId) throw new AgentSearchCatalogChangedError('franchise page order changed')
    lastId = id
    lastSlug = slug
    slugs.add(slug)
  }
  return { refs: result, next: more ? { page: page + 1, lastId, lastSlug, total: pagination.total } : null }
}

const sitemapSnapshot = async (slugs) => {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(slugs.join('\n')))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

const resolveFranchiseId = async (read, franchise) => {
  if (franchise.id) return franchise.id
  const where = JSON.stringify([{ attribute: 'slug', value: franchise.slug }])
  const { result } = await read.page('franchises', { params: 'id,slug', where })
  const id = Array.isArray(result) && result.length === 1 && result[0]?.slug === franchise.slug && positiveId(result[0].id)
  if (!id) throw unavailable('unverified franchise slug')
  return id
}

export const readAgentSearchCatalogPage = async (verified, cursor = null) => {
  const { mode, business, franchise, legacy, tracking } = siteScope(verified)
  if (tracking) return { documents: [], nextCursor: null }
  const prefix = mode === 'franchise' && !legacy ? null : businessPrefix(verified.site)
  const pathOf = prefix === null ? locationPath : (slug) => storePath(prefix, slug)
  const key = JSON.stringify([verified.projectId, verified.siteId, verified.siteCode, mode, prefix, franchise?.id, franchise?.slug])
  if (cursor !== null && (cursor?.key !== key ||
    (mode === 'marketplace' && (!slugOf(cursor.after) || !/^[a-f0-9]{64}$/.test(cursor.snapshot))) ||
    (mode === 'franchise' && (!Number.isSafeInteger(cursor.page) || cursor.page < 2 || !positiveId(cursor.lastId) ||
      !slugOf(cursor.lastSlug) || !positiveId(cursor.total))) ||
    mode === 'single_store')) throw new AgentSearchCatalogChangedError('catalog scope or cursor format changed')

  const read = coreReader(verified)
  if (mode === 'single_store') {
    const document = await readStore(read, business, pathOf)
    return { documents: document ? [document] : [], nextCursor: null }
  }
  if (mode === 'franchise') {
    const franchiseId = await resolveFranchiseId(read, franchise)
    const { refs, next } = await franchisePage(read, cursor, franchiseId)
    const documents = await Promise.all(refs.map((ref) => readStore(read, ref, pathOf, franchiseId)))
    return { documents: documents.filter(Boolean), nextCursor: next ? { key, ...next } : null }
  }

  const allSlugs = sitemapStores(await read.sitemap(), verified.origin, prefix)
  const snapshot = await sitemapSnapshot(allSlugs)
  if (cursor && cursor.snapshot !== snapshot) throw new AgentSearchCatalogChangedError('sitemap store membership changed')
  const slugs = allSlugs.filter((slug) => !cursor || slug > cursor.after)
  const batch = slugs.slice(0, PAGE_SIZE)
  const documents = await Promise.all(batch.map((slug) => readStore(read, { slug }, pathOf)))
  return {
    documents: documents.filter(Boolean),
    nextCursor: slugs.length > batch.length ? { key, snapshot, after: batch.at(-1) } : null
  }
}
