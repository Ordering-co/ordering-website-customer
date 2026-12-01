// The pages of a franchise's full website, whatever its home, apart
// from the pages so the app's entry chunk (App) takes only this: one route and one lazy chunk for all of them. Pure.
import { isFranchise, isFullWebsite } from '~/utils/siteSettings'

export const CATERING_PATH = '/catering'
export const CONTACT_PATH = '/contact'
export const STORY_PATH = '/our-story'
export const FRANCHISING_PATH = '/franchising'
export const INNER_PATHS = [CATERING_PATH, CONTACT_PATH, STORY_PATH, FRANCHISING_PATH]

/**
 * The inner page `pathname` is on this site (one of `INNER_PATHS`), or null. Only a franchise's full website has them, with
 * any of its homes; elsewhere those addresses are a store's.
 */
export const innerPageOf = (pathname, theme, settings) => {
  const path = String(pathname || '').replace(/\/$/, '')
  return INNER_PATHS.includes(path) && isFranchise(theme, settings) && isFullWebsite(theme) ? path : null
}
