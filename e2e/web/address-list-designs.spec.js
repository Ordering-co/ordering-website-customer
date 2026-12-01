import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { withAddressSuggestions } from '../lib/flows.js'
import { disableMotion } from '../docs/lib/capture.js'
import { loadFixture } from '../docs/lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { resolve as resolveTheme } from '@orderingco/ordering-theme-engine'

// implementation notes (Direcciones): the full list of saved addresses in its two designs, A `classic` (the default) and B
// `map_list`, forced by the theme (`components.address_list.base.template`), at 390 and 1440 (the projects of
// playwright.web.config.js) and in three themes.
//
// Safety. Nothing here writes for real. The whole address API is a small simulated backend (`Book`, below) that answers
// in front of the docs network guard: every read and every write of the addresses is answered here, any other write is
// aborted and fails the test, Google Maps is a stand-in script served from this file (maps.googleapis.com is never
// reached), Mapbox answers the fixture's suggestions, and any host that is not the dev server or a fixture host is
// aborted. Each test that writes ends by checking the log of the writes it intercepted.
const API = 'https://api.docs.invalid'
const USER = 9301
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const GOOGLE_KEY = 'docs-fixture-google-key'

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Three stores, as the API serves a saved theme (resolved by the engine): the defaults, a dark square grill and a light
// café with pill shapes (the colors and shapes of src/ui/src/design-system/preview/themes.js).
const SCHEMA = JSON.parse(readFileSync(new URL('../../product.schema.json', import.meta.url), 'utf8'))
const FIELD_BORDER = { width: '{border.thin}', color: '{color.border_strong}', style: 'solid' }
const THEMES = {
  defaults: {},
  grill: {
    tokens: {
      font: { heading: 'archivo', body: 'inter' },
      color: {
        background: '#1B1513',
        surface: '#261E1B',
        surface_alt: '#322824',
        text: '#F4ECE6',
        text_muted: '#BFAFA6',
        text_disabled: '#7A6C65',
        border: '#3E332E',
        border_strong: '#8F7F77',
        primary: '#F0B429',
        on_primary: '#1B1513',
        secondary: '#C7372F',
        on_secondary: '#FFFFFF',
        overlay: 'rgba(0,0,0,0.65)',
        on_overlay: '#FFFFFF',
        inverse_surface: '#F4ECE6',
        on_inverse: '#1B1513',
        success: '#3FB56B',
        on_success: '#0E1A12',
        warning: '#F59E0B',
        on_warning: '#1B1513',
        danger: '#E5484D',
        on_danger: '#1B1513',
        info: '#4C9AFF',
        on_info: '#0B1420',
        disabled: '#4A3F3A',
        rating: '#F0B429',
        favorite: '#FF5C6C'
      },
      border_style: { radius: 'none', width: 'thin', style: 'solid' },
      focus_ring: { width: 'thick', offset: 'xxs', color: 'primary' }
    },
    components: {
      button: { base: { radius: 0, icon_gap: 10 }, sizes: { md: { height: 46, padding_x: 22, icon_size: 20 } } },
      modal: { base: { radius: 0 } },
      input: { base: { radius: 0, border: FIELD_BORDER } }
    }
  },
  cafe: {
    tokens: {
      font: { heading: 'playfair_display', body: 'lato' },
      color: {
        background: '#F3F6F4',
        surface: '#FFFFFF',
        surface_alt: '#E7EEEA',
        text: '#18241F',
        text_muted: '#4F5F58',
        text_disabled: '#9AA8A1',
        border: '#D3DDD8',
        border_strong: '#6F827A',
        primary: '#1F5C4A',
        on_primary: '#FFFFFF',
        secondary: '#F2D27A',
        on_secondary: '#2A2208',
        overlay: 'rgba(24,36,31,0.5)',
        on_overlay: '#FFFFFF',
        inverse_surface: '#18241F',
        on_inverse: '#F3F6F4',
        success: '#1E7A46',
        on_success: '#FFFFFF',
        warning: '#F2B630',
        on_warning: '#1E1600',
        danger: '#B3261E',
        on_danger: '#FFFFFF',
        info: '#2B5FA8',
        on_info: '#FFFFFF',
        disabled: '#C9D3CE',
        rating: '#D99A00',
        favorite: '#C8364B'
      },
      border_style: { radius: 'full', width: 'thin', style: 'solid' },
      focus_ring: { width: 'thick', offset: 'xs', color: 'primary' }
    },
    components: {
      button: { base: { radius: 9999, icon_gap: 6 }, sizes: { md: { height: 52, padding_x: 28, icon_size: 22 } } },
      modal: { base: { radius: 24 } },
      input: { base: { radius: 9999, border: FIELD_BORDER } }
    }
  }
}

// The theme the store saved: `template` (none = the store never chose: the default) and `layout` (where the addresses open).
const themeEnvelope = (themeId, { template, layout = 'popover' } = {}) => {
  const input = structuredClone(THEMES[themeId])
  input.components ||= {}
  input.components.address_list = { base: { layout, ...(template ? { template } : {}) } }
  const values = resolveTheme(SCHEMA, input)
  // a store that never chose a design has no key: the engine would write the schema's default
  if (!template) delete values.components.address_list.base.template
  return { version: 2, values }
}

// ── the addresses ───────────────────────────────────────────────────────────────────────────────────────────────────
const STREETS = [
  ['home', '100 Synthetic Market Street', 'Test City, TX 78701'],
  ['office', '200 Synthetic Office Avenue', 'Test City, TX 78702'],
  ['other', '300 Fixture Grove Lane', 'Test City, TX 78703'],
  ['other', '400 Sample Harbor Road', 'Test City, TX 78704'],
  ['other', '500 Docs Meadow Court', 'Test City, TX 78705'],
  ['other', '600 Mock Orchard Way', 'Test City, TX 78706'],
  ['other', '700 Stand-in Canal Street', 'Test City, TX 78707'],
  ['other', '800 Specimen Ridge Drive', 'Test City, TX 78708'],
  ['other', '900 Placeholder Pier', 'Test City, TX 78709'],
  ['other', '1000 Fixture Summit Trail', 'Test City, TX 78710']
]
const makeAddress = (index, { isDefault = index === 0, notes } = {}) => {
  const [tag, street, rest] = STREETS[index]
  return {
    id: 9401 + index,
    user_id: USER,
    address: `${street}, ${rest}`,
    address_notes: notes ?? (index === 0 ? 'Synthetic front entrance' : ''),
    internal_number: '',
    zipcode: rest.slice(-5),
    location: { lat: 30.2672 + index * 0.004, lng: -97.7431 - index * 0.004 },
    country: 'United States',
    country_code: 'US',
    city: 'Test City',
    state: 'Texas',
    tag,
    default: isDefault,
    map_data: { library: 'synthetic', place_id: `docs-address-${index}` }
  }
}
const addresses = (count) => Array.from({ length: count }, (_, index) => makeAddress(index))

// The simulated API of the addresses. `writes` is every write the page made (method, path, body).
class Book {
  constructor (list) {
    this.list = structuredClone(list)
    this.nextId = 9501
    this.writes = []
    this.unmocked = []
  }

  get current () { return this.list.find((address) => address.default) ?? null }

  get orderOptions () {
    const current = this.current
    return { user_id: USER, type: 1, address_id: current?.id ?? null, address: current ?? {}, carts: [] }
  }
}

const reply = (route, result) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result }) })
const parseBody = (request) => {
  const raw = request.postData()
  if (!raw) return {}
  let body
  try { body = JSON.parse(raw) } catch { return {} }
  // the SDK sends objects (location, map_data) as JSON text
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, ['location', 'map_data'].includes(key) && typeof value === 'string' ? JSON.parse(value) : value]))
}

