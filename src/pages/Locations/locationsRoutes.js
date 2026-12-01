// What `/locations` and `/locations/<slug>` of a franchise's site are called, where they live and what they say in the head
// . Pure (no React, no window, no imports beyond locationsRoute): the browser's pages (src/pages/Locations) and the Cloudflare Worker
// (worker/locationsSsr.js) share it, so the title, the description and the links are the same on both sides.

export const LOCATIONS_PATH = '/locations'

/** The path of a store's own page. */
export const locationPath = (slug) => `${LOCATIONS_PATH}/${encodeURIComponent(slug)}`

export { locationsRoute } from './locationsRoute.js'

const text = (value) => (typeof value === 'string' ? value.trim() : '')
const withSite = (parts, siteName) => [...parts, text(siteName)].filter(Boolean).join(' · ')

/** The document's title of `/locations`: "Locations · <site>". `t(key, fallback)`: the app's translator. */
export const locationsTitle = (siteName, t) => withSite([t('STORE_SELECTOR_LOCATIONS', 'Locations')], siteName)

/** The document's title of a store's page: "<store> · <site>". */
export const locationTitle = (store, siteName) => withSite([text(store?.name)], siteName)

/** The description of `/locations`. */
export const locationsDescription = (siteName, t) => (text(siteName)
  ? t('STORE_SELECTOR_PAGE_DESCRIPTION', 'Addresses, hours and phone numbers for every _SITE_ location.').replace('_SITE_', text(siteName))
  : t('STORE_SELECTOR_PAGE_DESCRIPTION_NO_SITE', 'Addresses, hours and phone numbers for every location.'))

/** The description of a store's page: the store, its address and its phone, whichever it has. */
export const locationDescription = (store, t) => {
  const address = text(store?.address)
  const phone = text(store?.phone)
  const name = text(store?.name)
  // each part loses its own final dot (an address like "Av. Central 1 Fl." ends in one) so the sentence never has two
  return [
    address ? `${name}. ${t('STORE_SELECTOR_ADDRESS_LABEL', 'Address')}: ${address}` : name,
    phone ? `${t('STORE_SELECTOR_PHONE_LABEL', 'Phone')}: ${phone}` : ''
  ].filter(Boolean).map((part) => part.replace(/\.+$/, '')).join('. ') + '.'
}

/** Google Maps' directions to the store: by its point, else by its address; null with neither. */
export const directionsUrl = (store) => {
  const lat = Number(store?.location?.lat)
  const lng = Number(store?.location?.lng)
  const point = store?.location && store.location.lat != null && store.location.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)
  const destination = point ? `${lat},${lng}` : text(store?.address)
  return destination ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}` : null
}
