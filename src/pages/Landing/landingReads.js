// The public reads of the marketing home page (full website). Pure: no React, no window, so the
// browser hook (useStoreLanding) and the Cloudflare Worker (worker/landingData.js) share them.
// `ordering` is { root, appId, appInternalName }; `fetchImpl` lets the Worker add its timeout.

export const FEATURED_LIMIT = 8
const REVIEWS_LIMIT = 3
const REVIEWS_MIN_RATING = 4
// order types to try for the featured dishes: delivery, pickup, dine in (a store that
// serves only one of them has no menu open for the others)
const FEATURED_ORDER_TYPES = [1, 2, 3]

export const BUSINESS_PARAMS = 'id,name,slug,logo,logo_dark,header,description,about,address,address_notes,location,phone,cellphone,schedule,timezone,open,today,gallery,reviews,delivery_time,pickup_time,facebook_profile,instagram_profile,tiktok_profile,whatsapp_number,city,city_name,locality,types,tags'

/** A read with the API's pagination, when it comes: `{ result, pagination }`. */
export const readPage = async (ordering, path, fetchImpl = fetch) => {
  const headers = { 'Content-Type': 'application/json', 'X-App-X': ordering?.appId, 'X-INTERNAL-PRODUCT-X': ordering?.appInternalName }
  Object.keys(headers).forEach((name) => headers[name] === undefined && delete headers[name])
  const response = await fetchImpl(`${ordering.root}/${path}`, { method: 'GET', headers })
  const { error, result, pagination } = await response.json()
  if (error) throw new Error(Array.isArray(result) ? result.join(' ') : String(result || response.status))
  return { result, pagination }
}

export const read = async (ordering, path, fetchImpl = fetch) => (await readPage(ordering, path, fetchImpl)).result

const minutes = (clock) => {
  const [hour, minute] = String(clock || '').split(':').map((part) => parseInt(part, 10))
  const total = hour * 60 + (minute || 0)
  return Number.isFinite(total) && total > 0 ? total : null
}

export const fetchServices = async (ordering, business, fetchImpl) => {
  const menus = await read(ordering, `business/${business.id}/menus?params=delivery,pickup,eatin,enabled`, fetchImpl)
  const serves = (service) => (menus || []).some((menu) => menu.enabled !== false && menu[service])
  return {
    delivery: { enabled: serves('delivery'), time: minutes(business.delivery_time) },
    pickup: { enabled: serves('pickup'), time: minutes(business.pickup_time) },
    eatin: { enabled: serves('eatin') }
  }
}

/** The fields of a dish the home page reads, from a product of the API (`images` is its photo) or of a dish already read (`image`). */
export const toDish = (product) => ({
  id: product.id,
  name: product.name,
  description: String(product.description || '').trim() || null,
  price: product.price,
  image: product.image ?? product.images ?? null,
  slug: product.slug,
  category_id: product.category_id
})

const photoOf = (product) => product.image ?? product.images ?? null

// Lists that are not dishes of a home page: extras, drinks, sauces, add-ons, deals and promotion lists ("Save on Select Items").
// Not food for the automatic featured dishes and the menu; the deals have a place of their own. The API's names often
// carry a suffix in another script ("DRINKS 飲料", "Extras 其他"), so a word is matched by its limits, not the whole name.
const NOT_FOOD = [
  /\b(extras|sauces?|add[-\s]?ons?|toppings?|drinks?|beverages?|deals?|combos?|bundles?)\b/i,
  // "Extra" alone is a list of extras; "Extra spicy" is food
  /^\s*extra\b(?!\s+[a-z])/i,
  /^\s*save on\b/i
]
// The store's own list of favorites: "Featured items", "Popular…", "Best…" (a deals list is not one)
const CURATED = /featured|popular|best/i
const DEAL = /deal/i
// starters and sides go after the main dishes on the home page's menu
const SIDE = /side|appeti|starter|snack|dessert/i

