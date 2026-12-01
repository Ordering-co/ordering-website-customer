// `/locations` and `/locations/<slug>` of a franchise's site (implementation notes, docs/FULL_WEBSITE.md "render-and-swap"): the Worker reads the
// franchise's stores, paints the list or the store's page with the client's own components, and gives the document its title,
// description, canonical, share tags and structured data (an ItemList of Restaurants; a Restaurant and a BreadcrumbList). A crawler,
// or a visitor without JavaScript, gets all of it from the first response. As worker/pageSsr.js: fail-open (any failure or a
// timeout is `null` and the shell goes out as it does without this), only a valid list is cached, and for a short time.
import { readPage } from '../src/pages/Landing/landingReads.js'
import { locationPath, locationsRoute, locationDescription, locationTitle, locationsDescription, locationsTitle } from '../src/pages/Locations/locationsRoutes.js'
import { LOCATION_PARAMS } from '../src/ui/src/components/StoreSelector/locationParams.js'
import { FRANCHISE_PAGE_SIZE, isFullWebsiteTheme, landingTimeoutMs } from './landingData.js'
import { isMobileRequest, landingSsrGuard, landingSsrMarkup, visitorZoneOf } from './landingSsr.js'
import { loadLandingSsr } from './landingSsrBundle.js'
import { buildApiBase, buildLandingCacheKey, escapeJsonForScript, getThemeFranchiseId, getThemeSite, getThemeSiteName, hostCacheTag, readJsonWithLimit, resolvePositiveInt, swrRead, swrWrite } from './seo.js'
import { fetchSiteNavigation } from './siteNavigation.js'
import { breadcrumbListJsonLd, jsonLdScriptTag, locationJsonLd, locationsListJsonLd } from './structuredData.js'

const DEFAULT_LOCATIONS_TTL = 60
// the oldest copy served while it is refreshed: a store turned off is not served longer than this
const DEFAULT_LOCATIONS_MAX_STALE = 300
// a franchise's id behind its slug hardly ever changes: a longer window than the stores'
const DEFAULT_FRANCHISE_ID_TTL = 600
const DEFAULT_FRANCHISE_ID_MAX_STALE = 3600
const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024
// shortcut: 10 pages = 1000 stores (the client's cap, useFranchiseLocations); a franchise with more is read up to there and its page is
// painted by the client, raise it (and the client's) when one does. The pages are read in parallel, well under the Worker's subrequest limit.
const LOCATIONS_MAX_PAGES = 10

/** The seconds a read of the stores is fresh (`LOCATIONS_TTL`); also the longest a sitemap that lacks them may be cached. */
export const locationsTtl = (env) => resolvePositiveInt(env?.LOCATIONS_TTL, DEFAULT_LOCATIONS_TTL)

const integerId = (value) => (/^\d+$/.test(String(value ?? '').trim()) ? String(value).trim() : null)

/**
 * The franchise a site shows, as the client reads it (src/utils/siteSettings.js franchiseSlug): `{ id }` with an INTEGER id (what
 * `franchises/<id>/businesses` takes), `{ slug }` when the site only has the franchise's slug, null when the site is not a franchise's
 * the Worker can paint (its `site.mode` is not `franchise`, or it is tracking-only).
 * shortcut: the `business_slug` fallback of the client is not read here; such a site is painted by the client alone.
 */
export const franchiseRef = (theme) => {
  const site = getThemeSite(theme)
  if (!site || site.mode !== 'franchise' || site.tracking_only) return null
  const id = getThemeFranchiseId(theme)
  const named = typeof site.franchise_slug === 'string' ? site.franchise_slug.trim() : ''
  const own = integerId(id) ?? integerId(named)
  if (own) return { id: own }
  const slug = typeof id === 'string' ? id : named
  return slug ? { slug } : null
}

/** The franchise's INTEGER id when the site is a franchise's the Worker can paint and has it, else null. */
export const locationsFranchise = (theme) => franchiseRef(theme)?.id ?? null

/** Whether the site is a franchise's the Worker can paint (it has the franchise's id, or only its slug). */
export const locationsSite = (theme) => !!franchiseRef(theme)

