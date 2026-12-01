import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { disableMotion } from '../docs/lib/capture.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes (Verificación): the verification page (/verify) in its two designs, A `classic` (the page of today, refined:
// "Step 1 of 2", boxes for the digits) and B `checklist` (the default: the order beside a list, one row per thing, a single
// code field), forced by the theme (`components.user_verification.base.template`), at 390 and 1440 (the projects of
// playwright.web.config.js) and in three themes (`defaults` light, `grill` dark, `cafe` a strong brand).
//
// Safety. Nothing here reaches a real server and no code is sent. The whole verification API is a small simulated backend
// (`Book`, below) answered in front of the docs network guard: the sends of a code (POST /codes/generate), the checks (POST
// /users/:id/verify) and the logout are answered, counted and compared with what the test expects; any other write is aborted
// and fails the test. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors and on the raw words of a
// failure (a witness text that the simulated API puts in each failure, and the browser's own "Failed to fetch").
// Set E2E_SHOTS_DIR to keep a screenshot of each layout check there (nothing is saved otherwise).
const API = 'https://api.docs.invalid'
const USER = 9301
const SHOTS = process.env.E2E_SHOTS_DIR
const THEMES = ['defaults', 'grill', 'cafe']
const DESIGNS = ['classic', 'checklist']
const FIXTURE = 'verification-profile-completion'
// what the simulated API says when it fails: no one may read it
const WITNESS = 'Internal diagnostic of the simulated API'
const GOOD = { email: '123456', phone: '1234' }
const CART_UUID = 'synthetic-cart-verify'
const CHECKOUT = `/checkout/${CART_UUID}`
const CHANNEL = { 1: 'email', 2: 'phone', 4: 'phone' }

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const deepMerge = (base, extra) => {
  if (!isObject(base) || !isObject(extra)) return extra
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) out[key] = key in base ? deepMerge(base[key], value) : value
  return out
}

let envelopes
test.beforeAll(async ({ browser }) => {
  // the dev server serves the module; its page is never the app, so no request leaves for a real API
  const page = await browser.newPage()
  await page.route((url) => url.origin !== APP_ORIGIN, (route) => route.abort())
  const themesModule = '/src/ui/src/design-system/preview/themes.js'
  await page.goto(`${APP_ORIGIN}${themesModule}`)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const arabicDictionary = () => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts.ar).map(([key, texts]) => [key, texts.ar]))

// ── the simulated API ───────────────────────────────────────────────────────────────────────────────────────────────
// `sendMode`: what the next sends do: 'ok', 'fail' (the API says it could not, with the witness text) or 'cut' (the connection
// drops). `sends` and `checks` are the bodies the page posted; `logouts` the sessions it closed.
class Book {
  constructor (user) {
    this.user = user
    this.sendMode = 'ok'
    this.sends = []
    this.checks = []
    this.logouts = 0
    this.aborted = []
  }
}

const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
const parseBody = (request) => {
  try { return JSON.parse(request.postData() || 'null') ?? {} } catch { return {} }
}

const cartOf = () => ({
  uuid: CART_UUID,
  business_id: 8101,
  user_id: USER,
  status: 0,
  type: 1,
  valid: true,
  valid_products: true,
  valid_schedule: true,
  valid_address: true,
  valid_minimum: true,
  valid_maximum: true,
  minimum: 0,
  maximum: 1000,
  subtotal: 30,
  subtotal_with_discount: 30,
  discount: 0,
  total: 30,
  balance: 30,
  offers: [],
  taxes: [],
  fees: [],
  metafields: [],
  coupon: null,
  products: [{ id: 8421, code: 'DOCS-VERIFY-LINE-8421', business_id: 8101, category_id: 8311, name: 'Synthetic Custom Bowl', price: 30, total: 30, quantity: 1, balance: 1, stock: 20, inventoried: false, images: '', valid: true, valid_menu: true, valid_quantity: true, ingredients: {}, options: {} }],
  business: { id: 8101, slug: 'synthetic-kitchen', name: 'Synthetic Kitchen', logo: '', vertical: 'food', tax_type: 2, delivery_time: '00:25', pickup_time: '00:15', configs: [] }
})

