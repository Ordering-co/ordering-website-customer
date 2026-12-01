import { useEffect, useMemo, useState } from 'react'
import { useOrder } from '~components/contexts/OrderContext'
import { formatSearchQueryLocation } from '~/utils/searchQueryLocation'

// Where the stores near the visitor are asked for, in this order (implementation notes, design `nearby`):
//   1. `address`: the order's address, exact (the list asks for it by itself);
//   2. `url`: the point of the page's own link (`?lat=&lng=`, the city links of the home content);
//   3. `browser`: the browser's location, ONLY if the visitor already allowed it (the Permissions API says
//      `granted`); it is never asked for here;
//   4. `approximate`: the city and coordinates the Worker read from Cloudflare (`window.__GEO__`).
// A point that is not an address only asks for stores: it is never saved as the order's address.
export const NEARBY_SOURCES = ['address', 'url', 'browser', 'approximate']

// The approximate place of the visit the Worker injected (worker/geo.js): `{ city, region, location }`, each only
// when it came.
export const approximatePlace = (geo) => {
  const location = formatSearchQueryLocation({ lat: geo?.latitude, lng: geo?.longitude })
  const city = typeof geo?.city === 'string' && geo.city.trim() ? geo.city.trim() : null
  const region = typeof geo?.region === 'string' && geo.region.trim() ? geo.region.trim() : null
  return { city, region, location }
}

const PERMISSION_WAIT_MS = 1500

const canAskPermission = () => typeof navigator !== 'undefined' && !!navigator.permissions?.query && !!navigator.geolocation?.getCurrentPosition

// Whether the browser already holds the visitor's permission to read the location (never prompts)
const readGrantedLocation = async () => {
  if (!canAskPermission()) return null
  try {
    // a permissions answer that never comes must not hold the stores back: after PERMISSION_WAIT_MS go on without it
    const status = await Promise.race([
      navigator.permissions.query({ name: 'geolocation' }),
      new Promise((resolve) => setTimeout(() => resolve(null), PERMISSION_WAIT_MS))
    ])
    if (status?.state !== 'granted') return null
    return await new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) => resolve(formatSearchQueryLocation({ lat: position?.coords?.latitude, lng: position?.coords?.longitude })),
        () => resolve(null),
        { maximumAge: 10 * 60 * 1000, timeout: 4000 }
      )
    })
  } catch {
    return null
  }
}

/**
 * The place the nearby stores are asked for.
 * `{ source, location, customLocation, hasAddress, resolving, city }`:
 * - `location`: `{ lat, lng }` of the source (null when there is none);
 * - `customLocation`: what to hand `BusinessList`: null when the order's address is the source (the list reads it);
 * - `hasAddress`: the order has an exact address (prices and times are not "approx.");
 * - `resolving`: still asking the browser whether it may use its location (a moment, never a prompt).
 */
export const useNearbyLocation = (urlLocation) => {
  const [orderState] = useOrder()
  const addressLocation = formatSearchQueryLocation(orderState?.options?.address?.location)
  const url = formatSearchQueryLocation(urlLocation)
  const place = useMemo(() => approximatePlace(typeof window !== 'undefined' ? window.__GEO__ : null), [])
  const [browser, setBrowser] = useState(() => ({ done: !canAskPermission(), location: null }))
  const needsBrowser = !addressLocation && !url

  useEffect(() => {
    if (!needsBrowser || browser.done) return undefined
    let alive = true
    readGrantedLocation().then((location) => {
      if (alive) setBrowser({ done: true, location })
    })
    return () => { alive = false }
  }, [needsBrowser, browser.done])

  const lat = addressLocation?.lat ?? url?.lat ?? browser.location?.lat ?? place.location?.lat
  const lng = addressLocation?.lng ?? url?.lng ?? browser.location?.lng ?? place.location?.lng
  const source = addressLocation
    ? 'address'
    : url ? 'url' : browser.location ? 'browser' : place.location ? 'approximate' : null
  const location = source ? { lat, lng } : null

  return {
    source,
    location,
    customLocation: source && source !== 'address' ? location : null,
    hasAddress: !!addressLocation,
    resolving: needsBrowser && !browser.done,
    city: place.city,
    region: place.region
  }
}
