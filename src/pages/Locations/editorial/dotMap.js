// Where each store's dot goes on the drawn map . Pure. The map fits the franchise's core, with its true
// proportions; a store far from the rest (Muskegon, across the state from Detroit) is pinned to the edge toward it.
import { pointOf } from '~ui/src/components/StoreSelector/storeSelection'
import { distanceKm } from '../../Landing/sections/FranchiseHome/geo'

/** The size of the drawing's box, in its own units. */
export const MAP_WIDTH = 600
export const MAP_HEIGHT = 460
const MARGIN = 34
const EDGE = 20
// a store farther than this from the middle of the stores is left out of the fit (not a design value)
const FAR_KM = 150
// the least the map spans, in degrees (about 20 km): stores on one spot do not zoom it without end, nor leave it with no scale
const MIN_SPAN = 0.2

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}
const clamp = (value, max) => Math.min(Math.max(value, EDGE), max - EDGE)

/**
 * `[{ store, x, y, off }]` for the stores with a point; `off` is null for a store inside the map, else the side
 * ('west', 'east', 'north', 'south') it is pinned to.
 */
export const dotPositions = (stores) => {
  const located = (stores || []).map((store) => ({ store, point: pointOf(store.location) })).filter(({ point }) => point)
  if (!located.length) return []
  const middle = { lat: median(located.map(({ point }) => point.lat)), lng: median(located.map(({ point }) => point.lng)) }
  const near = located.filter(({ point }) => distanceKm(middle, point) <= FAR_KM)
  const core = near.length ? near : located
  // degrees of longitude shrink with the latitude
  const squeeze = Math.cos((middle.lat * Math.PI) / 180)
  const flat = ({ lat, lng }) => ({ x: lng * squeeze, y: -lat })
  const spots = core.map(({ point }) => flat(point))
  const [minX, maxX] = [Math.min(...spots.map((s) => s.x)), Math.max(...spots.map((s) => s.x))]
  const [minY, maxY] = [Math.min(...spots.map((s) => s.y)), Math.max(...spots.map((s) => s.y))]
  const scale = Math.min((MAP_WIDTH - MARGIN * 2) / Math.max(maxX - minX, MIN_SPAN), (MAP_HEIGHT - MARGIN * 2) / Math.max(maxY - minY, MIN_SPAN))
  return located.map(({ store, point }) => {
    const spot = flat(point)
    const x = MAP_WIDTH / 2 + (spot.x - (minX + maxX) / 2) * scale
    const y = MAP_HEIGHT / 2 + (spot.y - (minY + maxY) / 2) * scale
    const inside = x >= EDGE && x <= MAP_WIDTH - EDGE && y >= EDGE && y <= MAP_HEIGHT - EDGE
    let off = null
    if (!inside) {
      off = Math.abs(spot.x - flat(middle).x) >= Math.abs(spot.y - flat(middle).y)
        ? (x < MAP_WIDTH / 2 ? 'west' : 'east')
        : (y < MAP_HEIGHT / 2 ? 'north' : 'south')
    }
    return { store, x: clamp(x, MAP_WIDTH), y: clamp(y, MAP_HEIGHT), off }
  })
}