/** Whether a category of the menu is food: not extras, drinks, sauces, add-ons, deals nor a promotion list. */
export const isFoodCategory = (category) => {
  const name = String(category?.name || '')
  return !NOT_FOOD.some((pattern) => pattern.test(name))
}

// The store's own list of favorites ("Featured items", "Popular…", "Best…"): its dishes are already in their own categories
const isOwnList = (category) => CURATED.test(category?.name || '') && !DEAL.test(category?.name || '')

// Every category of a read, flat, with its parent: a list that nests its `subcategories` and a list that gives each
// subcategory as a row with its `parent_category_id` read the same (a row met twice is kept once).
const collectCategories = (list, parentId, found) => {
  ;(Array.isArray(list) ? list : []).forEach((category) => {
    if (!category || category.id == null) return
    const parent = category.parent_category_id ?? parentId ?? null
    const seen = found.get(category.id)
    if (!seen) found.set(category.id, { category, parent: parent === category.id ? null : parent })
    else if (seen.parent == null && parent != null && parent !== category.id) seen.parent = parent
    collectCategories(category.subcategories, category.id, found)
  })
}

/**
 * The menu's sections in its order: the root categories by `rank` when the API gives one, else as they come. A
 * subcategory belongs to its root: it has no section of its own, and its dishes are the root's (`ids` lists the root's id,
 * then its subcategories' by rank, depth first). A category that is disabled hides its subcategories with it.
 * @returns {Array<{ id, name, rank, ids: Array }>}
 */
const inMenuOrder = (categories) => {
  const found = new Map()
  collectCategories(categories, null, found)
  const order = (entries) => entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => ((Number(a.entry.category.rank) || 0) - (Number(b.entry.category.rank) || 0)) || a.index - b.index)
    .map(({ entry }) => entry)
  const children = new Map()
  const roots = []
  found.forEach((entry) => {
    if (entry.parent != null && found.has(entry.parent)) children.set(entry.parent, [...(children.get(entry.parent) || []), entry])
    else roots.push(entry)
  })
  const idsOf = (entry) => [entry.category.id, ...order(children.get(entry.category.id) || []).filter((child) => child.category.enabled !== false).flatMap(idsOf)]
  return order(roots)
    .filter((root) => root.category.enabled !== false)
    .map((root) => ({ ...root.category, ids: idsOf(root) }))
}

// without the categories (their read failed) the products' category ids stand in, in the order they appear, with no name
const categoriesOf = (products, categories) => {
  const ordered = inMenuOrder(categories)
  if (ordered.length) return ordered
  return [...new Set(products.map((product) => product.category_id).filter((id) => id != null))].map((id) => ({ id, name: '', ids: [id] }))
}

// the dishes of a section: its own, then its subcategories', each in the order the API gives them
const dishesOf = (products, category) => category.ids.flatMap((id) => products.filter((product) => product.category_id === id))

/**
 * The dishes the home page features, and whether they were chosen by the code. The products the store flagged
 * `featured` (up to `limit`); when it flagged none, the dishes with a photo of its own list called "Featured…",
 * "Popular…" or "Best…" (not a deals list); else one dish with a photo of each food category, by rounds, in the
 * menu's order, skipping extras, drinks, sauces, add-ons, deals and promotion lists. Pure: no DOM, the browser
 * hook and the Worker share it.
 * @param {Array} products products of the API (`id, name, price, featured, images, slug, category_id`, `description`)
 * @param {Array} [categories] the store's categories (`id, name, rank`)
 * @returns {{ dishes: object[], auto: boolean }} `dishes` as `toDish`; `auto` is true when the store flagged none
 */