// ── Google Maps, a stand-in ─────────────────────────────────────────────────────────────────────────────────────────
// What `https://maps.googleapis.com/maps/api/js` would serve: a Map, its Markers and their listeners, and the legacy
// Places Autocomplete (the page picks the legacy one when the new Places API is missing). The page's pins are the
// stand-in's markers, so a test presses a pin with `window.__GM__.pin(id)`. Chosen place: `window.__GM__.choose(place)`.
const GOOGLE_STAND_IN = `
(() => {
  const gm = { markers: [], maps: [], autocompletes: [], pinned: null }
  window.__GM__ = gm
  // an object whose other methods do nothing (the form's own map uses more of the SDK than the pins do)
  const loose = (target) => new Proxy(target, { get: (object, key) => (key in object ? object[key] : typeof key === 'string' && key !== 'then' ? () => undefined : undefined) })
  class Loose { constructor () { return loose(this) } }
  class Marker {
    constructor (options) { this.options = options; this.icon = options.icon; this.title = options.title; this.listeners = {}; this.removed = false; gm.markers.push(this); return loose(this) }
    addListener (event, fn) { this.listeners[event] = fn }
    setIcon (icon) { this.icon = icon }
    setZIndex (z) { this.z = z }
    setMap (map) { if (!map) this.removed = true }
    setPosition (position) { this.position = position }
    setTitle (title) { this.title = title }
  }
  class MapStandIn {
    constructor (el, options) { this.el = el; this.options = options; gm.maps.push(this); return loose(this) }
    fitBounds () {}
    setCenter () {}
    panTo (position) { gm.panned = position }
  }
  class LatLngBounds extends Loose {}
  class LatLng { constructor (lat, lng) { this.latitude = lat; this.longitude = lng } lat () { return this.latitude } lng () { return this.longitude } }
  class Autocomplete {
    constructor (input, options) { this.input = input; this.options = options; this.listeners = {}; gm.autocompletes.push(this) }
    addListener (event, fn) { this.listeners[event] = fn }
    getPlace () { return gm.place }
  }
  class Geocoder { geocode () { return Promise.resolve({ results: [] }) } }
  window.google = { maps: { Map: MapStandIn, Marker, LatLngBounds, LatLng, Size: Loose, InfoWindow: Loose, Circle: Loose, Polygon: Loose, MapTypeControlStyle: { HORIZONTAL_BAR: 1, DROPDOWN_MENU: 2 }, ControlPosition: { TOP_RIGHT: 1, TOP_LEFT: 2 }, geometry: { spherical: { computeDistanceBetween: () => 0 } }, Autocomplete, Geocoder, SymbolPath: { CIRCLE: 'circle' }, event: loose({ clearInstanceListeners () {} }), places: { Autocomplete } } }
  // the list's pins are the circles; the form's own map draws its marker too
  gm.pins = () => gm.markers.filter((marker) => !marker.removed && marker.options.icon)
  gm.pin = (title, event = 'click') => gm.pins().find((marker) => marker.title === title)?.listeners[event]?.()
  gm.choose = (place) => {
    gm.place = {
      formatted_address: place.address,
      name: place.name,
      place_id: place.placeId,
      types: ['street_address'],
      utc_offset_minutes: -360,
      geometry: { location: { lat: () => place.lat, lng: () => place.lng } },
      address_components: place.components
    }
    // Google's widget writes the chosen place into the field it is attached to
    const widget = gm.autocompletes.at(-1)
    if (widget) widget.input.value = place.address
    widget?.listeners.place_changed?.()
  }
  setTimeout(() => window.googleAsyncInit && window.googleAsyncInit(), 0)
})()
`
const GOOGLE_PLACE = {
  address: '42 Synthetic Plaza Road, Test City, TX 78750, USA',
  name: '42 Synthetic Plaza Road',
  placeId: 'docs-google-place-42',
  lat: 30.3,
  lng: -97.8,
  components: [
    { long_name: '42', short_name: '42', types: ['street_number'] },
    { long_name: 'Synthetic Plaza Road', short_name: 'Synthetic Plaza Rd', types: ['route'] },
    { long_name: 'Test City', short_name: 'Test City', types: ['locality', 'political'] },
    { long_name: 'Texas', short_name: 'TX', types: ['administrative_area_level_1', 'political'] },
    { long_name: 'United States', short_name: 'US', types: ['country', 'political'] },
    { long_name: '78750', short_name: '78750', types: ['postal_code'] }
  ]
}

// ── the page and its network ────────────────────────────────────────────────────────────────────────────────────────
const KNOWN_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.onesignal.com', 'www.google-analytics.com', 'purecatamphetamine.github.io', 'api.mapbox.com', 'google-redirect.plugins.orderingplus.com', new URL(APP_ORIGIN).host])

const arabicDictionary = () => {
  const all = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  return Object.fromEntries(Object.entries(all).filter(([, texts]) => texts.ar).map(([key, texts]) => [key, texts.ar]))
}

// Opens `route` over the docs `addresses` fixture. `book`: the addresses of the account. `google`: the site has a Google
// Maps key (the pins and Google's own autocomplete) instead of Mapbox only. `rtl`: Arabic.
const open = async ({ app, page }, route, { book, theme, themeId = 'defaults', template, layout = 'popover', google = false, rtl = false, geo } = {}) => {
  const net = { aborted: [], googleRequests: [], book, user: null }
  const fixture = await loadFixture('addresses')
  await withAddressSuggestions(fixture)
  // `app.open` installs the docs guard and then navigates; the simulated API must sit in front of the guard before the
  // first request, so that navigation is held back here and made below, once it is installed
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('addresses', route, {
      authenticated: true,
      mutate: (loaded) => {
        loaded.routes.unshift(REVERSE_GEOCODING, ...fixture.routes.filter(({ pattern }) => pattern.includes('/searchbox/v1/')))
        // the profile's saved places show when the session's user carries its addresses (the API's user does)
        loaded.authSession.user.addresses = structuredClone(book.list)
        net.user = loaded.authSession.user
        loaded.firstLoad.theme = theme ?? themeEnvelope(themeId, { template, layout })
        if (google) {
          loaded.firstLoad.configs.use_alternative_to_google_maps = { key: 'use_alternative_to_google_maps', value: '0' }
          loaded.firstLoad.configs.google_maps_api_key = { key: 'google_maps_api_key', value: GOOGLE_KEY }
        }
      },
      clock: false
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))
  if (geo) await simulateDevice(page, geo)

  await page.route('**/*', async (pageRoute) => {
    const request = pageRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    if (/(^|\.)googleapis\.com$|(^|\.)gstatic\.com$/.test(url.hostname) && !/^fonts\./.test(url.hostname)) {
      net.googleRequests.push(`${method} ${url.host}${url.pathname}`)
      if (google && url.host === 'maps.googleapis.com' && url.pathname === '/maps/api/js') {
        return pageRoute.fulfill({ status: 200, contentType: 'text/javascript', body: GOOGLE_STAND_IN })
      }
      return pageRoute.abort('blockedbyclient')
    }
    if (url.origin !== API) {
      // a blob: URL is the page's own memory (WebKit lists it as a request), never a host
      if (url.protocol !== 'blob:' && !KNOWN_HOSTS.has(url.host)) {
        net.aborted.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && url.origin !== APP_ORIGIN) {
        book.unmocked.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      return pageRoute.fallback()
    }
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && method === 'GET' && /\/languages$/.test(path)) return reply(pageRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && method === 'GET' && /\/translations$/.test(path)) return reply(pageRoute, arabicDictionary())
    if (method === 'GET' && new RegExp(`^/users/${USER}$`).test(path)) return reply(pageRoute, { ...net.user, addresses: structuredClone(book.list) })
    const own = path.match(new RegExp(`^/users/${USER}/addresses(?:/(\\d+))?$`))
    if (own) {
      const id = own[1] && Number(own[1])
      const index = id ? book.list.findIndex((address) => address.id === id) : -1
      if (method === 'GET' && !id) return reply(pageRoute, structuredClone(book.list))
      if (method === 'GET') return reply(pageRoute, structuredClone(book.list[index]))
      const body = parseBody(request)
      book.writes.push({ method, path, body })
      if (method === 'POST' && !id) {
        const created = { id: book.nextId++, user_id: USER, ...body, default: book.list.length === 0 ? true : !!body.default }
        if (created.default) book.list.forEach((address) => { address.default = false })
        book.list.push(created)
        return reply(pageRoute, structuredClone(created))
      }
      if (book.refuseNext && ['POST', 'PUT'].includes(method)) {
        const message = book.refuseNext
        book.refuseNext = null
        return pageRoute.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: [message] }) })
      }
      if (method === 'PUT' && index >= 0) {
        if (body.default) book.list.forEach((address) => { address.default = false })
        Object.assign(book.list[index], body)
        return reply(pageRoute, structuredClone(book.list[index]))
      }
      if (method === 'DELETE' && index >= 0) {
        const [gone] = book.list.splice(index, 1)
        return reply(pageRoute, gone)
      }
      book.unmocked.push(`${method} ${path}`)
      return pageRoute.abort('blockedbyclient')
    }
    if (/^\/order_options(?:\?.*)?$/.test(path) || path === '/order_options') {
      if (method === 'GET') return reply(pageRoute, book.orderOptions)
      book.writes.push({ method, path, body: parseBody(request) })
      if (['PUT', 'POST'].includes(method)) {
        const body = parseBody(request)
        const chosen = book.list.find((address) => address.id === Number(body.address_id))
        if (chosen) { book.list.forEach((address) => { address.default = address.id === chosen.id }) }
        return reply(pageRoute, book.orderOptions)
      }
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      book.unmocked.push(`${method} ${path}`)
      return pageRoute.abort('blockedbyclient')
    }
    return pageRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// The browser's geolocation and permission, simulated (as address-location.spec.js): 'granted' | 'prompt' | 'denied'.
