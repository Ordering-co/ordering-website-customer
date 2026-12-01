import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { disableMotion } from '../docs/lib/capture.js'
import { resolve as resolveTheme } from '@orderingco/ordering-theme-engine'

// implementation notes (Busqueda): the search page /business_search in its two designs, B `dishes` (the default: a grid of dishes
// and the stores in rows, chips All / Dishes / Stores) and A `classic` (each store once with its dishes under it, filters
// as chips), forced by the theme (`components.business_search.base.template`); without an address, with the term kept;
// and the map (?view=map). At 390 and 1440 (the projects of playwright.web.config.js), in three themes (light, dark and a
// strong brand), plus right to left and text 40 % bigger.
//
// Safety. The whole search API is a small simulated backend (`searchAnswer`, below) in front of the docs network guard:
// `/search`, `/business_types` and `/franchises` are answered here from synthetic stores, every write is recorded and
// answered here (nothing leaves the page), and Google Maps is the fixture's stand-in script (maps.googleapis.com is never
// reached). Each test that must not write ends by checking the log of the writes it intercepted.
const API = 'https://api.docs.invalid'
const FIXTURE = 'search-filter-businesses'
// Set E2E_SHOTS_DIR to keep a full-page capture of each test there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const IMAGE = '/e2e/docs/assets/synthetic-business-header.svg'
const RECENTS_KEY = 'ordering_recent_searches'

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
// Three stores, as the API serves a saved theme (resolved by the engine): the light defaults, a dark square grill and a
// strong brand (a vivid raspberry primary with a yellow secondary, pill shapes, on a warm background).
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
  brand: {
    tokens: {
      font: { heading: 'playfair_display', body: 'lato' },
      color: {
        background: '#FFF6EC',
        surface: '#FFFFFF',
        surface_alt: '#FBE7D3',
        text: '#2A0E1A',
        text_muted: '#6B4455',
        border: '#EBC9B0',
        border_strong: '#8A5A6B',
        primary: '#D6004C',
        on_primary: '#FFFFFF',
        secondary: '#FFD400',
        on_secondary: '#2A0E1A',
        favorite: '#D6004C'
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
const THEME_IDS = Object.keys(THEMES)
const hexToRgb = (hex) => `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`

// The theme the store saved: `template` (none = the store never chose: the default design)
const themeEnvelope = (themeId, { template, sections } = {}) => {
  const input = structuredClone(THEMES[themeId])
  input.components ||= {}
  if (template) input.components.business_search = { base: { template } }
  const values = resolveTheme(SCHEMA, input)
  // a store that never chose a design has no key: the engine would write the schema's default
  if (!template && values.components?.business_search?.base) delete values.components.business_search.base.template
  if (sections) {
    values.pages ||= {}
    values.pages.business_search = { sections }
  }
  values.visibility = { ...values.visibility, 'business_listing.cities': false }
  return { version: 2, values }
}
const backgroundOf = (themeId) => hexToRgb(themeEnvelope(themeId).values.tokens.color.background)

// ── the stores ──────────────────────────────────────────────────────────────────────────────────────────────────────
const TYPES = [{ id: 8601, name: 'Pizza', enabled: true }, { id: 8602, name: 'Sandwich', enabled: true }, { id: 8603, name: 'Sushi', enabled: true }]
const BRANDS = [{ id: 8501, name: 'Synthetic Group', enabled: true }]
const LAPSES = { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }

const product = (id, businessId, name, price, extra = {}) => ({
  id,
  business_id: businessId,
  category_id: businessId * 10,
  name,
  description: `${name}, synthetic`,
  price,
  images: IMAGE,
  slug: `dish-${id}`,
  enabled: true,
  inventoried: false,
  quantity: 100,
  minimum_per_order: 1,
  maximum_per_order: 10,
  favorite: false,
  ribbon: { enabled: false },
  ...extra
})

const store = (id, name, extra = {}) => ({
  id,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  description: `${name}, synthetic`,
  logo: IMAGE,
  header: IMAGE,
  location: { lat: 12.3456 + id * 0.001, lng: -45.6789 - id * 0.001 },
  address: `${name} test address`,
  city_id: 7101,
  open: true,
  enabled: true,
  timezone: 'America/Chicago',
  today: LAPSES,
  featured: false,
  offers: [],
  ribbon: { enabled: false },
  types: [],
  price_level: 2,
  delivery_price: 2.5,
  delivery_time: '00:25',
  pickup_time: '00:15',
  distance: 1.2,
  reviews: { total: 4.5, reviews_count: 12 },
  menu: [],
  ...extra
})

// What the stores around hold. The edge cases are on purpose: a free delivery (fee 0), no fee and no time at all (null,
// "00:00") with a distance of a continent away, a closed store, a name and a dish too long for a phone.
const AROUND = [
  store(8101, 'Dono Pizza', { featured: true, types: [TYPES[0]], delivery_price: 0, delivery_time: '00:30', distance: 2.1, reviews: { total: 4.6, reviews_count: 40 }, menu: [product(81011, 8101, 'Blazed BBQ Pizza', 13.79), product(81012, 8101, 'Margherita Pizza', 11, { in_offer: true, offer_price: 9.5 }), product(81013, 8101, 'Pizza Fries', 4), product(81014, 8101, 'Pizza Salad Bowl', 7), product(81015, 8101, 'Garlic Bread', 3)] }),
  store(8102, 'Wrap House', { types: [TYPES[1]], delivery_price: null, delivery_time: '00:00', distance: 353, menu: [product(81021, 8102, 'Pizza Wrap', 8.25), product(81022, 8102, 'Chicken Wrap', 9)] }),
  store(8103, 'Closed Pizzeria', { open: false, types: [TYPES[0]], today: { enabled: false, lapses: [] }, menu: [product(81031, 8103, 'Closed Pizza', 10)] }),
  store(8104, 'Subway', { types: [TYPES[1]], delivery_price: 3, delivery_time: '00:20', distance: 0.8, price_level: 1, reviews: { total: 4.2, reviews_count: 8 }, menu: [product(81041, 8104, 'Italian BMT', 9), product(81042, 8104, 'Veggie Delite', 7.5), product(81043, 8104, 'Meatball Marinara', 8), product(81044, 8104, 'Cold Cut', 6.5)] }),
  store(8105, 'Sushi Zen', { types: [TYPES[2]], delivery_price: 4.5, delivery_time: '00:45', distance: 3.4, price_level: 3, featured: true, menu: [product(81051, 8105, 'Dragon Roll', 14), product(81052, 8105, 'Pizza Roll', 12.5)] }),
  store(8106, 'La Pizzería Familiar de la Esquina del Mercado Central de la Ciudad Vieja', { types: [TYPES[0]], delivery_price: 1, delivery_time: '01:10', distance: 4.8, menu: [product(81061, 8106, 'Pizza de la Casa con Extra de Queso, Champiñones, Aceitunas y Pimientos Asados', 18.9), product(81062, 8106, 'Pizza Vegetariana', 15)] })
]
const MANY = Array.from({ length: 60 }, (_, index) => store(8200 + index, `Fixture Pizza Place ${index + 1}`, { types: [TYPES[index % 3]], distance: 1 + index * 0.1, menu: [product(82000 + index * 2, 8200 + index, `Fixture Pizza ${index + 1}`, 8 + (index % 7)), product(82001 + index * 2, 8200 + index, 'Fixture Fries', 3)] }))
const DATASETS = { around: AROUND, one: AROUND.slice(0, 1), many: MANY }

const minutesOf = (time) => { const [h, m] = String(time || '00:00').split(':').map(Number); return h * 60 + m }

// What `/search` answers: the term narrows by name, type or dish (and brings the products that matched, or the menu when only
// the store matched), the filters of the page narrow the stores, and the page is cut as the API cuts it.
const searchAnswer = (url, stores) => {
  const query = url.searchParams
  const term = (query.get('term') || '').toLowerCase()
  const json = (name) => { try { return JSON.parse(query.get(name) || 'null') } catch { return null } }
  let list = stores.filter((business) => {
    if (term && !(business.name.toLowerCase().includes(term) || business.types.some((type) => type.name.toLowerCase().includes(term)) || business.menu.some((dish) => dish.name.toLowerCase().includes(term)))) return false
    const types = json('business_types') || []
    if (types.length && !business.types.some((type) => types.includes(type.id))) return false
    if (query.get('price_level') && String(business.price_level) !== query.get('price_level')) return false
    if (query.get('max_delivery_price') && (business.delivery_price ?? 0) > Number(query.get('max_delivery_price'))) return false
    if (query.get('max_eta') && minutesOf(business.delivery_time) > Number(query.get('max_eta'))) return false
    return true
  })
  const size = Number(query.get('page_size') || 25)
  const page = Number(query.get('page') || 1)
  const total = list.length
  list = list.slice((page - 1) * size, page * size)
  const result = list.map(({ menu, ...business }) => {
    if (!term) return { ...business, categories: [] }
    const matched = menu.filter((dish) => dish.name.toLowerCase().includes(term))
    const shown = matched.length ? matched : menu
    return { ...business, categories: shown.length ? [{ id: business.id * 10, slug: `menu-${business.id}`, name: 'Menu', products: shown }] : [] }
  })
  return { error: false, result, pagination: { current_page: page, total_pages: Math.max(1, Math.ceil(total / size)), total, page_size: size } }
}

// ── the page and its network ────────────────────────────────────────────────────────────────────────────────────────
const arabicDictionary = () => {
  const all = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
  return Object.fromEntries(Object.entries(all).filter(([, texts]) => texts.ar).map(([key, texts]) => [key, texts.ar]))
}
const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })

// A store that turned the carousels on (the schema's default keeps them, the banners and the previous orders off)
const CAROUSELS = ['order_progress', 'search', 'filters', 'promo_banners', 'highest_rated', 'featured', 'previous_orders', 'results', 'products'].map((key) => ({ key, visible: !['promo_banners', 'previous_orders'].includes(key) }))

const SEARCH_PATH = '/business_search?lat=12.3456&lng=-45.6789'

// Opens `route` over the docs fixture of the search. `template`: the design the theme saves (none: the default).
// `address`: false is a visitor with no address. `recents`: what this browser remembers. `dataset`: the stores around.
// `rtl`: Arabic. Returns what the page asked for.
const open = async ({ app, page }, route = SEARCH_PATH, { themeId = 'defaults', template, sections, address = true, recents, dataset = 'around', rtl = false, failSearch = false } = {}) => {
  const net = { searches: [], paths: [], writes: [], failSearch, stores: DATASETS[dataset] }
  // `app.open` installs the docs guard and then navigates; the simulated API must sit in front of the guard before the
  // first request, so that navigation is held back here and made below, once it is installed
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open(FIXTURE, route, {
      mutate: (loaded) => {
        loaded.firstLoad.theme = themeEnvelope(themeId, { template, sections })
        // the address window of the page also asks Google Places for its field: the fixture's stand-in of the SDK has no `places`
        const maps = loaded.routes.find(({ pattern }) => pattern.includes('/maps/api/js'))
        maps.transport.body += ';(() => { class Autocomplete { addListener () {} getPlace () { return {} } } window.google.maps.places = { Autocomplete } })()'
        loaded.localStorage.options = JSON.stringify(address ? JSON.parse(loaded.localStorage.options) : { type: 1 })
        if (recents) loaded.localStorage[RECENTS_KEY] = JSON.stringify(recents)
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))
  await page.route(`${API}/**`, async (pageRoute) => {
    const request = pageRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (method !== 'GET') {
      net.writes.push(`${method} ${path}`)
      return reply(pageRoute, {})
    }
    net.paths.push(`${method} ${path}${url.search.slice(0, 160)}`)
    if (rtl && /\/languages$/.test(path)) return reply(pageRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && /\/translations$/.test(path)) return reply(pageRoute, arabicDictionary())
    if (path === '/search') {
      net.searches.push(url)
      if (net.failSearch) return pageRoute.abort('failed')
      const body = searchAnswer(url, net.stores)
      return pageRoute.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
    }
    // the carousels of the idle page (highest rated, sponsored) ask for the stores of the project, the sponsored with a `featured` filter
    if (path === '/businesses') {
      const featured = /featured/.test(decodeURIComponent(url.search))
      const list = net.stores.filter((business) => (featured ? business.featured : business.reviews.total > 0)).map(({ menu, ...business }) => business)
      return reply(pageRoute, list, { pagination: { current_page: 1, total_pages: 1, total: list.length, page_size: 25 } })
    }
    if (path === '/business_types') return reply(pageRoute, TYPES, { pagination: { current_page: 1, total_pages: 1, total: TYPES.length, page_size: 25 } })
    if (path === '/franchises') return reply(pageRoute, BRANDS)
    return pageRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const DESIGNS = [
  { key: 'dishes', label: 'B dishes (default)', template: undefined },
  { key: 'classic', label: 'A classic', template: 'classic' }
]
const root = (page) => page.locator("[data-doc-section='business-search']")
const field = (page) => page.locator("[data-doc-control='business-search-term'] input")
const widthOf = (page) => page.viewportSize().width
// the filters column and the map pane start at 1000 px (DESKTOP_MIN_WIDTH, COLUMNS_MIN_WIDTH): under it the page is the phone's
const isPhone = (page) => widthOf(page) < 1000

// Waits for the page of a design, with its first answer drawn
const ready = async (page, design) => {
  await expect(root(page)).toHaveAttribute('data-design', design, { timeout: 20_000 })
  await expect(root(page)).not.toHaveAttribute('data-doc-state', 'loading', { timeout: 20_000 })
  await expect(field(page)).toBeVisible()
}

// Types a term the way a customer does, and waits for the page to answer that term (the API hears it 350 ms after the last key)
const typeTerm = async (page, net, term) => {
  const input = field(page)
  await input.click()
  await input.press('ControlOrMeta+A')
  await input.pressSequentially(term, { delay: 30 })
  if (term.length >= 3) {
    await expect.poll(() => net.searches.some((url) => url.searchParams.get('term') === term.toLowerCase()), { timeout: 15_000 }).toBe(true)
    // the suggestions hang over the results until they are closed, as a customer does with Escape (or a tap outside)
    await input.press('Escape')
  }
}

const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) }

const finish = (app, net, { writes = [] } = {}) => {
  app.assertNoUnknownWrites()
  expect(net.writes, 'the writes the page made').toEqual(writes)
}

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
// The page's own width: the app's header (and its closed side menu, 2 px out in rtl on a phone) is another zone
const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => {
    const header = document.querySelector('[data-app-header]')
    const before = header?.style.display ?? ''
    header?.style.setProperty('display', 'none')
    const out = { scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }
    header?.style.setProperty('display', before)
    return out
  })
  expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// What sticks out of the window or cuts its text, inside the page
const outOfPlace = (page) => page.evaluate(() => {
  const out = []
  const rootEl = document.querySelector('[data-doc-section=business-search]')
  for (const el of rootEl.querySelectorAll('*')) {
    // a strip that scrolls on purpose (carousels, chips) keeps its overflow inside itself
    // the markers are the fixture's stand-in of Google Maps, placed by it
    if (el.closest('[aria-hidden=true]') || el.matches('.react-loading-skeleton') || el.matches('[data-doc-control=business-search-map-marker]') || el.closest('[data-slot=scroll-area], [data-scroll], .scroll, [role=listbox]')) continue
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (r.width <= 1 || r.height <= 1 || s.position === 'fixed' || s.visibility === 'hidden') continue
    let scroller = el.parentElement
    let inside = false
    while (scroller && scroller !== rootEl) {
      if (['auto', 'scroll'].includes(getComputedStyle(scroller).overflowX)) { inside = true; break }
      scroller = scroller.parentElement
    }
    if (inside) continue
    const name = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
    // (the page itself sits 2 px to the right in rtl on a phone: the app's closed side menu, a known bug of the shell, see profile-designs)
    if (r.right > document.documentElement.clientWidth + 3 || r.left < -1) out.push(`${name} sticks out of the window (${Math.round(r.left)}..${Math.round(r.right)})`)
    if (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim() && s.textOverflow !== 'ellipsis') out.push(`${name} cuts its text (${el.scrollWidth} in ${el.clientWidth}) <${el.className.toString().slice(0, 60)}> in <${el.parentElement.className.toString().slice(0, 60)}>`)
  }
  return out
})

// Controls under 44x44 once their touch area (a ::before / ::after that extends the control) is counted; the floor is for
// a coarse pointer (the phone, project w390), with a mouse nothing is measured.
const smallTargets = (page, rootSelector = "[data-doc-section='business-search']") => page.evaluate((selector) => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const rootEl of document.querySelectorAll(selector)) {
    for (const el of rootEl.querySelectorAll('button, a[href], input, select, textarea, [role=radio], [role=checkbox], [role=button], [role=menuitem], [role=option]')) {
      // the map's markers are the SDK's, not the page's
      if (el.getAttribute('aria-hidden') === 'true' || el.type === 'hidden' || !visible(el) || el.matches('[data-doc-control=business-search-map-marker]')) continue
      const r = el.getBoundingClientRect()
      let w = r.width
      let h = r.height
      // a field of the design system answers in 44 px with the box that wraps it (its touch box), the field centered in it
      if (el.tagName === 'INPUT' && el.parentElement?.getAttribute('data-slot') !== 'input') h = Math.max(h, el.parentElement.getBoundingClientRect().height)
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

// What a customer must never read as a time or a fee
const expectNoZeroFigures = async (page, where) => {
  const text = await root(page).innerText()
  expect(text, `${where}: "0 min"`).not.toMatch(/(?<![\d:.])0 ?min\b/i)
  expect(text, `${where}: "$0"`).not.toMatch(/\$\s?0(?:\.00)?(?![\d.,])/)
}

// the number of a chip "All 12" → 12
const chipNumber = async (page, label) => {
  const text = await page.getByRole('button', { name: new RegExp(`^${label} \\d+$`) }).first().innerText()
  return Number(text.match(/\d+$/)[0])
}

// ── 1. what each route draws, in each theme ────────────────────────────────────────────────────────────────────────
const dishesCards = (page) => root(page).locator("[data-doc-section='business-search-dish']")

const expectCommon = async (page, where) => {
  await expectNoHorizontalScroll(page, where)
  expect(await outOfPlace(page), `${where}: what is out of place`).toEqual([])
  expect(await smallTargets(page), `${where}: controls under 44x44`).toEqual([])
  await expectNoZeroFigures(page, where)
}

test.describe('routes × designs × themes', () => {
  for (const design of DESIGNS) {
    for (const themeId of THEME_IDS) {
      test(`/business_search idle · ${design.label} · ${themeId}`, async ({ app, page }, testInfo) => {
        const net = await open({ app, page }, SEARCH_PATH, { themeId, template: design.template, recents: ['pizza', 'sushi', 'tacos', 'cafe', 'subway', 'sixth one'] })
        await ready(page, design.key)
        await expect(root(page).locator('h1'), 'the one h1 of the page').toHaveCount(1)
        await expect(root(page).getByText('All stores')).toBeVisible()
        await expect(root(page).getByText('6 stores').first()).toBeVisible()
        // the page paints with the theme's background (the field's bar), not a literal of its own
        await expect(field(page).locator('xpath=ancestor::*[@data-doc-control][1]/..')).toHaveCSS('background-color', backgroundOf(themeId))
        if (design.key === 'dishes') {
          await expect(root(page).locator("[data-doc-section='business-search-recents'] li")).toHaveCount(5)
          await expect(root(page).locator("[data-doc-section='business-search-types'] button")).toHaveCount(3)
        } else {
          await expect(page.locator("[data-doc-section='business-search-filters']")).toBeVisible()
        }
        await expectCommon(page, `idle ${design.key} ${themeId}`)
        await shot(page, `idle-${design.key}-${themeId}-${testInfo.project.name}`)
        finish(app, net)
      })

      test(`/business_search "piz" · ${design.label} · ${themeId}`, async ({ app, page }, testInfo) => {
        const net = await open({ app, page }, SEARCH_PATH, { themeId, template: design.template })
        await ready(page, design.key)
        await typeTerm(page, net, 'piz')
        await expect(root(page).getByText(/\d+ stores/).first()).toBeVisible()
        if (design.key === 'dishes') {
          await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible()
          await expect(dishesCards(page).first()).toBeVisible()
        } else {
          await expect(root(page).getByRole('heading', { level: 3, name: 'Dono Pizza' })).toHaveCount(1)
        }
        await expectCommon(page, `"piz" ${design.key} ${themeId}`)
        await shot(page, `piz-${design.key}-${themeId}-${testInfo.project.name}`)
        finish(app, net)
      })
    }
  }

  for (const themeId of THEME_IDS) {
    test(`/business_search without an address · ${themeId}`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, '/business_search?term=pizza', { themeId, address: false })
      await expect(root(page)).toHaveAttribute('data-doc-state', 'no-address', { timeout: 20_000 })
      expect(new URL(page.url()).pathname + new URL(page.url()).search, 'the page stays where it is, with its term').toBe('/business_search?term=pizza')
      await expect(page.getByRole('heading', { level: 1, name: 'Where do you get your order?' })).toBeVisible()
      await expect(root(page).getByText('“pizza”')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Use my current location' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Type your address' })).toBeVisible()
      // nothing was asked of the API for stores: there is no place to look around
      expect(net.searches, 'the search it made without an address').toEqual([])
      await expectCommon(page, `no address ${themeId}`)
      await shot(page, `no-address-${themeId}-${testInfo.project.name}`)
      finish(app, net)
    })

    test(`/business_search?view=map · ${themeId}`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, `${SEARCH_PATH}&view=map`, { themeId })
      await ready(page, 'dishes')
      await expect(root(page)).toHaveAttribute('data-doc-state', 'map')
      await expect(page.locator("[data-doc-section='business-search-map'] [data-doc-map-ready='true']")).toBeVisible({ timeout: 15_000 })
      await expect(page.locator("[data-doc-control='business-search-map-marker']").first()).toBeVisible()
      // on a phone the map takes the list's place; from the wide cut it is a pane beside the list
      if (!isPhone(page)) {
        const map = await page.locator("[data-doc-section='business-search-map']").boundingBox()
        const list = await root(page).getByText('All stores').boundingBox()
        expect(map.x, 'the map is beside the list').toBeGreaterThan(list.x + list.width / 2)
      }
      await expect(page.getByRole('radio', { name: 'List' })).toBeVisible()
      await expectCommon(page, `map ${themeId}`)
      await shot(page, `map-${themeId}-${testInfo.project.name}`)
      finish(app, net)
    })
  }
})