export const autoFeatured = (products, categories, limit = FEATURED_LIMIT) => {
  const list = Array.isArray(products) ? products.filter((product) => product && product.id != null) : []
  const flagged = list.filter((product) => product.featured)
  if (flagged.length) return { dishes: flagged.slice(0, limit).map(toDish), auto: false }

  const all = categoriesOf(list, categories)
  const curated = all.find(isOwnList)
  const picked = []
  if (curated) dishesOf(list, curated).filter(photoOf).forEach((product) => picked.push(product))
  const food = all.filter((category) => !isOwnList(category) && isFoodCategory(category))
  for (let round = 0; round < limit && picked.length < limit; round++) {
    food.forEach((category) => {
      const next = dishesOf(list, category).find((product) => photoOf(product) && !picked.includes(product))
      if (next && picked.length < limit) picked.push(next)
    })
  }
  return { dishes: picked.slice(0, limit).map(toDish), auto: true }
}

const median = (numbers) => {
  const sorted = numbers.slice().sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * The first main dish of a list: the first with a price at or above the median of the list (a list that opens with
 * a side does not open the page with it). null for an empty list; dishes without a price are never the lead
 * unless none has one (then the first).
 * @param {Array<{ price: number }>} dishes
 */
export const pickLeadDish = (dishes) => {
  const list = Array.isArray(dishes) ? dishes.filter(Boolean) : []
  if (!list.length) return null
  const priced = list.filter((dish) => Number.isFinite(Number(dish.price)))
  if (!priced.length) return list[0]
  const cut = median(priced.map((dish) => Number(dish.price)))
  return priced.find((dish) => Number(dish.price) >= cut)
}

/**
 * The menu read by categories: the food categories (see `isFoodCategory`) that have dishes, in the menu's order, without
 * the store's own list of favorites ("Featured items", "Popular…", "Best…": it repeats dishes of the others and, by its
 * number of dishes, could come first), each `{ id, name, count, dishes }` with its dishes as `toDish`, in the order the API gives them.
 * @param {Array} products products of the API
 * @param {Array} [categories] the store's categories (`id, name, rank`)
 */
export const menuByCategory = (products, categories) => {
  const list = Array.isArray(products) ? products.filter((product) => product && product.id != null) : []
  return categoriesOf(list, categories)
    .filter((category) => isFoodCategory(category) && !isOwnList(category))
    .map((category) => {
      const dishes = dishesOf(list, category).map(toDish)
      return { id: category.id, name: category.name || '', count: dishes.length, dishes }
    })
    .filter((category) => category.count > 0)
}

/**
 * The automatic order of the menu on the home page (the menu first design): the main dishes first, the categories
 * with the most dishes at the front, then the starters, sides and desserts in the menu's order. A category
 * name that reads as a side is one; the rest are mains. Each stays `{ id, name, count, dishes }`.
 * @param {Array} categories `menuByCategory(...)`
 */
export const orderMenuCategories = (categories) => {
  const list = Array.isArray(categories) ? categories : []
  const mains = list.filter((category) => !SIDE.test(category.name || '')).map((category, index) => ({ category, index }))
    .sort((a, b) => b.category.count - a.category.count || a.index - b.index)
    .map(({ category }) => category)
  return mains.concat(list.filter((category) => SIDE.test(category.name || '')))
}

/**
 * A menu of categories as the home page lists it: in the automatic order and at most `perCategory` dishes each,
 * `count` keeps the category's total for its "See all N".
 * @param {Array} categories `menuByCategory(...)`
 * @param {number} perCategory `components.landing.base.menu_dishes_per_category`
 */
export const homeMenu = (categories, perCategory) => orderMenuCategories(categories)
  .map((category) => ({ ...category, dishes: category.dishes.slice(0, Math.max(0, perCategory)) }))

// The products' fields the page reads. Only `version=v2` honors `params` (the store page's own read, which also pages in
// full): the default read ignores it, caps the answer at 60 products and sends every field of each (extras, options…),
// about 4.7 KB a dish; v2 sends these ones, about 0.5 KB a dish, all of them, so a large menu stays under the Worker's size limit.
const PRODUCT_PARAMS = 'id,name,description,price,featured,images,slug,category_id'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_MINUTES = 24 * 60
const WEEK_MINUTES = 7 * DAY_MINUTES
const MINUTE_MS = 60 * 1000

// A time of the API (`{ hour, minute }`) as minutes of the day, or NaN when it is not one: the same rule as storeHours.js,
// so the menu is read at a time the page's own hours agree with.
const minuteOf = (time) => {
  const hour = time?.hour
  const minute = time?.minute ?? 0
  if (hour === null || hour === undefined || hour === '') return NaN
  const h = Number(hour)
  const m = minute === null || minute === '' ? 0 : Number(minute)
  return Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59 ? h * 60 + m : NaN
}

// The store's wall clock at `ms` as minutes of its week (Sunday 00:00 is 0), or NaN with a zone the runtime does not know
const weekMinute = (ms, timeZone) => {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(ms)).map((part) => [part.type, part.value]))
    const day = WEEKDAYS.indexOf(parts.weekday)
    return day < 0 ? NaN : day * DAY_MINUTES + Number(parts.hour) * 60 + Number(parts.minute)
  } catch {
    return NaN
  }
}

