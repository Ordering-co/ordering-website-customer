import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { designValues } from '../../scripts/design/skeletons.mjs'
import { withoutSiteGlobals } from './landing-dev-globals.js'

// the home of a franchise, variant `brand` of components.landing.base.franchise_home ("Brand with a
// finder", also the home of a site that never chose one): the hero with the finder, the stores under it by
// components.store_selector.base.layout (`cards` or `nearest`), the favorites without a price, the brand's story, the
// finder's two ways out and the stores that take phone orders only. Three designs (classic, menu, magazine), three
// themes, 390 and 1440 px, 1, 4 and 12 stores, with and without brand content. The skeletons of both variants are drawn
// by retrying the franchise's stores late (the last tests).
// Runs against a Vite dev server of this checkout: DS_REVIEW_ORIGIN=http://127.0.0.1:<port>, with the config of the design specs:
//   DS_REVIEW_ORIGIN=http://127.0.0.1:5184 pnpm exec playwright test --config=playwright.design.config.js \
//     e2e/design/landing-franchise-home.spec.js --timeout=60000 --global-timeout=900000 --retries=0
// The API is the project's real one (GET only; every write is aborted and listed). first_load carries the theme and the
// site's settings, and `franchises/<id>/businesses` (api-core has not deployed it) answers with the project's real store
// plus invented ones, so the cards, statuses and distances are the same in every run. The dev server does not render
// on the server: the first paint is covered by src/pages/Landing/ssr/__tests__/renderFranchiseHome.test.jsx.
// Screenshots (at most one per case and width) go to LANDING_SHOTS_DIR when it is set, never into the repo.
const origin = process.env.DS_REVIEW_ORIGIN
const shotsDir = process.env.LANDING_SHOTS_DIR
const STORE = process.env.LANDING_STORE
const REVIEW_API = process.env.LANDING_API
test.skip(!origin || !STORE || !REVIEW_API, 'Set DS_REVIEW_ORIGIN, LANDING_STORE and LANDING_API for a test project')
const FRANCHISE = 9001
const NAME = 'Casa Lupita'
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
const isReviewApi = (url) => Boolean(REVIEW_API && url.startsWith(REVIEW_API.replace(/\/$/, '') + '/'))
const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
// Mapbox's forward geocoding is never called for real (the project has a token): it knows one place and no other
const MAPBOX = /^https:\/\/api\.mapbox\.com\/search\/geocode\/v6\/forward/
const PLACED = { q: '1 Main St', lat: 20.6736, lng: -103.344 }
const STORE_PARAMS = 'id,name,slug,address,address_notes,location,phone,schedule,timezone,logo,header,open,today'
const PRICE = /[$€£¥]\s?\d|\d+[.,]\d{2}\b/
const HEADLINE = 'Casa Lupita Kitchen'
const STORY = ['Since 1998 the Lupita family has cooked on one rule: nothing leaves the kitchen that we would not serve at home.', 'Every salsa is made each morning.']
const ABOUT = 'A neighbourhood kitchen that cooks everything from scratch, every day.'
// the values of the design the builder offers (the registry's skeleton check reads this call)
const HOMES = designValues('components.landing.base.franchise_home')
const CITIES = ['Zapopan', 'Tlaquepaque', 'Tonala', 'Tlajomulco', 'Chapala', 'Ajijic', 'Tequila', 'Ameca', 'Lagos', 'Sayula', 'Autlan']

let envelopes
let expected
let real
const observed = {}

// A week of the API's shape (index 0 = Sunday): `lapse(day)` is that day's lapses, [] closes it.
const week = (lapse) => Array.from({ length: 7 }, (_, day) => {
  const lapses = lapse(day)
  return { enabled: lapses.length > 0, lapses }
})
const allDay = [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }]
const workday = [{ open: { hour: 9, minute: 0 }, close: { hour: 17, minute: 0 } }]
const weekdayIn = (timezone) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  .indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: timezone }).format(new Date()))

// The project's real store (the main one: its page, dishes and photos are read for real) and `count - 1` invented ones.
// Store 1 takes phone orders only and has a phone, store 2 takes phone orders only and has none, store 3 says it takes
// online orders; the others (and the real one) do not carry the field, as the API does not send it yet.
const storesOf = (count) => [real, ...Array.from({ length: count - 1 }, (_, index) => {
  const n = index + 1
  const city = CITIES[(n - 1) % CITIES.length]
  const kind = n % 3
  const timezone = ['America/New_York', 'Asia/Tokyo', 'America/Mexico_City'][kind]
  return {
    id: 9100 + n,
    name: `${NAME} ${city}`,
    slug: `casa-lupita-${city.toLowerCase()}`,
    address: `${n} Calle de Prueba, ${city}, JAL 4510${n % 10}`,
    address_notes: null,
    location: { lat: 20.6 + n / 50, lng: -103.4 + n / 80, zipcode: '45100', zoom: 15 },
    phone: n === 1 ? '(555) 010-0101' : null,
    timezone,
    schedule: week((day) => (kind === 0 ? allDay : kind === 1 ? (day === weekdayIn(timezone) ? [] : workday) : workday)),
    open: true,
    logo: null,
    header: null,
    ...(n === 1 || n === 2 ? { online_ordering: false } : n === 3 ? { online_ordering: true } : {})
  }
})]

