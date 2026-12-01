// The custom pages of a Full Website (`/page/:slug`, implementation notes, docs/FULL_WEBSITE.md "Custom pages"): the Worker reads the
// page (`GET site_content/pages/{slug}`) and the site's navigation, paints the page with the client's own components
// (render-and-swap, as `/` does) and gives the document its title, description, share image and structured data. A visitor
// without JavaScript, or a crawler, gets all of it from the first response.
// Fail-open: any failure or a timeout is `null` and the shell goes out as it does without this; a page the API does not
// have (404) is the same, and the client paints the web's 404. Only a valid page is cached, and for a short time.
import { faqPageJsonLd, faqSectionItems } from '../src/ui/src/components/Faq/faqData.js'
import { pageHasLiveSections, sectionsToPaint } from '../src/utils/pageSections.js'
import { CustomPageReadError, customPageOf, customPageTitle, pageReadPath } from '../src/pages/CustomPage/customPageReads.js'
import { pageRedirectPath } from '../src/pages/CustomPage/pageRedirects.js'
import { pageTakesRoute } from '../src/pages/CustomPage/pageTakesRoute.js'
import { fetchLandingData, isFullWebsiteTheme, landingTimeoutMs } from './landingData.js'
import { isMobileRequest, landingSeedOf, landingSsrGuard, landingSsrMarkup, landingStoreRef, visitorZoneOf } from './landingSsr.js'
import { loadLandingSsr } from './landingSsrBundle.js'
import { franchiseRef, locationsSite, readLocations, resolveFranchise, sameFranchise } from './locationsSsr.js'
import { buildApiBase, buildLandingCacheKey, escapeJsonForScript, getThemeSite, getThemeSiteName, hostCacheTag, readJsonWithLimit, resolvePositiveInt, swrRead, swrWrite } from './seo.js'
import { fetchSiteNavigation } from './siteNavigation.js'
import { jsonLdScriptTag } from './structuredData.js'

const DEFAULT_PAGE_TTL = 60
// the oldest copy served while it is refreshed: a page turned off is not served longer than this
const DEFAULT_PAGE_MAX_STALE = 300
const DEFAULT_MAX_RESPONSE_BYTES = 2 * 1024 * 1024
// the slugs the API accepts: lowercase letters, numbers and hyphens
const PAGE_PATH = /^\/page\/([a-z0-9-]+)\/?$/

/** The slug of `/page/<slug>`, or null for any other path (and for a slug the API cannot have). */
export const customPageSlug = (pathname) => PAGE_PATH.exec(pathname)?.[1] ?? null

// The routes of a franchise's full website that a page of Pages with the same slug takes over: `/locations` and the inner pages
// (src/pages/InnerPages/routes.js INNER_PATHS, which the Worker cannot import: a test keeps them equal). Without such a page they are what they were.
export const OWN_PAGE_ROUTES = { '/locations': 'locations', '/catering': 'catering', '/contact': 'contact', '/our-story': 'our-story', '/franchising': 'franchising' }

/**
 * The page a request is for: `{ slug, path, own }` for `/page/<slug>` (`own: false`) and, on a franchise's full website, for one of
 * OWN_PAGE_ROUTES (`own: true`, `path`: that route: its canonical and breadcrumb); null for any other path or site. A trailing slash is the same route.
 */
export const pageRouteOf = (pathname, theme) => {
  const slug = customPageSlug(pathname)
  if (slug) return { slug, path: `/page/${encodeURIComponent(slug)}`, own: false }
  const path = String(pathname || '').replace(/\/$/, '')
  const own = Object.hasOwn(OWN_PAGE_ROUTES, path) ? OWN_PAGE_ROUTES[path] : null
  return own && isFullWebsiteTheme(theme) && locationsSite(theme) ? { slug: own, path, own: true } : null
}

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim())
const text = (value) => (typeof value === 'string' ? value.trim() : '')

// the page as the API gives it, or null when it does not exist (404); throws when the read fails
const readPage = async ({ config, env, ctx, url, slug }) => {
  const key = buildLandingCacheKey(url.hostname, 'custom-page', slug, config)
  const load = async () => {
    const headers = { accept: 'application/json', 'x-domain-x': url.origin, origin: url.origin }
    if (config.app_id) headers['x-app-x'] = config.app_id
    const response = await fetch(`${buildApiBase(config)}/${pageReadPath(slug)}`, { headers, signal: AbortSignal.timeout(landingTimeoutMs(env)) })
    const body = response.status === 404 ? null : await readJsonWithLimit(response, resolvePositiveInt(env.MAX_RESPONSE_BYTES, DEFAULT_MAX_RESPONSE_BYTES))
    const page = customPageOf(response.status, body)
    // never a non-2xx or an error body: a page that does not exist is asked again the next time
    if (page) swrWrite(key, page, env, ctx, hostCacheTag(url.hostname))
    return page
  }
  try {
    const hit = await swrRead(key, env, resolvePositiveInt(env.CUSTOM_PAGE_TTL, DEFAULT_PAGE_TTL))
    if (hit?.data && typeof hit.data === 'object' && Array.isArray(hit.data.sections)) {
      if (!hit.isStale) return hit.data
      // older than the max age, a page unpublished meanwhile would be served: read it live (swrRead's isStale is "older than")
      const tooOld = (await swrRead(key, env, resolvePositiveInt(env.CUSTOM_PAGE_MAX_STALE, DEFAULT_PAGE_MAX_STALE)))?.isStale
      if (!tooOld) {
        ctx?.waitUntil?.(load().catch(() => {}))
        return hit.data
      }
    }
  } catch (_) {}
  return load()
}

