// Which `/tags/<slug>` page a pathname is, and which sites have them. Apart from tagsRoutes.js so the app's entry chunk (App)
// takes only this and not the titles and slugs the Tags page and the Worker use. Pure, no imports.

export const TAGS_PATH = '/tags'

// the site types that have the pages: a store's menu, or the main store's of a franchise (a marketplace has no menu of its own)
export const TAGS_MODES = ['single_store', 'franchise']

/** The slug of `/tags/<slug>` (decoded; one path segment, a trailing slash is the same page), or null for any other path. */
export const tagsRoute = (pathname) => {
  const match = /^\/tags\/([^/]+)\/?$/.exec(String(pathname || ''))
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}
