import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { syntheticCart } from '../lib/flows.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'
import { loadFixture } from '../docs/lib/fixtures.js'
import { startAppServer } from '../lib/app-server.js'

// implementation notes, part B: the access page (`/acceso`), in the real app over the docs fixtures, at a phone's 390 and a
// desktop's 1440, in three themes (`defaults` light, `grill` dark, `cafe` a strong light brand: the design system's own test
// themes), with an RTL pass (Arabic) and a +40% text pass. Three routes:
//   1. sign in (`?volver=/checkout/<uuid>`): the networks first, one email field, Continue -> the password in the URL
//      (`?paso=contrasena`), the email as a chip, Forgot -> `?paso=recuperar`, the browser's Back goes one step back,
//      the phone and its code with the 60 s wait, a server error over the button, and back to EXACTLY `volver`.
//      No request asks whether the email exists before the password.
//   2. sign up (`?paso=registro&correo=…&volver=/store/<slug>`): the email filled, the live name, the live password rule,
//      44 px terms, validation on leaving a field and on trying, a taken email answered neutrally, partner links.
//   3. the `volver` guard: an external target never leaves the site; `?correo=` fills the email.
//
// Safety. Everything the page writes is answered by the small simulated backend (`Sim`) that sits in front of the docs
// guard (POST /auth, /codes/generate, /users); a write it does not know is aborted and counted, and every test ends by
// proving that none was left unanswered and that no host but the dev server and the fixture's was written to. No
// account is created and no code is sent: the answers are canned. The fixture of e2e/lib/fixtures.js fails a test on
// console errors, page errors and raw text ("Failed to fetch", "undefined", a witness text of an injected failure).
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
const CART_UUID = 'synthetic-cart-checkout'
const CHECKOUT = `/checkout/${CART_UUID}`
const STORE = '/store/synthetic-market'
const EMAIL = 'ana@example.com'
const PHONE = '+12025550199'
const USER_ID = 9501
const GUEST_ID = 4242

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const deepMerge = (base, extra) => {
  if (!isObject(base) || !isObject(extra)) return extra
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) out[key] = key in base ? deepMerge(base[key], value) : value
  return out
}

let envelopes
let server
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180000)
  // the design config has no webServer: the spec starts the app's dev server itself (e2e/lib/app-server.js)
  server = await startAppServer()
  // the dev server serves the module; its page is never the app, so no request leaves for a real API
  const page = await browser.newPage()
  await page.route((url) => url.origin !== APP_ORIGIN, (route) => route.abort())
  const themesModule = '/src/ui/src/design-system/preview/themes.js'
  await page.goto(`${APP_ORIGIN}${themesModule}`)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})
test.afterAll(async () => {
  await server?.close()
})

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))
const ARABIC = { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
const ENGLISH = { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true }

// +40% of text: every `t('KEY', 'English')` of the access page, with its English lengthened by 40% with its own words
// (never a `_token_`, which the page replaces). The page reads this dictionary as the project's translations.
const longerEnglish = () => {
  const dir = new URL('../../src/ui/src/components/AuthPage/', import.meta.url)
  const pairs = {}
  for (const file of readdirSync(dir).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(new URL(file, dir), 'utf8')
    for (const [, key, text] of source.matchAll(/\bt\(\s*'([A-Z0-9_]+)',\s*'((?:[^'\\]|\\.)*)'/g)) pairs[key] = text.replace(/\\'/g, "'")
  }
  const longer = (text) => {
    const words = text.split(' ').filter((word) => !/^_.*_$/.test(word))
    const extra = Math.ceil(text.length * 0.4)
    let added = ''
    for (let i = 0; added.length < extra && words.length; i++) added += ` ${words[i % words.length]}`
    return `${text}${added}`
  }
  return Object.fromEntries(Object.entries(pairs).map(([key, text]) => [key, longer(text)]))
}
const LONGER = longerEnglish()

const user = (extra = {}) => ({
  id: USER_ID,
  name: 'Synthetic Access',
  lastname: 'Synthetic Customer',
  email: 'docs@e.invalid',
  cellphone: '2025550199',
  country_phone_code: '1',
  level: 3,
  enabled: true,
  email_verified: true,
  phone_verified: true,
  session: { access_token: 'docs-fixture-access-session-token' },
  ...extra
})

// The simulated backend of one test. `auth` and `signup` say how the API answers the next call; `writes` is every write
// the page made, with its body; `unmocked` is every write nobody answered (aborted); `outside` is every request of the
// API's host after `mark()`, to prove what was (not) asked between two steps.
class Sim {
  constructor () {
    this.auth = 'ok'
    this.signup = 'ok'
    this.writes = []
    this.unmocked = []
    this.foreign = []
    this.api = []
    this.marked = 0
  }