// the metas this page decides; the site's description and share image stay when the page has none of its own
const SHARE_IMAGE_KEYS = ['og:image', 'og:image:url', 'og:image:secure_url', 'og:image:width', 'og:image:height', 'og:image:type', 'twitter:image']

/** The BreadcrumbList of the page (Home, then the page, at `path`), with absolute URLs of the site's origin. */
export const breadcrumbJsonLd = ({ origin, slug, name, homeLabel = 'Home', path = `/page/${encodeURIComponent(slug)}` }) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: homeLabel, item: `${origin}/` },
    { '@type': 'ListItem', position: 2, name, item: `${origin}${path}` }
  ]
})

// the seed's script: what the page needs to start from the server's state (the client reads and deletes it)
const seedScript = (name, value) => (value ? `<script>window.${name} = ${escapeJsonForScript(value)};</script>` : '')

// a visible catering_menu with no category (the client's CateringMenu asks for the menu and the deals then)
const needsDeals = (sections) => sectionsToPaint(sections).some((section) => section.type === 'catering_menu' && section.settings?.category_id == null)

// What the live sections of a page (store finder, store card, catering menu, call a store, brand numbers) read, as the home reads it
// (fetchLandingData, with the menu of the main store) plus the franchise's stores with what the store finder shows (the cached read of
// `/locations`): `{ landing, store, locations }`, each null when its read failed or is cut (that part paints its loading state and the
// client reads it). `live` is the live first_load: the stores read for the cached franchise are only used when it is still the same one.
const liveSeeds = async ({ page, config, firstLoad, live, request, env, ctx, url }) => {
  const theme = firstLoad.theme
  if (!pageHasLiveSections(page.sections) || getThemeSite(theme)?.mode === 'marketplace') return {}
  const ref = franchiseRef(theme)
  const liveRef = franchiseRef(live.theme)
  // both reads come from the cached theme: only when the live one still names the same franchise (or none, on both)
  if (ref ? !sameFranchise(liveRef, ref) : liveRef) return {}
  const [landingData, locations] = await Promise.all([
    // a catering menu with no category lists the main store's deals too (the home reads them only for the `menu` design)
    fetchLandingData({ config, theme, site: firstLoad.site, env, ctx, hostname: url.hostname, mobile: isMobileRequest(request), includeLanguagePreview: false, readDeals: needsDeals(page.sections) }).catch(() => null),
    ref
      ? resolveFranchise({ ref, config, env, ctx, hostname: url.hostname })
        .then((franchise) => readLocations({ config, env, ctx, hostname: url.hostname, franchise }))
        .then(({ stores, truncated }) => (stores.length && !truncated ? { stores } : null))
        .catch(() => null)
      : null
  ])
  // the catering menu lists every dish of a category: the seed carries them all (up to the seed's byte cap)
  const landing = landingData && landingSeedOf(landingData, theme, 'all')
  return { landing, store: landing ? landingStoreRef(theme, firstLoad.site, landingData.business) : null, locations }
}

/**
 * What a request for `/page/:slug` of a Full Website gets, or null when the page is served as the shell (not a custom page,
 * not a Full Website, a private store, a page the API does not have, a failed or late read). The same for the route of a page that
 * takes over `/locations`, `/catering`, `/contact`, `/our-story` or `/franchising` on a franchise's site (pageRouteOf): without such
 * a page the answer is null and the route is what it was.
 * - `redirect` (instead of everything below): the address `/page/<slug>` moved to (301), for a page turned off that the navigation redirects;
 * - `markup`: before `#root` (the page painted, `window.__CUSTOM_PAGE__` and `window.__SITE_NAVIGATION__`, the guard, and for a page with
 *   live sections the data they read: `window.__LANDING__`, `window.__LOCATIONS__`), or '' when the render failed (the head is still right);
 * - `title`: the document's title; `jsonLd`: the BreadcrumbList and an FAQPage for the questions in the server markup;
 * - `withSeo(seoData)`: the SEO answer with this page's description, title and share image in place of the route's (and, on an own
 *   route, its `og:url` and canonical).
 * `firstLoad`: the request's first_load; `bootI18n`: its translations (a promise or the value).
 */
