// Development only: a search layout forced from the URL to compare them without publishing a theme. `?search_layout=`
// forces both platforms, `?search_layout_phone=` and `?search_layout_desktop=` each one (they win over the general one);
// an empty value removes it. What the URL says is kept in sessionStorage, so it lasts while the visitor moves through the
// SPA. The app's entry (src/index.js) imports this module so the URL is read at boot, before a redirect drops its query.
// The condition on import.meta.env.DEV is static: the production build drops all of it.
const FORCE_KEY = 'ordering_dev_'
const NAMES = ['search_layout', 'search_layout_phone', 'search_layout_desktop']

const read = (name) => {
  const params = new URLSearchParams(window.location.search)
  try {
    if (params.has(name)) {
      if (params.get(name)) window.sessionStorage.setItem(FORCE_KEY + name, params.get(name))
      else window.sessionStorage.removeItem(FORCE_KEY + name)
      return params.get(name) || null
    }
    return window.sessionStorage.getItem(FORCE_KEY + name)
  } catch (error) {
    return params.get(name)
  }
}

/** The layout forced for a platform, or null. */
export const forcedLayout = (phone) => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null
  return read(phone ? 'search_layout_phone' : 'search_layout_desktop') || read('search_layout')
}

if (import.meta.env.DEV && typeof window !== 'undefined') NAMES.forEach(read)
