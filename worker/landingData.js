// The store data of the marketing page `/` of a Full Website (docs/FULL_WEBSITE.md), read by the
// Worker for the JSON-LD and the share image, and for the render step that follows.
// The reads are the browser hook's own (src/pages/Landing/landingReads.js). Fail-open: any failure or
// a timeout is `null` and the page ships as it does without Full Website.
import { fetchBusiness, fetchDeals, fetchFeaturedState, fetchMenu, fetchReviews, fetchServices, pickLeadDish, readPage } from '../src/pages/Landing/landingReads.js'
// pure and dependency-free (no imports): the Worker reads the design the client reads, by the same function
import { franchiseHome, landingTemplate } from '../src/utils/siteSettings.js'
import {
  buildApiBase,
  buildLandingCacheKey,
  getThemeFranchiseId,
  getThemeSite,
  hostCacheTag,
  isThemeEnvelope,
  pickNonEmptyString,
  presentImage,
  readJsonWithLimit,
  resolvePositiveInt,
  swrRead,
  swrWrite
} from './seo.js'
import { fetchSiteNavigation } from './siteNavigation.js'

const DEFAULT_LANDING_TTL = 120
const DEFAULT_LANDING_TIMEOUT_MS = 1500
const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024
// the most of the page's time limit the menu and the deals leave unused, for what comes after them (the server render)
const SECONDARY_MARGIN_MS = 200
// The stores are read as the client does (src/pages/Landing/useFranchiseStores.js: 100 per page, the API's
// maximum), but only up to this many pages. shortcut: 3 pages = 300 stores (the client reads up to 1000, but
// the Worker waits at most LANDING_TIMEOUT_MS); a franchise with more is `franchiseTruncated` and gets no
// server paint, and its main store is only taken when the list confirms it.
export const FRANCHISE_PAGE_SIZE = 100
export const FRANCHISE_MAX_PAGES = 3
const FRANCHISE_PARAMS = 'id,name,slug,address,address_notes,location,phone,schedule,timezone,logo,header,open,online_ordering,today,featured'

/** Full Website as the Worker reads it from the raw theme envelope: `experience` and not `tracking_only`. */
export const isFullWebsiteTheme = (theme) => {
  const site = getThemeSite(theme)
  return !!site && site.experience === 'full_website' && !site.tracking_only
}

/** The time limit of the landing's reads (and of the live first_load that gates them), in ms. */
// the franchise homes with a map of their own (templates/index.js): `editorial` , `party_shoppe` , `deals` , `hospitality` , `mosaic` , `neighborhood`  and `daypart`
const OWN_HOMES = ['editorial', 'party_shoppe', 'deals', 'hospitality', 'mosaic', 'neighborhood', 'daypart']

/**
 * The design whose data the page's seed carries: the chosen one (`landingTemplate`), except for a franchise whose home has its own
 * map (`editorial`, `party_shoppe`, `deals`, `hospitality`, `mosaic`, `neighborhood`, `daypart`), which paints the menu's photos and the deals whatever the design is: it takes the `menu` form.
 * The raw theme's, by the client's own rule (`landingSections`).
 */
export const seedDesignOf = (theme) => (getThemeSite(theme)?.mode === 'franchise' && OWN_HOMES.includes(franchiseHome(theme)) ? 'menu' : landingTemplate(theme))

export const landingTimeoutMs = (env) => resolvePositiveInt(env?.LANDING_TIMEOUT_MS, DEFAULT_LANDING_TIMEOUT_MS)

/**
 * The photo of the hero for the share image (an unvalidated string; resolveShareImage checks it):
 * the store's header (the main store's in a franchise, confirmed or not at all: never another store's), else the
 * photo of its lead dish (`pickLeadDish` of the featured dishes that have a photo), or the marketplace hero's
 * `images.home_hero`. An empty or placeholder header is not a photo (`presentImage`): the dish steps in. A franchise's
 * brand cover (`site.brand.cover`, what the brand home paints first) comes before the main store's header.
 */
export const landingHeroImage = (theme, data) => {
  if (!data) return null
  if (data.mode === 'marketplace') return isThemeEnvelope(theme) ? theme.values.images?.home_hero ?? null : null
  const brandCover = data.mode === 'franchise' ? presentImage(getThemeSite(theme)?.brand?.cover) : null
  return brandCover || presentImage(data.business?.header) || leadDishImage(data.featured)
}