export const sameFranchise = (a, b) => !!a && !!b && (a.id ?? `slug:${a.slug}`) === (b.id ?? `slug:${b.slug}`)

const isStore = (store) => !!store && typeof store === 'object'

// a read through the cache: fresh, or stale and refreshed in the background (`allowStale: false` takes only what is within `ttl`, else
// reads live). `load()` gives `{ data, keep }`; an error is never cached.
const cachedRead = async ({ key, env, ctx, hostname, ttl, maxStale, allowStale = true, valid, load }) => {
  const run = async () => {
    const { data, keep } = await load()
    if (keep) swrWrite(key, data, env, ctx, hostCacheTag(hostname))
    return data
  }
  try {
    const hit = await swrRead(key, env, ttl)
    if (valid(hit?.data)) {
      if (!hit.isStale) return hit.data
      // older than the max age, a store turned off meanwhile would be served: read it live (swrRead's isStale is "older than")
      if (allowStale && !(await swrRead(key, env, maxStale))?.isStale) {
        ctx?.waitUntil?.(run().catch(() => {}))
        return hit.data
      }
    }
  } catch (_) {}
  return run()
}

const readerOf = (config, env) => {
  const maxBytes = resolvePositiveInt(env.MAX_RESPONSE_BYTES, DEFAULT_MAX_RESPONSE_BYTES)
  const limitedFetch = async (url, init) => {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(landingTimeoutMs(env)) })
    const body = await readJsonWithLimit(response, maxBytes)
    return { json: async () => body }
  }
  const ordering = { root: buildApiBase(config), appId: config.app_id }
  return (path) => readPage(ordering, path, limitedFetch)
}

/** The franchise's INTEGER id of `ref` (see franchiseRef): its own, or the one the project's list of franchises gives for its slug (cached per host); throws when it cannot be known. */
export const resolveFranchise = async ({ ref, config, env = {}, ctx, hostname }) => {
  if (ref.id) return ref.id
  const read = readerOf(config, env)
  const { id } = await cachedRead({
    key: buildLandingCacheKey(hostname, 'franchise-id', ref.slug, config),
    env,
    ctx,
    hostname,
    ttl: resolvePositiveInt(env.FRANCHISE_ID_TTL, DEFAULT_FRANCHISE_ID_TTL),
    maxStale: DEFAULT_FRANCHISE_ID_MAX_STALE,
    valid: (data) => !!integerId(data?.id),
    load: async () => {
      const where = encodeURIComponent(JSON.stringify([{ attribute: 'slug', value: ref.slug }]))
      const { result } = await read(`franchises?params=id,slug&where=${where}`)
      const found = (Array.isArray(result) ? result : []).find((franchise) => String(franchise?.slug) === ref.slug)
      if (!integerId(found?.id)) throw new Error('franchise not found')
      return { data: { id: integerId(found.id) }, keep: true }
    }
  })
  return id
}

// The franchise's stores as `{ stores, truncated }` (what the client's useFranchiseLocations reads, up to LOCATIONS_MAX_PAGES pages), through the
// cache; throws when the read fails. An error is never cached. `allowStale: false`: only a copy within the TTL, else live (the sitemap's).
export const readLocations = async ({ config, env = {}, ctx, hostname, franchise, allowStale = true }) => {
  const read = readerOf(config, env)
  const readPageOf = async (page) => {
    const { result, pagination } = await read(`franchises/${encodeURIComponent(franchise)}/businesses?params=${LOCATION_PARAMS}&page=${page}&page_size=${FRANCHISE_PAGE_SIZE}`)
    if (!Array.isArray(result)) throw new Error('franchise locations: invalid list')
    return { result, pagination }
  }
  const load = async () => {
    const first = await readPageOf(1)
    const total = first.pagination?.total_pages
    const pages = [first]
    let truncated = false
    if (Number.isFinite(total)) {
      pages.push(...await Promise.all(Array.from({ length: Math.min(total, LOCATIONS_MAX_PAGES) - 1 }, (_, i) => readPageOf(i + 2))))
      truncated = total > LOCATIONS_MAX_PAGES
    } else {
      // no pagination in the answer: one more page while the last is full
      while (pages.at(-1).result.length >= FRANCHISE_PAGE_SIZE) {
        if (pages.length >= LOCATIONS_MAX_PAGES) { truncated = true; break }
        pages.push(await readPageOf(pages.length + 1))
      }
    }
    const stores = []
    for (const { result } of pages) {
      for (const store of result) if (isStore(store) && !stores.some((seen) => seen.id === store.id)) stores.push(store)
    }
    // a franchise that answers with no stores is not kept: the next request asks again
    return { data: { stores, truncated }, keep: stores.length > 0 }
  }
  return cachedRead({
    key: buildLandingCacheKey(hostname, 'franchise-locations', franchise, config),
    env,
    ctx,
    hostname,
    ttl: locationsTtl(env),
    maxStale: resolvePositiveInt(env.LOCATIONS_MAX_STALE, DEFAULT_LOCATIONS_MAX_STALE),
    allowStale,
    valid: (data) => Array.isArray(data?.stores),
    load
  })
}

