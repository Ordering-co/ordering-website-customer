// JSON-LD (schema.org) for the marketing page `/` of a Full Website. Pure: it runs in the
// Cloudflare Worker, so no window/document/React. Never emits individual reviews or reviewer data.
import { escapeJsonForScript, presentImage } from './seo.js'
import { leadDishImage } from './landingData.js'

const MAX_FRANCHISE_BRANCHES = 50
// `business.schedule` of the API: index 0 = Sunday … 6 = Saturday (the format `userWeeklySchedule`
// in src/utils/businessTime.js reads, indexing `schedule[dayjs().day()]`).
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim() : undefined)
const isAbsoluteUrl = (value) => typeof value === 'string' && /^https?:\/\/\S+$/i.test(value.trim())
const image = (value) => {
  const present = presentImage(value)
  return present && isAbsoluteUrl(present) ? present : undefined
}
const base = (origin) => (typeof origin === 'string' && origin.trim() ? origin.trim().replace(/\/+$/, '') : '')

// Drops every key without a value (null, '', empty array) and any object left with only `@type`.
const prune = (value) => {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((item) => item !== undefined)
    return items.length ? items : undefined
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      const pruned = prune(item)
      if (pruned !== undefined) out[key] = pruned
    }
    return Object.keys(out).every((key) => key === '@type' || key === '@context') ? undefined : out
  }
  if (value === null || value === undefined || value === '') return undefined
  return value
}

// ---- opening hours -----------------------------------------------------------------------------------------------
// The schedule is the store's own wall clock and so are the specifications: schema.org hours carry no zone and are
// never converted to the visitor's. The ranges are the page's (`dayRanges`, src/pages/Landing/storeHours.js, which the
// Worker cannot import: it needs dayjs and the app's aliases; a test keeps both equal): a stretch that goes past
// midnight is one ("12:00" to "01:45" of the next day), and the lapse that starts at 00:00 as its tail is not a range
// of its own.
const LAST_MINUTE = 24 * 60 - 1
// A time of the API (`{ hour, minute }`) as minutes of the day, or NaN when it is not one (no hour, not a number, past 23:59): such a
// lapse is dropped, never read as 00:00.
const part = (value, fallback) => (value === null || value === undefined || value === '' ? fallback : Number(value))
const minutesOf = (time) => {
  const hour = part(time?.hour, NaN)
  const minute = part(time?.minute, 0)
  return Number.isInteger(hour) && Number.isInteger(minute) && hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? hour * 60 + minute : NaN
}
const clock = (minutes) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

// a day's lapses as minutes of the day, sorted, the ones that touch ("11:00-22:59" then "23:00-...") as one
const lapsesOf = (day) => {
  if (!day?.enabled || !Array.isArray(day.lapses)) return []
  const merged = []
  day.lapses
    .filter((lapse) => lapse?.open && lapse?.close)
    .map((lapse) => ({ from: minutesOf(lapse.open), to: minutesOf(lapse.close) }))
    .filter((lapse) => Number.isFinite(lapse.from) && Number.isFinite(lapse.to))
    .sort((a, b) => a.from - b.from)
    .forEach((lapse) => {
      const last = merged[merged.length - 1]
      if (last && last.to >= last.from && lapse.from <= last.to + 1) last.to = lapse.to < lapse.from ? lapse.to : Math.max(last.to, lapse.to)
      else merged.push({ ...lapse })
    })
  return merged
}

const reachesMidnight = (lapse) => lapse.from > 0 && lapse.to >= LAST_MINUTE
// `lapse` (of a day) goes on into `next` (the first lapse of the day after) as one stretch; a next day that is open all day (00:00-23:59) is its own
const continuesInto = (lapse, next) => !!lapse && !!next && reachesMidnight(lapse) && next.from === 0 && next.to > 0 && next.to < LAST_MINUTE

/** The ranges a weekday opens as `{ from, to }` minutes of the day (`to` less than `from`: it ends the next day). Same as storeHours' `dayRanges`. */
export const dayRanges = (schedule, index) => {
  if (!Array.isArray(schedule)) return []
  const lapses = lapsesOf(schedule[index])
  const carried = lapsesOf(schedule[(index + 6) % 7]).at(-1)
  const first = lapses[0]
  // the early lapse is yesterday's only when yesterday's stretch took it: a Saturday open all day keeps its own after a Friday that ends 23:59
  const own = continuesInto(carried, first) ? lapses.slice(1) : lapses
  const tomorrow = lapsesOf(schedule[(index + 1) % 7])[0]
  return own.map((lapse) => (continuesInto(lapse, tomorrow) ? { from: lapse.from, to: tomorrow.to } : lapse))
}

