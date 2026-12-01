import { seedFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { takeLandingSeed } from '../Landing/ssrSwap'
import { seedLanding } from '../Landing/useFranchiseStores'

/**
 * The data a page's live sections read that the Worker already read (`window.__LANDING__`, `window.__LOCATIONS__`, worker/pageSsr.js),
 * taken once and put in the hooks' caches, so the first render paints what the server's markup did and asks for nothing.
 * Call it before the first render (a `useState` initializer).
 */
export const takePageSeeds = (root, theme) => {
  if (typeof window === 'undefined') return
  const landing = takeLandingSeed()
  if (landing?.business || landing?.franchiseStores) seedLanding(root, theme, landing)
  const locations = window.__LOCATIONS__
  delete window.__LOCATIONS__
  if (locations) seedFranchiseLocations(root, theme, locations.stores)
  // the header, the footer and the main store read the landing's list of stores: the locations' seed fills it too, as Locations does
  if (locations && !landing?.franchiseStores && Array.isArray(locations.stores)) seedLanding(root, theme, { franchiseStores: locations.stores })
}
