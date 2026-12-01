import { useEffect, useRef, useSyncExternalStore } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { fetchBusiness, fetchDeals, fetchFeaturedState, fetchMenu, fetchServices, fetchReviews } from './landingReads'

// the reads live in landingReads (shared with the Worker's SSR); useFranchiseStores reads its pages through here
export { readPage } from './landingReads'

/**
 * The store's public data for the marketing home page (full website). One
 * source for the header, the footer and every section: they all call the hook
 * with the same store and share one request per resource.
 *
 * ```
 * useStoreLanding(store, resources?)
 *   store: the store's id (number) or slug (string); null / '' → everything idle, nothing is requested
 *   resources: optional list of the resources the caller reads ('business', 'featured', 'services',
 *     'reviews', 'menu', 'deals'; business is always loaded). The others stay idle and are not requested,
 *     so a hidden section does not cost a request. Without it, the first four (menu and deals only when asked).
 *   → { business, featured, services, reviews, menu, deals }, each one { data, loading, error, retry }
 *
 * Every resource: data (null until it arrives), loading (true from the first render of a
 * store until it settles; a store that does not exist yet reads loading, not empty), error
 * (an Error, or null) and retry() (asks that one resource again). featured, services and
 * reviews wait for business.data.id: while the business loads they read loading, and when
 * it fails they stay idle (the hero shows the error and the retry).
 *
 * business.data: the store as GET business/{id|slug}?params=id,name,slug,logo,logo_dark,header,
 *   description,about,address,address_notes,location,phone,cellphone,schedule,timezone,open,
 *   today,gallery,reviews,delivery_time,pickup_time,facebook_profile,instagram_profile,
 *   tiktok_profile,whatsapp_number returns it (galleryPhotos(business) → the images only)
 * featured.data: [{ id, name, description, price, image, slug, category_id }]  (the products the store
 *   flagged featured in the menus open now, at most 8; when it flagged none, the dishes autoFeatured
 *   picks (landingReads.js); image is a URL or null, description a text or null)
 * featured.auto: false when the store flagged those dishes itself (its order is the store's), true when the page picked
 *   them, undefined when unknown (a seed that did not say; the sections then order them as for an automatic pick)
 * services.data: { delivery: { enabled, time }, pickup: { enabled, time }, eatin: { enabled } }
 *   (enabled: some enabled menu serves it; time: the store's delivery_time / pickup_time in
 *   minutes, or null)
 * menu.data: [{ id, name, count, dishes }]  (fetchMenu: the food categories with their dishes, in the menu's
 *   order; homeMenu / orderMenuCategories in landingReads.js give the home page's order and cut)
 * deals.data: [{ id, name, count, dishes }]  (fetchDeals: the store's meal deal categories; [] without any)
 * reviews.data: { average, count, recent: [{ id, author, comment, rating, createdAt }] }
 *   (average and count: the store's reviews; recent: at most 3 of 4-5 stars with a comment,
 *   the best first: most stars, then newest. Privacy: author is the name and the initial of the last name ("Laura S."),
 *   '' when the reviewer has no name; nothing else of the reviewer is kept)
 * ```
 *
 * The cache lives in the module, by `<api root>|<store>|<resource>`: simultaneous callers
 * share one in-flight request. A resolved resource is not asked again while it is fresh
 * (5 minutes); a caller that mounts after that, or after an error, asks again (the stale
 * data stays on screen meanwhile). While mounted, an error waits for retry().
 */

const CACHE_TTL = 5 * 60 * 1000
// resources read only by a caller that names them (the home page designs that list the menu): not part of "all"
const ON_REQUEST = ['menu', 'deals']

// ---- cache ---------------------------------------------------------------

const IDLE = Object.freeze({ data: null, loading: false, error: null })
const INITIAL = Object.freeze({ data: null, loading: true, error: null })
const cache = new Map()

const entryOf = (key) => {
  if (!cache.has(key)) cache.set(key, { snap: INITIAL, promise: null, listeners: new Set() })
  return cache.get(key)
}

const publish = (entry, snap) => {
  entry.snap = snap
  entry.listeners.forEach((listener) => listener())
}

// quiet: a refresh of stale data keeps it on screen and, if it fails, keeps it too
const run = (entry, fetcher, quiet = false) => {
  if (entry.promise) return
  if (!quiet) publish(entry, { data: null, loading: true, error: null })
  entry.promise = Promise.resolve()
    .then(fetcher)
    .then(
      (data) => {
        entry.at = Date.now()
        publish(entry, { data, loading: false, error: null })
      },
      (error) => {
        if (!quiet) publish(entry, { data: null, loading: false, error: error instanceof Error ? error : new Error(String(error)) })
      }
    )
    .finally(() => { entry.promise = null })
}

/**
 * Puts data a server (or the Worker's `window.__LANDING__`) already read under one cache key, so the first
 * render paints with it. Stale on purpose: the Worker's data may be stale itself, so the hook shows it at
 * once and refreshes it quietly on mount. null or undefined data is left alone (it loads as usual).
 */
export const seedResource = (key, data) => {
  if (data === null || data === undefined) return
  const entry = entryOf(key)
  entry.snap = { data, loading: false, error: null }
  entry.at = 0
}

