import { cityOf } from '../../sections/FranchiseHome/geo'
import { photoOf } from '../editorial/text'

// What the "Deals" home reads from the main store's data . Pure: no React, no window.

/**
 * The rows of "Browse the menu": every category of the menu in the menu's own order, each with the photo of its lead dish
 * (null when none of its dishes has one: the row keeps its place with no picture).
 * @param {Array<{ id, name, count, dishes }>} menu `useStoreLanding(...).menu.data`
 */
export const browseRows = (menu) => (menu || []).filter((category) => category?.name).map((category) => ({ id: category.id, name: category.name, image: photoOf(category.dishes) }))

/**
 * The cheapest price of a list of coupons that carry one as a number, as the text the coupon shows ("$12"): the headline's
 * "Meals from $12". '' when no coupon says a price in digits (a brand's "2 for 1" is not one).
 * @param {Array<{ price: string }>} items `couponsOf(...)`
 */
export const cheapestOf = (items) => {
  // a price is a number with at most a currency mark around it ("$12", "12 €"); "2 for 1" is not one
  const valueOf = (price) => Number(/^\D{0,3}(\d+(?:[.,]\d+)?)\D{0,3}$/.exec(String(price).trim())?.[1].replace(',', '.'))
  const priced = (items || []).map((item) => ({ item, value: valueOf(item.price) })).filter(({ value }) => value > 0)
  return priced.length ? priced.reduce((best, entry) => (entry.value < best.value ? entry : best)).item.price : ''
}

/**
 * Up to `max` cities of the stores for the footer's chips, each once, each with a store of it (the chip leads to that store's
 * page): `[{ city, slug }]`. A store with no slug or whose address tells no city does not enter.
 */
export const cityChips = (stores, max = 8) => {
  const seen = new Set()
  const chips = []
  for (const store of stores || []) {
    const city = cityOf(store.address)
    const key = city.toLocaleLowerCase()
    if (!city || !store.slug || seen.has(key)) continue
    seen.add(key)
    chips.push({ city, slug: store.slug })
    if (chips.length === max) break
  }
  return chips
}