// The days that open the same hours are one specification (`dayOfWeek` a list), in the week's order from Sunday.
const openingHours = (schedule) => {
  if (!Array.isArray(schedule)) return []
  const groups = new Map()
  DAYS.forEach((day, index) => {
    dayRanges(schedule, index).forEach(({ from, to }) => {
      const key = `${from}-${to}`
      if (!groups.has(key)) groups.set(key, { from, to, days: [] })
      groups.get(key).days.push(`https://schema.org/${day}`)
    })
  })
  return [...groups.values()].map(({ from, to, days }) => (
    { '@type': 'OpeningHoursSpecification', dayOfWeek: days.length === 1 ? days[0] : days, opens: clock(from), closes: clock(to) }
  ))
}

const aggregateRating = (reviews) => {
  const total = Number(reviews?.total)
  const count = Number(reviews?.reviews_count ?? (Array.isArray(reviews?.reviews) ? reviews.reviews.length : 0))
  if (!(count > 0) || !(total > 0)) return undefined
  return { '@type': 'AggregateRating', ratingValue: Math.round(total * 10) / 10, reviewCount: count, bestRating: 5 }
}

// ---- the menu -------------------------------------------------------------------------------------------------------
// `hasMenu` carries the sections and dishes of the store's menu (landingData's `menu`: the food categories with their
// dishes, in the menu's order), bounded: the page's head must stay small however large the menu is.
// `price`: the most a dish's price may be to be told (a larger number is a data error, never a price to publish; `Infinity` and `1e21` included)
export const MENU_JSON_LD_LIMITS = { sections: 12, items: 60, perSection: 10, description: 200, price: 100000 }

// schema.org wants an ISO 4217 code and the project's config holds the symbol (`format_number_currency`): a code,
// or a symbol that names one currency only; "$" does not (dollars of eleven countries), so its dishes go without a price
const SYMBOL_CURRENCY = { '€': 'EUR', '£': 'GBP' }
/** The ISO currency code the project's `configs` (first_load) tell, or null. */
export const currencyCodeOf = (configs) => {
  const value = text(typeof configs?.format_number_currency === 'object' ? configs.format_number_currency?.value : configs?.format_number_currency)
  if (!value) return null
  return /^[A-Z]{3}$/.test(value) ? value : SYMBOL_CURRENCY[value] ?? null
}

const truncate = (value, max) => {
  const clean = text(value)?.replace(/\s+/g, ' ')
  if (!clean || clean.length <= max) return clean
  return `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}\u2026`
}

const menuItem = (dish, currency) => {
  const name = text(dish?.name)
  if (!name) return null
  const price = Number(dish.price)
  return {
    '@type': 'MenuItem',
    name,
    description: truncate(dish.description, MENU_JSON_LD_LIMITS.description),
    offers: currency && price > 0 && price <= MENU_JSON_LD_LIMITS.price ? { '@type': 'Offer', price: price.toFixed(2), priceCurrency: currency } : undefined
  }
}

const menuSections = (menu, currency) => {
  const categories = (Array.isArray(menu) ? menu : []).filter((category) => text(category?.name) && Array.isArray(category.dishes)).slice(0, MENU_JSON_LD_LIMITS.sections)
  // what each section may take, so a long first section does not leave the others out
  const perSection = Math.min(MENU_JSON_LD_LIMITS.perSection, Math.max(3, Math.floor(MENU_JSON_LD_LIMITS.items / Math.max(1, categories.length))))
  return categories
    .map((category) => ({
      '@type': 'MenuSection',
      name: text(category.name),
      hasMenuItem: category.dishes.map((dish) => menuItem(dish, currency)).filter(Boolean).slice(0, perSection)
    }))
    .filter((section) => section.hasMenuItem.length)
}

const sameAsOf = (links) => {
  const urls = (Array.isArray(links) ? links : []).filter(isAbsoluteUrl).map((url) => url.trim())
  return urls.length ? urls : undefined
}

// "Order online" of schema.org: where to order, and how the store hands the order over when its menus tell it
const DELIVERY_METHODS = {
  delivery: 'http://purl.org/goodrelations/v1#DeliveryModeOwnFleet',
  pickup: 'http://purl.org/goodrelations/v1#DeliveryModePickUp'
}
const orderAction = (urlTemplate, services) => (urlTemplate
  ? {
      '@type': 'OrderAction',
      target: { '@type': 'EntryPoint', urlTemplate, actionPlatform: ['https://schema.org/DesktopWebPlatform', 'https://schema.org/MobileWebPlatform'] },
      deliveryMethod: Object.entries(DELIVERY_METHODS).filter(([way]) => services?.[way]?.enabled).map(([, method]) => method)
    }
  : undefined)