/** The photo of the lead dish of a list of dishes (as `toDish`), or null: only dishes that have a photo are candidates. */
export const leadDishImage = (dishes) => {
  const withPhoto = Array.isArray(dishes) ? dishes.filter((dish) => dish && presentImage(dish.image)) : []
  return presentImage(pickLeadDish(withPhoto)?.image) || null
}

// A store id (number) or slug (text), else null.
const storeRef = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : pickNonEmptyString(value))

// `readDeals`: also read the main store's deals whatever the design (a custom page's catering menu paints them)
export const fetchLandingData = async ({ config, theme, site, env = {}, ctx, hostname, mobile = false, includeLanguagePreview = true, readDeals = false } = {}) => {
  const themeSite = getThemeSite(theme)
  if (!isFullWebsiteTheme(theme) || !config?.api?.url) return null

  const timeoutMs = landingTimeoutMs(env)
  const ttl = resolvePositiveInt(env.LANDING_TTL, DEFAULT_LANDING_TTL)
  const maxBytes = resolvePositiveInt(env.MAX_RESPONSE_BYTES, DEFAULT_MAX_RESPONSE_BYTES)
  const ordering = { root: buildApiBase(config), appId: config.app_id }
  const cacheTag = hostCacheTag(hostname)

  // the browser hook's `read`, with this Worker's time limit and size limit. A GET is read once per request:
  // featured, menu and deals each read the store's products and categories, and they share the answer
  const reads = new Map()
  const limitedFetch = (url, init, { requireOk = false } = {}) => {
    const key = String(url)
    if (!reads.has(key)) {
      reads.set(key, fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }).then((response) => {
        if (requireOk && !response.ok) throw new Error(`Landing API returned HTTP ${response.status}`)
        return readJsonWithLimit(response, maxBytes)
      }))
    }
    return reads.get(key).then((body) => ({ json: async () => body }))
  }

  // One resource through the Worker's cache (fresh, or stale and refreshed in the background).
  // `load` throws when the read fails: an error is never cached.
  const cached = async (resource, id, load) => {
    const key = buildLandingCacheKey(hostname, resource, id, config)
    const refresh = async () => {
      const data = await load(limitedFetch)
      if (data === null || data === undefined) throw new Error(`${resource}: empty answer`)
      swrWrite(key, data, env, ctx, cacheTag)
      return data
    }
    const hit = await swrRead(key, env, ttl)
    if (hit && hit.data !== null && hit.data !== undefined) {
      if (hit.isStale) ctx?.waitUntil?.(refresh().catch(() => {}))
      return hit.data
    }
    return refresh()
  }
  const orNull = (promise) => promise.catch(() => null)

  // The menu and the deals read the store's categories after its products: one more round trip that business, featured, services and reviews
  // do not make. They get their own time limit inside the page's: what is left of LANDING_TIMEOUT_MS less a margin, so that a slow read of
  // theirs is a `null` (that section loads in the browser) and never the loss of the whole server paint. The read goes on and writes the cache.
  const started = Date.now()
  const marginMs = Math.min(SECONDARY_MARGIN_MS, Math.ceil(timeoutMs * 0.15))
  const withinBudget = (promise) => {
    ctx?.waitUntil?.(promise.catch(() => {}))
    let timer
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), Math.max(0, timeoutMs - (Date.now() - started) - marginMs)) })
    return Promise.race([orNull(promise), late]).finally(() => clearTimeout(timer))
  }

  // The three designs read the menu (the card, the printed menu, the count of "See all N dishes"); only `menu` paints
  // the band of meal deals, and so does a franchise's editorial home (its catering band), so only they read them. The design is
  // the raw theme's, by the client's own rule (`seedDesignOf`).
  const readsDeals = readDeals || seedDesignOf(theme) === 'menu'
  const storeData = async (business) => {
    const [featuredState, services, reviews, menu, deals] = await Promise.all([
      // `auto` (the store flagged none: the page picked the dishes) decides whether the section keeps the store's order
      orNull(cached('featured-state', business.id, (f) => fetchFeaturedState(ordering, business, f))),
      orNull(cached('services', business.id, (f) => fetchServices(ordering, business, f))),
      orNull(cached('reviews', business.id, (f) => fetchReviews(ordering, business, f))),
      withinBudget(cached('menu', business.id, (f) => fetchMenu(ordering, business, f))),
      readsDeals ? withinBudget(cached('deals', business.id, (f) => fetchDeals(ordering, business, f))) : null
    ])
    return { business, featured: featuredState?.dishes ?? null, featuredAuto: featuredState?.auto, services, reviews, menu, deals }
  }
  const businessOf = (store) => cached('business', store, (f) => fetchBusiness(ordering, store, f))
  const noStore = { business: null, featured: null, services: null, reviews: null, menu: null, deals: null }

  const gatherStores = async () => {
    if (themeSite.mode === 'single_store') {
      const store = pickNonEmptyString(themeSite.business_slug) || pickNonEmptyString(site?.business?.slug)
      if (!store) return null
      return { mode: 'single_store', ...await storeData(await businessOf(store)), franchiseBusinesses: null }
    }
    if (themeSite.mode === 'franchise') {
      const franchise = getThemeFranchiseId(theme)
      if (franchise === null) return null
      // `franchise_v2`: the list now carries `online_ordering`; an entry cached under `franchise` has no such field and would
      // paint "Order here" on a phone-only store until it expired. Bumps only this list (not CACHE_VERSION), like the sitemap's `-v2`.
      const { stores: list, truncated } = await cached('franchise_v2', franchise, async (f) => {
        const stores = []
        for (let page = 1; page <= FRANCHISE_MAX_PAGES; page += 1) {
          const { result, pagination } = await readPage(ordering, `franchises/${encodeURIComponent(franchise)}/businesses?params=${FRANCHISE_PARAMS}&page=${page}&page_size=${FRANCHISE_PAGE_SIZE}`, f)
          if (!Array.isArray(result)) throw new Error('franchise: invalid list')
          // pagination can repeat a store across pages: keep the first
          stores.push(...result.filter((store) => !stores.some((seen) => seen?.id != null && seen.id === store?.id)))
          const more = Number.isFinite(pagination?.total_pages) ? page < pagination.total_pages : result.length >= FRANCHISE_PAGE_SIZE
          if (!result.length || !more) return { stores, truncated: false }
        }
        return { stores, truncated: true }
      })
      // only the main store gets its own reads, resolved as the client does (resolveMainStore): the list's
      // store `main_store` names, else the first one. A cut list that does not hold the named store cannot
      // confirm which the client will pick: no main store (never another one's data).
      const named = storeRef(themeSite.main_store)
      const main = (named !== null && list.find((store) => String(store?.id) === String(named))) || (named !== null && truncated ? null : list[0])
      const ref = storeRef(main?.id)
      const business = ref === null ? null : await orNull(businessOf(ref))
      return { mode: 'franchise', ...(business ? await storeData(business) : noStore), franchiseBusinesses: list, franchiseTruncated: truncated }
    }
    // The marketplace has no store to read. Seed the language control only on the platform where it is shown.
    const languageSelector = 'header.language_selector'
    const visibility = theme.values.visibility?.[languageSelector]
    const mobileVisibility = mobile ? theme.values.platforms?.mobile_web?.visibility?.[languageSelector] : undefined
    const showLanguage = (typeof mobileVisibility === 'boolean' ? mobileVisibility : visibility) !== false
    const marketplace = { mode: 'marketplace', ...noStore, franchiseBusinesses: null }
    if (!includeLanguagePreview || !showLanguage) return marketplace

    const enabledLanguages = await withinBudget(cached('enabled-languages', null, async (f) => {
      const where = encodeURIComponent(JSON.stringify([{ attribute: 'enabled', value: true }]))
      const { result } = await readPage(ordering, `languages?where=${where}`, (url, init) => f(url, init, { requireOk: true }))
      if (!Array.isArray(result)) throw new Error('languages: invalid list')
      return result
        .filter((language) => typeof language?.code === 'string' && !!language.code && typeof language.name === 'string')
        .map(({ code, name }) => ({ code, name }))
    }))
    return enabledLanguages?.length > 1 ? { ...marketplace, enabledLanguages } : marketplace
  }

  let timer
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs) })
  // The header, footer and FAQ share this read. A late answer cannot cost the server paint.
  const navigationRead = withinBudget(fetchSiteNavigation({ config, env, ctx, hostname, timeoutMs }))
  // The page does not wait past the limit, but the reads in flight still finish and write the cache
  // (ctx.waitUntil keeps the Worker alive for them) so the next request finds them.
  try {
    const work = gatherStores()
    ctx?.waitUntil?.(work.catch(() => {}))
    const data = await Promise.race([work, timeout])
    if (!data) return data
    const navigation = await Promise.race([navigationRead, timeout])
    return navigation ? { ...data, navigation } : data
  } catch (_) {
    return null
  } finally {
    clearTimeout(timer)
  }
}
