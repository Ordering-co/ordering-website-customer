/**
 * The site types whose marketing page (src/pages/Landing) paints its own
 * header, so the app's is left out of it. Same list as the modes of
 * MODE_SECTIONS whose map has a `Header`.
 */
export const LANDING_HEADER_MODES = ['single_store', 'franchise', 'marketplace']

/**
 * The site types whose marketing page paints its own footer, which takes the
 * place of the app's (and carries the site's footer content). Same list as
 * the modes of MODE_SECTIONS whose map has a `Footer`.
 */
export const LANDING_FOOTER_MODES = ['single_store', 'franchise']

/**
 * Whether the page at `pathname` is the marketing home with its own header
 * (docs/FULL_WEBSITE.md): '/' of a full website. The kiosk keeps the menu home
 * at '/', which has the app's header.
 * @param {object} state `{ fullWebsite, mode, isKioskApp }`
 */
export const isMarketingHome = (pathname, { fullWebsite, mode, isKioskApp }) =>
  !!fullWebsite && pathname === '/' && !isKioskApp && LANDING_HEADER_MODES.includes(mode)

/**
 * Whether the page at `pathname` is a custom page of a full website (`/page/:slug`, src/pages/CustomPage): like the
 * marketing home, it paints its own header and footer (whatever the site type) in place of the app's. The kiosk keeps
 * the app's chrome.
 * @param {object} state `{ fullWebsite, isKioskApp }`
 */
export const isCustomPage = (pathname, { fullWebsite, isKioskApp }) =>
  !!fullWebsite && !isKioskApp && /^\/page\/[^/]+\/?$/.test(pathname)
