import { orderMenuCategories, pickLeadDish } from '../../landingReads'
import { cityOf } from '../../sections/FranchiseHome/geo'

// What the "Neighborhood" home reads from the main store's data . Pure: no React, no window.

/** The most dishes "Trending now" shows. */
export const MAX_TRENDING = 10
/** The most cards "Featured" shows. */
export const MAX_STORIES = 8

/**
 * The dishes of "Trending now": the store's featured dishes (the ones it flagged, else the code's pick of its menu) that have a
 * photo, each with the name of its category as the kicker ('' when the menu does not say it).
 * @param {Array} featured `useStoreLanding(...).featured.data`
 * @param {Array} menu `useStoreLanding(...).menu.data`
 */
export const trendingOf = (featured, menu, max = MAX_TRENDING) => (featured || [])
  .filter((dish) => dish?.name && dish.image)
  .slice(0, max)
  .map((dish) => ({ ...dish, kicker: (menu || []).find((category) => (category.dishes || []).some((item) => item.id === dish.id))?.name || '' }))

/**
 * The cards of "Featured": the categories of the menu's grid in the home's order (the biggest first) that have a dish with a photo,
 * each with the photo of its lead dish and the dish's own description, else the first description among its dishes ('' when none
 * says anything: the card then tells how many items it has). Nothing is written here: the words are the menu's.
 * @param {Array} grid `useCatering().grid`
 * @returns {Array<{ id, name, count, image, text }>}
 */
export const storiesOf = (grid, max = MAX_STORIES) => orderMenuCategories(grid || [])
  .map((category) => {
    const dishes = category.dishes || []
    const lead = pickLeadDish(dishes.filter((dish) => dish?.image))
    if (!lead || !category.name) return null
    const text = lead.description || dishes.find((dish) => dish.description)?.description || ''
    return { id: category.id, name: category.name, count: Number(category.count) || dishes.length, image: lead.image, text }
  })
  .filter(Boolean)
  .slice(0, max)

/**
 * The stores grouped by the city of their address, the city with the most stores first (then by name): `[{ key, city, stores }]`.
 * A store whose address tells no city is in none (the page of all the stores has it).
 */
export const cityGroups = (stores) => {
  const groups = new Map()
  for (const store of stores || []) {
    const city = cityOf(store.address)
    if (!city) continue
    const key = city.toLocaleLowerCase()
    const group = groups.get(key) || { key, city, stores: [] }
    group.stores.push(store)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => b.stores.length - a.stores.length || a.city.localeCompare(b.city))
}