  reply (route, result, status = 200, extra = {}) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: status >= 400, result, ...extra }) })
  }

  mark () { this.marked = this.api.length }
  get since () { return this.api.slice(this.marked) }
  of (path) { return this.writes.filter((write) => write.path === path) }
  // what the access page wrote: the app itself syncs the guest's order options when it loads, which is not the page's
  get accessWrites () { return this.writes.filter((write) => write.path !== '/order_options') }
}

const SERVER_WITNESS = 'SIM-RAW-SERVER-TEXT-1651'
const TAKEN_WITNESS = 'j***@example.com'

// `options`
//   route     the path and query to open
//   theme     'defaults' | 'grill' | 'cafe'
//   rtl       Arabic: the page is drawn right to left
//   longer    every text of the page +40% longer
//   guest     the customer comes from the checkout as a guest (a session with a guest_id and a cart), as the app sends them
//   configs   what is merged over the project's settings
const open = async ({ app, page }, { route, theme = 'defaults', rtl = false, longer = false, guest = false, configs = {} }) => {
  const sim = new Sim()
  const donor = await loadFixture('sign-in-create-account')
  let orderOptions = null
  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('complete-checkout', '/', {
      authenticated: guest,
      clock: false,
      mutate: (fixture) => {
        fixture.firstLoad.theme = { version: 2, values: deepMerge(envelopes[theme].values, fixture.firstLoad.theme?.values ?? {}) }
        const social = {
          google_login_client_id: 'docs-google-client',
          google_login_auth_domain: 'docs.example.invalid',
          google_login_api_key: 'docs-google-key',
          google_login_enabled: '1',
          facebook_id: '123456789012345',
          facebook_login_enabled: '1',
          apple_login_client_id: 'docs.apple.client',
          apple_login_enabled: '1'
        }
        const settings = {
          ...Object.fromEntries(Object.values(donor.firstLoad.configs).map(({ key, value }) => [key, value])),
          // the project signs in with the email and its password, or with the phone and a code
          email_password_login_enabled: '1',
          phone_password_login_enabled: '1',
          otp_cellphone_enabled: '1',
          opt_email_enabled: '0',
          twilio_service_enabled: '0',
          terms_and_conditions: 'true',
          terms_and_conditions_url: 'https://example.invalid/terms',
          business_signup_allow: '1',
          driver_signup_allow: '1',
          ...social,
          ...configs
        }
        fixture.firstLoad.configs = { ...fixture.firstLoad.configs, ...Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, { key, value }])) }
        fixture.firstLoad.validation_fields = donor.firstLoad.validation_fields
        fixture.localStorage = { ...fixture.localStorage, local_phone_code: '+1' }
        // the order the customer comes from: one cart, in the checkout of `volver` and in the store of the second route
        const options = fixture.routes.find(({ method, pattern }) => method === 'GET' && pattern.includes('/order_options'))
        if (options) options.response.result = { user_id: null, type: 2, moment: null, address: null, carts: [{ ...syntheticCart(), uuid: CART_UUID }] }
        orderOptions = options?.response.result
        if (guest) Object.assign(fixture.authSession.user, { guest_id: GUEST_ID, name: '', lastname: '', email: '', cellphone: '' })
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript((stored) => window.localStorage.setItem('language', JSON.stringify(stored)), { id: ARABIC.id, code: ARABIC.code, rtl: true })
  // witnesses of the raw answers: they must never show (app.watchText evaluates in the page, which is not loaded yet)
  for (const witness of [SERVER_WITNESS, TAKEN_WITNESS]) await page.addInitScript((text) => { window.__TEXT_WATCH__.witnesses.push(text) }, witness)

  const known = new Set([APP_ORIGIN, API, 'https://google-redirect.plugins.orderingplus.com'])
  await page.route('**/*', async (request) => {
    const entry = request.request()
    const url = new URL(entry.url())
    const method = entry.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    if (url.origin === APP_ORIGIN) {
      if (!isWrite) return request.fallback()
      sim.unmocked.push(`${method} ${url.pathname}`)
      return request.abort('blockedbyclient')
    }
    if (!known.has(url.origin) && !/(^|\.)docs\.invalid$/.test(url.hostname) && isWrite) {
      sim.foreign.push(`${method} ${url.host}${url.pathname}`)
      return request.abort('blockedbyclient')
    }
    if (url.origin !== API) return request.fallback()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (method !== 'OPTIONS') sim.api.push({ method, path, search: url.search, body: entry.postData() ?? '' })
    if (isWrite) {
      let body = null
      const raw = entry.postData()
      try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
      sim.writes.push({ method, path, body })
      if (method === 'POST' && path === '/auth') {
        if (sim.auth === 'server') return sim.reply(request, [SERVER_WITNESS], 500)
        if (sim.auth === 'cut') return request.abort('failed')
        if (sim.auth === 'credentials') return sim.reply(request, ['ERROR_AUTH_CREDENTIALS'], 401)
        return sim.reply(request, user())
      }
      if (method === 'POST' && path === '/users') {
        if (sim.signup === 'taken') return sim.reply(request, [`The email has already been taken by ${TAKEN_WITNESS}`], 422)
        return sim.reply(request, user({ name: body?.name ?? 'Ana', lastname: body?.lastname ?? 'Gomez', email: 'docs@e.invalid' }))
      }
      if (method === 'POST' && path === '/codes/generate') return sim.reply(request, 'ok')
      // the order options of the account the guest's cart passes to
      if (method === 'PUT' && path === '/order_options') return sim.reply(request, orderOptions)
      sim.writes.pop()
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (new RegExp(`^/users/${USER_ID}$`).test(path)) return sim.reply(request, user())
    if (/^\/languages$/.test(path)) return sim.reply(request, rtl ? [ARABIC] : [ENGLISH])
    if (/^\/translations$/.test(path)) {
      const code = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, code === 'en' ? (longer ? LONGER : {}) : dictionaryOf(code))
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return sim
}

// The end of every test: nothing the page wrote was left unanswered, nothing left for a host that is not the dev server
// or a fixture host.
const finish = (app, sim) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
}

// ── helpers of the cases ───────────────────────────────────────────────────────────────────────────────────────────
const widthOf = (page) => page.viewportSize().width
const isPhone = (page) => widthOf(page) <= 430
const root = (page) => page.locator("[data-doc-section='access-page']")
const form = (page, name) => page.locator(`[data-access-form='${name}']`)
const notice = (page) => page.getByTestId('access-notice')
const submit = (page, name) => form(page, name).locator("button[type='submit']")
const where = (page) => { const url = new URL(page.url()); return { path: url.pathname, query: url.searchParams, origin: url.origin, full: `${url.pathname}${url.search}` } }
const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

const expectNoHorizontalScroll = async (page, label) => {
  const { scroll, client, outside } = await page.evaluate(() => {
    const client = document.documentElement.clientWidth
    const outside = [...document.querySelectorAll("[data-doc-section='access-page'] *")]
      .filter((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[aria-hidden=true]') && (r.right > client + 1 || r.left < -1) })
      .slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 30)} ${Math.round(el.getBoundingClientRect().left)}..${Math.round(el.getBoundingClientRect().right)}`)
    return { scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client, outside }
  })
  expect(scroll, `${label}: the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
  expect(outside, `${label}: something is drawn outside the window`).toEqual([])
}

// Controls smaller than 44x44 once their touch area (a ::before / ::after that extends them, as `Button` does) is
// counted. The floor is for a coarse pointer (the phone); with a mouse nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' }
  const describe = (el) => (el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const el of document.querySelector("[data-doc-section='access-page']").querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], label[data-slot=control-label]')) {
    if (el.closest('[aria-hidden=true]') || !visible(el)) continue
    // a field keeps its painted height and reserves its 44 px in the wrapper around it
    // (a field with an action inside, the password's eye, is a group)
    const box = el.tagName === 'INPUT' ? el.closest('[data-slot=input-touch], [data-slot=input-group]') : null
    const r = (box && getComputedStyle(box).display !== 'contents' ? box : el).getBoundingClientRect()
    let w = r.width
    let h = r.height
    for (const pseudo of ['::before', '::after']) {
      const s = getComputedStyle(el, pseudo)
      if (s.content === 'none' || s.content === 'normal') continue
      w = Math.max(w, parseFloat(s.width) || 0)
      h = Math.max(h, parseFloat(s.height) || 0)
    }
    // a link inside a sentence (the terms) is as tall as its line: its row, the checkbox's, is what is touched
    if (el.tagName === 'A' && el.closest('label')) continue
    if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
  }
  return out
})

const smallFonts = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  return [...document.querySelectorAll("[data-doc-section='access-page'] input:not([type=hidden]):not([type=checkbox])")]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !el.closest('[aria-hidden=true]') })
    .map((el) => ({ name: el.name || el.id, size: parseFloat(getComputedStyle(el).fontSize) }))
    .filter(({ size }) => size < 16)
    .map(({ name, size }) => `${name} ${size}px`)
})

