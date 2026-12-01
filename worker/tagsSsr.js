// `/tags/<slug>` of a Full Website (docs/FULL_WEBSITE.md "Category pages"): a page per category of the main store's menu. The
// Worker reads the menu as the home does (fetchLandingData, the same cache), paints the page with the client's own components and gives
// the document its title, description, canonical, share tags and structured data (a Menu and a BreadcrumbList), so a crawler, or a
// visitor without JavaScript, gets all of it from the first response. As worker/locationsSsr.js: fail-open (any failure or a timeout is
// `null` and the shell goes out as it does without this), and a category the menu does not have is a real 404.
import { fetchLandingData, isFullWebsiteTheme } from './landingData.js'
import { isMobileRequest, landingSsrGuard, landingSsrMarkup, pickStores } from './landingSsr.js'
import { loadLandingSsr } from './landingSsrBundle.js'
import { translator } from './locationsSsr.js'
import { buildApiBase, escapeJsonForScript, getThemeSite, getThemeSiteName } from './seo.js'
import { breadcrumbListJsonLd, categoryJsonLd, currencyCodeOf, jsonLdScriptTag } from './structuredData.js'
import { TAGS_MODES, tagCategories, tagPath, tagSeo, tagsRoute } from '../src/pages/Tags/tagsRoutes.js'

/** Whether the site has category pages: a Full Website of one store or a franchise (the marketplace has no menu of its own). */
export const tagsSite = (theme) => isFullWebsiteTheme(theme) && TAGS_MODES.includes(getThemeSite(theme)?.mode)

// the main store's data and menu through the home's read and cache; null when the site is not one, the read failed or was late, or the
// menu was not read (a franchise whose main store the list cannot confirm has none either: never another store's menu)
const readMenu = async ({ config, theme, site, env, ctx, hostname }) => {
  const landing = await fetchLandingData({ config, theme, site, env, ctx, hostname, includeLanguagePreview: false })
  return landing?.business && Array.isArray(landing.menu) ? landing : null
}

/**
 * The paths the sitemap lists for the site: the page of each category that has dishes; [] when the site has none; null when the read
 * fails (the sitemap goes on without them, with a short cache).
 */
export const tagPaths = async ({ config, env, ctx, hostname, theme, site }) => {
  if (!tagsSite(theme) || !config?.api?.url) return []
  try {
    const landing = await readMenu({ config, theme, site, env, ctx, hostname })
    return landing ? tagCategories(landing.menu).map(({ slug }) => tagPath(slug)) : null
  } catch (_) {
    return null
  }
}

const TEXT_METAS = ['og:title', 'twitter:title', 'description', 'og:description', 'twitter:description', 'og:url']
// the share image of the route is replaced only when the category has a photo; else the site's stays
const IMAGE_METAS = ['og:image', 'og:image:url', 'og:image:secure_url', 'og:image:width', 'og:image:height', 'og:image:type', 'twitter:image']

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim())

/**
 * What a request for `/tags/<slug>` of a Full Website gets, or null when it is served as the shell (not that route, not a site with
 * category pages, a private store, a failed or late read). A slug the complete menu has no category for gives `{ notFound: true }`: the shell
 * with a 404 (the client paints its "not found").
 * - `markup`: before `#root` (the page painted, `window.__TAG__`, `window.__LANDING__` and `window.__SITE_NAVIGATION__`, the guard), or ''
 *   when the render failed (the head is still right);
 * - `title`: the document's title; `jsonLd`: the Menu and the BreadcrumbList;
 * - `withSeo(seoData)`: the SEO answer with this page's description, title, `og:url`, share image and canonical in place of the route's.
 * Only a live first_load of this request (not the cached one) answering OK with `store_private !== true` lets the store's data out.
 */
