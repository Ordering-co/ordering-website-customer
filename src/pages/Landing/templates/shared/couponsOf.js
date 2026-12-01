// The coupons of a franchise's home (implementation notes, shared with the offers home): what they say and where it comes from. Pure.

/** The most coupons the block shows. */
export const MAX_COUPONS = 6

// a category that is a price point: "$12 Meals", "€5 Lunch"
const PRICE_LED = /^\s*[$€£]\s?\d/
// a dish that is a meal deal whatever its category ("Family Meal Deal", in Party Packs)
const MEAL_DEAL = /\bmeal deals?\b/i
// an upsell, not a deal: "Make it a Meal Deal (+$2.99)", "Add a meal deal"
const ADD_ON = /^\s*(make it|add)\b|\(\s*\+/i
const stripped = (price) => String(price).replace(/([.,])00(?!\d)/, '')
// a price that can be charged: not missing, not zero (a null price is not "$0")
const priced = (dish) => dish && dish.price != null && dish.price !== '' && Number(dish.price) > 0

/**
 * The coupons of the block, `[{ id, price, name, text, image, url, fine }]`, `price` already as text ("$12"):
 * the brand's own (`site.brand.coupon_*`, as `brandCoupons` reads them) when it wrote any; else the main store's real offers,
 * the dishes of its meal deals and of the categories that are a price point ("$12 Meals"), those with a price, the
 * ones with a photo first; with `packs`, also the dishes called "meal deal" wherever the menu keeps them (not an upsell such as
 * "Make it a Meal Deal (+$2.99)", nor one cheaper than the cheapest offer above). None of either: [] (the block is not painted).
 * @param {object} data
 * @param {Array} [data.brand] `brandCoupons(theme)`
 * @param {Array} [data.menu] `useStoreLanding(...).menu.data`
 * @param {Array} [data.deals] `useStoreLanding(...).deals.data`
 * @param {boolean} [data.packs] the Deals home's : the meal deals of any category too
 * @param {(price: number) => string} [data.format] a price as the project writes it (`parsePrice`)
 */
export const couponsOf = ({ brand, menu, deals, packs = false, format = String }) => {
  if (brand?.length) {
    return brand.slice(0, MAX_COUPONS).map((coupon, index) => ({ id: `brand-${index}`, price: coupon.price, name: coupon.title, text: coupon.text, image: coupon.image, url: coupon.url, fine: '' }))
  }
  const categories = [...(deals || []), ...(menu || []).filter((category) => PRICE_LED.test(category.name || ''))]
  // the dishes called "meal deal" are real offers when they cost at least what the cheapest offer of the price-point categories does
  const prices = categories.flatMap((category) => (category.dishes || []).filter(priced).map((dish) => Number(dish.price)))
  const floor = prices.length ? Math.min(...prices) : 0
  const named = packs
    ? (menu || []).map((category) => ({
        ...category,
        dishes: (category.dishes || []).filter((dish) => MEAL_DEAL.test(dish.name || '') && !ADD_ON.test(dish.name || '') && !(Number(dish.price) < floor))
      }))
    : []
  const dishes = [...categories, ...named].flatMap((category) => (category.dishes || []).filter(priced).map((dish) => ({ dish, category })))
  const seen = new Set()
  return dishes
    .filter(({ dish }) => !seen.has(dish.id) && seen.add(dish.id))
    .sort((a, b) => Number(!!b.dish.image) - Number(!!a.dish.image))
    .slice(0, MAX_COUPONS)
    .map(({ dish, category }) => ({ id: dish.id, price: stripped(format(Number(dish.price))), name: dish.name, text: dish.description || '', image: dish.image || '', url: '', fine: category.name || '' }))
}
