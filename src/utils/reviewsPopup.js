/**
 * Whether `pathname` is the entry page of the site, where the reviews popup
 * (`show_reviews_popups_enabled`) may open: the page a signed-in visitor lands
 * on, never the checkout or a page in the middle of an order.
 * - marketplace: '/search', its home;
 * - One store (and the marketplace mode that is one business): the store's own page;
 * - full website: also '/order', its menu;
 * - kiosk: none.
 * @param {string} pathname
 * @param {object} site `{ isKioskApp, singleBusinessActive, isSingleBusinessPage, fullWebsite }`;
 *   `isSingleBusinessPage` says that `pathname` is the single business's own page
 */
export const isReviewsPopupEntryPage = (pathname, { isKioskApp, singleBusinessActive, isSingleBusinessPage, fullWebsite } = {}) => {
  if (isKioskApp) return false
  if (fullWebsite && pathname === '/order') return true
  return singleBusinessActive ? !!isSingleBusinessPage : pathname === '/search'
}