// A device that is not denied answers when pressed; a denied one fails with code 1.
const simulateDevice = (page, permission) => page.addInitScript(({ permission, coords }) => {
  window.__GEO_CALLS__ = 0
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: {
      getCurrentPosition: (ok, fail) => {
        window.__GEO_CALLS__++
        setTimeout(() => permission === 'denied' ? fail({ code: 1 }) : ok({ coords: { latitude: coords.lat, longitude: coords.lng, accuracy: 5 } }), 30)
      },
      watchPosition: () => 0,
      clearWatch: () => {}
    }
  })
  const status = { state: permission, onchange: null }
  Object.defineProperty(navigator, 'permissions', { configurable: true, value: { query: async () => status } })
}, { permission, coords: { lat: 30.5, lng: -97.5 } })
const DEVICE_ADDRESS = '7 Device Lane, Gps City, Gps State 12345, United States'
// Mapbox's reverse geocoding of the device's position
const REVERSE_GEOCODING = {
  method: 'GET',
  pattern: '^/search/geocode/v6/reverse(?:\\?.*)?$',
  response: {
    features: [{
      properties: {
        mapbox_id: 'synthetic-device-7',
        full_address: DEVICE_ADDRESS,
        context: {
          country: { name: 'United States', country_code: 'US' },
          region: { name: 'Gps State', region_code: 'GS' },
          place: { name: 'Gps City' },
          postcode: { name: '12345' },
          street: { name: 'Device Lane' },
          address: { address_number: '7' }
        }
      }
    }]
  }
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const DESIGNS = [
  { key: 'classic', label: 'A classic' },
  { key: 'map_list', label: 'B map_list' }
]
const THEME_IDS = Object.keys(THEMES)
const hexToRgb = (hex) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`
const primaryOf = (themeId) => hexToRgb(themeEnvelope(themeId).values.tokens.color.primary)

const rowsOf = (page) => page.locator("[data-doc-control='address-item']")
const rowOf = (page, street) => rowsOf(page).filter({ hasText: street })
const listOf = (page) => page.locator("[data-doc-section='address-list']")
const addButton = (page) => page.locator("[data-doc-control='address-add']")
const formOf = (page) => page.locator("[data-doc-section='address-form']")
const searchOf = (form) => form.locator("[data-doc-control='address-search'] input")

const HOME = '100 Synthetic Market Street'
const OFFICE = '200 Synthetic Office Avenue'
const SUGGESTION = '100 Synthetic Market Street, Test City, TX 78701'

// The same gestures in each design (A's buttons in words in the row and its windows; B's menu, in-row confirmation and
// column)
const DRIVER = {
  classic: {
    confirmation: (page) => page.locator("[data-doc-section='address-delete-confirmation']"),
    formBox: (page) => page.locator("[data-doc-section='address-form-window']"),
    async edit (page, street) { await rowOf(page, street).locator("[data-doc-control='address-edit']").click() },
    async del (page, street) { await rowOf(page, street).locator("[data-doc-control='address-delete']").click() },
    async use (page, street) { await rowOf(page, street).locator("[data-doc-control='address-use']").click() },
    isActive: async (page, street) => (await rowOf(page, street).locator("[data-doc-control='address-use']").getAttribute('aria-checked')) === 'true'
  },
  map_list: {
    confirmation: (page) => page.locator("[data-doc-section='address-delete-confirmation']"),
    formBox: (page) => page.locator("[data-doc-section='address-form-column']"),
    async menu (page, street, item) {
      await rowOf(page, street).locator("[data-doc-control='address-more']").click()
      await page.locator(`[data-doc-section='address-menu'] [data-doc-control='${item}']`).click()
    },
    edit (page, street) { return this.menu(page, street, 'address-edit') },
    del (page, street) { return this.menu(page, street, 'address-delete') },
    use (page, street) { return this.menu(page, street, 'address-use') },
    isActive: async (page, street) => (await rowOf(page, street).getAttribute('data-doc-default')) === 'true'
  }
}

// Waits for the list of the page, loaded. `count`: how many rows it must show (the first-address form for 0).
const ready = async (page, design, { count } = {}) => {
  await expect(listOf(page)).toBeVisible({ timeout: 12_000 })
  await expect(listOf(page)).not.toHaveAttribute('data-doc-state', 'loading', { timeout: 12_000 })
  if (count === 0) await expect(formOf(page)).toBeVisible({ timeout: 15_000 })
  else await expect(page.locator(`[data-doc-template='${design}']`)).toBeVisible({ timeout: 15_000 })
  if (count) await expect(rowsOf(page)).toHaveCount(count)
}

const expectOnlySimulatedWrites = (app, net, expected) => {
  expect(net.book.unmocked, 'a write the spec does not simulate').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write with no mock').toEqual([])
  expect(net.aborted, 'a request to a host that is not the dev server or a fixture').toEqual([])
  if (expected) expect(net.book.writes.map(({ method, path }) => `${method} ${path.replace(`/users/${USER}`, '')}`), 'the writes the page made').toEqual(expected)
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
const horizontalScroll = (page) => page.evaluate(() => {
  // the page's own overflow; the app header is another zone (in RTL on a phone its `#left-side` ends 2 px outside, a known bug of the header)
  const header = document.querySelector('[data-app-header]')
  if (header) header.style.display = 'none'
  const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
  if (header) header.style.display = ''
  return { scroll, width: document.documentElement.clientWidth }
})
const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, width } = await horizontalScroll(page)
  expect(scroll, `${where}: the page scrolls horizontally`).toBeLessThanOrEqual(width)
}