// ── 2. what the page does ──────────────────────────────────────────────────────────────────────────────────────────
const RECENTS = ['pizza', 'sushi', 'tacos', 'cafe', 'subway', 'a sixth one']
const searchesWith = (net, name, value) => net.searches.filter((url) => url.searchParams.get(name) === value)
const storeHeading = (page, name) => root(page).getByRole('heading', { level: 3, name, exact: true })

// A price level from the filters, wherever the design keeps them: the chips of the classic page open their sheet; the
// default page has a column of filters from the wide cut and a Filters button with the sheet on a phone
const pickPrice = async (page, design, level) => {
  const dollars = '$'.repeat(level)
  if (design === 'classic') {
    await page.locator("[data-doc-control='business-filter-price-range']").click()
  } else if (isPhone(page)) {
    await page.getByRole('button', { name: /^Filters/ }).click()
  }
  const sheet = page.locator("[data-doc-section='business-search-filter-dialog']")
  if (design === 'classic' || isPhone(page)) await expect(sheet).toBeVisible()
  await (design === 'classic' || isPhone(page) ? sheet : root(page).getByRole('complementary', { name: 'Filters' })).getByRole('button', { name: dollars, exact: true }).click()
  return sheet
}

test.describe('the default design: dishes and stores', () => {
  test('without a saved design the page is `dishes`; with `classic` it is the other', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    await page.goto(`${SEARCH_PATH}&business_search_template=classic`, { waitUntil: 'domcontentloaded' })
    await ready(page, 'classic')
    finish(app, net)
  })

  test('a letter suggests, three letters search; the carousels are only before typing', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { sections: CAROUSELS })
    await ready(page, 'dishes')
    await expect(page.getByRole('heading', { name: 'Top Businesses' })).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole('heading', { name: 'Everyone\'s favorite' })).toBeVisible()
    await field(page).click()
    await field(page).pressSequentially('p', { delay: 30 })
    const list = page.getByRole('listbox', { name: 'Suggestions' })
    await expect(list).toBeVisible()
    // stores, dishes and types that begin or contain the letter, from what is loaded: nothing new asked of the API
    await expect(list.getByRole('option').first()).toBeVisible()
    await expect(list.getByRole('group', { name: 'Stores' })).toBeVisible()
    await expect(list.getByRole('group', { name: 'Types' })).toBeVisible()
    await page.waitForTimeout(700)
    expect(searchesWith(net, 'term', 'p'), 'a one-letter search sent to the API').toHaveLength(0)
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toHaveCount(0)
    await field(page).pressSequentially('iz', { delay: 30 })
    await expect.poll(() => searchesWith(net, 'term', 'piz').length, { timeout: 15_000 }).toBeGreaterThan(0)
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Top Businesses' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Everyone\'s favorite' })).toHaveCount(0)
    // with the dishes loaded, a dish suggests with its photo, drawn from the address the API gave
    await field(page).click()
    await expect(page.getByRole('listbox', { name: 'Suggestions' }).getByRole('group', { name: 'Dishes' }).locator('.thumb').first()).toHaveCSS('background-image', /synthetic-business-header\.svg/)
    await field(page).press('Escape')
    // clearing the term brings them back
    await field(page).clear()
    await expect(page.getByRole('heading', { name: 'Everyone\'s favorite' })).toBeVisible({ timeout: 15_000 })
    finish(app, net)
  })

  test('chips All · Dishes · Stores with their numbers, each one shows what it says', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    await typeTerm(page, net, 'piz')
    const all = await chipNumber(page, 'All')
    const dishes = await chipNumber(page, 'Dishes')
    const stores = await chipNumber(page, 'Stores')
    expect(dishes, 'dishes with "piz" in their name (the open stores)').toBe(8)
    expect(stores, 'stores that answered "piz"').toBe(5)
    expect(all, 'All is dishes plus stores').toBe(dishes + stores)
    // dishes are to compare: two to a row on a phone (not one photo per row), four at most on a wide screen
    const tops = await dishesCards(page).evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top + window.scrollY)))
    expect(tops.filter((top) => top === tops[0]).length, 'dishes in the first row').toBe(widthOf(page) < 576 ? 2 : 4)
    await page.getByRole('button', { name: `Dishes ${dishes}` }).click()
    await expect(dishesCards(page)).toHaveCount(dishes)
    await expect(root(page).getByRole('heading', { level: 2, name: 'Stores' })).toHaveCount(0)
    await page.getByRole('button', { name: `Stores ${stores}` }).click()
    await expect(dishesCards(page)).toHaveCount(0)
    await expect(root(page).getByRole('heading', { level: 2, name: 'Stores' })).toBeVisible()
    await expect(root(page).getByRole('heading', { level: 3, name: 'Dono Pizza' })).toHaveCount(1)
    finish(app, net)
  })

  test('the last five searches stay in this browser, also without a session, and Clear forgets them', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { recents: RECENTS })
    await ready(page, 'dishes')
    expect((await page.evaluate(() => window.localStorage.getItem('token'))), 'no session').toBeNull()
    const block = root(page).locator("[data-doc-section='business-search-recents']")
    await expect(block.locator('li')).toHaveCount(5)
    await expect(block.getByText('a sixth one')).toHaveCount(0)
    // repeating one searches it now
    await block.getByRole('button', { name: 'sushi', exact: true }).click()
    await expect(field(page)).toHaveValue('sushi')
    await expect.poll(() => searchesWith(net, 'term', 'sushi').length, { timeout: 15_000 }).toBeGreaterThan(0)
    expect(JSON.parse(await page.evaluate((key) => window.localStorage.getItem(key), RECENTS_KEY))[0], 'the one searched goes to the top').toBe('sushi')
    await field(page).clear()
    await field(page).press('Escape')
    await expect(block.locator('li')).toHaveCount(5)
    await block.getByRole('button', { name: 'Clear', exact: true }).click()
    await expect(block.getByText('Your last searches will show up here.')).toBeVisible()
    expect(JSON.parse(await page.evaluate((key) => window.localStorage.getItem(key), RECENTS_KEY))).toEqual([])
    finish(app, net)
  })

  test('a search with Enter is remembered, newest first and never twice', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { recents: ['pizza', 'sushi'] })
    await ready(page, 'dishes')
    await field(page).click()
    await field(page).pressSequentially('sushi')
    await field(page).press('Enter')
    await field(page).press('ControlOrMeta+A')
    await field(page).pressSequentially('subway')
    await field(page).press('Enter')
    expect(JSON.parse(await page.evaluate((key) => window.localStorage.getItem(key), RECENTS_KEY))).toEqual(['subway', 'sushi', 'pizza'])
    finish(app, net)
  })

  test('the filters and the order of the page ask the API and say how many results they leave', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    const sheet = await pickPrice(page, 'dishes', 2)
    await expect.poll(() => searchesWith(net, 'price_level', '2').length, { timeout: 15_000 }).toBeGreaterThan(0)
    if (isPhone(page)) {
      // four of the six stores cost two dollars
      await expect(sheet.getByRole('button', { name: 'See 4 results' })).toBeVisible()
      await sheet.getByRole('button', { name: 'See 4 results' }).click()
      await expect(sheet).toBeHidden()
    }
    await expect(root(page).getByText('4 stores').first()).toBeVisible()
    await page.locator("[data-doc-control='business-search-sort']").click()
    await page.getByRole('radio', { name: 'Delivery time' }).click()
    await expect.poll(() => searchesWith(net, 'orderBy', 'delivery_time').length, { timeout: 15_000 }).toBeGreaterThan(0)
    await expect(page.locator("[data-doc-control='business-search-sort']")).toContainText('Sort: Delivery time')
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(root(page).getByText('6 stores').first()).toBeVisible()
    finish(app, net)
  })

  test('with a term the filters stay in reach: the Filters button with how many are on on a phone, the column on a wide screen', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    await typeTerm(page, net, 'piz')
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible()
    if (!isPhone(page)) {
      const aside = root(page).getByRole('complementary', { name: 'Filters' })
      await expect(aside).toBeVisible()
      // the sliders of the column keep their thumb and origin dot inside it (the column scrolls: what sticks out is cut)
      expect(await aside.evaluate((el) => [...el.querySelectorAll('*:not(input)')].filter((node) => node.getBoundingClientRect().right > el.getBoundingClientRect().right + 0.5 || node.getBoundingClientRect().left < el.getBoundingClientRect().left - 0.5).map((node) => `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 40)} ${Math.round(node.getBoundingClientRect().right - el.getBoundingClientRect().right)}`)), 'what sticks out of the column of filters').toEqual([])
      return finish(app, net)
    }
    const button = page.getByRole('button', { name: /^Filters/ })
    await expect(button).toBeVisible()
    await expect(button).toHaveText('Filters')
    const sheet = await pickPrice(page, 'dishes', 2)
    await expect.poll(() => net.searches.filter((url) => url.searchParams.get('term') === 'piz' && url.searchParams.get('price_level') === '2').length, { timeout: 15_000 }).toBeGreaterThan(0)
    await sheet.getByRole('button', { name: /^(See \d+ results?|View Results)$/ }).click()
    await expect(sheet).toBeHidden()
    await expect(button).toHaveText('Filters (1)')
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(button).toHaveText('Filters')
    await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    finish(app, net)
  })

  test('nothing found says what was searched and offers the way out: Clear search, Clear filters', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    await typeTerm(page, net, 'zzzz')
    await expect(page.getByRole('heading', { name: 'We couldn’t find “zzzz”' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    await expectCommon(page, 'not found')
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(root(page).getByText('All stores')).toBeVisible({ timeout: 15_000 })
    await expect(field(page)).toHaveValue('')
    // with a filter on, the filter is the other way out
    await typeTerm(page, net, 'chicken')
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible()
    const sheet = await pickPrice(page, 'dishes', 3)
    if (isPhone(page)) await sheet.getByRole('button', { name: /^(See \d+ results?|View Results)$/ }).click()
    await expect(page.getByRole('heading', { name: 'We couldn’t find “chicken”' })).toBeVisible({ timeout: 15_000 })
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.getByRole('button', { name: /^All \d+$/ })).toBeVisible({ timeout: 15_000 })
    finish(app, net)
  })

  test('one store reads "1 store"; many stores come 25 at a time', async ({ app, page }) => {
    const one = await open({ app, page }, SEARCH_PATH, { dataset: 'one' })
    await ready(page, 'dishes')
    await expect(root(page).getByText('1 store', { exact: true }).first()).toBeVisible()
    await expect(root(page).getByText(/\b1 stores\b/)).toHaveCount(0)
    await expect(storeHeading(page, 'Dono Pizza')).toHaveCount(1)
    await expectCommon(page, 'one store')
    finish(app, one)
  })

  test('many stores: 25 first, the rest on request', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { dataset: 'many' })
    await ready(page, 'dishes')
    const rows = root(page).locator("[data-doc-section='business-search-results'] h3")
    await expect(rows).toHaveCount(25)
    const more = page.locator("[data-doc-control='business-list-load-more']")
    await expect(more.getByText('Showing 25 of 60')).toBeVisible()
    await more.getByRole('button').click()
    await expect(rows).toHaveCount(50)
    await expectCommon(page, 'many stores')
    finish(app, net)
  })

  test('a dish heart without a session asks to log in and writes nothing', async ({ app, page }) => {
    // `auth_template=classic` (development override): the window; the theme's default sign in is the /acceso page
    const net = await open({ app, page }, `${SEARCH_PATH}&auth_template=classic`)
    await ready(page, 'dishes')
    await typeTerm(page, net, 'piz')
    await dishesCards(page).first().getByRole('button', { name: /^Favorite:/ }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    finish(app, net)
  })

  test('the Map toggle moves the page to ?view=map and back', async ({ app, page }) => {
    const net = await open({ app, page })
    await ready(page, 'dishes')
    await page.getByRole('radio', { name: 'Map' }).first().check()
    await expect(page).toHaveURL(/view=map/)
    await expect(root(page)).toHaveAttribute('data-doc-state', 'map')
    await page.getByRole('radio', { name: 'List' }).first().check()
    await expect(page).not.toHaveURL(/view=map/)
    await expect(root(page)).toHaveAttribute('data-doc-state', 'results')
    finish(app, net)
  })

  test('a pin of the map opens its store', async ({ app, page }) => {
    const net = await open({ app, page }, `${SEARCH_PATH}&view=map`)
    await ready(page, 'dishes')
    await expect(page.locator("[data-doc-control='business-search-map-marker']").first()).toBeVisible({ timeout: 15_000 })
    await page.evaluate(() => {
      window.__attempts = []
      window.history.pushState = (_state, _title, url) => { window.__attempts.push(String(url)) }
      window.history.replaceState = (_state, _title, url) => { window.__attempts.push(String(url)) }
    })
    await page.locator("[data-doc-control='business-search-map-marker']").first().click()
    await expect.poll(() => page.evaluate(() => window.__attempts)).toContain('/store/dono-pizza')
    finish(app, net)
  })
})

