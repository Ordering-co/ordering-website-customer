import React from 'react'
import { CustomPage } from '.'
import { pageTakesRoute } from './pageTakesRoute'
import { useCustomPage } from './useCustomPage'

/**
 * Whether a read leaves the fixed page of an address in its place instead of the Pages page: a missing page, a read that failed, or a page
 * with no section of the new types (`pageTakesRoute`), which the fixed page paints under itself as before.
 */
export const fixedPageStays = ({ status, page }) => status === 'not_found' || status === 'error' || (status === 'ready' && !pageTakesRoute(page))

/**
 * The address of a fixed page (`/locations`, `/catering`, `/contact`, `/our-story`, `/franchising`) shows the site's Pages page
 * of the same slug when it has one with a section of the new types, canonical at the address, and its fixed page (`children`)
 * when it does not (a 404, a read that failed, a page of the older sections only). It lives in the chunks of those pages, not in App's entry.
 * Until the read answers, the page's skeleton: the server's markup stays under it, and the fixed page takes it out when it mounts.
 * Without a `slug` (`/locations/<store>`, a site without Pages) it reads nothing.
 */
export const PageOrFixed = ({ slug, children }) => {
  const pageState = useCustomPage(slug)
  return !slug || fixedPageStays(pageState) ? children : <CustomPage pageState={pageState} canonicalPath={`/${slug}`} />
}