/**
 * The paths the sitemap lists for a franchise's site: `/locations` and the page of each store (with a slug) it read; [] when the site is not
 * one the Worker paints or it has none; null when the read fails (the sitemap goes on without them, with a short cache). The sitemap
 * never takes the stale copy of the stores (a store turned off would stay listed): a copy within the TTL, else a live read.
 * shortcut: a franchise with more than LOCATIONS_MAX_PAGES * FRANCHISE_PAGE_SIZE (1000) stores lists the first 1000, as the read stops there.
 */
export const locationPaths = async ({ config, env, ctx, hostname, theme }) => {
  const ref = franchiseRef(theme)
  if (!ref || !config?.api?.url) return []
  try {
    const franchise = await resolveFranchise({ ref, config, env, ctx, hostname })
    const { stores } = await readLocations({ config, env, ctx, hostname, franchise, allowStale: false })
    const slugs = stores.map((store) => store.slug).filter((slug) => typeof slug === 'string' && slug)
    return slugs.length ? ['/locations', ...slugs.map(locationPath)] : []
  } catch (_) {
    return null
  }
}

// the app's translator over the boot's dictionary (LanguageProvider: the app's prefix first, then the bare key)
export const translator = (dictionary, appInternalName) => (key, fallback) => dictionary[`${String(appInternalName || '').toUpperCase()}_${key}`] ?? dictionary[key] ?? fallback

// the seed's script: what the page needs to start from the server's state (the client reads and deletes it)
const seedScript = (name, value) => (value ? `<script>window.${name} = ${escapeJsonForScript(value)};</script>` : '')

const REPLACED = ['og:title', 'twitter:title', 'description', 'og:description', 'twitter:description', 'og:url']

/**
 * What a request for `/locations` or `/locations/<slug>` of a franchise's site gets, or null when it is served as the shell (not that
 * route, not a franchise the Worker can paint, a private store, a list that was cut, a failed or late read, or a live first_load of another
 * franchise than the cached one). A slug the COMPLETE list does not have gives `{ notFound: true }`: the shell with a 404 (the client paints its
 * "not found"); a cut or failed list never does.
 * - `markup`: before `#root` (the page painted, `window.__LOCATIONS__` and `window.__SITE_NAVIGATION__`, the guard), or '' when the render
 *   failed (the head is still right);
 * - `title`: the document's title; `jsonLd`: the ItemList, or the Restaurant and its BreadcrumbList;
 * - `withSeo(seoData)`: the SEO answer with this page's description, title, `og:url` and canonical in place of the route's.
 * A full website gets the home page's header and footer around the page; any other franchise site (Online Ordering Only) has the app's
 * own layout, so its markup is the page's content alone, which the client replaces as it mounts and the layout appears.
 */