test.describe('the classic design: each store once, with its dishes', () => {
  test('"piz": every store is one block with the dishes that matched under it', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { template: 'classic' })
    await ready(page, 'classic')
    await typeTerm(page, net, 'piz')
    for (const name of ['Dono Pizza', 'Wrap House', 'Sushi Zen', 'Closed Pizzeria']) await expect(storeHeading(page, name), `${name} once`).toHaveCount(1)
    // the dishes of a store are under it (three, and a way to the rest), not in a grid of their own
    const strip = root(page).getByRole('group', { name: 'Dishes in Dono Pizza' })
    await expect(strip.locator("[data-doc-section='business-search-dish']")).toHaveCount(3)
    await expect(strip.getByRole('button', { name: 'See all 4 in the store' })).toBeVisible()
    await expect(root(page).getByRole('heading', { level: 2, name: 'Dishes' })).toHaveCount(0)
    // the closed store has its own title and no dish a customer cannot order
    await expect(root(page).getByRole('heading', { level: 3, name: 'Closed now · 1' })).toBeVisible()
    await expect(root(page).getByText('5 stores').first()).toBeVisible()
    finish(app, net)
  })

  test('the filters are chips: a price opens its sheet with "See N results"; the order and open now work', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { template: 'classic' })
    await ready(page, 'classic')
    const sheet = await pickPrice(page, 'classic', 2)
    await expect.poll(() => searchesWith(net, 'price_level', '2').length, { timeout: 15_000 }).toBeGreaterThan(0)
    await expect(sheet.getByRole('button', { name: 'See 4 results' })).toBeVisible()
    await sheet.getByRole('button', { name: 'See 4 results' }).click()
    await expect(sheet).toBeHidden()
    await expect(page.locator("[data-doc-control='business-filter-price-range']")).toHaveText('Price: $$')
    await page.locator("[data-doc-control='business-search-sort']").click()
    await page.getByRole('radio', { name: 'Delivery time' }).click()
    await expect.poll(() => searchesWith(net, 'orderBy', 'delivery_time').length, { timeout: 15_000 }).toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Open now' }).click()
    await expect(storeHeading(page, 'Closed Pizzeria')).toHaveCount(0)
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(root(page).getByText('6 stores').first()).toBeVisible()
    finish(app, net)
  })

  test('the carousels are only before typing', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { template: 'classic', sections: CAROUSELS })
    await ready(page, 'classic')
    await expect(page.getByRole('heading', { name: 'Everyone\'s favorite' })).toBeVisible({ timeout: 15_000 })
    await typeTerm(page, net, 'piz')
    await expect(page.getByRole('heading', { name: 'Everyone\'s favorite' })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Top Businesses' })).toHaveCount(0)
    finish(app, net)
  })

  test('nothing found: Clear search, and a store of the term that has no dish shows its menu', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { template: 'classic' })
    await ready(page, 'classic')
    await typeTerm(page, net, 'zzzz')
    await expect(page.getByRole('heading', { name: 'We couldn’t find “zzzz”' })).toBeVisible()
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(root(page).getByText('All stores')).toBeVisible({ timeout: 15_000 })
    // "subway" names a store: its block says its dishes come from the menu
    await typeTerm(page, net, 'subway')
    await expect(storeHeading(page, 'Subway')).toHaveCount(1)
    await expect(root(page).getByText('From the menu')).toBeVisible()
    finish(app, net)
  })

  test('one store and many stores', async ({ app, page }) => {
    const one = await open({ app, page }, SEARCH_PATH, { template: 'classic', dataset: 'one' })
    await ready(page, 'classic')
    await expect(root(page).getByText('1 store', { exact: true }).first()).toBeVisible()
    await expectCommon(page, 'classic one store')
    finish(app, one)
  })

  test('many stores: 25 first, the rest on request', async ({ app, page }) => {
    const net = await open({ app, page }, SEARCH_PATH, { template: 'classic', dataset: 'many' })
    await ready(page, 'classic')
    const rows = root(page).locator("[data-doc-section='business-search-results'] h3")
    await expect(rows).toHaveCount(25)
    await page.locator("[data-doc-control='business-list-load-more']").getByRole('button').click()
    await expect(rows).toHaveCount(50)
    await expectCommon(page, 'classic many stores')
    finish(app, net)
  })
})