// Opens `route` as a signed-in customer who still has to verify.
//   asks      what the site asks for: 'email', 'phone' or 'both'
//   template  'classic' | 'checklist' | undefined (the store never chose: the default)
//   themeId   'defaults' | 'grill' | 'cafe'
//   whatsapp  the site sends codes by WhatsApp too
//   cart      the customer has an order started (the page says it will be kept)
//   rtl       Arabic
const open = async ({ app, page }, route, { asks = 'email', template, themeId = 'defaults', whatsapp = false, cart = false, rtl = false } = {}) => {
  const net = { book: null }
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open(FIXTURE, route, {
      authenticated: true,
      mutate: (loaded) => {
        const user = loaded.authSession.user
        Object.assign(user, { lastname: 'Synthetic Lastname', email_verified: asks === 'phone', phone_verified: asks === 'email' })
        const { configs } = loaded.firstLoad
        configs.verification_email_required.value = asks === 'phone' ? '0' : '1'
        configs.verification_phone_required.value = asks === 'email' ? '0' : '1'
        configs.whatsapp_otp_login_enabled.value = whatsapp ? '1' : '0'
        net.book = new Book(structuredClone(user))
        const values = structuredClone(envelopes[themeId].values)
        values.components ||= {}
        // a store that never chose a design has no key: the page takes the default
        if (template) values.components.user_verification = { base: { template } }
        loaded.firstLoad.theme = { version: 2, values: deepMerge(values, loaded.firstLoad.theme?.values ?? {}) }
        if (template) loaded.firstLoad.theme.values.components.user_verification = { base: { template } }
      }
    })
  } finally {
    page.goto = navigate
  }
  const { book } = net
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))

  await page.route((url) => url.origin === API, async (apiRoute) => {
    const request = apiRoute.request()
    const method = request.method()
    const path = new URL(request.url()).pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && method === 'GET' && path === '/languages') return reply(apiRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && method === 'GET' && path === '/translations') return reply(apiRoute, arabicDictionary())
    if (method === 'GET' && path === `/users/${USER}`) return reply(apiRoute, structuredClone(book.user))
    if (method === 'GET' && path === '/order_options') {
      return reply(apiRoute, { user_id: USER, type: 1, address_id: null, address: {}, carts: cart ? [cartOf()] : [] })
    }
    if (method === 'POST' && path === '/codes/generate') {
      book.sends.push(parseBody(request))
      if (book.sendMode === 'cut') return apiRoute.abort('failed')
      if (book.sendMode === 'fail') return apiRoute.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: [WITNESS] }) })
      return reply(apiRoute, { generated: true })
    }
    if (method === 'POST' && path === `/users/${USER}/verify`) {
      const body = parseBody(request)
      book.checks.push(body)
      const kind = CHANNEL[body.channel]
      if (body.code !== GOOD[kind]) {
        return apiRoute.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, error_codes: ['ERROR_VERIFICATION_CODE_INVALID'], result: [WITNESS] }) })
      }
      book.user = { ...book.user, [`${kind}_verified`]: true }
      return reply(apiRoute, structuredClone(book.user))
    }
    if (method === 'POST' && path === '/auth/logout') {
      book.logouts += 1
      return reply(apiRoute, 'Logout successfully')
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      book.aborted.push(`${method} ${path}`)
      return apiRoute.abort('blockedbyclient')
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return apiRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

const expectOnlySimulatedWrites = (app, net) => {
  expect(net.book.aborted, 'a write the spec does not simulate').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => !entry.startsWith('GET ')), 'a write with no mock').toEqual([])
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator("[data-doc-section='user-verification']")
const control = (page, name) => page.locator(`[data-doc-control='verification-${name}']`)
const rowOf = (page, kind) => control(page, `row-${kind}`)
const codeInputs = (page) => page.locator("[data-doc-section='user-verification'] input[autocomplete='one-time-code']")
const isPhone = (page) => page.viewportSize().width <= 430
const widthOf = (page) => page.viewportSize().width

// The page is drawn in a design and a state
const ready = async (page, design, state) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design)
  if (state) await expect(root(page)).toHaveAttribute('data-doc-state', state)
}

const codeValue = (page) => codeInputs(page).evaluateAll((inputs) => inputs.map((input) => input.value).join(''))
const sendCode = async (page, kind) => {
  await control(page, `send-${kind}`).click()
  await expect(root(page)).toHaveAttribute('data-doc-state', `${kind}-code`)
  // A has a box for each digit, B one field
  await expect(codeInputs(page).first()).toBeVisible()
  await expect(codeInputs(page).first()).toBeFocused()
}
// The customer types digit by digit (the focus moves on by itself in A). A complete code is checked at once and, if right, the
// digits go with the step: what stays on screen is read by the caller.
const typeCode = (page, digits) => page.keyboard.type(digits)
// The customer pastes the whole code (a clipboard event: the boxes of A and the field of B both listen to it)
const pasteCode = async (page, text) => {
  await codeInputs(page).first().focus()
  await page.evaluate((pasted) => {
    const data = new DataTransfer()
    data.setData('text', pasted)
    document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
  }, text)
}
// (in Arabic the text is the translation: the alert is found by its role alone)
const fieldError = (page, text = 'Check the verification code or request a new one.') => root(page).locator("[role='alert']").filter({ hasText: text })

