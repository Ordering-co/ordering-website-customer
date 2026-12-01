import { orderMenuCategories, pickLeadDish } from '../../landingReads'

// What the "Daypart" home reads from the main store's data and from the visitor's clock . Pure: no React, no window.

// the hours the greeting changes at (the visitor's local time; not design values)
const NOON = 12
const EVENING = 18

/**
 * The part of the day an hour (0 to 23, the visitor's local time) belongs to: `morning` until noon, `afternoon` until six, else
 * `evening` (the night too). Anything that is not an hour is the afternoon, the middle of the day.
 * @param {number} hour
 * @returns {'morning'|'afternoon'|'evening'}
 */
export const daypartOf = (hour) => {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return 'afternoon'
  if (hour < NOON) return 'morning'
  return hour < EVENING ? 'afternoon' : 'evening'
}

/**
 * The dish that stands for the menu in the hero: the lead dish with a photo of the first category (in the home page's order) that
 * has one. null when no dish has a photo (the hero then has no plate).
 * @param {Array<{ dishes: object[] }>} menu `useStoreLanding(...).menu.data`
 */
export const leadDishOf = (menu) => {
  for (const category of orderMenuCategories(menu || [])) {
    const dish = pickLeadDish((category.dishes || []).filter((item) => item?.image))
    if (dish) return dish
  }
  return null
}

/** The letter that stands for a category with no photo: the first letter or digit of its name, upper case ('' when it has none). */
export const initialOf = (name) => (String(name || '').match(/[\p{L}\p{N}]/u)?.[0] || '').toLocaleUpperCase()