// Controls under 44x44 once their touch area (a ::before / ::after that extends the control) is counted; the floor is
// for a coarse pointer (the phone, project w390), with a mouse nothing is measured.
const smallTargets = (page, rootSelector) => page.evaluate((selector) => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const root of document.querySelectorAll(selector)) {
    for (const el of root.querySelectorAll('button, a[href], input, select, textarea, [role=radio], [role=checkbox], [role=button], [role=menuitem]')) {
      if (el.getAttribute('aria-hidden') === 'true' || el.type === 'hidden' || !visible(el)) continue
      const r = el.getBoundingClientRect()
      let w = r.width
      let h = r.height
      for (const pseudo of ['::before', '::after']) {
        const st = getComputedStyle(el, pseudo)
        if (st.content === 'none' || st.content === 'normal') continue
        w = Math.max(w, parseFloat(st.width) || 0)
        h = Math.max(h, parseFloat(st.height) || 0)
      }
      if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
    }
  }
  return out
}, rootSelector)

// A control whose text does not fit it (clipped, or spilling out of its box)
const clippedControls = (page, rootSelector) => page.evaluate((selector) => {
  const out = []
  for (const root of document.querySelectorAll(selector)) {
    for (const el of root.querySelectorAll('button, a[href], [role=radio]')) {
      const r = el.getBoundingClientRect()
      // (a control with no words, like the circle, only has its touch area past its box)
      if (r.width === 0 || r.height === 0 || !el.textContent.trim()) continue
      if (el.scrollWidth > el.clientWidth + 1) out.push(`${(el.getAttribute('data-doc-control') || el.textContent).trim().slice(0, 40)}: ${el.scrollWidth} > ${el.clientWidth}`)
    }
  }
  return out
}, rootSelector)

// every box of `inner` is inside `outer` (a row's buttons inside its card)
const insideOf = async (outer, inner, what) => {
  const o = await outer.boundingBox()
  expect(o, `${what}: container on screen`).not.toBeNull()
  for (const box of await inner.evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }))) {
    expect(box.x, `${what}: starts inside`).toBeGreaterThanOrEqual(o.x - 1)
    expect(box.x + box.w, `${what}: ends inside`).toBeLessThanOrEqual(o.x + o.width + 1)
  }
}

// ── 1. what each design draws, in each route and theme ─────────────────────────────────────────────────────────────
const ROUTES = [
  { name: 'page, address list popover', path: '/profile/addresses', layout: 'popover', tabs: false },
  { name: 'page, address list new_page', path: '/profile/addresses', layout: 'new_page', tabs: true },
  { name: 'saved places view', path: '/profile?view=savedPlaces', layout: 'popover', tabs: true }
]

test.describe('routes × designs × themes', () => {
  for (const route of ROUTES) {
    for (const design of DESIGNS) {
      for (const themeId of THEME_IDS) {
        test(`${route.name} · ${design.label} · ${themeId}`, async ({ app, page }, testInfo) => {
          const book = new Book(addresses(3))
          const net = await open({ app, page }, route.path, { book, themeId, template: design.key, layout: route.layout, google: design.key === 'map_list' })
          await ready(page, design.key, { count: 3 })
          // the design the theme chose, and the theme's own colors on its primary button
          await expect(page.locator('[data-doc-template]')).toHaveAttribute('data-doc-template', design.key)
          expect(await addButton(page).evaluate((el) => getComputedStyle(el).backgroundColor), `${themeId}: the add button wears the theme's primary`).toBe(primaryOf(themeId))
          // the account's tabs: «My addresses» is a tab of its own only when the addresses open on a page of their own; the
          // saved places view has its tab current
          const tabs = page.locator("[aria-label='Your account']:visible")
          if (route.path === '/profile/addresses') {
            await expect(tabs.locator("a[href='/profile/addresses']")).toHaveCount(route.tabs ? 1 : 0)
            if (route.tabs) await expect(tabs.locator("a[aria-current='page']")).toHaveText('My addresses')
          } else {
            await expect(tabs.locator("a[aria-current='page']")).toHaveText('Saved places')
          }
          // the address reads from the start of its line, in both designs (a button centers its text unless told otherwise)
          const aligns = await rowsOf(page).locator('[dir=auto]').evaluateAll((els) => [...new Set(els.map((el) => getComputedStyle(el).textAlign))])
          expect(aligns, 'the text of the addresses is aligned to the start').toEqual(expect.arrayContaining([expect.stringMatching(/^(start|left)$/)]))
          expect(aligns.filter((align) => !/^(start|left)$/.test(align)), 'no address line is centered').toEqual([])
          // exactly one design is drawn, and one h1
          await expect(page.locator('[data-doc-template]')).toHaveCount(1)
          await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
          await app.check(`${route.name} · ${design.key} · ${themeId}`, { header: false, streetOffWithMouse: true })
          await expectNoHorizontalScroll(page, `${route.name} · ${design.key} · ${themeId}`)
          expect(await smallTargets(page, "[data-doc-section='address-list']"), 'controls under 44x44').toEqual([])
          expect(await clippedControls(page, "[data-doc-section='address-list']"), 'controls that clip their text').toEqual([])
          // B: the map beside the list (a pin for each address) with a key; A never loads Google Maps
          if (design.key === 'map_list') {
            // a pill theme's radius must not turn the panel into a stadium that clips its title, its button and its rows
            const panel = await page.locator("[data-doc-template='map_list'] > section").first().evaluate((el) => {
              const r = el.getBoundingClientRect()
              const inside = (child) => { const c = child.getBoundingClientRect(); return c.left >= r.left - 1 && c.right <= r.right + 1 && c.top >= r.top - 1 && c.bottom <= r.bottom + 1 }
              return { radius: parseFloat(getComputedStyle(el).borderTopLeftRadius), head: inside(el.querySelector('h2')), add: inside(el.querySelector("[data-doc-control='address-add']")), headText: el.querySelector('h2').scrollWidth <= el.querySelector('h2').clientWidth + 1 }
            })
            expect(panel.radius, `${themeId}: the panel's corner stays a corner`).toBeLessThanOrEqual(64)
            expect(panel, `${themeId}: the panel's head is inside it`).toMatchObject({ head: true, add: true, headText: true })
            await expect(page.locator("[data-doc-control='address-map']")).toBeVisible()
            await expect.poll(() => page.evaluate(() => window.__GM__?.pins().length)).toBe(3)
          } else {
            expect(net.googleRequests, 'A does not load Google Maps').toEqual([])
          }
          await shot(page, `${route.path.includes('saved') ? 'saved' : route.layout}-${design.key}-${themeId}-${testInfo.project.name}`)
          expectOnlySimulatedWrites(app, net, [])
        })
      }
    }
  }
})

// ── 2. the cases, in each design ───────────────────────────────────────────────────────────────────────────────────
const pickSuggestion = async (form) => {
  await searchOf(form).fill(HOME)
  await form.getByText(SUGGESTION).click()
}
const save = (form) => form.locator("[data-doc-control='address-save']")
// Save pressed the way a person does once the page is scrolled to it (see the phone test below for the first tap at rest)
const tapSave = async (form) => {
  await save(form).evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await save(form).click()
}