const BRAND_PLAIN = { logo: '', cover: '', headline: '', story: '' }

// one case: what the page boots with
const caseName = (c) => `${c.template} ${c.theme} ${c.layout || 'default'} ${c.count} stores ${c.brand ? 'brand content' : 'no brand content'}`

const themeFor = (c) => {
  const envelope = structuredClone(envelopes[c.theme])
  const brand = c.brand ? { logo: real.logo, cover: real.header.replace('w_1600', 'w_1200'), headline: HEADLINE, story: STORY.join('\n\n') } : BRAND_PLAIN
  envelope.values = {
    ...envelope.values,
    site: { ...envelope.values.site, experience: 'full_website', mode: 'franchise', franchise_id: FRANCHISE, main_store: real.id, name: c.unnamed ? '' : NAME, brand },
    components: {
      ...envelope.values.components,
      landing: { ...envelope.values.components?.landing, base: { ...envelope.values.components?.landing?.base, template: c.template, ...(c.home ? { franchise_home: c.home } : {}) } },
      ...(c.layout ? { store_selector: { ...envelope.values.components?.store_selector, base: { ...envelope.values.components?.store_selector?.base, layout: c.layout } } } : {})
    }
  }
  return envelope
}

// Every API read is real (GET only) with the patches above; `gate` (a promise) holds the franchise's stores back.
const open = async (page, c, width, { gate, settle = true, touch } = {}) => {
  const errors = []
  const blocked = []
  const failed = []
  const stores = storesOf(c.count)
  const envelope = themeFor(c)
  if (!touch) await page.setViewportSize({ width, height: 900 })
  await page.routeWebSocket('**/*', (socket) => socket.close())
  await page.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (WRITES.has(request.method())) {
      blocked.push(`${request.method()} ${url.pathname}`)
      return route.abort()
    }
    if (MAPBOX.test(request.url())) {
      const known = url.searchParams.get('q') === PLACED.q
      return route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*' },
        json: { features: known ? [{ geometry: { coordinates: [PLACED.lng, PLACED.lat] } }] : [] }
      })
    }
    if (!isReviewApi(request.url())) return route.continue()
    if (url.pathname.endsWith('/frontends/first_load')) {
      const response = await route.fetch()
      const body = await response.json()
      body.result.theme = envelope
      return route.fulfill({ response, json: body })
    }
    if (url.pathname.endsWith(`/franchises/${FRANCHISE}/businesses`)) {
      if (gate) await gate
      return route.fulfill({
        status: 200,
        headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
        json: { error: false, result: stores, pagination: { total_pages: 1 } }
      })
    }
    // the store has a description and no story of its own: the home tells the main store's story only when there is one
    if (/\/business\/[^/]+$/.test(url.pathname) && (url.searchParams.get('params') || '').includes('about')) {
      const response = await route.fetch()
      const body = await response.json()
      if (body.result && !String(body.result.about || '').trim()) body.result.about = ABOUT
      return route.fulfill({ response, json: body })
    }
    if (/\/business\/\d+\/products$/.test(url.pathname)) {
      const response = await route.fetch()
      const body = await response.json()
      if (Array.isArray(body.result) && !body.result.some((product) => product.featured)) {
        body.result.slice(0, 4).forEach((product) => { product.featured = true })
      }
      return route.fulfill({ response, json: body })
    }
    return route.continue()
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('response', (response) => {
    // the project has no navigation links to read (header and footer ask for them on every page: it is the same without this home)
    if (isReviewApi(response.url()) && response.status() >= 400 && !/\/site_content\/navigation$/.test(new URL(response.url()).pathname)) failed.push(`${response.status()} ${new URL(response.url()).pathname}`)
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const where = message.location().url || ''
    // a failed third-party or CDN request logs from its own URL: only the app's own errors count
    if (where && !where.startsWith(origin) && !where.startsWith('data:')) return
    // the closed dev websocket (HMR) and a third-party CORS refusal (ipapi.co) are the harness's and the network's, not the page's
    if (/^\[vite\]|^WebSocket connection to|blocked by CORS policy/.test(message.text())) return
    errors.push(`console: ${message.text()}`)
  })
  await withoutSiteGlobals(page, origin)
  await page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' })
  if (settle) {
    await expect(page.locator('#landing-hero h1').first()).toBeAttached({ timeout: 30000 })
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30000 })
  }
  return { errors, blocked, failed, stores }
}