const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })
}

// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
// All of them run in the page. `spill`: something visible whose box leaves the screen sideways (unless an ancestor clips or
// scrolls it on purpose); `clipped`: an element whose content is wider than it (it clips or spills the text); `small`: a
// control whose box (with the touch area a ::before / ::after gives it) is under the floor, 44 px for a coarse pointer (the
// phone) and 24 px (WCAG 2.5.8) for a mouse.
const measureLayout = (rootSelector) => {
  const page = document.querySelector(rootSelector)
  const width = document.documentElement.clientWidth
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const floor = coarse ? 44 : 24
  const visible = (el) => {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    return rect.width > 1 && rect.height > 1 && style.visibility !== 'hidden' && style.display !== 'none'
  }
  const describe = (el) => `${el.tagName.toLowerCase()}${el.getAttribute('data-doc-control') ? `[${el.getAttribute('data-doc-control')}]` : ''} "${(el.getAttribute('aria-label') || el.textContent || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 42)}"`
  const scrolledByAncestor = (el) => {
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).overflowX !== 'visible') return true
    }
    return false
  }
  // the page's own width: the app header is another zone (in right to left on a phone its `#left-side` ends 2 px outside the
  // screen, a known bug of the header, not of this page)
  const header = document.querySelector('[data-app-header]')
  if (header) header.style.display = 'none'
  const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
  if (header) header.style.display = ''
  const out = { width, coarse, document: scroll, spill: [], clipped: [], small: [] }
  if (!page) return { ...out, missing: true }
  for (const el of page.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement) || !visible(el)) continue
    const rect = el.getBoundingClientRect()
    if ((rect.right > width + 1 || rect.left < -1) && !scrolledByAncestor(el)) out.spill.push(`${describe(el)} ${Math.round(rect.left)}..${Math.round(rect.right)} of ${width}`)
    const style = getComputedStyle(el)
    const input = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
    if (!input && el.textContent.trim() && style.display !== 'inline' && !['auto', 'scroll'].includes(style.overflowX) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      out.clipped.push(`${describe(el)} ${el.scrollWidth} > ${el.clientWidth}`)
    }
  }
  for (const el of page.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=radio], [role=tab], [role=checkbox]')) {
    if (!(el instanceof HTMLElement) || !visible(el) || el.getAttribute('aria-hidden') === 'true') continue
    // the one code field is drawn by its slots: they are what the customer taps, and the field covers them all
    const rect = el.getBoundingClientRect()
    let w = rect.width
    let h = rect.height
    // a plain field keeps its painted height and its wrapper is its touch box (Input.jsx, implementation notes)
    const touchBox = ['INPUT', 'TEXTAREA'].includes(el.tagName) ? el.closest("[data-slot='input-touch'], [data-slot='input-group']") : null
    if (touchBox) {
      const box = touchBox.getBoundingClientRect()
      w = Math.max(w, box.width)
      h = Math.max(h, box.height)
    }
    for (const pseudo of ['::before', '::after']) {
      const style = getComputedStyle(el, pseudo)
      if (style.content === 'none' || style.content === 'normal') continue
      w = Math.max(w, parseFloat(style.width) || 0)
      h = Math.max(h, parseFloat(style.height) || 0)
    }
    if (w < floor - 0.5 || h < floor - 0.5) out.small.push(`${describe(el)} ${Math.round(w)}x${Math.round(h)}`)
  }
  return out
}

// Text 40 % longer, the way a translation can be: each text with letters gets the first 40 % of itself again
const lengthenText = (rootSelector) => {
  const page = document.querySelector(rootSelector)
  const done = (window.__LENGTHENED__ ||= new WeakSet())
  const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  for (const node of nodes) {
    const text = node.nodeValue.trim()
    if (done.has(node) || !/\p{L}/u.test(text) || ['SCRIPT', 'STYLE'].includes(node.parentElement?.tagName)) continue
    node.nodeValue = `${node.nodeValue} ${`${text} ${text}`.slice(0, Math.ceil(text.length * 0.4))}`
    done.add(node)
  }
}