for (const design of DESIGNS) {
  const D = DRIVER[design.key]

  test.describe(`${design.label}`, () => {
    test('0 addresses: the form straight, no list and no way back ; the first one is saved and is the one in use', async ({ app, page }) => {
      const book = new Book([])
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 0 })
      await expect(page.getByRole('heading', { name: 'Where should we deliver your order?' })).toBeVisible()
      await expect(rowsOf(page)).toHaveCount(0)
      await expect(addButton(page)).toHaveCount(0)
      await expect(page.locator("[data-doc-control='address-form-back']")).toHaveCount(0)
      const form = formOf(page)
      await pickSuggestion(form)
      await expect(save(form)).toBeEnabled()
      await app.check(`${design.key} · first address`, { header: false, streetOffWithMouse: true })
      await tapSave(form)
      await expect(rowsOf(page)).toHaveCount(1)
      await expect(rowOf(page, HOME)).toContainText('Used for ordering')
      expect(book.writes[0]).toMatchObject({ method: 'POST', path: `/users/${USER}/addresses`, body: { address: SUGGESTION, location: { lat: 30.2672, lng: -97.7431 } } })
      expect(book.list, 'the API now keeps the address as the default').toHaveLength(1)
      expect(book.list[0].default).toBe(true)
      // the first address is also the order's (the app points the order at it)
      expectOnlySimulatedWrites(app, net, ['POST /addresses', 'PUT /order_options'])
    })

    test('1 address: its count; the only one is the one in use, so deleting it asks to add another first and writes nothing', async ({ app, page }) => {
      // NOTE (implementation notes, 29dcd28d): the encargo said the only address could be deleted with a warning; the product now
      // never deletes the one in use, and for the only one asks to add another first. This test states what ships.
      const book = new Book(addresses(1))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 1 })
      await expect(listOf(page).getByText('1 saved address', { exact: true })).toBeVisible()
      await D.del(page, HOME)
      const confirmation = D.confirmation(page)
      await expect(confirmation).toBeVisible()
      await expect(confirmation).toContainText(HOME)
      await expect(confirmation).toContainText('Add another one before deleting it')
      await expect(confirmation.locator("[data-doc-control='address-delete-confirm']")).toHaveCount(0)
      await expect(confirmation.locator("[data-doc-control='address-choose-other']")).toHaveCount(0)
      await app.check(`${design.key} · delete the only one`, { header: false })
      await shot(page, `delete-only-${design.key}-${test.info().project.name}`)
      // the way forward is to add the other address
      await confirmation.locator("[data-doc-control='address-add-first']").click()
      await expect(confirmation).toBeHidden()
      await expect(formOf(page)).toBeVisible()
      expect(book.list).toHaveLength(1)
      expectOnlySimulatedWrites(app, net, [])
    })

    test('many addresses (10): ' + (design.key === 'classic' ? 'the search finds one, says when none matches and clears' : 'no search, the list scrolls inside its column'), async ({ app, page }) => {
      const book = new Book(addresses(10))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 10 })
      await expect(listOf(page).getByText('10 saved addresses', { exact: true })).toBeVisible()
      const search = page.getByRole('searchbox', { name: 'Search your addresses' })
      if (design.key === 'classic') {
        await expect(search).toBeVisible()
        await search.fill('harbor')
        await expect(rowsOf(page)).toHaveCount(1)
        await expect(rowsOf(page).first()).toContainText('400 Sample Harbor Road')
        await search.fill('zzzz')
        await expect(rowsOf(page)).toHaveCount(0)
        await expect(page.getByText('No address matches “zzzz”.')).toBeVisible()
        await page.getByRole('button', { name: 'Clear search' }).click()
        await expect(rowsOf(page)).toHaveCount(10)
        // one tab stop for the group of circles, the arrows move between them without choosing
        const radios = page.locator("[data-doc-control='address-use']")
        await radios.first().focus()
        await page.keyboard.press('ArrowDown')
        await expect(radios.nth(1)).toBeFocused()
        await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'false')
      } else {
        await expect(search).toHaveCount(0)
        const last = rowOf(page, '1000 Fixture Summit Trail')
        await last.scrollIntoViewIfNeeded()
        await expect(last).toBeVisible()
      }
      // (the search over the list is a search, not an address field: the browser must not autofill it)
      if (design.key === 'classic') await expect(search).toHaveAttribute('autocomplete', 'off')
      await app.check(`${design.key} · many`, { header: false, autocomplete: false })
      await expectNoHorizontalScroll(page, `${design.key} · many`)
      expectOnlySimulatedWrites(app, net, [])
    })

    test('add: a window (A) / the column in two steps (B), a suggestion, and it is saved', async ({ app, page }) => {
      const book = new Book(addresses(2))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 2 })
      await addButton(page).click()
      const form = formOf(page)
      await expect(form).toBeVisible()
      await expect(D.formBox(page)).toBeVisible()
      if (design.key === 'map_list') {
        // step one: only the address; the list is out of the way and the way back is named
        await expect(rowsOf(page)).toHaveCount(0)
        await expect(page.locator("[data-doc-control='address-step-hint']")).toBeVisible()
        await expect(save(form)).toHaveCount(0)
        await expect(form.getByPlaceholder('City')).toHaveCount(0)
      } else {
        await expect(page.getByRole('dialog')).toBeVisible()
      }
      await pickSuggestion(form)
      await expect(form.getByPlaceholder('City')).toHaveValue('Test City')
      await expect(save(form)).toBeEnabled()
      await app.check(`${design.key} · add, chosen`, { header: false, streetOffWithMouse: true })
      await shot(page, `add-${design.key}-${test.info().project.name}`)
      await tapSave(form)
      await expect(form).toBeHidden()
      await expect(rowsOf(page)).toHaveCount(3)
      expect(book.writes[0]).toMatchObject({ method: 'POST', path: `/users/${USER}/addresses`, body: { address: SUGGESTION, zipcode: '78701', city: 'Test City' } })
      // an address that is added is the one the order uses from then on (as the form always did)
      expect(book.list.filter((address) => address.default)).toHaveLength(1)
      await expect(page.locator("[data-doc-control='address-item'][data-doc-default='true']")).toHaveCount(1)
      expectOnlySimulatedWrites(app, net, ['POST /addresses', 'PUT /order_options'])
    })

    test('add, then leave without saving: nothing is written and the list is back', async ({ app, page }) => {
      const book = new Book(addresses(2))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 2 })
      await addButton(page).click()
      await expect(formOf(page)).toBeVisible()
      if (design.key === 'map_list') {
        await page.locator("[data-doc-control='address-form-back']").click()
      } else {
        await page.keyboard.press('Escape')
      }
      await expect(formOf(page)).toBeHidden()
      await expect(rowsOf(page)).toHaveCount(2)
      // the focus is back on what opened it
      await expect(addButton(page)).toBeFocused()
      expectOnlySimulatedWrites(app, net, [])
    })

    test('edit: the address in its form, and the change is a PUT of that address', async ({ app, page }) => {
      const book = new Book(addresses(2))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 2 })
      await D.edit(page, OFFICE)
      const form = formOf(page)
      await expect(form).toBeVisible()
      await expect(form).toHaveAttribute('data-doc-mode', 'edit')
      // an edit goes straight to the details (B's two steps are for a new address)
      await expect(page.locator("[data-doc-control='address-step-hint']")).toHaveCount(0)
      await expect(form.locator('input[name=address]')).toHaveValue(new RegExp(OFFICE))
      await form.locator('textarea[name=address_notes]').fill('Gate code 1234')
      await expect(save(form)).toHaveText('Update')
      await app.check(`${design.key} · edit`, { header: false, streetOffWithMouse: true })
      await tapSave(form)
      await expect(form).toBeHidden()
      expect(book.writes).toHaveLength(1)
      expect(book.writes[0]).toMatchObject({ method: 'PUT', path: `/users/${USER}/addresses/9402`, body: { address_notes: 'Gate code 1234' } })
      await expect(rowsOf(page)).toHaveCount(2)
      expectOnlySimulatedWrites(app, net, ['PUT /addresses/9402'])
    })

    test('delete asks first and names the address; cancel writes nothing, confirm deletes that one', async ({ app, page }) => {
      const book = new Book(addresses(3))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 3 })
      await D.del(page, OFFICE)
      const confirmation = D.confirmation(page)
      await expect(confirmation).toBeVisible()
      // names the tag and the street, says it cannot be undone
      await expect(confirmation).toContainText('Office')
      await expect(confirmation).toContainText(OFFICE)
      await expect(confirmation).toContainText('can’t be undone'.replace('’', "'"))
      await app.check(`${design.key} · delete asks`, { header: false })
      await shot(page, `delete-${design.key}-${test.info().project.name}`)
      await confirmation.getByRole('button', { name: 'Cancel' }).click()
      await expect(confirmation).toBeHidden()
      await expect(rowsOf(page)).toHaveCount(3)
      expect(book.writes, 'cancel writes nothing').toEqual([])
      await D.del(page, OFFICE)
      await D.confirmation(page).locator("[data-doc-control='address-delete-confirm']").click()
      await expect(rowsOf(page)).toHaveCount(2)
      await expect(rowOf(page, OFFICE)).toHaveCount(0)
      expect(book.list.map((address) => address.id)).toEqual([9401, 9403])
      expectOnlySimulatedWrites(app, net, ['DELETE /addresses/9402'])
    })

    test('the one in use cannot be deleted while there are others: it asks to choose another, and writes nothing', async ({ app, page }) => {
      const book = new Book(addresses(3))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 3 })
      await D.del(page, HOME)
      const confirmation = D.confirmation(page)
      await expect(confirmation).toContainText(HOME)
      await expect(confirmation).toContainText('Choose another one before deleting it')
      await expect(confirmation.locator("[data-doc-control='address-delete-confirm']")).toHaveCount(0)
      await app.check(`${design.key} · delete the one in use`, { header: false })
      await confirmation.locator("[data-doc-control='address-choose-other']").click()
      await expect(confirmation).toBeHidden()
      await expect(rowsOf(page)).toHaveCount(3)
      // the focus goes to a way of choosing another
      // (the focus moves a tick after the confirmation leaves)
      await expect.poll(() => page.evaluate(() => { const el = document.activeElement; return { control: el?.getAttribute('data-doc-control') ?? null, inRow: el?.closest("[data-doc-control='address-item']")?.getAttribute('data-doc-default') ?? null } })).toEqual({ control: design.key === 'classic' ? 'address-use' : 'address-more', inRow: 'false' })
      expectOnlySimulatedWrites(app, net, [])
    })

    test('choosing the one in use: a single control does it, and it is a PUT of default', async ({ app, page }) => {
      const book = new Book(addresses(3))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 3 })
      expect(await D.isActive(page, HOME)).toBe(true)
      if (design.key === 'classic') {
        // one circle for each address, and the rest of the card does not choose
        await expect(page.locator("[data-doc-control='address-use']")).toHaveCount(3)
        await rowOf(page, OFFICE).locator('.top, [data-doc-control=address-item-actions]').first().click({ position: { x: 4, y: 4 } })
        await page.getByText('Test City, TX 78702').click()
        expect(book.writes, 'the card does not choose').toEqual([])
      } else {
        // the menu has the only «Use for ordering»; pressing the row only selects it (and its pin)
        await expect(page.locator("[data-doc-control='address-use']")).toHaveCount(0)
        await rowOf(page, OFFICE).locator("[data-doc-control='address-select']").click()
        await expect(rowOf(page, OFFICE).locator("[data-doc-control='address-select']")).toHaveAttribute('aria-current', 'true')
        expect(book.writes, 'selecting a row does not choose it').toEqual([])
        expect(await D.isActive(page, OFFICE)).toBe(false)
        // the one already in use has no «Use for ordering»
        await rowOf(page, HOME).locator("[data-doc-control='address-more']").click()
        await expect(page.locator("[data-doc-section='address-menu'] [data-doc-control='address-use']")).toHaveCount(0)
        await page.keyboard.press('Escape')
      }
      await D.use(page, OFFICE)
      await expect.poll(() => D.isActive(page, OFFICE)).toBe(true)
      expect(await D.isActive(page, HOME)).toBe(false)
      await expect(page.getByRole('status').filter({ hasText: 'is now the address you order with' })).toContainText('Office')
      expect(book.writes[0]).toMatchObject({ method: 'PUT', path: `/users/${USER}/addresses/9402`, body: { default: true } })
      expect(book.list.map((address) => address.default)).toEqual([false, true, false])
      // the address is chosen once, and the order follows it
      expectOnlySimulatedWrites(app, net, ['PUT /addresses/9402', 'PUT /order_options'])
    })

    test('the form with errors: what is missing is named, and a refused save says why and keeps the form', async ({ app, page }) => {
      const book = new Book(addresses(2))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 2 })
      await D.edit(page, HOME)
      const form = formOf(page)
      await expect(form).toBeVisible()
      // the address cleared: it cannot be saved and says what is missing
      await form.locator('input[name=address]').fill('')
      await expect(save(form)).toBeDisabled()
      await expect(form.locator("[data-doc-control='address-save-hint']")).toContainText('Required')
      await app.check(`${design.key} · form with errors`, { header: false, streetOffWithMouse: true })
      await shot(page, `form-errors-${design.key}-${test.info().project.name}`)
      // the API refuses a valid save (422): its message shows, the form stays, the list is as it was
      await form.locator('input[name=address]').fill(HOME)
      await form.getByText(SUGGESTION).click()
      book.refuseNext = 'Simulated: the address is outside the delivery area'
      await expect(save(form)).toBeEnabled()
      await tapSave(form)
      await expect(form.locator("[data-doc-control='address-save-error']")).toContainText('Please try again')
      await expect(form).toBeVisible()
      expect(book.list.find((address) => address.id === 9401).address).toBe(`${HOME}, Test City, TX 78701`)
      expectOnlySimulatedWrites(app, net, ['PUT /addresses/9401'])
    })
  })
}