export const locationsSsr = async ({ request, config, firstLoad, liveFirstLoad, bootI18n, env = {}, ctx }) => {
  const url = new URL(request.url)
  const route = locationsRoute(url.pathname)
  const ref = franchiseRef(firstLoad?.theme)
  if (!route || !ref || !config?.api?.url || firstLoad?.store_private === true) return null
  try {
    const withChrome = isFullWebsiteTheme(firstLoad.theme)
    const [{ stores, truncated }, navigation, live] = await Promise.all([
      resolveFranchise({ ref, config, env, ctx, hostname: url.hostname }).then((franchise) => readLocations({ config, env, ctx, hostname: url.hostname, franchise })),
      withChrome ? fetchSiteNavigation({ config, env, ctx, hostname: url.hostname, timeoutMs: landingTimeoutMs(env) }) : null,
      liveFirstLoad
    ])
    // the stores were read for the cached first_load's franchise: the live one must be the same, or they are another franchise's
    if (!live || live.inactive_project || live.store_private === true || !sameFranchise(franchiseRef(live.theme), ref)) return null
    const store = route.slug ? stores.find((entry) => entry.slug === route.slug) : null
    // only a complete list says a store does not exist; a cut one would change after the swap: the client paints it
    if (route.slug && !store && !truncated && stores.length) return { notFound: true, markup: '', jsonLd: '', withSeo: (seoData) => seoData }
    if (!stores.length || (route.slug ? !store : truncated)) return null

    const dictionary = (await bootI18n)?.translations?.result || {}
    const t = translator(dictionary, config.app_internal_name)
    const site = getThemeSiteName(firstLoad.theme) || ''
    const path = store ? locationPath(store.slug) : '/locations'
    const pageUrl = `${url.origin}${path}`
    const title = store ? locationTitle(store, site) : locationsTitle(site, t)
    const description = store ? locationDescription(store, t) : locationsDescription(site, t)

    let markup = ''
    try {
      const { renderLocations } = await loadLandingSsr()
      const language = config.api?.language ?? 'en'
      const painted = renderLocations({
        envelope: firstLoad.theme,
        stores,
        slug: store ? store.slug : null,
        navigation,
        api: { root: buildApiBase(config), appId: config.app_id, appInternalName: config.app_internal_name },
        dictionary,
        configs: { ...firstLoad.configs, ...firstLoad.features },
        mobile: isMobileRequest(request),
        language,
        hostname: url.hostname,
        visitorZone: visitorZoneOf(request),
        now: Date.now()
      })
      markup = `${landingSsrMarkup(painted)}${seedScript('__LOCATIONS__', { stores })}${seedScript('__SITE_NAVIGATION__', navigation && { ...navigation, language })}<script>${landingSsrGuard(path)}</script>`
    } catch (error) {
      console.warn('locations render failed', error?.message)
    }

    // an extra: a store whose data makes it throw is painted without it, never as a 1101
    let jsonLd = ''
    try {
      jsonLd = store
        ? jsonLdScriptTag(locationJsonLd({ store, origin: url.origin })) + jsonLdScriptTag(breadcrumbListJsonLd({
          origin: url.origin,
          crumbs: [
            { name: t('HOME', 'Home'), path: '/' },
            { name: t('STORE_SELECTOR_LOCATIONS', 'Locations'), path: '/locations' },
            { name: store.name, path }
          ]
        }))
        : jsonLdScriptTag(locationsListJsonLd({ stores, origin: url.origin }))
    } catch (error) {
      console.warn('locations structured data failed', error?.message)
    }

    return {
      markup,
      title,
      jsonLd,
      withSeo: (seoData) => ({
        ...seoData,
        metas: [
          ...(seoData?.metas || []).filter((meta) => !REPLACED.includes(meta?.property || meta?.name)),
          { property: 'og:title', content: title },
          { name: 'twitter:title', content: title },
          { name: 'description', content: description },
          { property: 'og:description', content: description },
          { name: 'twitter:description', content: description },
          { property: 'og:url', content: pageUrl }
        ],
        links: [...(seoData?.links || []).filter((link) => link?.rel !== 'canonical'), { rel: 'canonical', href: pageUrl, 'data-react-helmet': 'true' }]
      })
    }
  } catch (error) {
    console.warn('locations failed', error?.message)
    return null
  }
}