// At the end of the page the whole Logout button is above the bottom bar of the app (a phone), and as tall as the touch floor
const expectExitAboveBar = async (page) => {
  if (!isPhone(page)) return
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const exit = await control(page, 'logout').boundingBox()
  const bar = await page.locator("[data-doc-section='mobile-bottom-navigation']").boundingBox()
  expect(bar, 'the phone has its bottom bar').not.toBeNull()
  expect(exit.y + exit.height, 'Logout is covered by the bottom bar').toBeLessThanOrEqual(bar.y)
  expect(exit.height, 'Logout is under the touch floor').toBeGreaterThanOrEqual(44)
  // quiet like Cancel: no fill of its own, so it does not compete with Send code (a filled pill of the theme's secondary color)
  const fill = (name) => control(page, name).evaluate((button) => getComputedStyle(button).backgroundColor)
  expect(await fill('logout'), 'Logout is a filled button').toBe('rgba(0, 0, 0, 0)')
}

const ROOT = "[data-doc-section='user-verification']"
const expectFits = async (page, label) => {
  const found = await page.evaluate(measureLayout, ROOT)
  expect(found.missing, `${label}: ${ROOT} is on the page`).toBeUndefined()
  // the projects up to 1024 px have touch (playwright.web.config.js, hasTouch): the floor measured is the touch one (44), not the mouse's
  expect(found.coarse, `${label}: the floor of ${widthOf(page)} px`).toBe(widthOf(page) <= 1024)
  expect({
    'the page scrolls sideways': found.document > found.width ? [`${found.document} > ${found.width}`] : [],
    'boxes that leave the screen': found.spill,
    'elements whose content is wider than they are': found.clipped,
    [`controls under ${found.coarse ? 44 : 24} px`]: found.small
  }, label).toEqual({
    'the page scrolls sideways': [],
    'boxes that leave the screen': [],
    'elements whose content is wider than they are': [],
    [`controls under ${found.coarse ? 44 : 24} px`]: []
  })
}

// The clock the app runs on stands still until the test moves it: the countdowns are read to the second.
const freezeClock = async (page) => {
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 1000))
}

// ── 1. what each design shows for what the site asks ───────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`what the site asks · ${design}`, () => {
    test('the email: the destination in full, one Send code, no steps', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design, 'email-pre-send')
      await expect(control(page, 'send-email')).toHaveText('Send code')
      await expect(page.getByText(/Step \d of \d/)).toHaveCount(0)
      if (design === 'classic') {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify your email')
        await expect(control(page, 'destination')).toContainText('docs@e.invalid')
      } else {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify to continue')
        await expect(root(page)).toContainText('One thing left to verify.')
        await expect(page.getByRole('list', { name: 'What the site asks you to verify' })).toBeVisible()
        await expect(rowOf(page, 'email')).toContainText('docs@e.invalid')
        await expect(rowOf(page, 'email')).toContainText('To verify')
        await expect(rowOf(page, 'phone')).toHaveCount(0)
      }
      // no code boxes before the code was sent, and nothing was sent
      await expect(codeInputs(page)).toHaveCount(0)
      expect(net.book.sends).toEqual([])
      await expectFits(page, `email ${design}`)
      expectOnlySimulatedWrites(app, net)
    })

    test('the phone: its number in full and Send code; the profile only when the phone is missing', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'phone', template: design })
      await ready(page, design, 'phone-pre-send')
      await expect(control(page, 'send-phone')).toHaveText('Send code')
      if (design === 'classic') {
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify your phone')
        await expect(control(page, 'destination')).toContainText('+1 2025550199')
      } else {
        await expect(rowOf(page, 'phone')).toContainText('+1 2025550199')
        await expect(rowOf(page, 'email')).toHaveCount(0)
      }
      // a phone the account does not have: the profile is where it is added, the code cannot be asked
      await expect(control(page, 'update-contact')).toHaveCount(0)
      expectOnlySimulatedWrites(app, net)
    })

    test('email and phone: the two steps are announced and go in order, the code of each with its own length', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'both', template: design })
      await ready(page, design, 'email-pre-send')
      if (design === 'classic') {
        await expect(page.getByText('Step 1 of 2')).toBeVisible()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify your email')
        await expect(control(page, 'send-phone')).toHaveCount(0)
      } else {
        await expect(root(page)).toContainText('2 things left to verify.')
        // two rows, only the current one is open: the phone waits with no way to send
        await expect(page.locator("[data-doc-control^='verification-row-']")).toHaveCount(2)
        await expect(rowOf(page, 'email')).toHaveAttribute('data-state', 'active')
        await expect(rowOf(page, 'email')).toHaveAttribute('aria-current', 'step')
        await expect(rowOf(page, 'phone')).toHaveAttribute('data-state', 'idle')
        await expect(rowOf(page, 'phone')).toContainText('Next')
        await expect(rowOf(page, 'phone').locator('button')).toHaveCount(0)
        await expect(control(page, 'send-phone')).toHaveCount(0)
      }
      await expectFits(page, `both ${design}`)

      // the email: a code of six, then the phone's of four
      await sendCode(page, 'email')
      expect(net.book.sends).toEqual([{ type: 3, channel: 1, size: 6, email: 'docs@e.invalid' }])
      await expect(codeInputs(page)).toHaveCount(design === 'classic' ? 6 : 1)
      await typeCode(page, GOOD.email)
      if (design === 'classic') {
        await expect(page.getByText('Step 2 of 2')).toBeVisible()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify your phone')
      } else {
        await expect(rowOf(page, 'email')).toHaveAttribute('data-state', 'complete')
        await expect(rowOf(page, 'email')).toContainText('Verified')
        await expect(rowOf(page, 'phone')).toHaveAttribute('data-state', 'active')
        await expect(root(page)).toContainText('One thing left to verify.')
      }
      await expect(root(page)).toHaveAttribute('data-doc-state', 'phone-pre-send')
      // the new thing starts with no digits and no code boxes, and the focus is on its first control (the one it had is gone)
      await expect(codeInputs(page)).toHaveCount(0)
      await expect(control(page, 'send-phone')).toBeFocused()
      // the status line is a polite live region, so the step that changed is said
      await expect(design === 'classic' ? page.getByText('Step 2 of 2') : root(page).getByText('One thing left to verify.')).toHaveAttribute('aria-live', 'polite')
      await sendCode(page, 'phone')
      expect(net.book.sends[1]).toEqual({ type: 2, channel: 2, size: 4, cellphone: '2025550199', country_phone_code: '1' })
      await expect(codeInputs(page)).toHaveCount(design === 'classic' ? 4 : 1)
      await expectFits(page, `both phone code ${design}`)
      expect(net.book.checks).toEqual([{ channel: 1, code: GOOD.email }])
      expectOnlySimulatedWrites(app, net)
    })
  })
}