/**
 * A moment (unix seconds) when the store's schedule is open, the middle of its next open stretch after `now`, in the
 * store's zone; null without a schedule, an open stretch in the coming week or a zone the runtime knows. The instant
 * is checked against the zone's wall clock and corrected, so a daylight-saving change in between does not move it.
 * Dependency-free (Intl only), as the Worker reads it too; the page's own hours are storeHours.js.
 * @param {object} business `{ schedule, timezone }` of the API (`schedule` 0-6, Sunday first)
 * @param {number} [now] epoch ms
 */
export const nextOpenMoment = (business, now = Date.now()) => {
  const { schedule, timezone } = business || {}
  if (!Array.isArray(schedule) || !schedule.length) return null
  const zone = timezone || 'UTC'
  const nowMinute = weekMinute(now, zone)
  if (!Number.isFinite(nowMinute)) return null
  const today = Math.floor(nowMinute / DAY_MINUTES)
  let target = null
  for (let offset = 0; offset < 8 && target === null; offset++) {
    const day = schedule[(today + offset) % 7]
    if (!day?.enabled || !Array.isArray(day.lapses)) continue
    const middles = day.lapses
      .map((lapse) => {
        const open = minuteOf(lapse?.open)
        let close = minuteOf(lapse?.close)
        if (close <= open) close += DAY_MINUTES
        return Math.floor((open + close) / 2) + (today + offset) * DAY_MINUTES
      })
      .filter((minute) => Number.isFinite(minute) && minute > nowMinute)
      .sort((x, y) => x - y)
    if (middles.length) target = middles[0]
  }
  if (target === null) return null
  // a first guess by the minutes between, then corrected by what the zone's clock reads at it (daylight saving)
  let instant = Math.floor(now / MINUTE_MS) * MINUTE_MS + (target - nowMinute) * MINUTE_MS
  const drift = ((target % WEEK_MINUTES) - weekMinute(instant, zone) + WEEK_MINUTES + WEEK_MINUTES / 2) % WEEK_MINUTES - WEEK_MINUTES / 2
  if (Number.isFinite(drift)) instant += drift * MINUTE_MS
  return instant / 1000
}

// the products of the first order type the store has a menu for, at `when` ('' now, or `&timestamp=…`); null when no type
// has dishes, an error only when no order type could be read
const productsOfFirstType = async (ordering, business, fetchImpl, when) => {
  let failures = 0
  let failure
  for (const type of FEATURED_ORDER_TYPES) {
    let products
    try {
      products = await read(ordering, `business/${business.id}/products?type=${type}&version=v2&params=${PRODUCT_PARAMS}${when}`, fetchImpl)
    } catch (error) {
      failures += 1
      failure = error
      continue
    }
    if (products?.length) return { products, type, when }
  }
  if (failures === FEATURED_ORDER_TYPES.length) throw failure
  return null
}

