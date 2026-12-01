// What the rows and the list of the nearby stores read from a business of the API, apart from the screen.

import { legibleOver, themeColor } from '~/utils/themeColors'
import { shape } from '~ui/utils'

export const DELIVERY_TYPES = [1, 7]

// With fewer stores than this near the visitor (and no type chosen) the home shows the site's own face and, under the
// stores, the rest of the project's stores outside the area
export const FEW_STORES = 4

// The name of a store's city: the API gives `city` as an object with its `name` (a string is taken as it comes), or ''
export const cityOf = (business) => {
  const name = typeof business?.city === 'string' ? business.city : business?.city?.name
  return typeof name === 'string' ? name.trim() : ''
}

// The stores grouped by city, in the order each city first shows; the stores with no city go last, under no name
export const groupByCity = (businesses) => {
  const groups = []
  ;(Array.isArray(businesses) ? businesses : []).forEach((business) => {
    const city = cityOf(business)
    let group = groups.find((entry) => entry.city === city)
    if (!group) groups.push((group = { city, list: [] }))
    group.list.push(business)
  })
  return [...groups.filter((group) => group.city), ...groups.filter((group) => !group.city)]
}

// `delivery_time` and `pickup_time` come as `H:MM`; the minutes, or null when the store gives none
export const minutesOf = (time) => {
  if (typeof time !== 'string' || !time.includes(':')) return null
  const [hours, minutes] = time.split(':').map((part) => parseInt(part, 10))
  const total = hours * 60 + minutes
  return Number.isFinite(total) && total > 0 ? total : null
}

// The names of the first types of a store, for its row
export const typesText = (business, limit = 3) => (Array.isArray(business?.types) ? business.types : [])
  .map((type) => (typeof type === 'string' ? type : type?.name))
  .filter((name) => typeof name === 'string' && name.trim())
  .slice(0, limit)
  .join(', ')

// The rating a store shows (one decimal, rounded down), or null when it has none
export const ratingOf = (business) => {
  const value = Number(business?.reviews?.total)
  return Number.isFinite(value) && value > 0 ? (Math.floor(value * 10) / 10).toFixed(1) : null
}

// A color the store's ribbon may carry (its own data): a hex or an rgb()/hsl(); anything else falls to the theme's
const RIBBON_COLOR = /^(#[0-9a-f]{3,8}|(rgb|hsl)a?\([0-9.,%\s/-]+\))$/i

/**
 * The store's ribbon (its own text and color, set in the dashboard): `{ text, capsule, style }`, or null when it has
 * none. The text is the theme's text color made legible over the ribbon's color (the stored color is not changed); a
 * missing or unusable color leaves the theme's primary.
 */
export const ribbonOf = (business, theme) => {
  const ribbon = business?.ribbon
  const text = typeof ribbon?.text === 'string' ? ribbon.text.trim() : ''
  if (!ribbon?.enabled || !text) return null
  const color = typeof ribbon.color === 'string' && RIBBON_COLOR.test(ribbon.color.trim()) ? ribbon.color.trim() : null
  return {
    text,
    capsule: ribbon.shape === shape.capsuleShape,
    style: color ? { background: color, color: legibleOver(themeColor(theme, 'text'), color) } : undefined
  }
}

// Open stores first, as the list gives them (it is already ordered by distance); the closed ones apart
export const splitByOpen = (businesses) => {
  const list = Array.isArray(businesses) ? businesses.filter((business) => business && business.enabled !== false) : []
  return { open: list.filter((business) => business.open), closed: list.filter((business) => !business.open) }
}

// Where a store opens, as the listing does: `/store/:slug` (or the site's own template)
export const goToStore = (events, businessUrlTemplate, business) => {
  if (!business?.slug) return
  const template = businessUrlTemplate || '/store/:business_slug'
  if (template === '/store/:business_slug' || template === '/:business_slug') {
    events.emit('go_to_page', { page: 'business', params: { business_slug: business.slug } })
  } else {
    events.emit('go_to_page', { page: 'business', search: `?${template.split('?')[1].replace(':business_slug', '')}${business.slug}` })
  }
}