// On a phone the app's bottom bar leaves while a field has the focus and comes back when it loses it. A press that takes
// the focus out of the field (the tap on Save of the first-address form, which ends 12 px above the bottom of the screen)
// must not find the bar slid in under the finger: useKeyboardOpen keeps the bars out until the press ends .
for (const design of DESIGNS) {
  test(`${design.label} · phone: the first tap on Save of the first-address form is not lost under the bottom bar`, async ({ app, page }) => {
    const book = new Book([])
    const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
    await ready(page, design.key, { count: 0 })
    const form = formOf(page)
    await pickSuggestion(form)
    await expect(save(form)).toBeEnabled()
    await save(form).click()
    await expect.poll(() => book.writes.length, { timeout: 4000 }).toBeGreaterThan(0)
    expectOnlySimulatedWrites(app, net)
  })
}

// ── 3. B and the map, A without it ─────────────────────────────────────────────────────────────────────────────────
test.describe('B · the map and its pins (Google Maps with a key; the stand-in serves its SDK)', () => {
  test('one pin for each address, the one in use lit; pin ↔ row both ways', async ({ app, page }) => {
    const book = new Book(addresses(3))
    const net = await open({ app, page }, '/profile/addresses', { book, template: 'map_list', google: true })
    await ready(page, 'map_list', { count: 3 })
    await expect.poll(() => page.evaluate(() => window.__GM__?.pins().length)).toBe(3)
    const scales = () => page.evaluate(() => window.__GM__.pins().map((marker) => marker.icon.scale))
    // the pins are the rows, in the list's order; the one in use is the lit one (its circle is the larger)
    expect(await page.evaluate(() => window.__GM__.pins().map((marker) => marker.title))).toEqual(['Home', 'Office', 'Other'])
    await expect.poll(scales).toEqual([15, 11, 11])
    expect(await page.evaluate(() => window.__GM__.maps.length), 'one map').toBe(1)
    // the map is beside the list on a wide screen and above it on a phone
    const map = await page.locator("[data-doc-control='address-map']").boundingBox()
    const list = await page.locator("[data-doc-section='address-rows']").boundingBox()
    if (page.viewportSize().width >= 769) expect(map.x, 'the map is beside the list').toBeGreaterThan(list.x + list.width - 1)
    else expect(map.y + map.height, 'the map is above the list').toBeLessThanOrEqual(list.y + 1)
    // a pin → its row: selected and focused
    await page.evaluate(() => window.__GM__.pins()[2].listeners.click())
    await expect(rowsOf(page).nth(2).locator("[data-doc-control='address-select']")).toHaveAttribute('aria-current', 'true')
    await expect(rowsOf(page).nth(2).locator("[data-doc-control='address-select']")).toBeFocused()
    // the pin of the selected row is the lit one now (the one in use stays «Used for ordering» in its row)
    await expect.poll(scales).toEqual([11, 11, 15])
    // a row → its pin: pointing at it lights it and the map follows the selected one
    const rowBackground = (index) => rowsOf(page).nth(index).evaluate((el) => getComputedStyle(el).backgroundColor)
    await rowsOf(page).nth(1).hover()
    await expect.poll(scales).toEqual([11, 15, 15])
    expect(await rowBackground(1), 'the row under the pointer is lit').toBe(await rowBackground(2))
    expect(await rowBackground(1), 'and the others are not').not.toBe(await rowBackground(0) === await rowBackground(2) ? 'none' : await rowBackground(0))
    await page.mouse.move(2, 2)
    await expect.poll(scales).toEqual([11, 11, 15])
    // a pin's hover lights its row
    await page.evaluate(() => window.__GM__.pins()[1].listeners.mouseover())
    await expect.poll(async () => (await rowBackground(1)) === (await rowBackground(2))).toBe(true)
    await page.evaluate(() => window.__GM__.pins()[1].listeners.mouseout())
    expect(await page.evaluate(() => window.__GM__.panned), 'the map follows the selected address').toMatchObject({ lat: expect.any(Number), lng: expect.any(Number) })
    expect(net.googleRequests.every((request) => request === 'GET maps.googleapis.com/maps/api/js'), 'only the SDK of the map was asked of Google').toBe(true)
    await app.check('B · map', { header: false, streetOffWithMouse: true })
    expectOnlySimulatedWrites(app, net, [])
  })

  test('adding with Google\'s autocomplete (simulated): two steps, a new pin, the map comes back with the list', async ({ app, page }) => {
    const book = new Book(addresses(2))
    const net = await open({ app, page }, '/profile/addresses', { book, template: 'map_list', google: true })
    await ready(page, 'map_list', { count: 2 })
    await expect.poll(() => page.evaluate(() => window.__GM__?.pins().length)).toBe(2)
    await addButton(page).click()
    const form = formOf(page)
    await expect(form).toBeVisible()
    await expect.poll(() => page.evaluate(() => window.__GM__.autocompletes.length)).toBeGreaterThan(0)
    await searchOf(form).fill('42 Synthetic')
    await page.evaluate((place) => window.__GM__.choose(place), GOOGLE_PLACE)
    // Google's own field: the details of the address come with the chosen place
    await expect(save(form)).toBeEnabled()
    await tapSave(form)
    await expect(form).toBeHidden()
    await expect(rowsOf(page)).toHaveCount(3)
    await expect.poll(() => page.evaluate(() => window.__GM__.pins().length)).toBe(3)
    expect(book.writes[0]).toMatchObject({ method: 'POST', body: { address: GOOGLE_PLACE.address, location: { lat: 30.3, lng: -97.8 }, map_data: { library: 'google', place_id: 'docs-google-place-42' } } })
    expectOnlySimulatedWrites(app, net, ['POST /addresses', 'PUT /order_options'])
  })

  test('no Google Maps key: the same list with no map, and maps.googleapis.com is never asked', async ({ app, page }) => {
    const book = new Book(addresses(3))
    const net = await open({ app, page }, '/profile/addresses', { book, template: 'map_list' })
    await ready(page, 'map_list', { count: 3 })
    await expect(page.locator("[data-doc-control='address-map']")).toHaveCount(0)
    await expect(page.locator('#google-maps-sdk')).toHaveCount(0)
    // the list alone keeps a readable width instead of stretching under an empty gap
    const width = (await page.locator("[data-doc-template='map_list']").boundingBox()).width
    expect(width, 'the list alone stays narrow').toBeLessThanOrEqual(page.viewportSize().width >= 769 ? 720 : page.viewportSize().width)
    await rowOf(page, OFFICE).locator("[data-doc-control='address-select']").click()
    await expect(rowOf(page, OFFICE).locator("[data-doc-control='address-select']")).toHaveAttribute('aria-current', 'true')
    await app.check('B · no key', { header: false, streetOffWithMouse: true })
    expect(net.googleRequests, 'nothing was asked of Google').toEqual([])
    expectOnlySimulatedWrites(app, net, [])
  })

  test('a key Google rejects: the list stays and the map is gone (no error shown to the customer)', async ({ app, page }) => {
    const book = new Book(addresses(2))
    const net = await open({ app, page }, '/profile/addresses', { book, template: 'map_list', google: true })
    await ready(page, 'map_list', { count: 2 })
    await expect.poll(() => page.evaluate(() => window.__GM__?.pins().length)).toBe(2)
    await page.evaluate(() => window.gm_authFailure?.())
    await expect(page.locator("[data-doc-control='address-map']")).toHaveCount(0)
    await expect(rowsOf(page)).toHaveCount(2)
    await expectNoHorizontalScroll(page, 'B · map failed')
    expectOnlySimulatedWrites(app, net, [])
  })
})

