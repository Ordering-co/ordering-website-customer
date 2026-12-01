import { vi } from 'vitest'

// A stand-in for the Ordering API the favorites page talks to, and the little of the session and the order the page
// reads. Only what the network answers is simulated: the page, its designs, the submodule's controllers (`FavoriteList`,
// `BusinessController`, `SingleProductCard`, `SingleOrderCard`) and the theme are the real ones.
export const world = {
  auth: true,
  address: undefined,
  carts: {},
  calls: [],
  emit: vi.fn(),
  reorder: vi.fn(async () => ({ error: false, result: { uuid: 'cart-1', business_id: 1, business: { slug: 'pizza-place' } } })),
  // what each list answers: replaced by a test
  data: {}
}

export const store = (id, name, extra = {}) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/ /g, '-'),
  open: true,
  enabled: true,
  logo: null,
  delivery_price: 2,
  delivery_time: '00:25',
  pickup_time: '00:15',
  distance: 1.2,
  reviews: { total: 4.5, reviews_count: 10 },
  types: [{ id: 1, name: 'Pizza' }],
  ...extra
})

export const dish = (id, name, businesses, extra = {}) => ({
  id,
  name,
  price: 9.5,
  images: null,
  category_id: 5,
  category: { id: 5 },
  businesses,
  ...extra
})

export const order = (id, extra = {}) => ({
  id,
  uuid: `order-${id}`,
  business_id: 1,
  business: { id: 1, name: 'Pizza Place', logo: null },
  status: 1,
  products: [{ name: 'Margherita' }, { name: 'Cola' }],
  summary: { total: 20 },
  total: 20,
  cart: { uuid: 'cart' },
  delivery_datetime_utc: '2026-11-20 10:00:00',
  review: { id: 1 },
  ...extra
})

const page = (ids, total = ids.length) => ({
  error: false,
  result: ids.map((id) => ({ object_id: id })),
  pagination: { current_page: 1, page_size: 20, total_pages: total > ids.length ? 2 : 1, total, from: 1, to: ids.length }
})

export const resetWorld = ({ stores = [], dishes = [], orders = [] } = {}) => {
  world.auth = true
  world.address = undefined
  world.carts = {}
  world.calls = []
  world.emit.mockClear()
  world.reorder.mockClear()
  // `failing`: every read fails; `failOnly`: only the reads whose path ends so; `hold`: a promise the writes wait for; `total`: what the API says it has
  world.data = { stores, dishes, orders, failing: false, failOnly: null, hold: null, total: {} }
}

// every request of the page, answered by the kind it asks for
export const fakeFetch = vi.fn(async (url, options = {}) => {
  const { pathname, searchParams } = new URL(url)
  const method = options.method || 'GET'
  world.calls.push({ method, pathname, search: searchParams.toString(), body: options.body })
  if (method === 'GET' && (world.data.failing || (world.data.failOnly && pathname.endsWith(world.data.failOnly)))) throw new Error('socket hang up')
  if (method !== 'GET' && world.data.hold) await world.data.hold
  const respond = (body) => ({ ok: true, json: async () => body })
  if (method !== 'GET') return respond({ error: false, result: true })
  const { stores, dishes, orders } = world.data
  if (pathname.endsWith('/favorite_businesses')) return respond(page(stores.map((item) => item.id), world.data.total.stores))
  if (pathname.endsWith('/favorite_products')) return respond({ ...page(dishes.map((item) => item.id), world.data.total.dishes), result: dishes.map((product) => ({ product })) })
  if (pathname.endsWith('/favorite_orders')) return respond(page(orders.map((item) => item.id)))
  if (pathname.endsWith('/businesses')) return respond({ error: false, result: stores })
  if (pathname.endsWith('/orders')) return respond({ error: false, result: orders })
  return respond({ error: false, result: [] })
})

export const callsOf = (method, pathPart) => world.calls.filter((call) => call.method === method && call.pathname.includes(pathPart))