test.describe('without an address', () => {
  test('the page asks for it in its place, keeps the term and opens the address window', async ({ app, page }) => {
    const net = await open({ app, page }, '/business_search?term=pizza', { address: false })
    await expect(root(page)).toHaveAttribute('data-doc-state', 'no-address', { timeout: 20_000 })
    await page.getByRole('button', { name: 'Type your address' }).click()
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 })
    expect(new URL(page.url()).search, 'the term stays in the link').toBe('?term=pizza')
    await expect(page.getByRole('dialog').getByRole('textbox').first()).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    finish(app, net)
  })
})

// ── 3. right to left and text 40 % bigger ──────────────────────────────────────────────────────────────────────────
const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

// each route in the state where it is most crowded: [name, route, options, what to do once it is drawn]
const CROWDED = [
  { name: 'dishes · "piz"', design: 'dishes', template: undefined, route: SEARCH_PATH, term: 'piz' },
  { name: 'classic · "piz"', design: 'classic', template: 'classic', route: SEARCH_PATH, term: 'piz' },
  { name: 'dishes idle with filters sheet', design: 'dishes', template: undefined, route: SEARCH_PATH, filters: true },
  { name: 'without an address', design: null, template: undefined, route: '/business_search?term=pizza', address: false },
  { name: 'map', design: 'dishes', template: undefined, route: `${SEARCH_PATH}&view=map` }
]