// Text that does not fit its button or link: clipped, not wrapped
const clippedText = (page) => page.evaluate(() => [...document.querySelectorAll("[data-doc-section='access-page'] button, [data-doc-section='access-page'] a, [data-doc-section='access-page'] label, [data-doc-section='access-page'] p")]
  .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !el.closest('[aria-hidden=true]') && getComputedStyle(el).display !== 'none' })
  .filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible')
  .map((el) => `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`))

// What every state of the page owes: no horizontal scroll, the autocomplete of its fields, 44 px and 16 px on a phone
const checkState = async (app, page, label) => {
  await expectNoHorizontalScroll(page, label)
  await app.check(label, { header: false })
  if (isPhone(page)) {
    expect(await smallTargets(page), `${label}: touch areas under 44 px`).toEqual([])
    expect(await smallFonts(page), `${label}: fields under 16 px (iOS zooms in)`).toEqual([])
  }
  const button = await page.locator("button[type='submit']").first().boundingBox()
  if (button) expect(button.height, `${label}: the main action is under 44 px`).toBeGreaterThanOrEqual(43.5)
}

const startReady = async (page) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(form(page, 'start')).toBeVisible({ timeout: 30_000 })
}
const signupReady = async (page) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(form(page, 'signup')).toBeVisible({ timeout: 30_000 })
  await expect(form(page, 'signup').locator("[data-field='name'] input")).toBeVisible()
}

