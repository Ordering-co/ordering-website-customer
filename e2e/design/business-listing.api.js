import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The API of the store-list spec (business-listing.spec.js), answered from the browser context with `route`: the
// stores from the business-listing.data.json fixture shaped as api-core's
// `/businesses`, `/business/{id}/products` and `/search` answer them. The page is served from the same origin
// (`https://app.fixture.test/`), so its requests need no CORS. Every request is written to `log`; a request the stand-in
// does not know goes to `unexpected` (and gets a 404), and a write goes to `writes`: the spec asserts both are empty.

const HERE = path.dirname(fileURLToPath(import.meta.url))
export const DATA = JSON.parse(fs.readFileSync(path.join(HERE, 'business-listing.data.json'), 'utf8'))

export const ORIGIN = 'https://app.fixture.test'
export const ROOT = `${ORIGIN}/api`
export const ADDRESS = { address: DATA.address, location: { lat: 40.758, lng: -73.9855 } }

// A store with its "opens at" time is closed now: its schedule opens that time every day. The spec fixes the clock
// at 07:00 of the store's zone, so the next opening is always "today at <time>".
export const FIXED_NOW = '2026-11-24T07:00:00-05:00'
export const TIMEZONE = 'America/New_York'

const hhmm = (time) => {
  const [hour, minute] = time.split(':').map(Number)
  return { hour, minute }
}

const image = (kind, store) => `${ORIGIN}/img/${kind}-${store.id}.svg`

// A store as `/businesses` answers it, from a store of the data
export const apiStore = (store) => ({
  id: store.id,
  name: store.name,
  slug: store.slug,
  open: store.open,
  enabled: true,
  featured: store.featured,
  logo: image('logo', store),
  header: image('cover', store),
  types: store.types,
  delivery_price: store.delivery_price,
  delivery_time: store.delivery_time,
  pickup_time: store.pickup_time,
  distance: store.distance,
  reviews: { total: store.rating ?? 0, reviews_count: store.reviews },
  ribbon: store.ribbon ? { enabled: true, text: store.ribbon, shape: 'rectangle_round' } : null,
  offers: [],
  timezone: TIMEZONE,
  location: { lat: 40.75, lng: -73.98 },
  schedule: store.opens
    ? Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: hhmm(store.opens), close: { hour: 23, minute: 0 } }] }))
    : undefined
})

const product = (dish, store) => ({
  id: dish.id,
  name: dish.name,
  price: dish.price,
  images: `${ORIGIN}/img/dish-${dish.id}.svg`,
  slug: `dish-${dish.id}`,
  category_id: 100 + store.id,
  category: { id: 100 + store.id, slug: 'menu' },
  featured: false,
  enabled: true,
  in_offer: false
})

/**
 * The stores of a run: the first `count` of the data (past its 27, more of them as "Express" copies of the first ones,
 * each its own id and slug) or the ones with these ids.
 */
export const storesOf = ({ count = DATA.stores.length, ids } = {}) => {
  if (ids) return ids.map((id) => DATA.stores.find((store) => store.id === id))
  const base = DATA.stores
  const extra = Array.from({ length: Math.max(0, count - base.length) }, (_, index) => {
    const original = base[index % base.length]
    return { ...original, id: original.id + 1000, name: `${original.name} Express`, slug: `${original.slug}-express` }
  })
  return [...base, ...extra].slice(0, count)
}

const hue = (text) => [...String(text)].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 360, 7)
const svg = (name) => {
  const [kind, id] = name.replace(/\.svg$/, '').split('-')
  const h = hue(`${kind}${id}`)
  const mark = kind === 'logo' ? `<circle cx='160' cy='100' r='56' fill='hsl(${h} 40% 96%)'/>` : ''
  return `<svg xmlns='http://www.w3.org/2000/svg' width='320' height='200'><rect width='320' height='200' fill='hsl(${h} 38% ${kind === 'dish' ? 62 : 52}%)'/>${mark}</svg>`
}

const json = (route, body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })

const searchTerms = (where) => {
  const found = []
  const walk = (node) => {
    if (!node) return
    if (node.attribute === 'name' && node.value?.condition === 'ilike') found.push(decodeURIComponent(String(node.value.value)).replace(/^%|%$/g, ''))
    ;(node.conditions || []).forEach(walk)
  }
  walk(where)
  return found
}