export const tagsSsr = async ({ request, config, firstLoad, liveFirstLoad, bootI18n, env = {}, ctx }) => {
  const url = new URL(request.url)
  const slug = tagsRoute(url.pathname)
  if (!slug || !config?.api?.url || !tagsSite(firstLoad?.theme) || firstLoad?.store_private === true) return null
  try {
    const [landing, live] = await Promise.all([
      readMenu({ config, theme: firstLoad.theme, site: firstLoad.site, env, ctx, hostname: url.hostname }),
      liveFirstLoad
    ])
    if (!landing || !live || live.inactive_project || live.store_private === true || !tagsSite(live.theme)) return null
    const entry = tagCategories(landing.menu).find((candidate) => candidate.slug === slug)
    if (!entry) return { notFound: true, markup: '', jsonLd: '', withSeo: (seoData) => seoData }
    const { category } = entry

    // a franchise's header and footer read its stores: a list the Worker could not read whole is left to the client (as the home does)
    const stores = landing.mode === 'franchise' ? pickStores(Array.isArray(landing.franchiseBusinesses) ? landing.franchiseBusinesses : []) : null
    const seeded = landing.mode === 'franchise' ? !landing.franchiseTruncated && stores.length > 0 : true
    const store = { business: landing.business, ...(stores && { franchiseStores: stores }) }

    const dictionary = (await bootI18n)?.translations?.result || {}
    const t = translator(dictionary, config.app_internal_name)
    const language = config.api?.language ?? 'en'
    const site = getThemeSiteName(firstLoad.theme) || ''
    const path = tagPath(slug)
    const pageUrl = `${url.origin}${path}`
    const ownerSeo = getThemeSite(firstLoad.theme)?.seo
    const { title, description } = tagSeo({
      category,
      name: site,
      business: landing.business,
      oneStore: landing.mode === 'single_store' || landing.franchiseBusinesses?.length === 1,
      templates: { title: ownerSeo?.title_template, description: ownerSeo?.description_template },
      t,
      language
    })
    const image = category.dishes.map((dish) => dish.image).find(isHttpUrl)?.trim()

    let markup = ''
    if (seeded) {
      try {
        const { renderTagPage } = await loadLandingSsr()
        const painted = renderTagPage({
          envelope: firstLoad.theme,
          category,
          slug,
          landing: store,
          navigation: landing.navigation ?? null,
          api: { root: buildApiBase(config), appId: config.app_id, appInternalName: config.app_internal_name },
          dictionary,
          configs: { ...firstLoad.configs, ...firstLoad.features },
          mobile: isMobileRequest(request),
          language,
          hostname: url.hostname
        })
        const seed = (name, value) => (value ? `<script>window.${name} = ${escapeJsonForScript(value)};</script>` : '')
        markup = `${landingSsrMarkup(painted)}${seed('__TAG__', { slug, category })}${seed('__LANDING__', store)}${seed('__SITE_NAVIGATION__', landing.navigation && { ...landing.navigation, language })}<script>${landingSsrGuard(path)}</script>`
      } catch (error) {
        console.warn('category page render failed', error?.message)
      }
    }

    // an extra: a menu whose data makes it throw is painted without it, never as a 1101
    let jsonLd = ''
    try {
      jsonLd = jsonLdScriptTag(categoryJsonLd({ category, origin: url.origin, path, currency: currencyCodeOf(firstLoad.configs) })) +
        jsonLdScriptTag(breadcrumbListJsonLd({ origin: url.origin, crumbs: [{ name: t('HOME', 'Home'), path: '/' }, { name: category.name, path }] }))
    } catch (error) {
      console.warn('category page structured data failed', error?.message)
    }

    return {
      markup,
      title,
      jsonLd,
      withSeo: (seoData) => ({
        ...seoData,
        metas: [
          ...(seoData?.metas || []).filter((meta) => ![...TEXT_METAS, ...(image ? IMAGE_METAS : [])].includes(meta?.property || meta?.name)),
          { property: 'og:title', content: title },
          { name: 'twitter:title', content: title },
          { name: 'description', content: description },
          { property: 'og:description', content: description },
          { name: 'twitter:description', content: description },
          { property: 'og:url', content: pageUrl },
          ...(image ? [{ property: 'og:image', content: image }, { name: 'twitter:image', content: image }] : [])
        ],
        links: [...(seoData?.links || []).filter((link) => link?.rel !== 'canonical'), { rel: 'canonical', href: pageUrl, 'data-react-helmet': 'true' }]
      })
    }
  } catch (error) {
    console.warn('category page failed', error?.message)
    return null
  }
}