test('the store never chose a design: the checklist', async ({ app, page }) => {
  const net = await open({ app, page }, '/verify', { asks: 'both' })
  await ready(page, 'checklist', 'email-pre-send')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Verify to continue')
  await expect(page.locator("[data-doc-control^='verification-row-']")).toHaveCount(2)
  expectOnlySimulatedWrites(app, net)
})

// ── 2. the code ────────────────────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`the code · ${design}`, () => {
    test('a wrong code is told in the page with what to do, the digits stay, and the right one (pasted whole) verifies', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design)
      await sendCode(page, 'email')
      await typeCode(page, '111111')
      await expect(fieldError(page)).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByText(WITNESS)).toHaveCount(0)
      // the digits stay: nothing was emptied, the code can be corrected
      expect(await codeValue(page)).toBe('111111')
      expect(net.book.checks).toEqual([{ channel: 1, code: '111111' }])
      // the error is an alert of the code's own field, and the way to another code is on the page (after the wait)
      await expect(control(page, 'resend-wait')).toBeVisible()
      await expectFits(page, `wrong code ${design}`)
      await shot(page, `${design}-wrong-code`)
      // the customer corrects: the error goes as soon as they touch the code, and a whole pasted code replaces it (the spaces of
      // "123 456" are dropped)
      await page.keyboard.press('Backspace')
      await expect(fieldError(page)).toHaveCount(0)
      await pasteCode(page, '123 456')
      await expect.poll(() => net.book.checks.length).toBe(2)
      expect(net.book.checks[1]).toEqual({ channel: 1, code: GOOD.email })
      await expect(page.getByRole('dialog')).toHaveCount(0)
      expectOnlySimulatedWrites(app, net)
    })

    test('a code of four for the phone is checked as soon as it is complete, and a longer paste is cut', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'phone', template: design })
      await ready(page, design)
      await sendCode(page, 'phone')
      await pasteCode(page, '1234567')
      await expect.poll(() => net.book.checks.length).toBe(1)
      expect(net.book.checks[0]).toEqual({ channel: 2, code: GOOD.phone })
      expectOnlySimulatedWrites(app, net)
    })
  })
}

