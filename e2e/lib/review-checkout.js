import { WRITE_METHODS } from './fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// Helpers of the browser specs that check the checkout corrections of the settings review (implementation notes, 1680, 1683,
// 1685): two site themes, a counter of every write the page makes, and a Square SDK that lives inside the page.

// Two themes with colors that differ from each other and from the defaults. The notices of the checkout take them
// from the theme: `text_muted` (the notice of the Square dialog) and `components.alert` (the warnings of the
// multi-checkout). A spec reads the computed color and compares it with the theme's own value.
export const THEMES = {
  forest: {
    name: 'forest',
    primary: '#0B6B3A',
    primaryRgb: 'rgb(11, 107, 58)',
    textMuted: '#1F6F43',
    textMutedRgb: 'rgb(31, 111, 67)',
    alertColor: '#0B5D1E',
    alertColorRgb: 'rgb(11, 93, 30)',
    alertBackground: '#E3F6E8',
    alertBackgroundRgb: 'rgb(227, 246, 232)'
  },
  plum: {
    name: 'plum',
    primary: '#8A1C7C',
    primaryRgb: 'rgb(138, 28, 124)',
    textMuted: '#7A1FA2',
    textMutedRgb: 'rgb(122, 31, 162)',
    alertColor: '#8A1C7C',
    alertColorRgb: 'rgb(138, 28, 124)',
    alertBackground: '#F9E6F6',
    alertBackgroundRgb: 'rgb(249, 230, 246)'
  }
}

// The site theme of a fixture (the `theme` the first load carries): the values over the defaults of the engine.
export const withTheme = (theme) => (fixture) => {
  const values = fixture.firstLoad.theme.values
  values.tokens ||= {}
  values.tokens.color = { ...values.tokens.color, primary: theme.primary, text_muted: theme.textMuted }
  values.components ||= {}
  // the main button: the token and the variant, as the theme's own test does (brandColors.test.jsx)
  values.components.button = {
    ...values.components.button,
    variants: { ...values.components.button?.variants, primary: { solid: { background: theme.primary, color: '#FFFFFF' } } }
  }
  values.components.alert = {
    ...values.components.alert,
    variants: { ...values.components.alert?.variants, warning: { background: theme.alertBackground, color: theme.alertColor } }
  }
}

export const computed = (locator, property = 'color') => locator.evaluate((element, name) => getComputedStyle(element)[name], property)

// Every write (POST/PUT/PATCH/DELETE) that leaves the page for something other than the dev server, in order.
// `since(mark)` are the ones after `mark()`; `placements` are the ones that place a cart or a cart group, or pay.
export const PLACEMENT = /\/(?:carts|cart_groups)\/[^/?]+\/place(?:\?|$)|\/payments?(?:\/|\?|$)/
export const trackWrites = (page) => {
  const writes = []
  page.on('request', (request) => {
    if (!WRITE_METHODS.includes(request.method())) return
    const url = new URL(request.url())
    if (url.origin === APP_ORIGIN) return
    writes.push({ method: request.method(), path: url.pathname, body: request.postData() })
  })
  return {
    all: writes,
    mark: () => writes.length,
    since: (mark) => writes.slice(mark).map(({ method, path }) => `${method} ${path}`),
    placements: () => writes.filter(({ path }) => PLACEMENT.test(path)).map(({ method, path }) => `${method} ${path}`),
    matching: (pattern) => writes.filter(({ path }) => pattern.test(path))
  }
}

// The Square web SDK loads from squarecdn.com; the specs never reach it. Install it AFTER app.open (the last route
// registered answers first, and the app's guard blocks what it does not know). The stand-in below answers like the SDK
// (window.Square.payments(...).card()/ach()/giftCard(), each with attach and tokenize) and counts what the UI asks:
// window.__square = { payments, tokenize }. A tokenize answers OK, so a UI that skipped its checks would go on to place
// the cart, and the spec would see that write.
export const installFakeSquare = (page) => page.route('https://sandbox.web.squarecdn.com/v1/square.js', (route) => route.fulfill({
  status: 200,
  contentType: 'text/javascript',
  body: `
    window.__square = { payments: 0, tokenize: 0 }
    const tokenizer = (token) => async () => { window.__square.tokenize++; return { status: 'OK', token } }
    window.Square = {
      payments: () => {
        window.__square.payments++
        return {
          card: async () => ({ attach: async () => {}, tokenize: tokenizer('cnon:synthetic') }),
          ach: async () => ({ tokenize: tokenizer('bank:synthetic') }),
          giftCard: async () => ({ attach: async () => {}, tokenize: tokenizer('gift:synthetic') })
        }
      }
    }`
}))

export const BUSINESS_PATTERN = '^/v400/en/docsmarket/business/8301(?:\\?.*)?$'
export const VALIDATION_FIELDS_PATTERN = '^/v400/en/docsmarket/validation_field_order_types(?:\\?.*)?$'
export const ORDER_OPTIONS_PATTERN = '^/v400/en/docsmarket/order_options(?:\\?.*)?$'
export const CHANGE_PAYMETHOD_PATTERN = '^/v400/en/docsmarket/carts/change_paymethod$'
export const route = (fixture, method, pattern) => fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)