/**
 * Answers the context's requests from `stores` (what `storesOf` gives). Returns `{ log, unexpected, writes, images }`:
 * `log` every API request `{ method, path, query }` in order, `images` the image paths asked for, `control` what a test
 * changes while the page runs (`failBusinesses`: `/businesses` answers a 500).
 */
export const installApi = async (context, { html, stores, failBusinesses = false }) => {
  const log = []
  const unexpected = []
  const writes = []
  const images = []
  const control = { failBusinesses }
  await context.route(`${ORIGIN}/**`, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const method = request.method()
    if (url.pathname === '/') return route.fulfill({ status: 200, contentType: 'text/html', body: html })
    if (url.pathname === '/favicon.ico') return route.fulfill({ status: 204, body: '' })
    if (url.pathname.startsWith('/img/')) {
      images.push(url.pathname)
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: svg(path.basename(url.pathname)) })
    }
    const query = Object.fromEntries(url.searchParams.entries())
    const entry = { method, path: url.pathname.replace(/^\/api/, ''), query }
    log.push(entry)
    if (method !== 'GET') writes.push(entry)

    if (entry.path === '/businesses') {
      if (control.failBusinesses) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":true,"result":["Server error"]}' })
      const where = query.where ? JSON.parse(query.where) : null
      const terms = searchTerms(where)
      // the store type of the page's chips (`BusinessList` asks `types` with the id): the stores that have it
      const typeId = where?.conditions?.find((condition) => condition.attribute === 'types')?.conditions?.[0]?.value
      const named = terms.length ? stores.filter((store) => terms.some((term) => store.name.toLowerCase().includes(term.toLowerCase()))) : stores
      const matching = typeId == null ? named : named.filter((store) => store.types.some((type) => type.id === typeId))
      const pageSize = Number(query.page_size) || 10
      const page = Number(query.page) || 1
      const result = matching.slice((page - 1) * pageSize, page * pageSize).map(apiStore)
      return json(route, {
        error: false,
        result,
        pagination: {
          current_page: page,
          total_pages: Math.ceil(matching.length / pageSize),
          page_size: pageSize,
          total: matching.length,
          from: result.length ? (page - 1) * pageSize + 1 : 0,
          to: (page - 1) * pageSize + result.length
        }
      })
    }
    // the store types of the page (`BusinessTypes`, which the designs' chips ask too): the types of the stores, once each
    if (entry.path === '/business_types') {
      const types = new Map()
      stores.forEach((store) => store.types.forEach((type) => types.set(type.id, { id: type.id, name: type.name, enabled: true, image: null })))
      return json(route, { error: false, result: [...types.values()], pagination: { current_page: 1, total_pages: 1, page_size: 50, total: types.size } })
    }
    // the cities of a pickup order's city button: this project has none
    if (entry.path === '/countries') return json(route, { error: false, result: [], pagination: { current_page: 1, total_pages: 1, page_size: 10, total: 0 } })
    const products = entry.path.match(/^\/business\/(\d+)\/products$/)
    if (products) {
      const store = stores.find((item) => item.id === Number(products[1]))
      const result = (store?.dishes || []).map((dish) => product(dish, store))
      return json(route, { error: false, result, pagination: { current_page: 1, total_pages: 1, page_size: 12, total: result.length } })
    }
    if (entry.path === '/search') {
      const term = String(query.term || '').toLowerCase()
      const result = stores
        .map((store) => ({ store, dishes: store.dishes.filter((dish) => dish.name.toLowerCase().includes(term)) }))
        .filter(({ dishes }) => dishes.length > 0)
        .map(({ store, dishes }) => ({ ...apiStore(store), categories: [{ id: 100 + store.id, slug: 'menu', products: dishes.map((dish) => product(dish, store)) }] }))
      return json(route, { error: false, result, pagination: { current_page: 1, total_pages: 1, page_size: 25, total: result.length } })
    }
    unexpected.push(`${method} ${url.pathname}${url.search}`)
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":true,"result":["Not found"]}' })
  })
  return { log, unexpected, writes, images, control }
}
