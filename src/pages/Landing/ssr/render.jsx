import React from 'react'
import dayjs from 'dayjs'
import { renderToString } from 'react-dom/server'
import { ServerStyleSheet } from 'styled-components'
import { StaticRouter } from 'react-router-dom'
import { buildAppTheme, themeAppearance, themeFontLinks, themeFonts, themeForAppearance } from '~/utils/appTheme'
import { resetSiteNavigationCache } from '~/utils/siteNavigation'
import { withVisitorZone } from '~/utils/businessTime'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { ApiContext } from '~components/contexts/ApiContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { SiteContext } from '~components/contexts/SiteContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsProviders } from '~components/contexts/UtilsContext'
import { LandingPage } from '../index'
import '../templates/eager'
import { CustomPageView } from '../../CustomPage/View'
// the live sections register themselves: the server render cannot wait for a chunk (the browser loads them when a page needs them, useLiveSections)
import '../../PageSections'
import { seedFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { TagPageView } from '../../Tags/View'
import { tagPath } from '../../Tags/tagsRoutes'
import { seedLanding } from '../useFranchiseStores'
import { resetStoreLandingCache } from '../useStoreLanding'
export { renderLocations } from '../../Locations/ssr'

/**
 * Server render of the marketing home page (`/` of a full website), for the
 * Worker (implementation notes, docs/FULL_WEBSITE.md "render-and-swap"): the real
 * `LandingPage`, as the client's first render paints it, to a string. It is
 * bundled for workerd by vite.ssr.config.js into worker/generated/landing-ssr.mjs
 * and called from worker/landingSsr.js. Nothing hydrates: the client renders
 * its own copy and swaps this one out (ssrSwap.js).
 *
 * What the client reads from the network or the visitor, the server cannot:
 * - every design is registered up front (templates/eager.js): the browser loads the one it needs as a chunk, the server's
 *   render cannot wait for one and the Worker's bundle is a single file anyway;
 * - the store's data comes in `landing` (what worker/landingData.js reads) and is
 *   seeded into useStoreLanding's cache (a franchise's stores into useFranchiseStores'); without it the sections paint their
 *   loading state, as the client's first render does;
 * - the marketplace's sections depend on the visitor's location: they are not
 *   asked here and paint their skeletons (no effect runs on the server);
 * - the visitor is a guest, with no session or order. The marketplace uses the site's public fallback name. The prices and numbers
 *   are the real UtilsProviders' (parsePrice) over the project's `configs`.
 */

// A phone's width for the render (below MOBILE_WEB_MAX_WIDTH, src/utils/themeBreakpoint.mjs), and a desktop's.
const MOBILE_WIDTH = 390
const DESKTOP_WIDTH = 1440

/**
 * Runs `fn` with the window the client's first render would have (the server has none): useThemePlatform
 * reads `window.innerWidth`, HomeHero `window.localStorage`, and siteBranding the host
 * (`window.location.hostname`: the logo and favicon depend on whether it is an Ordering host). A window that
 * already exists (tests, jsdom) only has its width lent, and only for a phone.
 */
const withWindow = ({ mobile, hostname, pathname = '/', navigation }, fn) => {
  if (typeof window !== 'undefined') {
    // the site's navigation is read from `window.__SITE_NAVIGATION__`, as the client's first render reads it
    const { innerWidth: width, __SITE_NAVIGATION__: seeded } = window
    if (mobile) window.innerWidth = MOBILE_WIDTH
    window.__SITE_NAVIGATION__ = navigation || undefined
    try { return fn() } finally {
      window.innerWidth = width
      if (seeded === undefined) delete window.__SITE_NAVIGATION__
      else window.__SITE_NAVIGATION__ = seeded
    }
  }
  const origin = `https://${hostname}`
  globalThis.window = {
    innerWidth: mobile ? MOBILE_WIDTH : DESKTOP_WIDTH,
    localStorage: { getItem: () => null },
    location: { hostname, host: hostname, origin, pathname, href: `${origin}${pathname}`, search: '' },
    __SITE_NAVIGATION__: navigation || undefined
  }
  try { return fn() } finally { delete globalThis.window }
}

// The client sets dayjs's global locale once its language loads (UtilsProvider's effect: its AM/PM are the
// translations'); the server's render would print the default 'am'/'pm'. Same meridiem, restored after.
const withMeridiem = (t, fn) => {
  const previous = dayjs.locale()
  dayjs.locale('auto', { ...dayjs.Ls[previous], name: 'auto', meridiem: (hour) => (hour >= 12 ? t('PM', 'PM') : t('AM', 'AM')) })
  try { return fn() } finally { dayjs.locale(previous) }
}

// What the client's `t` does (LanguageProvider): the app's prefix first, then the bare key, then the fallback.
const translator = (dictionary, appInternalName) => (key, fallback = null) => {
  let bare = key
  if (appInternalName) {
    if (typeof key !== 'string') return fallback ?? key
    const prefix = `${appInternalName.toUpperCase()}_`
    if (key.startsWith(prefix)) bare = key.substring(prefix.length)
    else key = `${prefix}${key}`
  }
  return dictionary?.[key] ?? dictionary?.[bare] ?? fallback ?? key
}

// A sheet's tags minus what the client's styled-components would take as its own: it adopts (and
// removes) every <style data-styled> in the document when it loads, which would eat this sheet before
// the swap. Plain CSS, in a tag the markup names (worker/landingSsr.js).
const plainCss = (tags) => tags
  .replace(/^<style[^>]*>|<\/style>$/g, '')
  .replace(/data-styled\.g\d+\[id="[^"]*"\]\{content:"[^"]*"\}/g, '')
  .replace(/\/\*!sc\*\/\n?/g, '')

// The theme's font links with the weights the page paints each stylesheet's family with (the Worker draws a fallback of each)
const fontLinksWithWeights = (theme) => {
  const weights = {}
  Object.values(themeFonts(theme)).forEach(({ href, weights: used }) => { weights[href] = [...new Set([...(weights[href] || []), ...used])] })
  return themeFontLinks(theme).map((link) => ({ ...link, weights: weights[link.href] }))
}

// The same server render for every page the Worker paints: the providers a guest's first render has, the page's own
// `element`, and the sheet's CSS. `seed(theme)` fills the caches the page reads before it renders; `zone` is the zone the
// hours are told in.
const renderDocument = ({ envelope, seed, api, dictionary = {}, configs = {}, mobile = false, language = 'en', hostname = '', pathname = '/', location = pathname, site = {}, zone, navigation }, element) => {
  // The cache is module state that outlives a request: each render starts from nothing and leaves nothing.
  resetStoreLandingCache()
  resetSiteNavigationCache()
  const sheet = new ServerStyleSheet()
  try {
    const built = buildAppTheme(undefined, envelope)
    // A store forced to dark is painted dark. With `both` the server cannot know the visitor's mode:
    // it paints light, which worker/landingSsr.js hides from a visitor in dark.
    const appearance = themeAppearance(built) === 'dark' ? 'dark' : 'light'
    const theme = themeForAppearance(built, appearance)
    seed?.(theme)
    const t = translator(dictionary, api.appInternalName)
    const render = () => renderToString(
      sheet.collectStyles(
        <ApiContext.Provider value={[api, {}]}>
          <LanguageContext.Provider value={[{ loading: false, dictionary, language: { code: language, rtl: false } }, t]}>
            <ConfigContext.Provider value={[{ loading: false, configs }, {}]}>
              <SessionContext.Provider value={[{ auth: false, loading: false }, {}]}>
                <SiteContext.Provider value={[{ site }, {}]}>
                  <OrderContext.Provider value={[{ options: {}, order: {} }, {}]}>
                    <UtilsProviders>
                      <ThemeProvider theme={theme}>
                        <StaticRouter location={location} context={{}}>
                          {element}
                        </StaticRouter>
                      </ThemeProvider>
                    </UtilsProviders>
                  </OrderContext.Provider>
                </SiteContext.Provider>
              </SessionContext.Provider>
            </ConfigContext.Provider>
          </LanguageContext.Provider>
        </ApiContext.Provider>
      )
    )
    const html = withWindow({ mobile, hostname, pathname, navigation: navigation && { ...navigation, language } }, () => withMeridiem(t, () => withVisitorZone(zone, render)))
    return { html, css: plainCss(sheet.getStyleTags()), fonts: fontLinksWithWeights(theme), appearance }
  } finally {
    sheet.seal()
    resetStoreLandingCache()
    resetSiteNavigationCache()
  }
}

/**
 * @param {object} args
 * @param {object} args.envelope the site's theme envelope (first_load `theme`)
 * @param {object} [args.landing] `{ business, featured, services, reviews, menu, deals }` of the store (see useStoreLanding; `menu` and `deals` as the seed carries them, `seedMenuFor`: the food categories and the meal deals, each `{ id, name, count, dishes }`, `deals` for the `menu` design only), plus `franchiseStores` (see useFranchiseStores) for a franchise; null paints loading states, and so does a `menu` or `deals` of null
 * @param {{ root: string, appId?: string, appInternalName?: string }} args.api the API's ordering (as useStoreLanding reads it)
 * @param {string|number} args.store the store the Worker read (slug or id); the theme's own name for it wins, as the sections ask for it
 * @param {object} [args.dictionary] the translations (`result` of the boot `translations` payload, window.__EDGE_XHR__)
 * @param {object} [args.configs] the project's configs by key (first_load `configs`), for the currency and number format
 * @param {boolean} [args.mobile] the visitor's phone: the theme's phone values and sections
 * @param {string} [args.language] the language code
 * @param {Array<{code: string, name: string}>} [args.enabledLanguages] the marketplace's language selector preview
 * @param {string} [args.marketplaceSiteName] the public name from first_load for the marketplace header
 * @param {string} [args.location] the request path and query for the marketplace header's links
 * @param {string} [args.hostname] the request's host (what the client reads from `window.location`)
 * @param {string} [args.visitorZone] the visitor's IANA zone (Cloudflare's `request.cf.timezone`); without it, the store's
 * @param {object} [args.navigation] the site's navigation (`GET site_content/navigation`, worker/siteNavigation.js): the header and the footer are painted with it; without it, as the client paints them while it loads it
 * @returns {{ html: string, css: string, fonts: {id: string, name: string, href: string, weights: number[]}[], appearance: 'light'|'dark' }} `fonts`: the theme's font links (themeFontLinks) with the weights painted; `appearance`: the mode it is painted in
 */
export const renderLanding = ({ envelope, landing, api, store, dictionary = {}, configs = {}, mobile = false, language = 'en', enabledLanguages, marketplaceSiteName, location, hostname = '', visitorZone, navigation }) =>
  renderDocument({
    envelope,
    // the sections ask for the store as the theme names it (the client's key); `store` is what the Worker read it by
    seed: (theme) => { if (landing) seedLanding(api.root, theme, landing, store) },
    api,
    dictionary,
    configs,
    mobile,
    language,
    hostname,
    location,
    site: marketplaceSiteName ? { name: marketplaceSiteName } : undefined,
    navigation,
    // the visitor's zone, else the store's own (a visitor there; a franchise whose main store could not be read, its first store's): either way the zone label of the hours is the client's
    zone: visitorZone || landing?.business?.timezone || landing?.franchiseStores?.[0]?.timezone
  }, <LandingPage server enabledLanguages={enabledLanguages} />)

/**
 * Server render of a custom page of a full website (`/page/:slug`, or the route of a page that takes over `/contact`, `/locations`...;
 * worker/pageSsr.js): the page's own view (src/pages/CustomPage/View.js, the client's first render without its head
 * tags), for the page the Worker read. The arguments are renderLanding's, plus
 * @param {object} args.page the public page (`GET site_content/pages/{slug}`)
 * @param {object|null} [args.navigation] the site's navigation (`GET site_content/navigation`), or null for the v1 header and footer
 * @param {string} [args.path] the route the page is painted on (`/page/<slug>` by default; `/contact` when the page takes it over)
 * @param {object} [args.landing] the store's data a page with live sections reads (see renderLanding; worker/landingSsr.js `landingSeedOf`);
 * without it the header, the footer and the live sections paint their loading state, as the client's first render does
 * @param {string|number} [args.store] the store the sections ask for (renderLanding's `store`)
 * @param {{ stores: object[] }} [args.locations] the franchise's stores with what the store finder reads (useFranchiseLocations)
 * @param {string} [args.visitorZone] the visitor's IANA zone; without it, the store's
 * @returns {{ html: string, css: string, fonts: {id: string, name: string, href: string}[], appearance: 'light'|'dark' }}
 */
export const renderCustomPage = ({ envelope, page, navigation = null, api, dictionary = {}, configs = {}, mobile = false, language = 'en', hostname = '', path, landing, store, locations, visitorZone }) =>
  renderDocument({
    envelope,
    seed: (theme) => {
      if (landing) seedLanding(api.root, theme, landing, store)
      if (locations?.stores) seedFranchiseLocations(api.root, theme, locations.stores)
    },
    api,
    dictionary,
    configs,
    mobile,
    language,
    hostname,
    navigation,
    pathname: path || `/page/${encodeURIComponent(page.slug)}`,
    zone: visitorZone || landing?.business?.timezone || landing?.franchiseStores?.[0]?.timezone || locations?.stores?.[0]?.timezone
  }, <CustomPageView page={page} status='ready' navigation={navigation} />)

/**
 * Server render of a category's page (`/tags/<slug>`, worker/tagsSsr.js): the page's own view (src/pages/Tags/View.jsx, the
 * client's first render without its head tags). The arguments are renderCustomPage's, plus
 * @param {object} args.category the category of the main store's menu (`{ id, name, count, dishes }`)
 * @param {string} args.slug its slug in the page's path
 * @param {object} [args.landing] `{ business, franchiseStores? }` of the main store, for the header and the footer (see renderLanding's `landing`)
 * @returns {{ html: string, css: string, fonts: {id: string, name: string, href: string}[], appearance: 'light'|'dark' }}
 */
export const renderTagPage = ({ envelope, category, slug, landing, navigation = null, api, dictionary = {}, configs = {}, mobile = false, language = 'en', hostname = '' }) =>
  renderDocument({
    envelope,
    seed: (theme) => { if (landing) seedLanding(api.root, theme, landing, landing.business?.slug) },
    api,
    dictionary,
    configs,
    mobile,
    language,
    hostname,
    navigation,
    pathname: tagPath(slug),
    zone: landing?.business?.timezone || landing?.franchiseStores?.[0]?.timezone
  }, <TagPageView category={category} status='ready' navigation={navigation} />)