// The order type 2 (pickup) field the stores ask: the same shape as `field` of withGuestCheckout (e2e/lib/flows.js).
export const checkoutField = (id, code, name, type, { required = false, requiredWithGuest = false } = {}) => ({
  id,
  order_type_id: 2,
  enabled: true,
  required,
  required_with_guest: requiredWithGuest,
  validation_field: { id, code, name, type, enabled: true, required: false }
})

// ── Multi-checkout ──────────────────────────────────────────────────────────────────────────────────────────────
export const MULTI_CHECKOUT_ROUTE = '/multi-checkout/synthetic-cart-group-4401'
export const GROUP_PLACE = /\/cart_groups\/synthetic-cart-group-4401\/place$/
const GROUP_PATTERN = '^/v400/en/docsmarket/cart_groups/synthetic-cart-group-4401(?:\\?.*)?$'
const PREPARE_PATTERN = '^/v400/en/docsmarket/cart_groups/synthetic-cart-group-4401/prepare(?:\\?.*)?$'

const multiCart = ({ uuid, businessId, businessName, address, productId, productName, total }) => ({
  uuid,
  business_id: businessId,
  user_id: 9201,
  status: 0,
  type: 2,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_preorder: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 100,
  subtotal: total,
  subtotal_with_discount: total,
  discount: 0,
  delivery_price_with_discount: 0,
  driver_tip: 0,
  tax: 0,
  taxes: [],
  fees: [],
  offers: [],
  metafields: [],
  wallets: [],
  comment: null,
  total,
  balance: total,
  paymethod_id: null,
  paymethod_data: {},
  products: [{
    id: productId,
    code: `E2E-MULTI-LINE-${productId}`,
    business_id: businessId,
    category_id: businessId + 10,
    name: productName,
    price: total,
    total,
    quantity: 1,
    balance: 1,
    stock: 20,
    inventoried: false,
    images: '/e2e/docs/assets/synthetic-business-header.svg',
    comment: null,
    valid: true,
    valid_menu: true,
    valid_quantity: true,
    ingredients: {},
    options: {}
  }],
  business: { id: businessId, slug: `synthetic-business-${businessId}`, name: businessName, address, vertical: 'food', tax_type: 2, configs: [] }
})

// The `multi-checkout` fixture with two carts (the stores 8401 and 8501), the methods the group offers and the fields
// of the order type 2 (pickup). `guest` makes the session a guest (guest_id) whose contact is `contact`; without it the
// session is the account of the fixture.
export const withMultiCheckout = ({ fields = [], paymethods, guest = false, contact = {} } = {}) => (fixture) => {
  const carts = [
    multiCart({ uuid: 'synthetic-multi-cart-a', businessId: 8401, businessName: 'Synthetic North Kitchen', address: '400 Synthetic North Avenue', productId: 8411, productName: 'Synthetic North Bowl', total: 12 }),
    multiCart({ uuid: 'synthetic-multi-cart-b', businessId: 8501, businessName: 'Fixture South Kitchen', address: '500 Fixture South Street', productId: 8511, productName: 'Fixture South Wrap', total: 9 })
  ]
  route(fixture, 'GET', GROUP_PATTERN).response = { error: false, result: { uuid: 'synthetic-cart-group-4401', status: 'pending', user_id: 9201, total: 21, balance: 21, carts: structuredClone(carts), wallets: [], payment_events: [] } }
  route(fixture, 'GET', PREPARE_PATTERN).response = {
    error: false,
    result: { paymethods: paymethods ?? [{ id: 1, name: 'Cash', gateway: 'cash', enabled: true, sandbox: true, data: {} }], wallets: [] }
  }
  route(fixture, 'GET', ORDER_OPTIONS_PATTERN).response.result = {
    user_id: 9201,
    type: 2,
    moment: null,
    address: { id: 9211, address: '100 Synthetic Market Street', location: { lat: 30.2672, lng: -97.7431 } },
    carts: structuredClone(carts)
  }
  route(fixture, 'GET', VALIDATION_FIELDS_PATTERN).response.result = fields
  if (guest) Object.assign(fixture.authSession.user, { guest_id: 4242, ...contact })
}

// Holds or fails the read of the order types' fields (validation_field_order_types), the way a slow or broken API
// would. Install it AFTER app.open and reload the page: the next read goes through it. `mode`: 'hold' (the answer
// waits for release()), 'fail' (the API answers an error) or 'ok' (the fixture answers). `calls` counts the reads.
export const controlFields = async (page) => {
  const control = { mode: 'ok', calls: 0, release: () => {} }
  const released = new Promise((resolve) => { control.release = () => { control.mode = 'ok'; resolve() } })
  await page.route(
    (url) => url.origin !== APP_ORIGIN && /\/validation_field_order_types(?:\?|$)/.test(url.pathname + url.search),
    async (request) => {
      if (request.request().method() !== 'GET') return request.fallback()
      control.calls++
      if (control.mode === 'hold') await released
      if (control.mode === 'fail') {
        return request.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: ['Synthetic failure of the fields.'] }) })
      }
      return request.fallback()
    }
  )
  return control
}