// The frame: on a phone the strip of the store over the step, on a desktop the panel beside it with the order
const expectFrame = async (page, { order = false } = {}) => {
  const phone = isPhone(page)
  if (phone) {
    await expect(page.locator('[data-access-strip]')).toBeVisible()
    await expect(page.locator('[data-access-panel]')).toBeHidden()
  } else {
    await expect(page.locator('[data-access-panel]')).toBeVisible()
    await expect(page.locator('[data-access-strip]')).toBeHidden()
    if (order) {
      await expect(page.locator('[data-access-panel]')).toContainText('Synthetic Custom Bowl')
      await expect(page.locator('[data-access-panel]')).toContainText('Your order')
    }
  }
}

const typeEmailAndContinue = async (page, email = EMAIL) => {
  await form(page, 'start').locator("[data-field='email'] input").fill(email)
  await submit(page, 'start').click()
}
const signIn = async (page, password = 'synthetic-password-1651') => {
  await form(page, 'password').locator("[data-field='password'] input").fill(password)
  await submit(page, 'password').click()
}

// ── route 1: sign in ───────────────────────────────────────────────────────────────────────────────────────────────
const SIGN_IN = `/acceso?volver=${CHECKOUT}`

for (const width of WIDTHS) {
  test.describe(`w${width}`, () => {
    test.use({ baseURL: APP_ORIGIN, colorScheme: 'light', viewport: { width, height: width >= 1440 ? 900 : 844 }, isMobile: width <= 430, hasTouch: width <= 430, deviceScaleFactor: width <= 430 ? 3 : 1 })

    for (const theme of THEMES) {
      test(`1 sign in · first step · ${theme}`, async ({ app, page }) => {
        const sim = await open({ app, page }, { route: SIGN_IN, theme, guest: true })
        await startReady(page)
        await expectFrame(page, { order: true })

        // the networks first (Google, Facebook, Apple: what the simulated project gives), then the one email field
        const socials = page.locator('[data-access-socials]')
        await expect(socials).toBeVisible()
        await expect(socials.locator('button')).toHaveCount(3)
        const start = form(page, 'start')
        await expect(start.locator('input:not([type=hidden])')).toHaveCount(1)
        await expect(start.locator("[data-field='email'] input[type=email]")).toBeVisible()
        await expect(start.getByRole('button', { name: 'Continue' })).toBeVisible()
        const [networks, field] = [await socials.boundingBox(), await start.locator("[data-field='email']").boundingBox()]
        expect(networks.y + networks.height, 'the networks are above the email').toBeLessThanOrEqual(field.y + 1)
        // the way to the phone is one quiet link under Continue
        await expect(start.getByRole('button', { name: 'Use my phone' })).toBeVisible()
        // the page names where the customer goes back to, and the field starts with the focus
        await expect(page.locator('[data-access-back]')).toBeVisible()
        await expect(start.locator("[data-field='email'] input")).toBeFocused()

        await checkState(app, page, `1 start ${theme}`)
        if (theme === 'defaults') await shot(page, 'route1-sign-in')
        finish(app, sim)
      })

      test(`2 sign up · ${theme}`, async ({ app, page }) => {
        const sim = await open({ app, page }, { route: `/acceso?paso=registro&correo=${EMAIL}&volver=${STORE}`, theme, guest: true })
        await signupReady(page)
        await expectFrame(page)
        const signup = form(page, 'signup')

        // the email arrives filled, as a chip that can change (the customer already gave it)
        await expect(signup).toContainText(EMAIL)
        await expect(signup.getByRole('button', { name: 'Change' })).toBeVisible()
        // first and last name, then the store's view of them, live
        const name = signup.locator("[data-field='name'] input")
        const lastname = signup.locator("[data-field='lastname'] input")
        await expect(name).toBeVisible()
        await expect(lastname).toBeVisible()
        const live = signup.locator('[data-live-name]')
        await expect(live).toContainText('This is how the store will see you:')
        await name.fill('Ana')
        await expect(live).toContainText('This is how the store will see you: Ana')
        await lastname.fill('Gómez')
        await expect(live).toContainText('This is how the store will see you: Ana Gómez')
        // the password requirement, live: it changes when it is met
        const rule = signup.locator('[data-requirement]')
        await expect(rule).toContainText('At least 8 characters')
        const before = await rule.evaluate((el) => getComputedStyle(el).color)
        await signup.locator("[data-field='password'] input").fill('1234567')
        expect(await rule.evaluate((el) => getComputedStyle(el).color), 'seven characters do not meet the rule').toBe(before)
        await signup.locator("[data-field='password'] input").fill('12345678')
        await expect.poll(() => rule.evaluate((el) => getComputedStyle(el).color), 'eight characters meet the rule').not.toBe(before)
        // the terms: the row of the checkbox and its sentence is one touch area of at least 44 px (on a phone)
        const terms = signup.locator("[data-field='acceptTerms']")
        await expect(terms).toBeVisible()
        await expect(terms.locator("[role='checkbox']")).toBeVisible()
        if (isPhone(page)) {
          const hit = await terms.locator("label[data-slot='control-label']").evaluate((el) => {
            const r = el.getBoundingClientRect()
            const pseudo = getComputedStyle(el, '::after')
            return { w: Math.max(r.width, parseFloat(pseudo.width) || 0), h: Math.max(r.height, parseFloat(pseudo.height) || 0) }
          })
          expect(Math.min(hit.w, hit.h), 'the terms touch area').toBeGreaterThanOrEqual(43.5)
        }
        // business and driver sign up: two quiet links at the foot, smaller than the main action
        const partners = page.getByRole('button', { name: /Sign up for (business|driver)/ })
        await expect(partners).toHaveCount(2)
        const main = await submit(page, 'signup').boundingBox()
        const partner = await partners.first().boundingBox()
        expect(partner.y, 'the partner links come after the main action').toBeGreaterThan(main.y + main.height)
        expect(partner.height, 'the partner links are not a main action').toBeLessThanOrEqual(main.height)

        await checkState(app, page, `2 signup ${theme}`)
        if (theme === 'defaults') await shot(page, 'route2-sign-up')
        finish(app, sim)
      })
    }

    // ── the whole walk of the sign in, with the browser's Back ─────────────────────────────────────────────────────
    test('1 sign in · steps in the URL, Back, no lookup of the email, server error, back to volver', async ({ app, page }) => {
      const sim = await open({ app, page }, { route: SIGN_IN, guest: true })
      await startReady(page)
      expect(where(page).query.get('paso')).toBeNull()

      // Continue: the password is a step of the URL and the email goes along; nothing is asked of the API before it
      sim.mark()
      await typeEmailAndContinue(page)
      await expect(form(page, 'password')).toBeVisible()
      await expect.poll(() => where(page).query.get('paso')).toBe('contrasena')
      expect(where(page).query.get('correo')).toBe(EMAIL)
      expect(where(page).query.get('volver')).toBe(CHECKOUT)
      await expect(form(page, 'password').locator('.value, [class*=value]').first()).toContainText(EMAIL)
      await expect(form(page, 'password').getByRole('button', { name: 'Change' })).toBeVisible()
      await expect(form(page, 'password').locator("[data-field='password'] input")).toBeFocused()
      const asked = sim.since.filter((call) => !(call.method === 'GET' && !call.search.includes('email') && !/email|exist|check|available|lookup|valid/i.test(call.path)))
      expect(asked, 'what the API was asked between Continue and the password').toEqual([])
      expect(sim.since.filter((call) => `${call.path}${call.search}${call.body}`.toLowerCase().includes(EMAIL)), 'a request carried the email before the password').toEqual([])
      expect(sim.accessWrites, 'nothing was written before the password').toEqual([])
      await checkState(app, page, `1 password @${widthOf(page)}`)

      // Forgot it? is a step of its own, and the browser's Back returns to each previous one
      await form(page, 'password').getByRole('button', { name: 'Forgot it?' }).click()
      await expect.poll(() => where(page).query.get('paso')).toBe('recuperar')
      expect(where(page).query.get('correo')).toBe(EMAIL)
      expect(where(page).query.get('volver')).toBe(CHECKOUT)
      await expect(form(page, 'forgot')).toBeVisible()
      await page.goBack()
      await expect.poll(() => where(page).query.get('paso')).toBe('contrasena')
      await expect(form(page, 'password')).toBeVisible()
      await page.goBack()
      await expect.poll(() => where(page).query.get('paso')).toBeNull()
      await expect(form(page, 'start')).toBeVisible()
      await page.goForward()
      await expect(form(page, 'password')).toBeVisible()
      // the page's own Back goes to the same place as the browser's
      await page.locator('[data-access-back]').click()
      await expect(form(page, 'start')).toBeVisible()
      await expect.poll(() => where(page).query.get('paso')).toBeNull()
      await typeEmailAndContinue(page)
      await expect(form(page, 'password')).toBeVisible()

      // a server that fails: the answer over the button, with something to do, and none of its words
      sim.auth = 'server'
      await signIn(page)
      await expect(notice(page)).toBeVisible()
      await expect(notice(page).getByRole('button', { name: 'Try again' })).toBeVisible()
      const [over, button] = [await notice(page).boundingBox(), await submit(page, 'password').boundingBox()]
      expect(over.y + over.height, 'the notice is above the Sign in button').toBeLessThanOrEqual(button.y + 1)
      await expect(notice(page)).not.toContainText(SERVER_WITNESS)
      await expect(page.getByText(/internal server error|failed to fetch|undefined|\[object/i)).toHaveCount(0)
      await checkState(app, page, `1 server error @${widthOf(page)}`)
      // the network that fails the same
      sim.auth = 'cut'
      await notice(page).getByRole('button', { name: 'Try again' }).click()
      await expect(notice(page)).toBeVisible()
      await expect(page.getByText(/failed to fetch|networkerror|load failed/i)).toHaveCount(0)
      // wrong password: the words of the page, with the way to recover it
      sim.auth = 'credentials'
      await notice(page).getByRole('button', { name: 'Try again' }).click()
      await expect(notice(page)).toContainText('Check your sign-in details')
      await expect(notice(page).getByRole('button', { name: 'Recover your password' })).toBeVisible()
      // and the server back: Try again signs in, and the customer is where `volver` said, exactly
      sim.auth = 'ok'
      await notice(page).getByRole('button', { name: 'Try again' }).click()
      await expect.poll(() => where(page).path, { message: 'the customer went back to volver' }).toBe(CHECKOUT)
      expect(where(page).full).toBe(CHECKOUT)
      expect(where(page).origin).toBe(APP_ORIGIN)
      const logins = sim.of('/auth')
      expect(logins.at(-1).body).toMatchObject({ email: EMAIL, password: 'synthetic-password-1651', guest_token: GUEST_ID })
      finish(app, sim)
    })

    test('1 sign in · phone, code and the wait of 60 s', async ({ app, page }) => {
      const sim = await open({ app, page }, { route: SIGN_IN, guest: true })
      await startReady(page)
      await form(page, 'start').getByRole('button', { name: 'Use my phone' }).click()
      await expect.poll(() => where(page).query.get('paso')).toBe('telefono')
      await expect(form(page, 'phone')).toBeVisible()
      // the networks stay over the phone too, with its own "or" line
      await expect(page.locator('[data-access-socials]')).toBeVisible()
      await form(page, 'phone').locator("[data-field='phone'] input[type='tel']").fill(PHONE)
      await checkState(app, page, `1 phone @${widthOf(page)}`)
      await form(page, 'phone').getByRole('button', { name: 'Send me a code' }).click()
      await expect.poll(() => where(page).query.get('paso')).toBe('codigo')
      await expect(form(page, 'code')).toBeVisible()
      expect(where(page).query.get('volver')).toBe(CHECKOUT)
      expect(sim.of('/codes/generate'), 'one code requested').toHaveLength(1)
      expect(sim.of('/codes/generate')[0].body).toMatchObject({ cellphone: '2025550199' })
      // the wait before sending again is on screen, near a minute, and the button to send it again is not
      const wait = page.getByText(/Send it again in/)
      await expect(wait).toBeVisible()
      await expect(wait).toHaveText(/Send it again in (1:00|0:5[89])/)
      await expect(form(page, 'code').getByRole('button', { name: 'Send the code again' })).toHaveCount(0)
      await expect(page.getByText(/We sent a 6-digit code by SMS to/)).toContainText('+1')
      await expect(form(page, 'code').getByRole('button', { name: 'Sign in' })).toBeVisible()
      await checkState(app, page, `1 code @${widthOf(page)}`)
      // the code is typed and the customer is signed in and sent back
      await page.locator("[data-field='code'] input").first().click()
      await page.keyboard.type('123456')
      await expect.poll(() => where(page).path, { message: 'the customer went back to volver' }).toBe(CHECKOUT)
      expect(sim.of('/auth').at(-1).body).toMatchObject({ cellphone: '2025550199', country_phone_code: 1, one_time_password: '123456', guest_token: GUEST_ID })
      finish(app, sim)
    })

    // ── route 2: what the sign up checks and says ──────────────────────────────────────────────────────────────────
    test('2 sign up · leaving a field, trying, a taken email and the way back to volver', async ({ app, page }) => {
      const sim = await open({ app, page }, { route: `/acceso?paso=registro&correo=${EMAIL}&volver=${STORE}`, guest: true })
      await signupReady(page)
      const signup = form(page, 'signup')
      const error = (field) => signup.locator(`[data-field='${field}']`).locator('xpath=.//*[contains(@id,"-error")]')
      await expect(page.locator(isPhone(page) ? '[data-access-strip]' : '[data-access-panel]')).toContainText('Synthetic Market Kitchen')

      // leaving a field shows what it needs, and only that field
      await signup.locator("[data-field='name'] input").focus()
      await signup.locator("[data-field='lastname'] input").focus()
      await expect(error('name')).toContainText('Enter your first name')
      await expect(error('lastname')).toHaveCount(0)
      await signup.locator("[data-field='password'] input").focus()
      await signup.locator("[data-field='name'] input").focus()
      await expect(error('password')).toContainText(/password/i)
      // the email can change, and says what is missing in words
      await signup.getByRole('button', { name: 'Change' }).click()
      const email = signup.locator("[data-field='email'] input")
      await expect(email).toHaveValue(EMAIL)
      await email.fill('ana@example')
      await email.blur()
      await expect(error('email')).toContainText('missing the ending')
      await email.fill(EMAIL)

      // trying with nothing written: every required field says so, nothing is sent, the first one has the focus
      await submit(page, 'signup').click()
      await expect(error('name')).toBeVisible()
      await expect(error('lastname')).toBeVisible()
      await expect(error('password')).toBeVisible()
      await expect(signup.locator("[data-field='acceptTerms']")).toContainText('Accept the terms')
      await expect(signup.locator("[aria-invalid='true']").first()).toBeFocused()
      expect(sim.accessWrites, 'nothing was sent with required fields empty').toEqual([])
      await checkState(app, page, `2 errors @${widthOf(page)}`)

      // a taken email: the page answers neutrally, with a way to sign in or recover, never that the account exists
      sim.signup = 'taken'
      await signup.locator("[data-field='name'] input").fill('Ana')
      await signup.locator("[data-field='lastname'] input").fill('Gómez')
      await signup.locator("[data-field='password'] input").fill('synthetic-password-1651')
      // the label is the touch area of the checkbox (its ::after covers it); the mark itself sits under it
      await signup.locator("[data-field='acceptTerms'] label").click({ position: { x: 8, y: 12 } })
      await submit(page, 'signup').click()
      await expect(notice(page)).toBeVisible()
      await expect(notice(page)).toContainText('We could not create the account with this email')
      await expect(notice(page).getByRole('button', { name: 'Sign in' })).toBeVisible()
      await expect(notice(page).getByRole('button', { name: 'Recover your password' })).toBeVisible()
      const said = (await notice(page).innerText()) + (await signup.innerText())
      expect(said, 'the page says that an account exists').not.toMatch(/exists|already registered|already been taken|already in use|j\*\*\*/i)
      const [over, button] = [await notice(page).boundingBox(), await submit(page, 'signup').boundingBox()]
      expect(over.y + over.height, 'the notice is above the Create button').toBeLessThanOrEqual(button.y + 1)
      expect(sim.of('/users'), 'one sign up sent').toHaveLength(1)
      expect(sim.of('/users')[0].body).toMatchObject({ email: EMAIL, name: 'Ana', lastname: 'Gómez' })
      await checkState(app, page, `2 taken @${widthOf(page)}`)

      // and with the API's yes: signed in, in the store `volver` said
      sim.signup = 'ok'
      await submit(page, 'signup').click()
      await expect.poll(() => where(page).path, { message: 'the customer went back to volver' }).toBe(STORE)
      finish(app, sim)
    })

    // ── route 3: the guard of volver ───────────────────────────────────────────────────────────────────────────────
    const GUARDS = [['//evil.example', '//evil.example'], ['https://evil.example', 'https://evil.example'], ['/%5Cevil.example', '/%5Cevil.example'], ['javascript:alert(1)', 'javascript:alert(1)'], ['/.//evil.example', '/.//evil.example'], ['/a/..//evil.example', '/a/..//evil.example']]
    for (const [label, volver] of GUARDS) {
      test(`3 volver guard · ${label}`, async ({ app, page }) => {
        const dialogs = []
        const hosts = []
        page.on('dialog', async (dialog) => { dialogs.push(dialog.message()); await dialog.dismiss() })
        page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) hosts.push(new URL(frame.url()).origin) })
        const sim = await open({ app, page }, { route: `/acceso?volver=${volver}` })
        await startReady(page)
        expect(where(page).origin).toBe(APP_ORIGIN)
        await typeEmailAndContinue(page)
        await expect(form(page, 'password')).toBeVisible()
        // the step keeps carrying only what is safe: an internal path, or nothing
        expect(where(page).query.get('volver') ?? '/', 'the guard let an external target through').toMatch(/^\/(?![/\\])/)
        await signIn(page)
        await expect.poll(() => where(page).path !== '/acceso', { message: 'the customer left the access page' }).toBe(true)
        expect(where(page).origin, 'the customer left the site').toBe(APP_ORIGIN)
        expect(where(page).path).toBe('/')
        expect(hosts.filter((origin) => origin !== APP_ORIGIN), 'a navigation to another origin').toEqual([])
        expect(dialogs, 'a script ran').toEqual([])
        finish(app, sim)
      })
    }

    // a `volver` that is not valid percent-encoding does not break the page (no console error: the fixture judges)
    test('3 a badly encoded volver loads the page', async ({ app, page }) => {
      const sim = await open({ app, page }, { route: '/acceso?volver=/store/%E0%A4%A' })
      await startReady(page)
      await expect(page.getByRole('heading', { name: 'Sign in or create your account' })).toBeVisible()
      await typeEmailAndContinue(page)
      await expect(form(page, 'password')).toBeVisible()
      await checkState(app, page, `3 bad encoding @${widthOf(page)}`)
      finish(app, sim)
    })

    test('3 `?correo=` fills the email', async ({ app, page }) => {
      const sim = await open({ app, page }, { route: `/acceso?correo=${EMAIL}&volver=${CHECKOUT}`, guest: true })
      await startReady(page)
      await expect(form(page, 'start').locator("[data-field='email'] input")).toHaveValue(EMAIL)
      await expect(form(page, 'start').locator("[data-field='email'] input")).toBeFocused()
      await checkState(app, page, `3 correo @${widthOf(page)}`)
      await shot(page, 'route3-correo')
      finish(app, sim)
    })

    // ── right to left, and +40% of text, on the three routes ───────────────────────────────────────────────────────
    for (const [kind, extra] of [['RTL', { rtl: true }], ['+40% text', { longer: true }]]) {
      for (const theme of ['defaults', 'grill']) {
        test(`${kind} · ${theme} · sign in and sign up`, async ({ app, page }) => {
          const sim = await open({ app, page }, { route: SIGN_IN, theme, guest: true, ...extra })
          await startReady(page)
          if (extra.rtl) {
            await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
            // the way back is at the start, which is the right; the arrow looks the other way
            const back = await page.locator('[data-access-back]').boundingBox()
            const wrap = await form(page, 'start').boundingBox()
            expect(back.x + back.width / 2, 'the back action is on the right').toBeGreaterThan(wrap.x + wrap.width / 2)
            const arrow = await page.locator('[data-access-back] svg').first().evaluate((el) => getComputedStyle(el).transform)
            expect(arrow, 'the back arrow is mirrored').toMatch(/^matrix\(-1/)
          } else {
            await expect(page.locator('[data-access-socials] button').first()).toBeVisible()
            // the longest text of the first step, on its own
            await expect(form(page, 'start').getByRole('button', { name: /^Continue/ })).toBeVisible()
          }
          await checkState(app, page, `${kind} start ${theme}`)
          expect(await clippedText(page), `${kind}: text cut off`).toEqual([])
          await typeEmailAndContinue(page)
          await expect(form(page, 'password')).toBeVisible()
          sim.auth = 'server'
          await signIn(page)
          await expect(notice(page)).toBeVisible()
          await checkState(app, page, `${kind} error ${theme}`)
          expect(await clippedText(page), `${kind}: text cut off`).toEqual([])
          await page.goto(`/acceso?paso=registro&correo=${EMAIL}&volver=${STORE}`, { waitUntil: 'domcontentloaded' })
          await signupReady(page)
          await submit(page, 'signup').click()
          await expect(form(page, 'signup').locator("[aria-invalid='true']").first()).toBeVisible()
          await form(page, 'signup').locator("[data-field='name'] input").fill('Ana')
          await expect(form(page, 'signup').locator('[data-live-name]')).toBeVisible()
          await checkState(app, page, `${kind} signup ${theme}`)
          expect(await clippedText(page), `${kind}: text cut off`).toEqual([])
          finish(app, sim)
        })
      }
    }
  })
}
