/**
 * How a store takes orders. `online_ordering` (api-core's business field, read through `STORE_PARAMS`) is false for
 * a store that works by phone only; a store without the field (the API does not send it yet) takes online orders.
 * Every card of a store (the locations, the nearest ones, the remembered store) reads these two helpers.
 */

/** Whether the store can be ordered from on the site: only an explicit `online_ordering: false` says no. */
export const acceptsOnlineOrders = (store) => store?.online_ordering !== false

/**
 * The `tel:` link of the store's phone, or null when it has no number to dial. Only the digits and a leading "+"
 * are kept ("(281) 555-0142" is `tel:2815550142`).
 */
export const callHref = (store) => {
  const raw = String(store?.phone ?? '').trim()
  const digits = raw.replace(/\D/g, '')
  if (!digits) return null
  return `tel:${raw.startsWith('+') ? '+' : ''}${digits}`
}