// The point as the client reads it (StoreSelector's pointOf): the API may send the coordinates as text; none, or 0,0, is no point
const geoOf = (location) => {
  const lat = Number(location?.lat)
  const lng = Number(location?.lng)
  return location && location.lat != null && location.lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0)
    ? { '@type': 'GeoCoordinates', latitude: lat, longitude: lng }
    : undefined
}

// The Restaurant node (no @context) from whatever the business carries; shared by the single store
// and the franchise branches (whose list has no description, ratings or socials).
const restaurantNode = (business, { url, hasMenu, menu, currency, dishImage, services } = {}) => {
  const name = text(business?.name)
  if (!name) return null
  const sections = menuSections(menu, currency)
  return {
    '@type': 'Restaurant',
    name,
    url,
    image: image(business.header) || image(dishImage) || image(business.logo),
    logo: image(business.logo),
    description: text(business.description) || text(business.about),
    telephone: text(business.phone) || text(business.cellphone),
    address: { '@type': 'PostalAddress', streetAddress: text(business.address) },
    geo: geoOf(business.location),
    openingHoursSpecification: openingHours(business.schedule),
    aggregateRating: aggregateRating(business.reviews),
    hasMenu: sections.length ? { '@type': 'Menu', url: hasMenu, hasMenuSection: sections } : hasMenu,
    // a store that works by phone only (`online_ordering: false`) offers no "Order online"
    potentialAction: business.online_ordering === false ? undefined : orderAction(hasMenu || url, services),
    sameAs: sameAsOf([business.facebook_profile, business.instagram_profile, business.tiktok_profile])
  }
}

const withContext = (node) => (node ? prune({ '@context': 'https://schema.org', ...node }) ?? null : null)

/**
 * The Restaurant of a one-store home page. `menu`: landingData's food categories with their dishes (the sections of
 * `hasMenu`); `featured`: its featured dishes (the lead dish's photo is the image when the store has
 * no header); `currency`: the ISO code of the prices (`currencyCodeOf`), without which the dishes carry no price.
 */
export const restaurantJsonLd = ({ business, origin, menuPath = '/order', menu, featured, currency, services } = {}) => {
  const root = base(origin)
  return withContext(restaurantNode(business, {
    url: root ? `${root}/` : undefined,
    hasMenu: root ? `${root}${menuPath}` : undefined,
    menu,
    currency,
    services,
    dishImage: leadDishImage(featured)
  }))
}

const organizationNode = ({ name, origin, logo, description, sameAs } = {}) => {
  const orgName = text(name)
  if (!orgName) return null
  const root = base(origin)
  return { '@type': 'Organization', name: orgName, url: root ? `${root}/` : undefined, logo: image(logo), description: text(description), sameAs: sameAsOf(sameAs) }
}

export const organizationJsonLd = (args) => withContext(organizationNode(args))

export const websiteJsonLd = ({ name, origin, description } = {}) => {
  const siteName = text(name)
  if (!siteName) return null
  const root = base(origin)
  return withContext({ '@type': 'WebSite', name: siteName, url: root ? `${root}/` : undefined, description: text(description) })
}

/**
 * The Organization of a franchise and one Restaurant per branch. `main`, when the page read the main store
 * (`{ business, menu, featured, currency }`, as for `restaurantJsonLd`), enriches that branch only (its description,
 * rating, hours and menu): the other branches have what the list gives.
 */
export const franchiseJsonLd = ({ name, origin, logo, businesses, main } = {}) => {
  const root = base(origin)
  const organization = organizationNode({ name, origin, logo })
  if (!organization) return null
  const orgId = `${root}/#organization`
  const read = (main?.business && typeof main.business === 'object') ? main.business : null
  const branches = (Array.isArray(businesses) ? businesses : [])
    .map((branch) => {
      const slug = text(branch?.slug)
      const url = root && slug ? `${root}/${encodeURIComponent(slug)}` : undefined
      const isMain = !!read && branch?.id != null && String(branch.id) === String(read.id)
      const node = isMain
        // the store's own read has more than the list's, but a field it lacks (null) leaves the list's
        ? restaurantNode({ ...branch, ...Object.fromEntries(Object.entries(read).filter(([, value]) => value != null)) }, { url, hasMenu: root ? `${root}/order` : undefined, menu: main.menu, currency: main.currency, services: main.services, dishImage: leadDishImage(main.featured) })
        : restaurantNode(branch, { url })
      return node && { ...node, parentOrganization: { '@id': orgId } }
    })
    .filter(Boolean)
    .slice(0, MAX_FRANCHISE_BRANCHES)
  return prune({ '@context': 'https://schema.org', '@graph': [{ ...organization, '@id': orgId }, ...branches] })
}

