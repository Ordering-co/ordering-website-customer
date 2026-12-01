// The page of an order-details spec: the app's real ThemeProvider around the real OrderDetails (the order page's three
// designs, components.order_details.base.template: `receipt`, `classic`, `live`) and its real controller of
// ordering-components, with an order that is handed to it (so it asks the API for none) and no network. Only what is
// outside the page is stood in for: the contexts it reads (session, config, utils, toast, event, order, customer,
// business, language, websocket and the API) and the app's `window.fetch`, which answers the few reads the controller
// makes (the order's messages, the loyalty plans) and RECORDS every other request, writes included, in
// `window.__requests`; nothing leaves the page.
//
// The spec drives it through `window`:
//  - `mountOrder(themeId, options)` draws the page. `options`:
//      template   the value of `components.order_details.base.template` forced on a copy of the theme's values
//      mode       `pickup` (delivery_type 2) or `delivery` (1)
//      status     the order's status (0 received, 7 preparing, 4 ready, 9 on the way, 26 driver at the door,
//                 11 delivered, 15 picked up, 16 canceled by the customer, 5 rejected, 13 scheduled)
//      guest      the session is a guest's (the page invites to create an account); `flow` is
//                 `components.account_invite.base.flow` (`signup_form` | `in_window`)
//      map        the store has a map (its static image `https://api.mapbox.com/...` is requested: the spec
//                 answers it with an image); without it the order has no map
//      driver     the order has a driver (with a position, so the live map is asked for)
//      hide       visibility keys the theme hides (`confirmation.customer.phone`, `confirmation.order.help`...)
//      language   `en` (default) or `es`, through a small dictionary of the keys the designs say
//      rtl        right to left
//      minutes    minutes to the estimated time (15 by default)
//      loading    the page is not handed the order: its real controller asks the API for it (`orders(id).get()` and the
//                 store's `businesses(id).get()`, stood in here) and the answer is held back until `window.finishLoading()`,
//                 so the loading skeleton is drawn and then the content
//  - `window.__theme` is the theme the page really reads; `window.expected()` is what the helpers say for it, as the
//    browser computes it (a probe element), so the spec compares with the theme and never with a literal.
//  - `window.__requests` is every request the page made (`{ method, url, body }`, the write ones among them),
//    `window.__opened` every `window.open` (a call, directions), `window.__events` every event emitted
//    (`go_to_page` of the help, the store).
import React, { useLayoutEffect, useMemo } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from '~ui/contexts/ThemeContext'
import { useTheme } from 'styled-components'
import { ApiContext } from '~components/contexts/ApiContext'
import { BusinessContext } from '~components/contexts/BusinessContext'
import { ConfigContext } from '~components/contexts/ConfigContext'
import { CustomerContext } from '~components/contexts/CustomerContext'
import { EventContext } from '~components/contexts/EventContext'
import { LanguageContext } from '~components/contexts/LanguageContext'
import { OrderContext } from '~components/contexts/OrderContext'
import { SessionContext } from '~components/contexts/SessionContext'
import { ToastContext } from '~components/contexts/ToastContext'
import { UtilsContext } from '~components/contexts/UtilsContext'
import { ValidationFieldsContext } from '~components/contexts/ValidationsFieldsContext'
import { WebsocketContext } from '~components/contexts/WebsocketContext'
import { THEMES } from '~ui/src/design-system/preview/themes'
import { buildAppTheme } from '~/utils/appTheme'
import { getThemeCss } from '~/utils/themeCss'
import { themeColor } from '~/utils/themeColors'
import { themeFocusRing, themeMedia } from '~/utils/themeTokens'
import { OrderDetails } from '~ui/src/components/OrderDetails'

// A page with no origin (`setContent`) has no localStorage: the page reads one key of it.
try {
  window.localStorage.getItem('x')
} catch (error) {
  const store = {}
  Object.defineProperty(window, 'localStorage', {
    value: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = String(value) }, removeItem: (key) => { delete store[key] } }
  })
}

const svg = (fill) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><rect width='160' height='160' fill='${fill}'/></svg>`)}`

window.__requests = []
window.__opened = []
window.__events = []