// ── 3. the wait to resend, the expiry and a failed send ────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`time and failures · ${design}`, () => {
    test('Resend in 1:00 counts down by the second, then Resend code sends again; the code expires in 10:00', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design)
      await freezeClock(page)
      await sendCode(page, 'email')
      await expect(control(page, 'resend-wait')).toHaveText('Resend in 1:00')
      await expect(root(page).locator("[role='timer']")).toHaveText('The code expires in 10:00')
      // not yet: no button to ask again. A screen reader is not told each second (the timer is no live region and nothing says
      // anything yet); it is told twice: when the wait ends and when the code expires
      await expect(control(page, 'resend')).toHaveCount(0)
      expect(await root(page).locator("[role='timer']").evaluate((timer) => timer.closest('[aria-live]:not([aria-live=off])'))).toBeNull()
      const said = () => root(page).locator("[role='status'][aria-live='polite']").allTextContents().then((texts) => texts.filter(Boolean))
      expect(await said()).toEqual([])
      await page.clock.runFor(1000)
      await expect(control(page, 'resend-wait')).toHaveText('Resend in 0:59')
      await expect(root(page).locator("[role='timer']")).toHaveText('The code expires in 9:59')
      await page.clock.runFor(58_000)
      await expect(control(page, 'resend-wait')).toHaveText('Resend in 0:01')
      expect(await said()).toEqual([])
      await page.clock.runFor(1000)
      await expect(control(page, 'resend-wait')).toHaveCount(0)
      await expect(control(page, 'resend')).toHaveText('Resend code')
      expect(await said()).toEqual(['You can ask for a new code now.'])
      await expectFits(page, `resend ${design}`)
      // asking again: a new send, the wait starts over, the digits go
      await control(page, 'resend').click()
      await expect(control(page, 'resend-wait')).toHaveText('Resend in 1:00')
      await expect(root(page).locator("[role='timer']")).toHaveText('The code expires in 10:00')
      expect(net.book.sends).toHaveLength(2)
      // ten minutes later the code is no longer valid and the page says so, with the way to a new one
      await page.clock.runFor(600_000)
      await expect(root(page).locator("[role='timer']")).toHaveText('The code expired.')
      expect(await said()).toEqual(['The code expired.'])
      await expect(control(page, 'resend-wait')).toHaveCount(0)
      await expect(control(page, 'resend')).toHaveText('Send a new code')
      await expectFits(page, `expired ${design}`)
      // (ten simulated minutes later the docs socket, which never connects, has failed its reconnects and the app's alert covers
      // the page: the click is dispatched, what this test judges is the page under it)
      await control(page, 'resend').dispatchEvent('click')
      await expect(root(page).locator("[role='timer']")).toHaveText('The code expires in 10:00')
      expect(net.book.sends).toHaveLength(3)
      expectOnlySimulatedWrites(app, net)
    })

    test('Cancel goes back to the start of the step and the wait does not matter any more', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design)
      await sendCode(page, 'email')
      await control(page, 'cancel').click()
      await expect(root(page)).toHaveAttribute('data-doc-state', 'email-pre-send')
      await expect(codeInputs(page)).toHaveCount(0)
      await expect(control(page, 'send-email')).toBeEnabled()
      // the focus does not fall to the top of the page: it is on the first control of the step
      await expect(control(page, 'send-email')).toBeFocused()
      expectOnlySimulatedWrites(app, net)
    })

    test('a send that fails is told in the page, never in a window, the customer retries from the page', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design, 'email-pre-send')
      // the API fails, then the connection drops: both say the same plain thing, nothing of what the API or the browser said
      for (const mode of ['fail', 'cut']) {
        net.book.sendMode = mode
        await control(page, 'send-email').click()
        await expect(root(page).getByText('Please try again')).toBeVisible()
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expect(page.getByText(WITNESS)).toHaveCount(0)
        await expect(page.getByText(/Failed to fetch|Load failed|NetworkError/)).toHaveCount(0)
        await expect(root(page)).toHaveAttribute('data-doc-state', 'email-pre-send')
        await expect(control(page, 'retry')).toHaveText('Retry')
        await expectFits(page, `send ${mode} ${design}`)
      }
      await shot(page, `${design}-send-failed`)
      expect(net.book.sends).toHaveLength(2)
      // Retry asks again, and the error goes with the new code
      net.book.sendMode = 'ok'
      await control(page, 'retry').click()
      await expect(root(page)).toHaveAttribute('data-doc-state', 'email-code')
      await expect(control(page, 'retry')).toHaveCount(0)
      await expect(root(page).getByText('Please try again')).toHaveCount(0)
      expect(net.book.sends).toHaveLength(3)
      expectOnlySimulatedWrites(app, net)
    })
  })
}

