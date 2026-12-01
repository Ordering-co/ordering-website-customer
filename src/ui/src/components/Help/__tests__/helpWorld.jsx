import { vi } from 'vitest'

// What the help page talks to, as a test sets it: the session, the pages of the CMS (the three topics), the customer's last
// order and the event bus. The page, its designs, its hooks (`usePageSections`, the router) and the theme are the real ones.
export const world = {
  auth: true,
  order: null,
  // slug -> the page's body; `failing`: the slugs whose request throws; `missing`: the slugs the CMS does not have
  pages: {},
  failing: new Set(),
  missing: new Set(),
  asked: [],
  orderListProps: null,
  emit: vi.fn()
}

export const BODIES = {
  helpOrder: '<h3>Late orders</h3><p>Call the store or <a href="/pages/refunds" style="color:red" class="x">ask for a refund</a>.</p><style>body { display: none }</style><script>alert(1)</script>',
  helpAccountAndPayment: '<p>Pay with a saved card or with cash.</p><table><tr><td>Card</td></tr></table>',
  helpOrderingGuide: '<p>Pick a store, add your dishes and pay.</p>'
}

export const lastOrder = {
  id: 48213,
  uuid: 'uuid-48213',
  status: 1,
  business: { name: 'Corner Store', logo: 'https://img.test/logo.png' },
  delivery_datetime_utc: '2026-11-20 10:00:00',
  products: [{ quantity: 2 }, { quantity: 1 }],
  summary: { total: 25 }
}

export const resetWorld = ({ auth = true, order = null } = {}) => {
  world.auth = auth
  world.order = order
  world.pages = { ...BODIES }
  world.failing = new Set()
  world.missing = new Set()
  world.asked = []
  world.orderListProps = null
  world.emit.mockClear()
}

export const pagesApi = {
  pages: (slug) => ({
    get: async () => {
      world.asked.push(slug)
      if (world.failing.has(slug)) throw new Error('socket hang up')
      if (world.missing.has(slug)) return { status: 404, content: { error: true, result: ['Not found'] } }
      return { status: 200, content: { error: false, result: { body: world.pages[slug], updated_at: '2026-10-01 09:00:00' } } }
    }
  })
}

export const CONTACT = { phone: '+1 (555) 010-2030', email: 'help@store.test', hours: 'Mon to Fri, 9:00 to 18:00' }