/**
 * Seeds a store's resources (seedResource). `root`: the API's ordering root (`useApi()[0].root`);
 * `store`: as the sections ask for it (id or slug); `resources`: `{ business, featured, featuredAuto?, services, reviews, menu, deals }`.
 */
export const seedStoreLanding = (root, store, resources) => {
  ['business', 'services', 'reviews', 'menu', 'deals'].forEach((resource) => seedResource(`${root}|${store}|${resource}`, resources?.[resource]))
  // the featured dishes are kept with `auto` (the Worker's `featuredAuto`; absent: unknown), see the hook
  const { featured, featuredAuto } = resources || {}
  if (Array.isArray(featured)) seedResource(`${root}|${store}|featured`, { dishes: featured, auto: typeof featuredAuto === 'boolean' ? featuredAuto : undefined })
}

/** Empties the cache (tests). */
export const resetStoreLandingCache = () => cache.clear()

// also read by useFranchiseStores: the same cache and the same way to ask
export const useResource = (key, fetcher) => {
  const fetcherRef = useRef(fetcher)
  fetcherRef.current = fetcher
  const entry = key ? entryOf(key) : null
  const snap = useSyncExternalStore(
    (listener) => {
      if (!entry) return () => {}
      entry.listeners.add(listener)
      return () => entry.listeners.delete(listener)
    },
    () => (entry ? entry.snap : IDLE),
    // the server render (src/pages/Landing/ssr) reads the seeded snapshot; useSyncExternalStore throws without one
    () => (entry ? entry.snap : IDLE)
  )
  useEffect(() => {
    if (!entry || entry.promise) return
    // on mount: ask what was never asked or failed; refresh what is older than the TTL
    const stale = !snap.loading && !snap.error && Date.now() - entry.at > CACHE_TTL
    if (snap.loading || snap.error || stale) run(entry, () => fetcherRef.current(), stale)
  }, [entry])
  const retry = () => { if (entry) run(entry, () => fetcherRef.current()) }
  return { ...snap, retry }
}

// ---- hook ----------------------------------------------------------------

export const useStoreLanding = (store, resources) => {
  const [ordering] = useApi()
  const hasStore = store !== null && store !== undefined && store !== ''
  const keyOf = (resource) => `${ordering?.root}|${store}|${resource}`

  const business = useResource(hasStore ? keyOf('business') : null, () => fetchBusiness(ordering, store))
  const loaded = business.data
  // featured, services, reviews, menu and deals wait for the business id; menu and deals only when asked for
  const asked = (resource) => (resources ? resources.includes(resource) : !ON_REQUEST.includes(resource))
  const keyIfLoaded = (resource) => (loaded && asked(resource) ? keyOf(resource) : null)
  // the cache keeps the featured dishes with `auto` (fetchFeaturedState's answer); the hook gives them apart
  const featuredState = useResource(keyIfLoaded('featured'), () => fetchFeaturedState(ordering, loaded))
  const featured = { ...featuredState, data: featuredState.data?.dishes ?? null, auto: featuredState.data?.auto }
  const services = useResource(keyIfLoaded('services'), () => fetchServices(ordering, loaded))
  const reviews = useResource(keyIfLoaded('reviews'), () => fetchReviews(ordering, loaded))
  const menu = useResource(keyIfLoaded('menu'), () => fetchMenu(ordering, loaded))
  const deals = useResource(keyIfLoaded('deals'), () => fetchDeals(ordering, loaded))
  // while the business loads they read loading; when it failed they stay idle
  const waiting = (resource, result) => {
    if (!asked(resource)) return { ...IDLE, retry: () => {} }
    return loaded ? result : { ...IDLE, loading: hasStore && business.loading, retry: business.retry }
  }

  return {
    business,
    featured: { ...waiting('featured', featured), auto: loaded ? featured.auto : undefined },
    services: waiting('services', services),
    reviews: waiting('reviews', reviews),
    menu: waiting('menu', menu),
    deals: waiting('deals', deals)
  }
}

// ---- what each section needs ---------------------------------------------

/**
 * The images of the store's gallery that the page shows: its videos are left out, and so is every photo the API marks
 * `site_hidden` (the owner hid it, or the model found it is neither food nor the venue). Every design, header and
 * footer count photos here, so a hidden one leaves no gap anywhere. An API without the field hides nothing.
 */
export const galleryPhotos = (business) => (business?.gallery || []).filter((item) => item?.file && item.site_hidden !== true)

/** The text of the about section: `about`, else `description`, else ''. */
export const aboutText = (business) => String(business?.about || business?.description || '').trim()

/**
 * The sections that have something to show, from the result of useStoreLanding:
 * a Set of keys among hero, featured, about, services, gallery, reviews, visit.
 * The header and the footer use it to link only to sections that exist.
 */
export const landingSectionsWithData = (landing) => {
  const business = landing?.business?.data
  const sections = new Set()
  if (!business) return sections
  sections.add('hero')
  if (landing.featured?.data?.length) sections.add('featured')
  if (aboutText(business)) sections.add('about')
  const services = landing.services?.data
  if (services && (services.delivery.enabled || services.pickup.enabled || services.eatin.enabled)) sections.add('services')
  if (galleryPhotos(business).length) sections.add('gallery')
  if (landing.reviews?.data?.count > 0) sections.add('reviews')
  if (String(business.address || '').trim()) sections.add('visit')
  return sections
}