// ── 4. the way out and the channel ─────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`the exit and the channel · ${design}`, () => {
    test('Logout is in the page and closes the session', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'email', template: design })
      await ready(page, design)
      await expect(control(page, 'logout')).toHaveText('Logout')
      if (design === 'classic') await expect(root(page)).toContainText('Not your account?')
      await expectFits(page, `exit ${design}`)
      await expectExitAboveBar(page)
      await control(page, 'logout').click()
      await expect.poll(() => net.book.logouts).toBe(1)
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/verify')
      expect(await page.evaluate(() => window.localStorage.getItem('token'))).toBeNull()
      expectOnlySimulatedWrites(app, net)
    })

    test('with WhatsApp the channel is a segmented SMS | WhatsApp and one Send code', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'phone', template: design, whatsapp: true })
      await ready(page, design, 'phone-pre-send')
      const group = page.getByRole('radiogroup', { name: 'Send the code by' })
      await expect(group).toBeVisible()
      await expect(group.getByRole('radio')).toHaveCount(2)
      await expect(group.getByRole('radio', { name: 'SMS' })).toBeChecked()
      await expect(control(page, 'send-phone')).toHaveCount(1)
      await expect(page.getByRole('button', { name: /WhatsApp/ })).toHaveCount(0)
      await expectFits(page, `channel ${design}`)
      await shot(page, `${design}-channel`)
      // the arrow keys move the choice, and Send code sends by the chosen one
      await group.getByRole('radio', { name: 'SMS' }).focus()
      await page.keyboard.press('ArrowRight')
      await expect(group.getByRole('radio', { name: 'WhatsApp' })).toBeChecked()
      await sendCode(page, 'phone')
      expect(net.book.sends).toEqual([{ type: 2, channel: 4, size: 4, cellphone: '2025550199', country_phone_code: '1' }])
      // the code is checked by the same channel
      await typeCode(page, GOOD.phone)
      await expect.poll(() => net.book.checks.length).toBe(1)
      expect(net.book.checks[0]).toEqual({ channel: 4, code: GOOD.phone })
      expectOnlySimulatedWrites(app, net)
    })

    test('without WhatsApp there is no channel to choose, and the email never has one', async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'both', template: design })
      await ready(page, design, 'email-pre-send')
      await expect(root(page).getByRole('radiogroup')).toHaveCount(0)
      expectOnlySimulatedWrites(app, net)
    })
  })
}

// ── 5. at the end ──────────────────────────────────────────────────────────────────────────────────────────────────
test.describe('at the end', () => {
  test('A goes on to where the customer was going: the checkout they came from', async ({ app, page }) => {
    const net = await open({ app, page }, CHECKOUT, { asks: 'email', template: 'classic', cart: true })
    // the checkout holds them until they verify, and the page remembers where they were going
    await page.waitForURL(/\/verify$/, { timeout: 30_000 })
    await ready(page, 'classic', 'email-pre-send')
    await sendCode(page, 'email')
    await typeCode(page, GOOD.email)
    await page.waitForURL((url) => url.pathname === CHECKOUT, { timeout: 30_000 })
    expect(net.book.checks).toEqual([{ channel: 1, code: GOOD.email }])
    expectOnlySimulatedWrites(app, net)
  })

  test('B says it is done and offers "Back to your order", which goes to the checkout they came from', async ({ app, page }) => {
    const net = await open({ app, page }, CHECKOUT, { asks: 'email', template: 'checklist', cart: true })
    await page.waitForURL(/\/verify$/, { timeout: 30_000 })
    await ready(page, 'checklist', 'email-pre-send')
    // the panel recalls the order the customer started
    await expect(control(page, 'context')).toContainText('Synthetic Kitchen')
    await expect(control(page, 'context')).toContainText('Your order is saved. Verify to continue it.')
    await expect(page.getByRole('button', { name: 'Back to your order' })).toHaveCount(0)
    await sendCode(page, 'email')
    await typeCode(page, GOOD.email)
    await expect(root(page)).toHaveAttribute('data-doc-state', 'done')
    await expect(root(page)).toContainText('Everything is verified.')
    await expect(root(page)).toContainText('You are verified. Your order is where you left it.')
    await expect(rowOf(page, 'email')).toHaveAttribute('data-state', 'complete')
    // the focus is on the way back
    await expect(control(page, 'return')).toBeFocused()
    expect(new URL(page.url()).pathname, 'the page does not leave by itself').toBe('/verify')
    await expectFits(page, 'done checklist')
    await shot(page, 'checklist-done')
    await control(page, 'return').click()
    await page.waitForURL((url) => url.pathname === CHECKOUT, { timeout: 30_000 })
    expectOnlySimulatedWrites(app, net)
  })

  test('B with no order started offers "Continue" and a panel about the site', async ({ app, page }) => {
    const net = await open({ app, page }, '/verify', { asks: 'phone', template: 'checklist' })
    await ready(page, 'checklist', 'phone-pre-send')
    await expect(control(page, 'context')).toContainText('Verify your account to start ordering.')
    await sendCode(page, 'phone')
    await typeCode(page, GOOD.phone)
    await expect(root(page)).toHaveAttribute('data-doc-state', 'done')
    await expect(root(page)).toContainText('You are verified.')
    await expect(control(page, 'return')).toHaveText('Continue')
    await control(page, 'return').click()
    await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/verify')
    expectOnlySimulatedWrites(app, net)
  })
})

