/**
 * The only part of the site's modals (siteModals.js) the first load needs: whether any slot is on,
 * to decide if the layer is loaded at all. It is kept apart so App.js does not pull the rest of
 * siteModals.js into the entry chunk .
 */
export const MODAL_SLOTS = ['m1', 'm2', 'm3']

/** Whether any slot is on with a template: the layer is only loaded then. */
export const hasSiteModals = (theme) => MODAL_SLOTS.some((slot) => {
  const modal = theme?.values?.site?.modals?.[slot]
  return !!modal?.enabled && modal.template !== 'none'
})