// the app's fetch: the reads the controller makes answer empty, anything else is recorded and answered ok
const realFetch = window.fetch?.bind(window)
window.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url
  const method = (init.method || 'GET').toUpperCase()
  if (!/^(data|blob):/.test(url)) window.__requests.push({ method, url, body: typeof init.body === 'string' ? init.body : null })
  if (/^(data|blob):/.test(url)) return realFetch(input, init)
  return new Response(JSON.stringify({ error: false, result: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
}
window.open = (url) => { window.__opened.push(String(url)); return null }

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000).toISOString().slice(0, 19).replace('T', ' ')
const minutesAhead = (minutes) => minutesAgo(-minutes)

const BUSINESS = {
  id: 1,
  name: 'Demo Kitchen',
  slug: 'demo-kitchen',
  logo: svg('#e8c27a'),
  address: '100 Example Street, Austin, TX 78701',
  phone: '5550100',
  location: { lat: 30.267, lng: -97.743 }
}
const CUSTOMER = {
  id: 7,
  name: 'Ana',
  lastname: 'Pérez',
  cellphone: '2025554567',
  email: 'ana.perez@example.test',
  address: '18 Example Street, Austin TX',
  address_notes: 'Floor 3, ring twice',
  location: { lat: 53.476, lng: -2.236 }
}
const DRIVER = { id: 4, name: 'Tom', lastname: 'Rider', photo: svg('#2f3a48'), cellphone: '5550199', location: { lat: 53.472, lng: -2.225 }, vehicle: { name: 'Toyota Prius', plate: 'MA21 KLT' } }
const PRODUCTS = [
  { id: 1, product_id: 1, name: 'Pork Yakiniku Donburi', quantity: 1, price: 13.8, total: 13.8, code: 'p1', images: svg('#c9904a'), options: [], ingredients: [] },
  { id: 2, product_id: 2, name: 'Chicken Yakitori', quantity: 2, price: 8.8, total: 17.6, code: 'p2', images: svg('#b87a3d'), options: [], ingredients: [] },
  { id: 3, product_id: 3, name: 'Assam Milk Tea', quantity: 1, price: 3.5, total: 3.5, code: 'p3', images: svg('#d9b27a'), options: [], ingredients: [] }
]

const orderOf = ({ mode, status, driver, minutes }) => ({
  id: 41207,
  uuid: 'fixture-order',
  status,
  delivery_type: mode === 'delivery' ? 1 : 2,
  created_at: minutesAgo(32),
  delivery_datetime_utc: minutesAhead(minutes),
  total: 34.9,
  subtotal: 34.9,
  service_fee: 0,
  summary: { subtotal: 34.9, tax: 0, delivery_price: mode === 'delivery' ? 2.99 : 0, total: mode === 'delivery' ? 37.89 : 34.9 },
  business_id: BUSINESS.id,
  business: BUSINESS,
  customer: CUSTOMER,
  products: PRODUCTS,
  taxes: [],
  fees: [],
  offers: [],
  payment_events: [],
  comment: 'No shichimi on the donburi, please',
  paymethod: { name: 'Stripe' },
  paymethod_data: { card: { brand: 'visa', last4: '4242' } },
  driver: driver ? DRIVER : null,
  driver_id: driver ? DRIVER.id : null,
  reporting_data: { at: { 'status:0': minutesAgo(32), 'status:7': minutesAgo(28), 'status:4': minutesAgo(9), 'status:9': minutesAgo(7), 'status:26': minutesAgo(2), 'status:11': minutesAgo(1), 'status:15': minutesAgo(1) } },
  unread_count: 0
})

const ES = {
  ORDER_VIEW_ORDER_FOR: 'Pedido de _name_',
  ORDER_VIEW_TITLE_PREPARING: 'Tu pedido se está preparando',
  ORDER_VIEW_TITLE_READY: '¡Listo para recoger!',
  ORDER_VIEW_TITLE_ON_THE_WAY: 'Tu pedido va en camino',
  ORDER_VIEW_STEP_RECEIVED: 'Recibido',
  ORDER_VIEW_STEP_PREPARING: 'Preparando',
  ORDER_VIEW_STEP_READY: 'Listo para recoger',
  ORDER_VIEW_STEP_PICKED_UP: 'Recogido',
  ORDER_VIEW_PICKUP_NAME: 'Se recoge a nombre de',
  ORDER_VIEW_CALL: 'Llamar',
  ORDER_VIEW_MESSAGE: 'Mensaje',
  HELP: 'Ayuda'
}

// What the page forces on the theme: the template, the invitation's flow, what is hidden and the direction.
const forceTheme = (theme, { template, flow, hide, rtl }) => {
  const values = JSON.parse(JSON.stringify(theme.values))
  values.components.order_details.base.template = template
  if (flow) values.components.account_invite.base.flow = flow
  hide.forEach((key) => { values.visibility[key] = false })
  return { ...theme, values, ...(rtl ? { rtl: true } : {}) }
}

// what the sign-up asks at checkout: the name and the phone, which the guest gave (so a password is all that is missing)
const validationFields = [{ loading: false, fields: { checkout: { name: { enabled: true, required: true }, cellphone: { enabled: true, required: true }, email: { enabled: true, required: true } } } }]
const toast = [{}, { showToast: () => {}, hideToast: () => {} }]
// (no connection: `socket` is empty, what subscribes to it finds methods that do nothing)
const socket = { getId: () => null, on: () => {}, off: () => {}, join: () => {}, leave: () => {}, emit: () => {} }
const business = [{ business: {} }, { setBusiness: () => {} }]
const customer = [{}, { deleteUserCustomer: () => {} }]
const orderCtx = [{ loading: false, options: { type: 1 }, carts: {} }, { reorder: async () => ({ result: { uuid: 'cart-1' } }), clearCart: async () => {}, refreshOrderOptions: () => {} }]
// the order's two reads : held back until `window.finishLoading()`; only reads exist here
let releaseOrder
const orderGate = new Promise((resolve) => { releaseOrder = resolve })
window.finishLoading = () => releaseOrder()
window.__loadingOrder = null
const ordering = {
  project: 'fixture',
  root: 'https://api.fixture.test/v400/en/fixture',
  appId: 'fixture',
  appInternalName: 'website',
  setAccessToken: () => ordering,
  orders: () => ({ get: async () => { await orderGate; return { content: { error: false, result: window.__loadingOrder } } } }),
  businesses: () => ({ select: () => ({ get: async () => ({ content: { error: false, result: BUSINESS } }) }) })
}
const api = [ordering, { setLanguage: () => {} }]
const utils = [{
  optimizeImage: (url) => url,
  parseDate: (value, { outputFormat } = {}) => (outputFormat ? String(value) : String(value).slice(0, 16)),
  parsePrice: (value) => `£ ${Number(value).toFixed(2)}`,
  parseNumber: (value) => Number(value).toFixed(2),
  parseDistance: (value) => `${value} mi`,
  timeFormat: 'HH:mm:ss',
  is12Hours: false
}]

const languageOf = (code) => [{ language: { code }, dictionary: {} }, (key, fallback) => (code === 'es' && ES[key]) || fallback || key]

const Page = ({ settings }) => {
  const theme = useTheme()
  useLayoutEffect(() => { window.__theme = theme })
  const order = useMemo(() => orderOf(settings), [settings.mode, settings.status, settings.driver, settings.minutes])
  window.__loadingOrder = order
  return (
    <main style={settings.loading ? undefined : { minHeight: '100vh' }}>
      <OrderDetails
        orderId={order.uuid}
        order={settings.loading ? undefined : order}
        handleOrderRedirect={() => window.__events.push({ name: 'orders' })}
        handleBusinessRedirect={(slug) => window.__events.push({ name: 'go_to_page', data: { page: 'business', params: { business_slug: slug } } })}
        driverLocation={settings.driver ? DRIVER.location : null}
      />
    </main>
  )
}

const Scene = ({ themeId, settings }) => {
  const base = THEMES.find((entry) => entry.id === themeId).theme
  const theme = useMemo(() => forceTheme(base, settings), [base, settings.template, settings.flow, settings.hide.join(), settings.rtl])
  const user = settings.guest
    ? { id: 7, guest_id: 'guest-1', name: CUSTOMER.name, lastname: CUSTOMER.lastname, guest_email: CUSTOMER.email, guest_cellphone: CUSTOMER.cellphone, country_phone_code: '44' }
    : { id: 7, name: CUSTOMER.name, lastname: CUSTOMER.lastname, email: CUSTOMER.email }
  const session = [{ auth: true, loading: false, user, token: 't' }, { login: async () => {} }]
  // a map: the store's Mapbox static image (https://api.mapbox.com/..., which the spec answers), the one that needs no script
  const config = [{ configs: settings.map ? { google_maps_api_key: { value: 'fixture-key' }, use_alternative_to_google_maps: { value: '1' }, map_box_token: { value: 'fixture-token' } } : {} }]
  const events = [{ emit: (name, data) => window.__events.push({ name, data }), on: () => {}, off: () => {} }]
  return (
    <ThemeProvider theme={theme}>
      <ApiContext.Provider value={api}>
        <SessionContext.Provider value={session}>
          <ConfigContext.Provider value={config}>
            <LanguageContext.Provider value={languageOf(settings.language)}>
              <UtilsContext.Provider value={utils}>
                <ToastContext.Provider value={toast}>
                  <WebsocketContext.Provider value={socket}>
                    <EventContext.Provider value={events}>
                      <OrderContext.Provider value={orderCtx}>
                        <CustomerContext.Provider value={customer}>
                          <BusinessContext.Provider value={business}>
                            <ValidationFieldsContext.Provider value={validationFields}>
                              <Page settings={settings} />
                            </ValidationFieldsContext.Provider>
                          </BusinessContext.Provider>
                        </CustomerContext.Provider>
                      </OrderContext.Provider>
                    </EventContext.Provider>
                  </WebsocketContext.Provider>
                </ToastContext.Provider>
              </UtilsContext.Provider>
            </LanguageContext.Provider>
          </ConfigContext.Provider>
        </SessionContext.Provider>
      </ApiContext.Provider>
    </ThemeProvider>
  )
}

window.mountOrder = (themeId, { template = 'receipt', mode = 'pickup', status = 7, guest = false, flow = null, map = false, driver = false, hide = [], language = 'en', rtl = false, minutes = 15, loading = false } = {}) => {
  if (rtl) document.documentElement.setAttribute('dir', 'rtl')
  const root = document.createElement('div')
  document.body.append(root)
  flushSync(() => createRoot(root).render(<Scene themeId={themeId} settings={{ template, mode, status, guest, flow, map, driver, hide, language, rtl, minutes, loading }} />))
}

// A CSS value as the browser computes it for `property` (a probe element), to compare with what the page paints.
const computed = (property, value) => {
  const probe = document.createElement('div')
  probe.style.setProperty(property, value)
  document.body.append(probe)
  const result = window.getComputedStyle(probe).getPropertyValue(property)
  probe.remove()
  return result
}

window.expected = () => {
  const theme = window.__theme
  const progress = getThemeCss(theme, 'progress')
  return {
    primarySubtle: computed('background-color', themeColor(theme, 'primary_subtle')),
    successSubtle: computed('background-color', themeColor(theme, 'success_subtle')),
    dangerSubtle: computed('background-color', themeColor(theme, 'danger_subtle')),
    surface: computed('background-color', themeColor(theme, 'surface')),
    text: computed('color', themeColor(theme, 'text')),
    segmentTrack: computed('background-color', progress.base.track),
    mapHeight: computed('height', getThemeCss(theme, 'order_details').base.map_height),
    media: Object.fromEntries(['md', 'lg', '4xl', '5xl'].map((level) => [level, computed('height', themeMedia(theme, level))])),
    focusRing: (({ width, color }) => ({ width: computed('padding-top', width), color: computed('color', color) }))(themeFocusRing(theme)),
    template: theme.values.components.order_details.base.template
  }
}

// The theme as the app builds it from nothing but a template (the schema's default when there is none)
window.defaultTemplate = () => buildAppTheme(null, null).values.components.order_details.base.template
