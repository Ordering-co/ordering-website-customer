// Which `/locations` page a pathname is. Apart from locationsRoutes.js so the app's entry chunk (App) takes only this and not
// the titles, descriptions and links the Locations pages and the Worker use. Pure, no imports.

/**
 * What `pathname` is: `{ slug: null }` for `/locations`, `{ slug }` for `/locations/<slug>` (decoded), null for anything else.
 * A slug is one path segment; a trailing slash is the same page.
 */
export const locationsRoute = (pathname) => {
  const match = /^\/locations(?:\/([^/]+))?\/?$/.exec(String(pathname || ''))
  if (!match) return null
  if (match[1] === undefined) return { slug: null }
  try {
    return { slug: decodeURIComponent(match[1]) }
  } catch {
    return null
  }
}
