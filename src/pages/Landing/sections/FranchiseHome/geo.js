// What the home of a franchise does with the visitor's position. Nothing here runs while rendering: the server paints
// the same first render as the browser, so the position is asked only when a button is pressed (`locate`).

// Not design values: how old a position the browser may reuse, and how long to wait for the answer
const POSITION_MAX_AGE_MS = 5 * 60 * 1000
const POSITION_TIMEOUT_MS = 10 * 1000
const EARTH_RADIUS_KM = 6371

/**
 * The browser's position as `{ lat, lng }`, or null when there is no geolocation, the visitor says no or it fails.
 * Call it from a click handler only: it asks the visitor for permission.
 */
export const locate = () => new Promise((resolve) => {
  if (typeof navigator === 'undefined' || typeof navigator.geolocation?.getCurrentPosition !== 'function') {
    resolve(null)
    return
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve(Number.isFinite(coords?.latitude) && Number.isFinite(coords?.longitude) ? { lat: coords.latitude, lng: coords.longitude } : null),
    () => resolve(null),
    { maximumAge: POSITION_MAX_AGE_MS, timeout: POSITION_TIMEOUT_MS }
  )
})

const toRadians = (degrees) => (degrees * Math.PI) / 180

/** Great-circle distance in km (haversine) between two `{ lat, lng }` points. */
export const distanceKm = (from, to) => {
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)))
}

const pointOf = (store) => {
  const lat = Number(store?.location?.lat)
  const lng = Number(store?.location?.lng)
  // a store at 0,0 has no real point (the API's empty value)
  return store?.location && store.location.lat != null && store.location.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) ? { lat, lng } : null
}

/**
 * The `count` stores closest to `position`, nearest first, each `{ store, km }`. A store without a point is left out;
 * the order is stable for equal distances (the list's order).
 */
export const nearestStores = (stores, position, count = 3) => (stores || [])
  .map((store, index) => ({ store, index, point: pointOf(store) }))
  .filter(({ point }) => point)
  .map(({ store, index, point }) => ({ store, index, km: distanceKm(position, point) }))
  .sort((a, b) => a.km - b.km || a.index - b.index)
  .slice(0, count)
  .map(({ store, km }) => ({ store, km }))

// "14277 Kuykendahl Rd, Tomball, TX 77375" → "Tomball": the part before the state and zip, when the address has the
// usual "street, city, region" shape and that part reads as a city (no digits, short)
const CITY_MAX_LENGTH = 40

/**
 * The city of a store's address, or '' when it cannot be told safely (fewer than three parts, a part with digits such
 * as "28001 Madrid", or a long one): the caller then uses the store's name.
 */
export const cityOf = (address) => {
  const parts = String(address || '').split(',').map((part) => part.trim()).filter(Boolean)
  // "…, Troy, MI 48083, USA": a fourth part without digits at the end is the country, not the region
  if (parts.length >= 4 && !/\d/.test(parts[parts.length - 1])) parts.pop()
  if (parts.length < 3) return ''
  const city = parts[parts.length - 2]
  return city.length <= CITY_MAX_LENGTH && !/\d/.test(city) ? city : ''
}

/** Up to `max` places of the stores, each once: the city of its address, else its name. */
export const placesOf = (stores, max = 5) => {
  const seen = new Set()
  const places = []
  for (const store of stores || []) {
    const place = cityOf(store.address) || String(store.name || '').trim()
    const key = place.toLocaleLowerCase()
    if (!place || seen.has(key)) continue
    seen.add(key)
    places.push(place)
    if (places.length === max) break
  }
  return places
}