// The products, the order type they came from and the moment they were read at (for the categories). A closed store's
// menu reads empty now, so it is read at the store's next opening (`timestamp`, as the store page reads it to schedule
// an order): the home page shows the menu the store opens with. A store the API says is closed (`open: false`) is read
// only then, so it costs no more reads than an open one; an open store whose menu reads empty now tries that moment too.
// A failed read is an error, never an empty menu (the Worker caches answers, not errors).
const readProducts = async (ordering, business, fetchImpl) => {
  const opens = nextOpenMoment(business)
  const later = opens ? `&timestamp=${opens}` : null
  if (business?.open === false && later) {
    return (await productsOfFirstType(ordering, business, fetchImpl, later)) || { products: [], type: FEATURED_ORDER_TYPES[0], when: later }
  }
  const current = await productsOfFirstType(ordering, business, fetchImpl, '')
  if (current || !later) return current || { products: [], type: FEATURED_ORDER_TYPES[0], when: '' }
  return (await productsOfFirstType(ordering, business, fetchImpl, later)) || { products: [], type: FEATURED_ORDER_TYPES[0], when: '' }
}

// A failed read of the categories is not a failed page: the products' category ids stand in for them. `parent_category_id`
// links a subcategory to its root (`inMenuOrder`): a dish of a subcategory is a dish of the root's section. `when` is the
// products' moment, so a closed store's categories are those of the menu it opens with.
const readCategories = async (ordering, business, type, fetchImpl, when = '') => {
  try {
    const categories = await read(ordering, `business/${business.id}/categories?type=${type}&params=id,name,rank,enabled,parent_category_id${when}`, fetchImpl)
    return Array.isArray(categories) ? categories : []
  } catch {
    return []
  }
}

/**
 * The featured dishes and whether they are automatic (`autoFeatured`). The categories are only read when the
 * store flagged no dish.
 * @returns {Promise<{ dishes: object[], auto: boolean }>}
 */
export const fetchFeaturedState = async (ordering, business, fetchImpl) => {
  const { products, type, when } = await readProducts(ordering, business, fetchImpl)
  const needsCategories = products.length > 0 && !products.some((product) => product.featured)
  const categories = needsCategories ? await readCategories(ordering, business, type, fetchImpl, when) : []
  return autoFeatured(products, categories)
}

/** The dishes of the featured section (`fetchFeaturedState`): the store's own, else the automatic ones. */
export const fetchFeatured = async (ordering, business, fetchImpl) => (await fetchFeaturedState(ordering, business, fetchImpl)).dishes

/** The store's menu by categories (`menuByCategory`): the food categories with their dishes, in the menu's order. */
export const fetchMenu = async (ordering, business, fetchImpl) => {
  const { products, type, when } = await readProducts(ordering, business, fetchImpl)
  return menuByCategory(products, await readCategories(ordering, business, type, fetchImpl, when))
}

/**
 * Every category of the store's menu with dishes, with none of the filters of `menuByCategory` (drinks, extras, combos, offers
 * and the store's own lists stay): for a page that names a category by id. Each `{ id, name, count, dishes }`.
 */
export const fetchFullMenu = async (ordering, business, fetchImpl) => {
  const { products, type, when } = await readProducts(ordering, business, fetchImpl)
  const list = products.filter((product) => product && product.id != null)
  return categoriesOf(list, await readCategories(ordering, business, type, fetchImpl, when))
    .map((category) => {
      const dishes = dishesOf(list, category).map(toDish)
      return { id: category.id, name: category.name || '', count: dishes.length, dishes }
    })
    .filter((category) => category.count > 0)
}

// a category of meal deals: "Popular Meal Deals", "Combos", "Bundles" (a promotion list like "Save on…" is not one)
const DEALS = /\b(deals?|combos?|bundles?)\b/i
const PROMOTION = /^\s*save on\b/i