// ---- `/locations`  ------------------------------------------------------------------------------------------
const MAX_LOCATIONS_LIST = 100
const locationUrl = (origin, store) => {
  const root = base(origin)
  const slug = text(store?.slug)
  return root && slug ? `${root}/locations/${encodeURIComponent(slug)}` : undefined
}
// the city as the API gives it: a name, or an object that has one
const cityName = (city) => text(typeof city === 'object' && city ? city.name : city)

// A store's Restaurant (no @context) whose `url` is its own page. It has no OrderAction (the menu's address depends on the site's URL
// template) and, when the store has a city, it is the address's locality. A store without an address has none: a Restaurant that lacks
// one is incomplete for search engines (null).
const locationNode = (store, origin) => {
  if (!text(store?.address)) return null
  const node = restaurantNode(store, { url: locationUrl(origin, store) })
  return node && { ...node, potentialAction: undefined, address: { ...node.address, addressLocality: cityName(store.city) } }
}

/** The Restaurant of a store's own page (`/locations/<slug>`); null when the store has no address (the page keeps its BreadcrumbList). */
export const locationJsonLd = ({ store, origin } = {}) => withContext(locationNode(store, origin))

/**
 * The ItemList of `/locations`: each store's Restaurant with the `url` of its page, or, for a store without an address, a plain ListItem
 * with its `url` and `name` (no incomplete Restaurant).
 */
export const locationsListJsonLd = ({ stores, origin } = {}) => {
  const entries = (Array.isArray(stores) ? stores : [])
    .map((store) => {
      const item = locationNode(store, origin)
      const name = text(store?.name)
      const url = locationUrl(origin, store)
      return item ? { item } : name && url ? { url, name } : null
    })
    .filter(Boolean)
    .slice(0, MAX_LOCATIONS_LIST)
  return prune({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: entries.map((entry, index) => ({ '@type': 'ListItem', position: index + 1, ...entry }))
  }) ?? null
}

/**
 * The Menu of a category's page (`/tags/<slug>`, implementation notes): the category as its one MenuSection, each dish with its photo and,
 * when the ISO `currency` is known, its price. Bounded as the home's (`MENU_JSON_LD_LIMITS.items`).
 * @param {{ name: string, dishes: object[] }} category a category of landingData's `menu`
 */
export const categoryJsonLd = ({ category, origin, path, currency } = {}) => {
  const items = (Array.isArray(category?.dishes) ? category.dishes : [])
    .map((dish) => { const item = menuItem(dish, currency); return item && { ...item, image: image(dish.image) } })
    .filter(Boolean)
    .slice(0, MENU_JSON_LD_LIMITS.items)
  return withContext({
    '@type': 'Menu',
    name: text(category?.name),
    url: `${base(origin)}${path}`,
    hasMenuSection: [{ '@type': 'MenuSection', name: text(category?.name), hasMenuItem: items }]
  })
}

/** A BreadcrumbList of `crumbs` (`{ name, path }`, the last one is the page itself) with the site's absolute URLs. */
export const breadcrumbListJsonLd = ({ origin, crumbs } = {}) => {
  const root = base(origin)
  return prune({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: (crumbs || []).map(({ name, path }, index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${root}${path}` }))
  }) ?? null
}

const marketplaceJsonLd = ({ name, description, logo, origin }) => {
  const graph = [websiteJsonLd({ name, origin, description }), organizationJsonLd({ name, origin, logo, description })]
    .filter(Boolean)
    .map(({ '@context': _context, ...node }) => node)
  return graph.length ? { '@context': 'https://schema.org', '@graph': graph } : null
}

// Extension point: one builder per `site.mode`; add a mode by adding a function here.
export const MODE_JSON_LD = {
  single_store: ({ business, origin, menu, featured, currency, services }) => restaurantJsonLd({ business, origin, menu, featured, currency, services }),
  franchise: ({ name, origin, logo, franchiseBusinesses, business, menu, featured, currency, services }) => franchiseJsonLd({ name, origin, logo, businesses: franchiseBusinesses, main: { business, menu, featured, currency, services } }),
  marketplace: marketplaceJsonLd
}

export const landingJsonLd = (args = {}) => {
  const build = Object.hasOwn(MODE_JSON_LD, args.mode) ? MODE_JSON_LD[args.mode] : null
  return build ? build(args) ?? null : null
}

// escapeJsonForScript only escapes `<`; also neutralise `>`, `&` and the line separators U+2028/2029.
export const jsonLdScriptTag = (data) => {
  if (!data) return ''
  const json = escapeJsonForScript(data)
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  return `<script type="application/ld+json">${json}</script>`
}
