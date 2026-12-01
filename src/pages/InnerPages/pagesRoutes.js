// The five addresses a site's Pages can take over, apart from routes.js so the app's entry chunk (App), which takes
// routes.js, does not carry them: only the chunks of those pages and CustomPage need them. Pure.
import { isFranchise, isFullWebsite } from '~/utils/siteSettings'
import { INNER_PATHS, innerPageOf } from './routes'

// The five paths a site's Pages can take over: the slug of the page that fills each one is its path without the slash
export const LOCATIONS_PAGE_PATH = '/locations'
export const PAGES_PATHS = [LOCATIONS_PAGE_PATH, ...INNER_PATHS]

/**
 * The slug of the Pages page that fills `pathname` (`locations`, `catering`, `contact`, `our-story`, `franchising`), or null for any
 * other path (`/locations/<store>` included). Only says which slug the path asks for: whether the site has the route is the caller's.
 */
export const pagesSlugOf = (pathname) => {
  const path = String(pathname || '').replace(/\/$/, '')
  return PAGES_PATHS.includes(path) ? path.slice(1) : null
}

/**
 * The address of its own that the page `slug` has on this site (`/contact`…), or null when the slug is not one of the five or the site
 * has no such route (a franchise's Full Website has them): the page's canonical there, so `/page/<slug>` is not a duplicate.
 */
export const ownPathOf = (slug, theme, settings) => {
  const path = `/${slug}`
  if (!pagesSlugOf(path)) return null
  const has = path === LOCATIONS_PAGE_PATH ? isFranchise(theme, settings) && isFullWebsite(theme) : innerPageOf(path, theme, settings)
  return has ? path : null
}
