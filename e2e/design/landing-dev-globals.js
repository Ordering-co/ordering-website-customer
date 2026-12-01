// The dev server may carry a real site's globals (DEV_SITE_URL: `window.__CONFIG__`, `__FIRST_LOAD__`, `__EDGE_XHR__`,
// `__GEO__`), and then the app boots as that site. The checks that read the project of src/config.json (the home page
// specs of one store and of a franchise) take them out of the page, so they run the same against any dev server.
const GLOBAL = /<script>window\.__(CONFIG|FIRST_LOAD|EDGE_XHR|GEO)__ = [\s\S]*?<\/script>/g

/** Call after the page's other routes: it takes the globals out of the app's document and leaves every other request alone. */
export const withoutSiteGlobals = (page, origin) => page.route(
  (url) => url.origin === new URL(origin).origin,
  async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    const html = (await response.text()).replace(GLOBAL, '')
    return route.fulfill({ response, body: html, headers: { ...response.headers(), 'content-type': 'text/html; charset=utf-8' } })
  }
)