/**
 * The store's meal deals by category: the categories whose name reads as deals (see DEALS), in the menu's order,
 * each `{ id, name, count, dishes }` with its dishes as `toDish`. [] when the store has none.
 * @param {Array} products products of the API
 * @param {Array} [categories] the store's categories (`id, name, rank`)
 */
export const dealsByCategory = (products, categories) => {
  const list = Array.isArray(products) ? products.filter((product) => product && product.id != null) : []
  return inMenuOrder(categories)
    .filter((category) => DEALS.test(category.name || '') && !PROMOTION.test(category.name || ''))
    .map((category) => {
      const dishes = dishesOf(list, category).map(toDish)
      return { id: category.id, name: category.name || '', count: dishes.length, dishes }
    })
    .filter((category) => category.count > 0)
}

/** The store's meal deals by category (`dealsByCategory`). */
export const fetchDeals = async (ordering, business, fetchImpl) => {
  const { products, type, when } = await readProducts(ordering, business, fetchImpl)
  return dealsByCategory(products, await readCategories(ordering, business, type, fetchImpl, when))
}

// the mean of the criteria the reviewer rated (an unrated one is 0, not a bad grade)
const reviewRating = (review) => {
  const rated = [review.quality, review.delivery, review.service, review.package].map(Number).filter((value) => value > 0)
  return rated.length ? rated.reduce((sum, value) => sum + value, 0) / rated.length : 0
}

const reviewsCount = (business) => Number(business.reviews?.reviews_count ?? business.reviews?.reviews?.length ?? 0)

export const fetchReviews = async (ordering, business, fetchImpl) => {
  const count = reviewsCount(business)
  const summary = { average: Number(business.reviews?.total) || 0, count, recent: [] }
  if (!count) return summary
  // `author_name` ("Laura S." or null) is the API's own reduction of the reviewer : the person never travels
  const list = await read(ordering, `business/${business.id}/reviews?params=id,comment,quality,delivery,service,package,created_at,author_name&orderBy=-created_at&page=1&page_size=20`, fetchImpl)
  const recent = (list || [])
    .map((review) => ({ review, rating: reviewRating(review) }))
    .filter(({ review, rating }) => rating >= REVIEWS_MIN_RATING && String(review.comment || '').trim())
    // the best: the most stars, then the newest (the store page picks its 3 the same way)
    .sort((a, b) => (b.rating - a.rating) || String(b.review.created_at).localeCompare(String(a.review.created_at)))
    .slice(0, REVIEWS_LIMIT)
    // only these fields leave the hook: never the reviewer's last name, photo, email or user
    .map(({ review, rating }) => ({ id: review.id, author: String(review.author_name ?? '').trim(), comment: String(review.comment).trim(), rating, createdAt: review.created_at }))
  return { ...summary, recent }
}

// Privacy: the API's `reviews` may carry the list of reviews with their `user`; the page keeps its
// summary only (the sections read `reviews.data`, which fetchReviews builds), so it is never cached or serialized.
const reviewsSummary = (reviews) => (reviews && typeof reviews === 'object'
  ? { total: reviews.total, reviews_count: Number(reviews.reviews_count ?? reviews.reviews?.length ?? 0) }
  : reviews)

/**
 * The store `store` (id or slug) with the fields the page reads (its `reviews` reduced to `{ total, reviews_count }`, its
 * delivery `city` to its name: the rest of that record is the project's own).
 */
export const fetchBusiness = async (ordering, store, fetchImpl) => {
  const business = await read(ordering, `business/${encodeURIComponent(store)}?params=${BUSINESS_PARAMS}`, fetchImpl)
  if (!business || typeof business !== 'object') return business
  return {
    ...business,
    ...('reviews' in business && { reviews: reviewsSummary(business.reviews) }),
    ...(business.city && typeof business.city === 'object' && { city: { name: business.city.name } })
  }
}