test.describe('right to left and text 40 % bigger', () => {
  for (const crowded of CROWDED) {
    for (const rtl of [false, true]) {
      test(`${crowded.name}: text 40 % bigger${rtl ? ' in Arabic (rtl)' : ''}: nothing sticks out, nothing is cut`, async ({ app, page }, testInfo) => {
        const net = await open({ app, page }, crowded.route, { template: crowded.template, address: crowded.address, rtl, recents: RECENTS })
        if (crowded.design) await ready(page, crowded.design)
        else await expect(root(page)).toHaveAttribute('data-doc-state', 'no-address', { timeout: 20_000 })
        if (rtl) {
          await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
          await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
        }
        await bigText(page)
        if (crowded.term) await typeTerm(page, net, crowded.term)
        if (crowded.route.includes('view=map')) await expect(page.locator("[data-doc-section='business-search-map'] [data-doc-map-ready='true']")).toBeVisible({ timeout: 15_000 })
        if (crowded.filters) {
          if (isPhone(page)) await page.getByRole('button', { name: new RegExp(`^${rtl ? arabicDictionary().FILTERS : 'Filters'}`) }).click()
          await expect(isPhone(page) ? page.locator("[data-doc-section='business-search-filter-dialog']") : root(page).getByRole('complementary', { name: rtl ? arabicDictionary().FILTERS : 'Filters' })).toBeVisible()
        }
        await expectNoHorizontalScroll(page, `${crowded.name} ${rtl ? 'rtl ' : ''}+40%`)
        expect(await outOfPlace(page), `${crowded.name} +40%: what is out of place`).toEqual([])
        expect(await smallTargets(page), `${crowded.name} +40%: controls under 44x44`).toEqual([])
        await shot(page, `big-${crowded.name.replace(/[^a-z0-9]+/gi, '-')}${rtl ? '-rtl' : ''}-${testInfo.project.name}`)
        finish(app, net)
      })
    }
  }
})