test('A opens without Google Maps: the page and its list ask nothing of Google', async ({ app, page }) => {
  const book = new Book(addresses(3))
  const net = await open({ app, page }, '/profile/addresses', { book, template: 'classic', google: true })
  await ready(page, 'classic', { count: 3 })
  await page.waitForTimeout(800)
  expect(net.googleRequests, 'A never asks Google at open').toEqual([])
  await expect(page.locator('#google-maps-sdk')).toHaveCount(0)
  await expect(page.locator("[data-doc-control='address-map']")).toHaveCount(0)
  expectOnlySimulatedWrites(app, net, [])
})

// ── 4. use my location ─────────────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`${design.label} · use my location (Mapbox)`, () => {
    const openForm = async ({ app, page }, geo) => {
      const book = new Book(addresses(2))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key, geo })
      await ready(page, design.key, { count: 2 })
      await addButton(page).click()
      const form = formOf(page)
      await expect(form).toHaveAttribute('data-doc-state', 'ready')
      const search = searchOf(form)
      await search.click()
      return { book, net, form, search, row: form.locator("[data-doc-control='address-use-location']") }
    }

    test('with the permission given: the row shows the address it will use; pressing it fills the fields and it is saved with the GPS point', async ({ app, page }) => {
      const { book, net, form, search, row } = await openForm({ app, page }, 'granted')
      await expect(row).toContainText(DEVICE_ADDRESS)
      await app.check(`${design.key} · use my location`, { header: false, streetOffWithMouse: true })
      await row.click()
      await expect(search).toHaveValue('7 Device Lane')
      await expect(form.getByPlaceholder('City')).toHaveValue('Gps City')
      await expect(save(form)).toBeEnabled()
      await tapSave(form)
      await expect(form).toBeHidden()
      await expect(rowsOf(page)).toHaveCount(3)
      expect(book.writes[0]).toMatchObject({ method: 'POST', body: { address: DEVICE_ADDRESS, location: { lat: 30.5, lng: -97.5 } } })
      expectOnlySimulatedWrites(app, net, ['POST /addresses', 'PUT /order_options'])
    })

    test('with the permission denied: says so, the search keeps working', async ({ app, page }) => {
      const { book, net, form, search, row } = await openForm({ app, page }, 'denied')
      await row.click()
      const message = form.locator("[data-doc-control='address-location-error']")
      await expect(message).toContainText('Location access is blocked')
      await app.check(`${design.key} · location denied`, { header: false, streetOffWithMouse: true })
      expect(book.writes).toEqual([])
      await search.fill(HOME)
      await form.getByText(SUGGESTION).click()
      await expect(save(form)).toBeEnabled()
      await tapSave(form)
      await expect(form).toBeHidden()
      expect(book.writes[0]).toMatchObject({ method: 'POST', body: { location: { lat: 30.2672, lng: -97.7431 } } })
      expectOnlySimulatedWrites(app, net, ['POST /addresses', 'PUT /order_options'])
    })
  })
}