export const customPageSsr = async ({ request, config, firstLoad, liveFirstLoad, bootI18n, env = {}, ctx }) => {
  const url = new URL(request.url)
  const route = pageRouteOf(url.pathname, firstLoad?.theme)
  if (!route || !config?.api?.url || !isFullWebsiteTheme(firstLoad?.theme) || firstLoad?.store_private === true) return null
  try {
    const { slug, path } = route
    const [page, navigation, live] = await Promise.all([
      readPage({ config, env, ctx, url, slug }),
      fetchSiteNavigation({ config, env, ctx, hostname: url.hostname, timeoutMs: landingTimeoutMs(env) }),
      liveFirstLoad
    ])
    const visible = !!live && !live.inactive_project && live.store_private !== true && isFullWebsiteTheme(live.theme)
    // `/page/<slug>` of a page turned off whose content moved (the navigation's `redirects`, implementation notes): a 301 to the destination, which the
    // caller answers. No redirects (an API without them) or none for this slug is the route it was.
    const redirect = visible && !route.own ? pageRedirectPath(navigation, slug, (to) => pageRouteOf(`/${to}`, firstLoad.theme)?.path) : null
    if (redirect) return { redirect }
    if (!page || !visible) return null
    // a page of the older sections only does not take the route: it is what it was (the fixed page paints them under itself), as in PageOrFixed
    if (route.own && !pageTakesRoute(page)) return null
    const dictionary = (await bootI18n)?.translations?.result || {}
    const title = customPageTitle(page, getThemeSiteName(firstLoad.theme))
    const description = text(page.seo_description)
    const image = isHttpUrl(page.seo_image) ? page.seo_image.trim() : ''
    const pageUrl = `${url.origin}${path}`
    // `/page/<one of the five slugs>` where the site has the route of its own is a copy of it (as the client's ownPathOf says): canonical there
    const ownCopy = !route.own && Object.hasOwn(OWN_PAGE_ROUTES, `/${slug}`) && pageRouteOf(`/${slug}`, firstLoad.theme)
    // ...when the page takes that route (pageTakesRoute); else the page is its own canonical, as the client says
    const canonical = route.own ? pageUrl : ownCopy ? (pageTakesRoute(page) ? `${url.origin}${ownCopy.path}` : pageUrl) : null

    let markup = ''
    try {
      // an extra: a failed read leaves those sections to paint their loading state, never the page without its markup
      const seeds = await liveSeeds({ page, config, firstLoad, live, request, env, ctx, url }).catch(() => ({}))
      const { renderCustomPage } = await loadLandingSsr()
      const language = config.api?.language ?? 'en'
      const painted = renderCustomPage({
        envelope: firstLoad.theme,
        page,
        navigation,
        api: { root: buildApiBase(config), appId: config.app_id, appInternalName: config.app_internal_name },
        dictionary,
        configs: { ...firstLoad.configs, ...firstLoad.features },
        mobile: isMobileRequest(request),
        language,
        hostname: url.hostname,
        path,
        visitorZone: visitorZoneOf(request),
        ...seeds
      })
      markup = `${landingSsrMarkup(painted)}${seedScript('__CUSTOM_PAGE__', { ...page, language })}${seedScript('__SITE_NAVIGATION__', navigation && { ...navigation, language })}${seedScript('__LANDING__', seeds.landing)}${seedScript('__LOCATIONS__', seeds.locations)}<script>${landingSsrGuard(path)}</script>`
    } catch (error) {
      console.warn('custom page render failed', error?.message)
    }

    let jsonLd = jsonLdScriptTag(breadcrumbJsonLd({ origin: url.origin, slug, name: page.name, homeLabel: dictionary.HOME || 'Home', path }))
    if (markup) {
      const questions = sectionsToPaint(page.sections).filter(({ type }) => type === 'faq').flatMap(faqSectionItems)
      if (questions.length) jsonLd += jsonLdScriptTag(faqPageJsonLd(questions))
    }
    return {
      markup,
      title,
      jsonLd,
      withSeo: (seoData) => {
        const replaced = new Set(['og:title', 'twitter:title', ...(route.own ? ['og:url'] : []), ...(description ? ['description', 'og:description', 'twitter:description'] : []), ...(image ? SHARE_IMAGE_KEYS : [])])
        return {
          ...seoData,
          metas: [
            ...(seoData?.metas || []).filter((meta) => !replaced.has(meta?.property || meta?.name)),
            { property: 'og:title', content: title },
            { name: 'twitter:title', content: title },
            ...(description ? [{ name: 'description', content: description }, { property: 'og:description', content: description }, { name: 'twitter:description', content: description }] : []),
            ...(image ? [{ property: 'og:image', content: image }, { name: 'twitter:image', content: image }] : []),
            ...(route.own ? [{ property: 'og:url', content: pageUrl }] : [])
          ],
          ...(canonical && { links: [...(seoData?.links || []).filter((link) => link?.rel !== 'canonical'), { rel: 'canonical', href: canonical, 'data-react-helmet': 'true' }] })
        }
      }
    }
  } catch (error) {
    if (!(error instanceof CustomPageReadError)) console.warn('custom page failed', error?.message)
    return null
  }
}
