import React from 'react'
import dayjs from 'dayjs'
import { renderToString } from 'react-dom/server'
import { ServerStyleSheet } from 'styled-components'
import { StaticRouter } from 'react-router-dom'
import { buildAppTheme, themeAppearance, themeFontLinks, themeForAppearance } from '~/utils/appTheme'
import { withVisitorZone } from '~/utils/businessTime'
import { resetSiteNavigationCache } from '~/utils/siteNavigation'
import { isFullWebsite } from '~/utils/siteSettings'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { ApiContext } from '~components/contexts/ApiContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { SiteContext } from '~components/contexts/SiteContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { UtilsProviders } from '~components/contexts/UtilsContext'
import { seedFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { seedFranchiseLanding } from '../Landing/useFranchiseStores'
import { resetStoreLandingCache } from '../Landing/useStoreLanding'
import { LocationsPageView } from './View'
import { locationPath } from './locationsRoutes'

/**
 * Server render of `/locations` and `/locations/<slug>` of a franchise's site, for the Worker (implementation notes, worker/locationsSsr.js):
 * the client's own view (View.jsx) as its first render paints it, to a string. It is exported from the landing's SSR bundle
 * (src/pages/Landing/ssr/render.jsx re-exports it), so the Worker loads one bundle for every page it paints.
 *
 * It repeats render.jsx's setup (the providers a guest's first render has, the window it reads, the sheet's CSS) because that
 * file keeps it private and only one line of it is ours to change; the two must stay equal. Nothing hydrates: the client renders
 * its own copy and swaps this one out (the view removes it in its first layout effect).
 */

const MOBILE_WIDTH = 390
const DESKTOP_WIDTH = 1440

// The window the client's first render would have (the server has none): the width (the list and the map sit side by side
// from 1024 px) and the host. A window that already exists (tests, jsdom) only has its width lent, and only for a phone.
const withWindow = ({ mobile, hostname, pathname, navigation }, fn) => {
  if (typeof window !== 'undefined') {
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

// AM/PM as the project's translations say them, restored after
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

// The sheet's tags as plain CSS: the client's styled-components would take its own <style data-styled> out of the document
const plainCss = (tags) => tags
  .replace(/^<style[^>]*>|<\/style>$/g, '')
  .replace(/data-styled\.g\d+\[id="[^"]*"\]\{content:"[^"]*"\}/g, '')
  .replace(/\/\*!sc\*\/\n?/g, '')

/**
 * @param {object} args
 * @param {object} args.envelope the site's theme envelope (first_load `theme`)
 * @param {object[]} args.stores the franchise's stores as the Worker read them (LOCATION_PARAMS)
 * @param {string|null} [args.slug] the store's page; null for the list
 * @param {object|null} [args.navigation] the site's navigation, for a full website's header and footer
 * @param {{ root: string, appId?: string, appInternalName?: string }} args.api
 * @param {object} [args.dictionary] the translations
 * @param {object} [args.configs] the project's configs by key (first_load `configs`)
 * @param {boolean} [args.mobile] the visitor's phone
 * @param {string} [args.language]
 * @param {string} [args.hostname]
 * @param {string} [args.visitorZone] the visitor's IANA zone (Cloudflare's `request.cf.timezone`); without it, the store's
 * @param {number} [args.now] the clock of the statuses, in ms
 * @returns {{ html: string, css: string, fonts: {id: string, name: string, href: string}[], appearance: 'light'|'dark' }}
 */
export const renderLocations = ({ envelope, stores, slug = null, navigation = null, api, dictionary = {}, configs = {}, mobile = false, language = 'en', hostname = '', visitorZone, now = Date.now() }) => {
  // The cache is module state that outlives a request: each render starts from nothing and leaves nothing.
  resetStoreLandingCache()
  resetSiteNavigationCache()
  const sheet = new ServerStyleSheet()
  const pathname = slug ? locationPath(slug) : '/locations'
  // the zone the hours are told in, as renderLanding's: the visitor's (the client's first frame reads the browser's), else the page's own store's, else the first one's
  const zone = visitorZone || (stores.find((store) => store.slug === slug) ?? stores[0])?.timezone
  try {
    const built = buildAppTheme(undefined, envelope)
    // A store forced to dark is painted dark. With `both` the server cannot know the visitor's mode: it paints light,
    // which worker/landingSsr.js hides from a visitor in dark.
    const appearance = themeAppearance(built) === 'dark' ? 'dark' : 'light'
    const theme = themeForAppearance(built, appearance)
    // the page's stores, and the landing's list the header and the footer read for the main store
    seedFranchiseLocations(api.root, theme, stores)
    seedFranchiseLanding(api.root, theme, { franchiseStores: stores })
    const t = translator(dictionary, api.appInternalName)
    const render = () => renderToString(
      sheet.collectStyles(
        <ApiContext.Provider value={[api, {}]}>
          <LanguageContext.Provider value={[{ loading: false, dictionary, language: { code: language, rtl: false } }, t]}>
            <ConfigContext.Provider value={[{ loading: false, configs }, {}]}>
              <SessionContext.Provider value={[{ auth: false, loading: false }, {}]}>
                <SiteContext.Provider value={[{ site: {} }, {}]}>
                  <OrderContext.Provider value={[{ options: {}, order: {} }, {}]}>
                    <UtilsProviders>
                      <ThemeProvider theme={theme}>
                        <StaticRouter location={pathname} context={{}}>
                          <LocationsPageView
                            stores={stores}
                            status='ready'
                            slug={slug}
                            now={now}
                            navigation={navigation}
                            withChrome={isFullWebsite(theme)}
                          />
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
    return { html, css: plainCss(sheet.getStyleTags()), fonts: themeFontLinks(theme), appearance }
  } finally {
    sheet.seal()
    resetStoreLandingCache()
    resetSiteNavigationCache()
  }
}