// ── 5. no choice in the theme, the dev override ────────────────────────────────────────────────────────────────────
test.describe('the design the theme did not choose', () => {
  test('a theme with no template of its own shows classic (A)', async ({ app, page }) => {
    const book = new Book(addresses(3))
    const net = await open({ app, page }, '/profile/addresses', { book, template: undefined })
    await ready(page, 'classic', { count: 3 })
    await expect(page.locator('[data-doc-template]')).toHaveAttribute('data-doc-template', 'classic')
    await expectNoHorizontalScroll(page, 'no choice')
    expect(net.googleRequests).toEqual([])
    expectOnlySimulatedWrites(app, net, [])
  })

  test('a theme that names a design this code does not know shows classic too', async ({ app, page }) => {
    const book = new Book(addresses(2))
    const theme = themeEnvelope('defaults', { template: 'classic' })
    theme.values.components.address_list.base.template = 'something_else'
    const net = await open({ app, page }, '/profile/addresses', { book, theme })
    await ready(page, 'classic', { count: 2 })
    expectOnlySimulatedWrites(app, net, [])
  })
})

test('the dev server can force a design over the theme (?address_list_template=), only to compare them', async ({ app, page }) => {
  const book = new Book(addresses(2))
  const net = await open({ app, page }, '/profile/addresses?address_list_template=map_list', { book, template: 'classic' })
  await ready(page, 'map_list', { count: 2 })
  expectOnlySimulatedWrites(app, net, [])
})

// ── 6. the header's window stays compact ───────────────────────────────────────────────────────────────────────────
test.describe('the header\'s address window (compact, the same whichever design the page has)', () => {
  for (const design of DESIGNS) {
    for (const themeId of THEME_IDS) {
      test(`${design.label} · ${themeId}`, async ({ app, page }, testInfo) => {
        const book = new Book(addresses(3))
        // the store's search page, where the order's address button is
        const net = await open({ app, page }, '/search?lat=30.2672&lng=-97.7431&order_type=1', { book, themeId, template: design.key, layout: 'popover', google: design.key === 'map_list' })
        // (docked in the header on a wide screen, in the order's bar on a phone)
        const opener = page.locator("[data-doc-control='order-address-open']:visible, [data-app-header] button:has-text('100 Synthetic Market Street')").first()
        await expect(opener).toBeVisible({ timeout: 15_000 })
        const before = net.googleRequests.length
        await opener.click()
        const dialog = page.getByRole('dialog').last()
        await expect(dialog).toBeVisible()
        // the compact list: the picker's own choices, not the page's design
        await expect(dialog.locator('[data-doc-template]')).toHaveCount(0)
        await expect(dialog.locator("[data-doc-control='address-map']")).toHaveCount(0)
        await expect(dialog.locator("[data-doc-control='address-item']")).toHaveCount(3)
        await expect(dialog.getByRole('searchbox')).toHaveCount(0)
        await expect(dialog.locator("[data-doc-control='address-more']")).toHaveCount(0)
        await expect(dialog.getByRole('button', { name: /Add New Address/i })).toBeVisible()
        const box = await dialog.boundingBox()
        expect(box.width, 'the window is compact, not the page').toBeLessThanOrEqual(page.viewportSize().width >= 769 ? 1100 : page.viewportSize().width)
        await app.check(`header window · ${design.key} · ${themeId}`, { header: false })
        expect(net.googleRequests.length, 'the window loads no map').toBe(before)
        if (themeId === 'defaults') await shot(page, `header-window-${design.key}-${testInfo.project.name}`)
        expectOnlySimulatedWrites(app, net, [])
      })
    }
  }
})

// ── 7. right to left, and +40 % text ───────────────────────────────────────────────────────────────────────────────
test.describe('right to left (Arabic) and text 40 % larger', () => {
  for (const design of DESIGNS) {
    test(`${design.label} · Arabic`, async ({ app, page }, testInfo) => {
      const book = new Book(addresses(3))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key, layout: 'new_page', rtl: true, google: design.key === 'map_list' })
      await ready(page, design.key, { count: 3 })
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
      const root = page.locator(`[data-doc-template='${design.key}']`)
      expect(await root.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')
      await expectNoHorizontalScroll(page, `${design.key} · rtl`)
      // the row reads from the right: its first element (the circle / the tile) is the nearest to the right edge, the
      // actions to the left
      const first = rowsOf(page).first()
      const rowBox = await first.boundingBox()
      const lead = await first.locator(design.key === 'classic' ? "[data-doc-control='address-use']" : '[data-slot], .tile').first().boundingBox()
      const tail = await first.locator(design.key === 'classic' ? "[data-doc-control='address-edit']" : "[data-doc-control='address-more']").first().boundingBox()
      expect(lead.x + lead.width, 'the lead of the row is at the right').toBeGreaterThan(rowBox.x + rowBox.width / 2)
      if (design.key === 'classic' && page.viewportSize().width < 576) {
        // on a phone A's actions sit under the address, from the start (the right) of the card
        expect(tail.y, 'the actions are under the address').toBeGreaterThan(lead.y + lead.height)
        expect(tail.x + tail.width, 'the actions start at the right').toBeGreaterThan(rowBox.x + rowBox.width / 2)
      } else {
        expect(tail.x + tail.width / 2, 'the actions are at the left').toBeLessThan(rowBox.x + rowBox.width / 2)
      }
      // the text of the address starts at the right
      const text = await first.locator('[dir=auto]').first().evaluate((el) => getComputedStyle(el).textAlign)
      expect(['start', 'right']).toContain(text)
      // the form: every arrow that points sideways is mirrored
      await addButton(page).click()
      await expect(formOf(page)).toBeVisible()
      if (design.key === 'map_list') {
        const arrow = page.locator("[data-doc-control='address-form-back'] svg")
        await expect(arrow).toBeVisible()
        const mirrored = await arrow.evaluate((svg) => { let sign = 1; for (let node = svg; node; node = node.parentElement) { const t = getComputedStyle(node).transform; if (t && t !== 'none') sign *= Math.sign(new DOMMatrixReadOnly(t).a) } return sign < 0 })
        expect(mirrored, 'the arrow of «back to list» is mirrored').toBe(true)
      }
      await expectNoHorizontalScroll(page, `${design.key} · rtl form`)
      await shot(page, `rtl-${design.key}-${testInfo.project.name}`)
      expectOnlySimulatedWrites(app, net, [])
    })

    test(`${design.label} · text 40 % larger: nothing clips, nothing leaves the card`, async ({ app, page }, testInfo) => {
      const book = new Book(addresses(3).map((address, index) => ({ ...address, address: index === 0 ? '12345 Synthetic Odyssey Boulevard, Building 7, Suite 1200, Fixture Heights, Test City, TX 78701, United States' : address.address, address_notes: index === 0 ? 'Leave it with the doorman on the second floor, ring twice and wait' : '' })))
      const net = await open({ app, page }, '/profile/addresses', { book, template: design.key })
      await ready(page, design.key, { count: 3 })
      await page.addStyleTag({ content: 'html { font-size: 140% !important; }' })
      await page.waitForTimeout(200)
      await expectNoHorizontalScroll(page, `${design.key} · 140%`)
      expect(await clippedControls(page, "[data-doc-section='address-list']"), 'controls that clip their text').toEqual([])
      const rows = rowsOf(page)
      for (let index = 0; index < 3; index++) {
        await insideOf(rows.nth(index), rows.nth(index).locator('button'), `${design.key} · row ${index} buttons`)
      }
      // the row grows with its text: no row is shorter than its content
      const tight = await rows.evaluateAll((els) => els.filter((el) => el.scrollHeight > el.clientHeight + 1).map((el) => el.getAttribute('data-address-id')))
      expect(tight, 'rows whose content overflows them').toEqual([])
      await addButton(page).click()
      await expect(formOf(page)).toBeVisible()
      await expectNoHorizontalScroll(page, `${design.key} · 140% form`)
      await shot(page, `text140-${design.key}-${testInfo.project.name}`)
      expectOnlySimulatedWrites(app, net, [])
    })
  }
})
