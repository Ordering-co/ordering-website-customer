// how long a visitor waits for Mapbox to place an address before the page goes on without it (not a design value)
const GEOCODE_TIMEOUT_MS = 4000

/**
 * The point `{ lat, lng }` of an address or ZIP from Mapbox's forward geocoding (v6; the project's `map_box_token`).
 * Resolves to `null` without a token or text, when Mapbox knows no place, when the request fails or when it is slow:
 * the caller always has an answer to go on with.
 * @param {string} text the address or ZIP the visitor typed
 * @param {{ token?: string, language?: string }} [options]
 */
export async function geocodeMapbox (text, { token, language } = {}) {
  const query = String(text || '').trim()
  if (!token || !query) return null
  const params = new URLSearchParams({ q: query, limit: '1', access_token: token })
  if (language) params.set('language', language)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS)
  try {
    const response = await fetch(`https://api.mapbox.com/search/geocode/v6/forward?${params}`, { signal: controller.signal })
    if (!response.ok) return null
    const [lng, lat] = (await response.json())?.features?.[0]?.geometry?.coordinates || []
    return Number.isFinite(lng) && Number.isFinite(lat) ? { lat, lng } : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}