const comparable = (family) => family.split(',')[0].replace(/["']/g, '').trim().toLowerCase()

test.beforeAll(async ({ browser, playwright }) => {
  // the real store of the project, read (GET) as the franchise list would give it
  const root = REVIEW_API.replace(/\/$/, '')
  const api = await playwright.request.newContext()
  const response = await api.get(`${root}/business/${STORE}?params=${STORE_PARAMS}`)
  const body = await response.json()
  await api.dispose()
  expect(body.error, 'the real store reads').toBe(false)
  real = body.result
  expect(real.id).toBeTruthy()
  expect(real.logo && real.header, 'the real store has a logo and a header to use as the brand\'s').toBeTruthy()

  const page = await browser.newPage()
  await page.route('**/*', (route) => (WRITES.has(route.request().method()) ? route.abort() : route.continue()))
  await page.goto(origin, { waitUntil: 'domcontentloaded' })
  const built = await page.evaluate(async ({ themes }) => {
    const { THEME_ENVELOPES } = await import('../../../../../../../../src/ui/src/design-system/preview/themes.js')
    const { buildAppTheme } = await import('../../../../../../../../src/utils/appTheme.js')
    const rgb = (color) => {
      const probe = document.createElement('i')
      probe.style.color = color
      document.body.append(probe)
      const value = getComputedStyle(probe).color
      probe.remove()
      return value
    }
    const result = { envelopes: {}, expected: {} }
    for (const id of themes) {
      const envelope = structuredClone(THEME_ENVELOPES[id])
      const theme = buildAppTheme(null, envelope)
      const colors = theme.css.tokens.color
      result.expected[id] = {
        buttonBg: rgb(colors.primary),
        buttonFg: rgb(colors.on_primary),
        heading: theme.css.fonts.heading.name.toLowerCase(),
        body: theme.css.fonts.body.name.toLowerCase()
      }
      result.envelopes[id] = envelope
    }
    return result
  }, { themes: THEMES })
  envelopes = built.envelopes
  expected = built.expected
  await page.close()
})

// ---- what the browser measures ----------------------------------------------------------------------------------

// WCAG contrast of a node's text over what is behind it (its own background and its ancestors', composited), in the page
const contrastOf = (node) => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = '#000'
    canvas.fillStyle = color
    canvas.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const layers = []
  let image = false
  for (let el = node; el; el = el.parentElement) {
    const style = getComputedStyle(el)
    if (style.backgroundImage !== 'none') image = true
    const color = rgba(style.backgroundColor)
    if (color[3] > 0) layers.push(color)
  }
  let base = [255, 255, 255]
  for (const [r, g, b, a] of layers.reverse()) base = [r * a + base[0] * (1 - a), g * a + base[1] * (1 - a), b * a + base[2] * (1 - a)]
  const [fr, fg, fb, fa] = rgba(getComputedStyle(node).color)
  const text = [fr * fa + base[0] * (1 - fa), fg * fa + base[1] * (1 - fa), fb * fa + base[2] * (1 - fa)]
  const lum = (c) => {
    const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [hi, lo] = [lum(text), lum(base)].sort((a, b) => b - a)
  const style = getComputedStyle(node)
  const size = parseFloat(style.fontSize)
  const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
  return { ratio: (hi + 0.05) / (lo + 0.05), need: large ? 3 : 4.5, image, text: node.textContent.trim().slice(0, 30) }
}

// text that its box cuts, content that leaves the page and images that did not load, within `root`
const defectsIn = (rootSelector) => {
  const root = document.querySelector(rootSelector)
  if (!root) return { missing: rootSelector }
  const cut = []
  const outside = []
  for (const el of root.querySelectorAll('*')) {
    const style = getComputedStyle(el)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    const box = el.getBoundingClientRect()
    if (box.width === 0 && box.height === 0) continue
    if (style.position !== 'absolute' && box.right > window.innerWidth + 1) outside.push(`${el.tagName.toLowerCase()} right ${Math.round(box.right)}`)
    // a deliberate line clamp (a dish's description) ends with an ellipsis: it is not text cut by accident
    const clamped = (style.webkitLineClamp || style.lineClamp || 'none') !== 'none'
    const clips = !clamped && (style.overflowX !== 'visible' || style.overflowY !== 'visible')
    if (clips && el.textContent.trim() && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1) && !/sr-only|visually/.test(el.className) && style.position !== 'absolute') {
      cut.push(`${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 30)}" ${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight}`)
    }
  }
  const broken = [...root.querySelectorAll('img')]
    .filter((img) => img.getBoundingClientRect().width > 0 && img.getAttribute('alt') !== 'Map of our locations')
    .filter((img) => !img.complete || img.naturalWidth === 0)
    .map((img) => img.getAttribute('src')?.slice(0, 80))
  return { cut, outside, broken }
}

const focusInfo = (node) => {
  const own = (el) => {
    const style = getComputedStyle(el)
    return (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none'
  }
  // the radio is a hidden input: the ring is its label's or its group's
  let ring = own(node)
  for (let el = node.parentElement, n = 0; !ring && el && n < 3; el = el.parentElement, n++) ring = own(el)
  return {
    role: node.getAttribute('role') || node.tagName.toLowerCase(),
    type: node.getAttribute('type'),
    name: node.getAttribute('aria-label') || node.labels?.[0]?.innerText || node.innerText || node.value || '',
    checked: node.checked ?? (node.hasAttribute('aria-checked') ? node.getAttribute('aria-checked') === 'true' : null),
    ring
  }
}

const scrollThrough = async (page) => {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((resolve) => setTimeout(resolve, 100)) }
    window.scrollTo(0, 0)
  })
  await page.waitForLoadState('networkidle').catch(() => {})
}

