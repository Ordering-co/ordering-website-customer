import { menuPath } from './siteSettings'

// Going back to the home from a page that otherwise sends the customer on . A customer with an address
// that opens `/` is taken straight to the listing (App.js, shouldRedirectHomeToOrderLocation), so the home could not be
// reached again. A navigation that carries this state asks to stay: the side menu's «Home» (SidebarMenu), and the home itself
// when a store is touched before the address (the sheet saves the address, which must not send the page away first).
export const HOME_STATE = { home: true }

/** Whether this location was reached asking to show the home (react-router location of a `Link` or `history.push`). */
export const keepsHome = (location) => location?.state?.home === true

/**
 * The menu home to go back to, asking to stay on it (`/`, `/order` in a full website), or null when there is no home
 * to go back to: a single store or a franchise's store, or a kiosk. The side menu only asks whether there is one: its
 * «Home» goes through `go_to_page` `{ page: 'home', state: HOME_STATE }` (`/home`, `/order` in a full website).
 */
export const homeBackTarget = (theme, settings, { singleStore, franchise } = {}) => {
  if (singleStore || franchise || settings?.use_kiosk) return null
  return { pathname: menuPath(theme, settings), state: HOME_STATE }
}