// ── 6. the three themes ────────────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  for (const themeId of THEMES) {
    test(`/verify ${design} · ${themeId}: both things asked, the code of the first on screen`, async ({ app, page }) => {
      const net = await open({ app, page }, '/verify', { asks: 'both', template: design, themeId, cart: true })
      await ready(page, design, 'email-pre-send')
      await expectFits(page, `${design} · ${themeId} before`)
      await sendCode(page, 'email')
      await typeCode(page, '111111')
      await expect(fieldError(page)).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectFits(page, `${design} · ${themeId}`)
      await expectExitAboveBar(page)
      // when the code expires is a line of the page, not two lines of a heading's size (it outweighed the title on a phone)
      expect((await root(page).locator("[role='timer']").boundingBox()).height, `${themeId}: the countdown's height`).toBeLessThan(50)
      // the page reads in the colors of the theme: its text is not the color of what is behind it
      const [text, background] = await page.evaluate(() => [getComputedStyle(document.querySelector('h1')).color, getComputedStyle(document.body).backgroundColor])
      expect(text, `${themeId}: the title is not painted in the page's own color`).not.toBe(background)
      // a pill theme does not turn a card this tall into an oval that its text sticks out of
      if (design === 'checklist') {
        const radii = await root(page).locator('li, aside').evaluateAll((cards) => cards.map((card) => parseFloat(getComputedStyle(card).borderTopLeftRadius)))
        expect(radii.length, `${themeId}: the cards`).toBeGreaterThan(1)
        for (const radius of radii) expect(radius, `${themeId}: a card's rounding`).toBeLessThanOrEqual(48)
      }
      await app.check(`${design} · ${themeId}`, { header: false, autocomplete: false })
      await shot(page, `${design}-${themeId}`)
      expectOnlySimulatedWrites(app, net)
    })
  }
}

// ── 7. Arabic (right to left) and text 40 % longer ─────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test(`/verify ${design}: Arabic reads from the right, nothing sticks out, touch floor`, async ({ app, page }) => {
    const net = await open({ app, page }, '/verify', { asks: 'both', template: design, themeId: 'cafe', rtl: true, cart: true, whatsapp: true })
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await ready(page, design, 'email-pre-send')
    await expectFits(page, `${design} rtl before`)
    // the page reads in Arabic, from the right: its title is the translation and the text runs right to left
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(arabicDictionary()[design === 'classic' ? 'VERIFICATION_TITLE_EMAIL' : 'VERIFICATION_CHECKLIST_TITLE'])
    expect(await page.getByRole('heading', { level: 1 }).evaluate((h1) => getComputedStyle(h1).direction)).toBe('rtl')
    await sendCode(page, 'email')
    await typeCode(page, '111111')
    await expect(fieldError(page, arabicDictionary().FORM_VERIFICATION_CODE_INVALID)).toBeVisible()
    await expectFits(page, `${design} rtl code`)
    await shot(page, `${design}-rtl`)
    expectOnlySimulatedWrites(app, net)
  })

  test(`/verify ${design}: text 40 % longer: nothing sticks out, nothing is cut`, async ({ app, page }) => {
    const net = await open({ app, page }, '/verify', { asks: 'both', template: design, cart: true, whatsapp: true })
    await ready(page, design, 'email-pre-send')
    await page.evaluate(lengthenText, ROOT)
    await expectFits(page, `${design} text +40% before`)
    // the code step, with its error: the longest the page gets
    net.book.sendMode = 'ok'
    await sendCode(page, 'email')
    await typeCode(page, '111111')
    await expect(fieldError(page)).toBeVisible()
    await page.evaluate(lengthenText, ROOT)
    await expectFits(page, `${design} text +40%`)
    await shot(page, `${design}-text140`)
    expectOnlySimulatedWrites(app, net)
  })

  test(`/verify ${design}: the channel and the failure of a send with text 40 % longer`, async ({ app, page }) => {
    const net = await open({ app, page }, '/verify', { asks: 'phone', template: design, whatsapp: true })
    await ready(page, design, 'phone-pre-send')
    net.book.sendMode = 'fail'
    await control(page, 'send-phone').click()
    await expect(root(page).getByText('Please try again')).toBeVisible()
    await page.evaluate(lengthenText, ROOT)
    await expectFits(page, `${design} channel text +40%`)
    expectOnlySimulatedWrites(app, net)
  })
}