// the page's "Our locations" link: the header's, or on a phone the one in the sheet behind "Menu"
const ourLocationsLink = async (page, width) => {
  const header = page.locator('header[data-landing-chrome="header"]')
  const inline = header.getByRole('link', { name: 'Our locations', exact: true })
  // the magazine's links stay in its bar at any width
  if (width >= 768 || (await inline.isVisible())) return { link: inline, close: async () => {} }
  await header.getByRole('button', { name: 'Menu', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Menu', exact: true })
  return { link: sheet.getByRole('link', { name: 'Our locations', exact: true }), close: async () => { await page.keyboard.press('Escape'); await expect(sheet).toHaveCount(0) } }
}

// ---- the cases: every design x 2 themes x 2 widths, the stores and brand content spread over them ---------------------

const CASES = [
  { template: 'classic', theme: 'defaults', layout: 'cards', home: 'brand', count: 4, brand: true },
  { template: 'classic', theme: 'grill', layout: 'nearest', count: 12, brand: false },
  { template: 'classic', theme: 'cafe', count: 1, brand: true },
  { template: 'menu', theme: 'defaults', layout: 'nearest', home: 'brand', count: 4, brand: false },
  { template: 'menu', theme: 'grill', layout: 'cards', count: 12, brand: true },
  { template: 'menu', theme: 'cafe', layout: 'nearest', count: 1, brand: false },
  { template: 'magazine', theme: 'defaults', layout: 'cards', count: 12, brand: false },
  { template: 'magazine', theme: 'grill', layout: 'nearest', home: 'brand', count: 4, brand: true },
  { template: 'magazine', theme: 'cafe', layout: 'cards', count: 4, brand: false }
]

for (const c of CASES) {
  for (const width of WIDTHS) {
    test(`brand home, ${caseName(c)} at ${width}px`, async ({ page }) => {
      const { errors, blocked, failed, stores } = await open(page, c, width)
      const want = expected[c.theme]
      const layout = c.layout || 'cards'
      const key = `${caseName(c)}@${width}`
      observed[key] = {}

      // the hero: the brand variant, its only h1 (the brand's headline, else the site's name) and the finder
      const hero = page.locator('#landing-hero')
      await expect(hero).toHaveAttribute('data-franchise-home', 'brand')
      await expect(page.locator('h1:visible')).toHaveCount(1)
      const h1 = hero.locator('h1')
      await expect(h1).toHaveText(c.brand ? HEADLINE : NAME)
      await expect(page.locator('[data-landing-section="hero"]')).toHaveCount(1)
      const finder = hero.locator('[data-franchise-finder]')
      await expect(finder.getByRole('heading', { level: 2, name: `Find your ${NAME}` })).toBeVisible()
      for (const name of ['Delivery', 'Pickup']) await expect(finder.getByRole('radio', { name })).toBeAttached()
      await expect(finder.getByRole('textbox', { name: 'Enter your address or ZIP' })).toBeVisible()
      await expect(finder.getByRole('button', { name: 'Find', exact: true })).toBeVisible()
      await expect(finder.getByRole('button', { name: 'Use my location' })).toBeVisible()

      // the cover: the brand's, else the main store's; its block exists, has a size and no gap is left by a missing one
      await page.waitForFunction(() => [...document.querySelectorAll('#landing-hero img')].every((img) => img.complete), null, { timeout: 15000 }).catch(() => {})
      const cover = await hero.evaluate((node) => {
        // the cover is the hero's largest image (the logo on its plate is the other one)
        const img = [...node.querySelectorAll('img')].sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0]
        const grid = node.querySelector('div')
        return {
          img: img ? { src: img.currentSrc, ok: img.complete && img.naturalWidth > 0, w: Math.round(img.getBoundingClientRect().width), h: Math.round(img.getBoundingClientRect().height) } : null,
          cells: [...grid.children].map((cell) => Math.round(cell.getBoundingClientRect().height))
        }
      })
      observed[key].cover = cover.img
      expect.soft(cover.img, 'the hero has a cover (the brand\'s or the main store\'s)').toBeTruthy()
      expect.soft(cover.img?.ok, 'the cover loaded').toBe(true)
      expect.soft(cover.img?.h, 'the cover has a height').toBeGreaterThan(100)
      expect.soft(Math.min(...cover.cells), 'no empty cell in the hero\'s grid').toBeGreaterThan(40)
      // the brand's cover is the store's header with another width: it is the brand's that is painted
      if (c.brand) expect.soft(cover.img?.src, 'the brand\'s cover wins over the store\'s').toContain('w_1200')
      else expect.soft(cover.img?.src, 'without a brand cover, the main store\'s header').toContain('w_1600')

      // layout of the stores
      const header = page.locator('header[data-landing-chrome="header"]')
      await expect(header).toHaveCount(1)
      if (layout === 'cards') {
        const section = page.locator('[data-landing-section="locations"]')
        await expect(section, 'the cards are the page\'s only locations section').toHaveCount(1)
        await expect(page.locator('[data-franchise-strip]')).toHaveCount(0)
        await expect(section.getByRole('heading', { level: 2 })).toHaveText(`Pick your ${NAME}`)
        await expect(page.locator('main').getByRole('heading', { level: 2, name: 'Our locations' })).toHaveCount(0)
        await expect(section.locator('ul > li')).toHaveCount(c.count)
        if (c.count > 1) await expect(section).toContainText(`${c.count} locations`)
        else await expect(section).toContainText('1 location')
        // the hero comes first and the cards follow it
        const order = await page.evaluate(() => [...document.querySelectorAll('[data-landing-section]')].map((el) => el.getAttribute('data-landing-section')))
        expect(order.indexOf('hero')).toBeLessThan(order.indexOf('locations'))
        // the header's "Our locations" goes to them
        const { link, close } = await ourLocationsLink(page, width)
        await expect(link).toHaveAttribute('href', '#landing-locations')
        await link.click()
        await close()
        await expect(section).toBeInViewport({ timeout: 5000 })
        await page.evaluate(() => window.scrollTo(0, 0))
      } else {
        const strip = page.locator('[data-franchise-strip]')
        // the design's own "Our locations" stays, once, with its own title
        await expect(page.locator('[data-landing-section="locations"]')).toHaveCount(1)
        await expect(page.locator('main').getByRole('heading', { level: 2, name: 'Our locations' })).toHaveCount(1)
        // one store has its strip too: "1 location" and the way to the selector
        await expect(strip).toHaveCount(1)
        await expect(strip).toContainText(c.count > 1 ? `${c.count} locations` : '1 location')
        const see = strip.getByRole('link', { name: 'See all locations' })
        await expect(see).toHaveAttribute('href', '/order')
        // up to five places, each once
        const places = (await strip.innerText()).split('\n').pop().split(' · ')
        expect(places.length).toBeLessThanOrEqual(5)
        observed[key].strip = (await strip.innerText()).replace(/\n/g, ' | ')
      }

      // the stores that take phone orders only: Call (tel:) and a quiet label, no order link
      if (c.count >= 3) {
        const owner = page.locator('[data-landing-section="locations"] ul > li', { hasText: stores[1].name })
        if (layout === 'cards' || c.count >= 2) {
          const callCard = page.locator('[data-landing-section="locations"] ul > li').filter({ has: page.getByRole('heading', { name: stores[1].name }) })
          await expect(callCard).toHaveCount(1)
          await expect(callCard.getByRole('link', { name: `Call ${stores[1].name}` })).toHaveAttribute('href', 'tel:5550100101')
          await expect(callCard).toContainText('Phone orders only')
          await expect(callCard.getByRole('link', { name: /Order here|Preorder/ })).toHaveCount(0)
          const noPhone = page.locator('[data-landing-section="locations"] ul > li').filter({ has: page.getByRole('heading', { name: stores[2].name }) })
          await expect(noPhone).toContainText('Phone orders only')
          await expect(noPhone.locator('a[href^="tel:"]')).toHaveCount(0)
          await expect(noPhone.getByRole('link', { name: /Order here|Preorder/ })).toHaveCount(0)
          const online = page.locator('[data-landing-section="locations"] ul > li').filter({ has: page.getByRole('heading', { name: stores[3]?.name || stores[0].name }) })
          await expect(online.getByRole('link', { name: /Order here|Preorder/ })).toHaveCount(1)
          await expect(online).not.toContainText('Phone orders only')
        }
        void owner
      }

      // the favorite dishes are the brand's showcase: no price; the story is the brand's, else the main store's
      const featured = page.locator('[data-landing-section="featured"]')
      await featured.scrollIntoViewIfNeeded()
      const dishes = await featured.innerText()
      observed[key].featured = dishes.replace(/\n/g, ' | ').slice(0, 120)
      expect(dishes.length, 'the favorites section has dishes').toBeGreaterThan(20)
      expect(dishes, 'no price in the favorites').not.toMatch(PRICE)
      const story = page.locator('[data-landing-section="about"]')
      await expect(story).toHaveCount(1)
      await expect(story).toContainText((c.brand ? STORY[0] : ABOUT).slice(0, 50))
      if (c.brand) await expect(story).not.toContainText(ABOUT.slice(0, 30))

      // theme: the type is the theme's, the primary button is the theme's, the finder is the theme's container
      const style = (selector, props) => page.locator(selector).first().evaluate((node, list) => Object.fromEntries(list.map((p) => [p, getComputedStyle(node)[p]])), props)
      expect(comparable((await style('#landing-hero h1', ['fontFamily'])).fontFamily), 'h1 font').toBe(want.heading)
      expect(comparable((await style('[data-franchise-finder] h2', ['fontFamily'])).fontFamily), 'finder title font').toBe(want.heading)
      expect(comparable((await style('body', ['fontFamily'])).fontFamily), 'body font').toBe(want.body)
      const find = await style('[data-franchise-finder] button[type="submit"]', ['backgroundColor', 'color', 'borderRadius', 'minHeight'])
      observed[key].find = find
      expect.soft(find.backgroundColor, 'the finder\'s Find button is the theme\'s primary').toBe(want.buttonBg)
      expect.soft(find.color, 'the finder\'s Find label is the theme\'s on-primary').toBe(want.buttonFg)
      const box = await style('[data-franchise-finder]', ['backgroundColor', 'borderRadius', 'borderTopWidth', 'paddingTop'])
      observed[key].box = box
      expect(box.backgroundColor, 'the finder box has a surface').not.toBe('rgba(0, 0, 0, 0)')

      // contrast AA of the hero's and the finder's text over what is behind them
      for (const selector of ['#landing-hero h1', '#landing-hero-title ~ p', '[data-franchise-finder] h2', '[data-franchise-finder] button[type="submit"]', '[data-franchise-finder] button:not([type="submit"])']) {
        const nodes = page.locator(selector)
        if (!(await nodes.count())) continue
        const result = await nodes.first().evaluate(`(${contrastOf.toString()})(document.querySelector(${JSON.stringify(selector)}))`)
        if (result.image) continue
        expect.soft(result.ratio, `contrast of "${result.text}" (${selector}) ${result.ratio.toFixed(2)} needs ${result.need}`).toBeGreaterThanOrEqual(result.need)
      }

      // nothing cut, nothing outside the page, no broken image (the lazy ones are loaded first)
      await scrollThrough(page)
      for (const region of ['#landing-hero', '[data-landing-section="locations"]', '[data-landing-section="featured"]', '[data-franchise-strip]']) {
        if (!(await page.locator(region).count())) continue
        const found = await page.evaluate(`(${defectsIn.toString()})(${JSON.stringify(region)})`)
        expect.soft(found, `defects in ${region}`).toEqual({ cut: [], outside: [], broken: [] })
      }
      const overflow = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
      expect(overflow.scroll, `scrollWidth ${overflow.scroll} vs clientWidth ${overflow.client}`).toBeLessThanOrEqual(overflow.client)

      // keyboard: from the headline, Tab reaches the order type, the field, "Find" and "Use my location", each with a visible focus
      await page.evaluate(() => window.scrollTo(0, 0))
      await h1.click()
      const seen = []
      for (let step = 0; step < 6 && !seen.some((item) => item.name === 'Use my location'); step++) {
        await page.keyboard.press('Tab')
        const info = await page.evaluate(`(${focusInfo.toString()})(document.activeElement)`)
        if (await page.evaluate(() => !!document.activeElement?.closest('[data-franchise-finder]'))) seen.push(info)
      }
      expect(seen.map((item) => item.name.trim()), 'Tab order in the finder').toEqual(['Delivery', 'Enter your address or ZIP', 'Find', 'Use my location'])
      expect(seen[0]).toMatchObject({ role: 'radio', checked: true })
      for (const item of seen) expect.soft(item.ring, `focus indicator of "${item.name.trim()}"`).toBe(true)
      // the order type is a radio group: the arrow keys choose Pickup and back
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('ArrowRight')
      await expect(finder.getByRole('radio', { name: 'Pickup' })).toBeChecked()
      await page.keyboard.press('ArrowLeft')
      await expect(finder.getByRole('radio', { name: 'Delivery' })).toBeChecked()

      expect(failed, 'API reads that failed').toEqual([])
      expect(blocked, 'writes the page tried (all blocked)').toEqual([])
      expect(errors, 'own console errors').toEqual([])

      if (shotsDir) {
        mkdirSync(shotsDir, { recursive: true })
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({ path: `${shotsDir}/franchise-home-${c.template}-${c.theme}-${layout}-${c.count}-${width}.png`, fullPage: true })
      }
    })
  }
}

test('the favorites of the brand home have no price and the "my store" home keeps it (control)', async ({ page }) => {
  await open(page, { template: 'classic', theme: 'defaults', home: 'my_store', count: 4, brand: false }, 1440)
  const dishes = await page.locator('[data-landing-section="featured"]').innerText()
  expect(dishes, 'the control shows prices: the check above is not vacuous').toMatch(PRICE)
})

test('the three themes paint different primary buttons and typefaces', () => {
  const rows = THEMES.map((id) => expected[id])
  for (const field of ['buttonBg', 'heading', 'body']) expect(new Set(rows.map((row) => row[field])).size, field).toBeGreaterThan(1)
  expect(new Set(rows.map((row) => row.buttonBg)).size).toBe(3)
})

// ---- the finder's ways out ---------------------------------------------------------------------------------------

const FINDER_CASES = [
  { template: 'classic', theme: 'defaults', layout: 'cards', count: 4, brand: true, width: 1440 },
  { template: 'magazine', theme: 'grill', layout: 'nearest', count: 4, brand: false, width: 390 }
]
for (const c of FINDER_CASES) {
  test(`finder, ${caseName(c)} at ${c.width}px: Find, Use my location and See all locations go to /order with their query`, async ({ page, context }) => {
    await context.grantPermissions(['geolocation'], { origin })
    await context.setGeolocation({ latitude: 20.67, longitude: -103.35 })
    await open(page, c, c.width)
    const finder = page.locator('[data-franchise-finder]')
    const query = () => Object.fromEntries(new URL(page.url()).searchParams)
    const back = async () => {
      await page.goBack()
      await expect(page.locator('#landing-hero h1').first()).toBeVisible({ timeout: 30000 })
    }

    // Find with the default type: delivery (1), the text typed and, as Mapbox places it, its point
    await finder.getByRole('textbox', { name: 'Enter your address or ZIP' }).fill(PLACED.q)
    await finder.getByRole('button', { name: 'Find', exact: true }).click()
    await expect(page).toHaveURL(/\/order\?/, { timeout: 15000 })
    expect(new URL(page.url()).pathname).toBe('/order')
    expect(query()).toEqual({ order_type: '1', address: PLACED.q, lat: String(PLACED.lat), lng: String(PLACED.lng) })
    await back()

    // a text Mapbox does not place goes with the text alone
    await finder.getByRole('textbox', { name: 'Enter your address or ZIP' }).fill('Nowhere 0')
    await finder.getByRole('button', { name: 'Find', exact: true }).click()
    await expect(page).toHaveURL(/\/order\?/, { timeout: 15000 })
    expect(query()).toEqual({ order_type: '1', address: 'Nowhere 0' })
    await back()

    // Find with Pickup chosen and the field empty (it goes to the selector as well)
    await finder.getByRole('radio', { name: 'Pickup' }).click()
    await finder.getByRole('button', { name: 'Find', exact: true }).click()
    await expect(page).toHaveURL(/\/order\?/, { timeout: 15000 })
    expect(query()).toEqual({ order_type: '2' })
    await back()

    // Use my location: the position the context granted
    await finder.getByRole('button', { name: 'Use my location' }).click()
    await expect(page).toHaveURL(/\/order\?/, { timeout: 15000 })
    expect(new URL(page.url()).pathname).toBe('/order')
    expect(query()).toEqual({ order_type: '1', lat: '20.67', lng: '-103.35' })
    await back()

    // the strip's link goes to the selector
    if (c.layout === 'nearest') {
      await page.locator('[data-franchise-strip]').getByRole('link', { name: 'See all locations' }).click()
      await expect(page).toHaveURL(/\/order$/, { timeout: 15000 })
    }
  })
}

test('finder without permission: Use my location still arrives at /order', async ({ page, context }) => {
  await context.clearPermissions()
  await open(page, { template: 'menu', theme: 'defaults', layout: 'cards', count: 4, brand: true }, 1440)
  await page.locator('[data-franchise-finder]').getByRole('button', { name: 'Use my location' }).click()
  await expect(page).toHaveURL(/\/order\?order_type=1$/, { timeout: 20000 })
})

// ---- loading: the skeleton of each variant, in the layout of the page that replaces it ---------------------------------

const LOADING = [
  { template: 'classic', theme: 'defaults', layout: 'cards' },
  { template: 'menu', theme: 'grill', layout: 'nearest' },
  { template: 'magazine', theme: 'cafe', layout: 'cards' }
]
for (const home of HOMES) {
  for (const base of LOADING) {
    for (const width of WIDTHS) {
      test(`loading, ${home} home, ${base.template} ${base.theme} ${base.layout} at ${width}px: ${home === 'brand' ? 'skeleton, aria-busy and' : 'no skeleton to wait for, and'} the same place when the stores arrive`, async ({ page }) => {
        const c = { ...base, home, count: 4, brand: home === 'brand' }
        let release
        const gate = new Promise((resolve) => { release = resolve })
        const { errors } = await open(page, c, width, { gate, settle: false })
        const hero = page.locator('#landing-hero')
        // the skeleton of `brand`: the hero's own band, hidden from the accessibility tree, busy, and the page's h1 is the site's name
        // (heard, not seen). A `my_store` home of a site that has a name has nothing to wait for: it is the hero itself from the first paint
        await expect(hero).toHaveAttribute('data-franchise-home', home, { timeout: 30000 })
        const measure = () => hero.evaluate((node) => {
          const grid = node.querySelector(':scope > div')
          const box = node.getBoundingClientRect()
          const inner = grid.getBoundingClientRect()
          return { top: Math.round(box.top + window.scrollY), height: Math.round(box.height), left: Math.round(inner.left), width: Math.round(inner.width), bg: getComputedStyle(node).backgroundColor, busy: node.getAttribute('aria-busy'), hidden: grid.getAttribute('aria-hidden') }
        })
        let loading
        if (home === 'brand') {
          await expect(hero).toHaveAttribute('aria-busy', 'true')
          await expect(hero.locator('h1')).toHaveText(NAME)
          await expect(page.getByRole('heading', { level: 1, name: NAME })).toHaveCount(1)
          loading = await measure()
          expect(loading.hidden, 'the skeleton\'s blocks are hidden from the accessibility tree').toBe('true')
          expect(loading.height, 'the skeleton has a body').toBeGreaterThan(200)
        } else {
          await expect(hero.getByRole('heading', { level: 1, name: `Find your ${NAME}` })).toBeVisible()
          await expect(hero).not.toHaveAttribute('aria-busy', /.*/)
          loading = await measure()
        }
        // what is under the hero while the stores load
        if (home === 'brand') {
          if (base.layout === 'cards') await expect(page.locator('[data-landing-section="locations"][aria-busy="true"]')).toHaveCount(1)
          else await expect(page.locator('[data-franchise-strip][aria-busy="true"]')).toHaveCount(1)
        }
        if (home === 'brand' && base.layout === 'nearest') {
          const bar = await page.locator('[data-franchise-strip]').evaluate((node) => Math.round(node.getBoundingClientRect().height))
          expect(bar, 'the strip\'s bar has its height').toBeGreaterThan(40)
        }

        release()
        await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30000 })
        await expect(hero).toHaveAttribute('data-franchise-home', home)
        const loaded = await measure()
        observed[`loading ${home} ${base.template}@${width}`] = { loading, loaded }
        // the same band, the same column: nothing moves sideways, the hero starts where it did, and it does not change its surface
        expect(loaded.left, 'content column left').toBe(loading.left)
        expect(loaded.width, 'content column width').toBe(loading.width)
        expect(loaded.top, 'hero top').toBe(loading.top)
        expect(loaded.bg, 'hero surface').toBe(loading.bg)
        expect(loaded.busy).toBeNull()
        expect(errors, 'own console errors').toEqual([])
        if (shotsDir) {
          mkdirSync(shotsDir, { recursive: true })
          await page.screenshot({ path: `${shotsDir}/franchise-home-loaded-${home}-${base.template}-${width}.png` })
        }
        // the height the swap adds or removes is reported, not judged here (the residual shift of the landing is implementation notes)
        test.info().annotations.push({ type: 'hero height', description: `${loading.height} -> ${loaded.height}` })
      })
    }
  }
}

test('loading, my_store home of a site with no name: the skeleton waits for the brand\'s name and is replaced in place', async ({ page }) => {
  let release
  const gate = new Promise((resolve) => { release = resolve })
  await open(page, { template: 'classic', theme: 'defaults', home: 'my_store', count: 4, brand: false, unnamed: true }, 1440, { gate, settle: false })
  const hero = page.locator('#landing-hero')
  await expect(hero).toHaveAttribute('aria-busy', 'true', { timeout: 30000 })
  await expect(hero).toHaveAttribute('data-franchise-home', 'my_store')
  const top = await hero.evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY))
  release()
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0, { timeout: 30000 })
  await expect(hero.getByRole('heading', { level: 1 })).toContainText('Find your')
  expect(await hero.evaluate((node) => Math.round(node.getBoundingClientRect().top + window.scrollY))).toBe(top)
})
