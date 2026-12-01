import { menuPath } from '~/utils/siteSettings'
import { CATERING_PATH, innerPageOf } from '../../../InnerPages/routes'
import { orderMenuCategories, pickLeadDish } from '../../landingReads'
import { nearestStores } from '../../sections/FranchiseHome/geo'

// What the "Hospitality" home reads from the main store's data . Pure: no React, no window.

/** Where "Order catering" goes: the site's Catering page (a franchise's Full Website has it), else the menu's order flow. */
export const cateringPathOf = (theme, settings) => innerPageOf(CATERING_PATH, theme, settings) || menuPath(theme)

/** The most slides the hero rotates through. */
export const MAX_SLIDES = 3

/**
 * The slides of the hero: the brand's own (its cover with its headline and line; the first dish's photo when it has no cover) and
 * then the lead dish with a photo of each category in the menu's home order, each with its name and its description (else its
 * category's name). A photo is never twice. `[{ image, title, line }]`, at most MAX_SLIDES, always at least the brand's.
 * @param {{ cover: string, headline: string, tagline: string }} brand `useBrand()`
 * @param {Array<{ name, dishes }>} menu `useStoreLanding(...).menu.data`
 */
export const heroSlides = ({ cover, headline, tagline }, menu) => {
  const dishes = orderMenuCategories(menu || [])
    .map((category) => {
      const dish = pickLeadDish((category.dishes || []).filter((item) => item?.image))
      return dish && { image: dish.image, title: dish.name, line: dish.description || category.name || '' }
    })
    .filter(Boolean)
  const first = { image: cover || dishes[0]?.image || '', title: headline, line: tagline }
  return [first, ...dishes.filter((slide) => slide.image !== first.image)].slice(0, MAX_SLIDES)
}

/** How many stores the "Find a location" panel lists. */
export const CLOSEST = 3

/**
 * The stores the panel lists, `[{ store, km }]`: the closest to `position` (the visitor's, `km` the distance) or, with none, the
 * closest to the main store (the same on the server and in the browser; `km` null), or the first of the list when no store has a
 * point.
 * @param {Array} stores the franchise's stores
 * @param {{ lat: number, lng: number }|null} position
 * @param {object|null} main the main store
 */
export const closestStores = (stores, position, main, count = CLOSEST) => {
  const near = position ? nearestStores(stores, position, count) : []
  if (near.length) return near
  const lat = Number(main?.location?.lat)
  const lng = Number(main?.location?.lng)
  const from = main?.location && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0) ? nearestStores(stores, { lat, lng }, count) : []
  return (from.length ? from : (stores || []).slice(0, count).map((store) => ({ store }))).map(({ store }) => ({ store, km: null }))
}
