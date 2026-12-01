// What the page learns about the visitor's place: Cloudflare's own approximation of the request (`request.cf`),
// injected as `window.__GEO__`. Nothing is stored, no cookie is set and no third party is asked. The country is what
// the boot shim has always read (`country_code`); the city, region and coordinates let the home show the stores near
// the visitor before they type an address. The coordinates are the network's, rounded to two decimals (about a
// kilometer): they only ask for stores, they are never an address.
const MAX_TEXT = 80

const text = (value) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed.slice(0, MAX_TEXT) : null
}

const coordinate = (value, limit) => {
  const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  if (typeof number !== 'number' || !Number.isFinite(number) || Math.abs(number) > limit) return null
  return Math.round(number * 100) / 100
}

/**
 * `{ country_code, city?, region?, latitude?, longitude? }` for `window.__GEO__`, from `request.cf`. Only the fields
 * Cloudflare gave are present; `country_code` is null when it did not give the country (the page then injects nothing).
 */
export const geoFromCf = (cf) => {
  const geo = { country_code: text(cf?.country) }
  const city = text(cf?.city)
  const region = text(cf?.region)
  const latitude = coordinate(cf?.latitude, 90)
  const longitude = coordinate(cf?.longitude, 180)
  if (city) geo.city = city
  if (region) geo.region = region
  // a place needs both coordinates
  if (latitude !== null && longitude !== null) {
    geo.latitude = latitude
    geo.longitude = longitude
  }
  return geo
}
