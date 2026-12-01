import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'
import { loadFixture } from '../docs/lib/fixtures.js'

// the profile (/profile) in its two designs, A `classic` (one form) and B `record` (the account sheet, the
// default), chosen by `components.profile.base.template` of the theme (and forced in DEV by `?profile_template=`), in
// the four views of the page (`?view=` account, notifications, language, students), at 390 and 1440 (the projects of
// playwright.web.config.js) and in three themes (`defaults`, `grill`, `cafe`: the design system's own test themes).
//
// Safety. The whole API is the docs fixture `profile` (plus the donors `school-student-ordering` and the like for what
// a case needs) behind a small simulated backend (`Sim`, below) that answers FIRST: every write the page makes is
// answered by it (the user's save, the sign out) and counted with its body; a write it does not know is aborted and
// recorded, and every test ends by proving that none was left unanswered and that no host but the dev server and the
// fixture's was reached. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors and raw text.
// Nothing here writes for real.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const DESIGNS = [
  { key: 'classic', label: 'A classic' },
  { key: 'record', label: 'B record' }
]
const THEMES = ['defaults', 'grill', 'cafe']
const PHOTO = '/e2e/docs/assets/synthetic-business-header.svg'
const USER_ID = 9301
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')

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
  // a native import in the page (the path is a variable so the linter does not read it as a project import)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))

const LANGUAGES = {
  en: { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true },
  es: { id: 2, code: 'es', rtl: false, name: 'Español', enabled: true },
  ar: { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
}

// The simulated backend of one test. `user` is what the API would remember; `writes` is every write the page made, with
// its body, and how it was answered; `unmocked` is every write nobody answered (aborted).
class Sim {
  constructor ({ user, languages }) {
    this.user = user
    this.languages = languages
    this.writes = []
    this.unmocked = []
    this.foreign = []
    this.saveStatus = null
    // a promise the user's save waits for: it keeps the page in its loading state until the test releases it
    this.hold = null
  }

  reply (route, result, status = 200) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: status >= 400, result }) })
  }

  get saves () { return this.writes.filter(({ method, path }) => method === 'POST' && new RegExp(`/users/${USER_ID}$`).test(path)) }
  get logouts () { return this.writes.filter(({ path }) => /\/auth\/logout$/.test(path)) }
  get bodies () { return this.saves.map(({ body }) => body) }
}

// What the test reads of the user: the fields the profile edits, as the API keeps them
const userOf = (extra = {}) => ({
  id: USER_ID,
  name: 'Synthetic Profile',
  lastname: 'Synthetic Customer',
  email: 'docs@e.invalid',
  cellphone: '2025550199',
  country_phone_code: '1',
  birthdate: '2000-01-01',
  level: 3,
  enabled: true,
  email_verified: true,
  phone_verified: true,
  session: { access_token: 'docs-fixture-profile-session-token' },
  ...extra
})

const STUDENT_DONOR = 'school-student-ordering'

// `options`
//   design        'classic' | 'record' | undefined (no choice in the theme: the default is record)
//   theme         'defaults' | 'grill' | 'cafe'
//   query         the search of the route (`?view=notifications`), without `?profile_template` unless the test says so
//   user          what differs in the customer
//   delivery      the customer orders for delivery and the stores ask the phone for it (what is missing to order)
//   school        the site has the school module (the students view and its tab)
//   layout        components.address_list.base.layout ('popover' | 'new_page')
//   languages     the codes of the site's languages (the first is the current one)
//   guest         the session is a guest's
//   anonymous     no session
//   noPhone       the stores do not ask the phone at all
//   themeValues   what is merged over the theme's values
const open = async ({ app, page }, options = {}) => {
  const { design, theme = 'defaults', route = '/profile', user: userExtra = {}, delivery = false, school = false, layout, languages = ['en'], guest = false, anonymous = false, noPhone = false, themeValues, rtl = false } = options
  const codes = rtl ? ['ar'] : languages
  const sim = new Sim({ user: userOf(guest ? { guest_id: 4242, name: '', lastname: '', email: '', cellphone: '', country_phone_code: '' } : {}), languages: codes.map((code) => LANGUAGES[code]) })
  Object.assign(sim.user, userExtra)
  const donor = school ? await loadFixture(STUDENT_DONOR) : null

  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below, once the backend is installed.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('profile', '/profile', {
      authenticated: !anonymous,
      clock: false,
      mutate: (fixture) => {
        const values = deepMerge(deepMerge(envelopes[theme].values, fixture.firstLoad.theme?.values ?? {}), deepMerge(
          design ? { components: { profile: { base: { template: design } } } } : {},
          deepMerge(layout ? { components: { address_list: { base: { layout } } } } : {}, themeValues ?? {})
        ))
        fixture.firstLoad.theme = { version: 2, values }
        fixture.themeValues = values
        if (school) {
          fixture.firstLoad.configs.school_module_enabled = { key: 'school_module_enabled', value: '1' }
          fixture.routes.unshift(...donor.routes.filter(({ pattern }) => pattern.includes('/schools')).map((entry) => ({ ...entry, assert: undefined })))
        }
        if (!anonymous && fixture.authSession) fixture.authSession.user = { ...fixture.authSession.user, ...sim.user }
        // What the stores ask for the order. The site's own order type is pickup (the gate that makes a customer complete the
        // profile before anything else reads the default one, and is not what is under test); the customer is ordering for
        // `delivery` (order_options), and for delivery the stores ask the phone too: what the profile says is missing.
        fixture.firstLoad.configs.default_order_type = { key: 'default_order_type', value: 'pickup' }
        const asked = (orderType, id, code, name, kind, required) => ({ id: orderType * 100 + id, order_type_id: orderType, enabled: true, required, required_with_guest: required, validation_field: { id, code, name, type: kind } })
        fixture.routes.find(({ method, pattern }) => method === 'GET' && pattern.includes('validation_field_order_types')).response.result = [1, 2].flatMap((orderType) => [
          asked(orderType, 1, 'name', 'Name', 'text', true), asked(orderType, 2, 'lastname', 'Last name', 'text', true), asked(orderType, 3, 'email', 'Email', 'email', true),
          ...(noPhone ? [] : [asked(orderType, 4, 'cellphone', 'Phone', 'text', orderType === 1 && delivery)]),
          asked(orderType, 5, 'birthdate', 'Birthdate', 'date', false)
        ])
        fixture.routes.find(({ method, pattern }) => method === 'GET' && pattern.includes('/order_options')).response.result = { user_id: USER_ID, type: delivery ? 1 : 2, carts: [] }
        if (noPhone) fixture.firstLoad.validation_fields = fixture.firstLoad.validation_fields.filter(({ code }) => code !== 'cellphone')
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl || codes[0] !== 'en') {
    const language = LANGUAGES[codes[0]]
    await page.addInitScript((stored) => window.localStorage.setItem('language', JSON.stringify(stored)), { id: language.id, code: language.code, rtl: language.rtl })
  }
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
    if (isWrite) {
      let body = null
      const raw = entry.postData()
      try { body = raw ? JSON.parse(raw) : null } catch { body = raw }
      sim.writes.push({ method, path, body })
      if (method === 'POST' && new RegExp(`^/users/${USER_ID}$`).test(path)) {
        if (sim.hold) await sim.hold
        if (sim.saveStatus) return sim.reply(request, ['The save was refused (simulated).'], sim.saveStatus)
        const { guest_token: _guest, country_code: _country, photo, settings, ...fields } = body || {}
        Object.assign(sim.user, fields)
        if (settings) sim.user.settings = typeof settings === 'string' ? JSON.parse(settings) : settings
        if (photo === null) sim.user.photo = null
        else if (photo) sim.user.photo = PHOTO
        return sim.reply(request, sim.user)
      }
      if (method === 'POST' && /^\/auth\/logout$/.test(path)) return sim.reply(request, 'ok')
      sim.writes.pop()
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (new RegExp(`^/users/${USER_ID}$`).test(path)) return sim.reply(request, sim.user)
    if (/^\/languages$/.test(path)) return sim.reply(request, sim.languages)
    if (/^\/translations$/.test(path)) {
      const code = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, code === 'en' ? {} : dictionaryOf(code))
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto(route + (options.query ?? ''), { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return sim
}

// ── helpers of the cases ───────────────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator('[data-doc-section=user-profile]')
// the bar's name is translated ("Your account"), so it is found by what it holds
const tabsBar = (page) => root(page).locator('nav:has([data-slot=tabs-navigation])')
const tab = (page, name) => tabsBar(page).getByRole('link', { name, exact: true })
const isPhone = (page) => page.viewportSize().width <= 430
const widthOf = (page) => page.viewportSize().width
// A phone's bottom bar covers the foot of the window: what a customer presses is first brought to the middle
const press = async (locator) => { await locator.evaluate((el) => el.scrollIntoView({ block: 'center' })); await locator.click() }
// A failed Save scrolls the page to the field it names; a tap made while that is still moving lands where the button was
const scrollSettled = async (page) => {
  let last = null
  await expect.poll(async () => { const y = await page.evaluate(() => scrollY); const same = y === last; last = y; return same }, { intervals: [150] }).toBe(true)
}
const row = (page, key) => page.locator(`[data-row="${key}"]`)
const rowAction = (page, key) => row(page, key).locator('[data-row-action]')
const rowSave = (page) => page.locator('[data-doc-control=profile-row-save]')
const saveButton = (page) => page.locator('[data-doc-control=profile-save]')
const missingStrip = (page) => page.locator('[data-doc-control=profile-missing]')
const liveName = (page) => page.locator('[data-doc-control=profile-live-name]')
const identityName = (page) => page.locator('[data-doc-section=user-profile-record] header h2')
const phoneInput = (page) => page.locator('input[name=telefono]')
const logoutButton = (page) => page.locator('[data-doc-control=profile-logout]')

// The account view is drawn: A has its form, B its sheet (and the template the page says it draws)
const ready = async (page, design, view = 'account') => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-profile-template', design ?? 'record')
  if (view !== 'account') return
  if ((design ?? 'record') === 'record') await expect(row(page, 'name')).toBeVisible({ timeout: 30_000 })
  else await expect(page.locator('[data-doc-control=profile-form] input[name=name]')).toBeEnabled({ timeout: 30_000 })
}

// The end of every test: nothing the page wrote was left unanswered, nothing left for a host that is not the dev server or
// a fixture host, and the writes are the ones the test counts. Returns the writes by kind (the test asserts them).
const finish = async (app, sim, testInfo) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
  const counts = {}
  for (const { method, path } of sim.writes) counts[`${method} ${path.replace(`/users/${USER_ID}`, '/users/:id')}`] = (counts[`${method} ${path.replace(`/users/${USER_ID}`, '/users/:id')}`] ?? 0) + 1
  testInfo.annotations.push({ type: 'writes', description: JSON.stringify(counts) })
  return counts
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }))
  expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// Interactive controls of the profile smaller than 44x44 once their touch area (a ::before / ::after that extends the
// control, as `Button` and the tabs do) is counted. The floor is for a coarse pointer (a phone: project w390); with a
// mouse (w1440) nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none'
  }
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.name || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const el of document.querySelector('[data-doc-section=user-profile]').querySelectorAll('button, a[href], input, select, textarea, [role=radio], [role=checkbox], [role=button], [role=switch]')) {
    if (el.closest('[aria-hidden=true]') || el.type === 'hidden' || el.type === 'file' || !visible(el)) continue
    // a field keeps its painted height and reserves its 44 px in the wrapper around it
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
    if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
  }
  return out
})

// The fields of a phone's keyboard: 16 px or more, or iOS zooms in when one is focused
const smallFonts = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  return [...document.querySelector('[data-doc-section=user-profile]').querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=checkbox]), select, textarea')]
    .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 })
    .map((el) => ({ name: el.name || el.id, size: parseFloat(getComputedStyle(el).fontSize) }))
    .filter(({ size }) => size < 16)
    .map(({ name, size }) => `${name} ${size}px`)
})

// The bar of the account's tabs: 48 px tall, in one row that scrolls sideways when the tabs do not fit (a phone) and
// keeps the current one in view
const checkTabs = async (page, { current, expected }) => {
  const nav = tabsBar(page)
  await expect(nav).toBeVisible()
  const box = await nav.boundingBox()
  expect(box.height, 'the tabs bar is 48 px tall').toBeGreaterThanOrEqual(47.5)
  const scroller = nav.locator('[data-slot=tabs-scroll-area]')
  const metrics = await scroller.evaluate((el) => ({ overflowX: getComputedStyle(el).overflowX, scroll: el.scrollWidth, client: el.clientWidth }))
  if (isPhone(page)) {
    expect(metrics.overflowX, 'the bar scrolls sideways on a phone').toMatch(/auto|scroll/)
    expect(metrics.scroll, 'the tabs do not fit a phone: the row scrolls').toBeGreaterThan(metrics.client)
  } else {
    expect(metrics.scroll, 'on a desktop every tab fits').toBeLessThanOrEqual(metrics.client + 1)
  }
  const labels = await nav.getByRole('link').allInnerTexts()
  expect(labels.map((label) => label.trim()), 'the account tabs').toEqual(expected)
  await expect(nav.locator('a[aria-current=page]')).toHaveText(current)
  // the current tab is in view (a phone opens on the tab of the page, not on the first one)
  const inView = await nav.locator('a[aria-current=page]').evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.right <= window.innerWidth + 1 })
  expect(inView, 'the current tab is in view').toBe(true)
}

// The fields of the form (an input, the phone's country select): `the fields of the form are 44 px tall` states them apart from the rest
const FIELD_TARGETS = [/^input /, /^select /]

const colorOf = (page, expression) => page.evaluate((value) => {
  const probe = document.createElement('div')
  probe.style.color = value
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}, expression)

const tabsOf = ({ language = false, school = false, addresses = false } = {}) => [
  'My Account', 'Notifications', ...(language ? ['Language'] : []), ...(addresses ? [] : ['Saved places']), ...(school ? ['My students'] : []), ...(addresses ? ['My addresses'] : []), 'My orders'
]

// ── the matrix: 4 views × 2 designs × 3 themes at the project's width ─────────────────────────────────────────────
const VIEWS = [
  { id: 'account', query: '', options: {}, tabs: tabsOf(), current: 'My Account' },
  { id: 'notifications', query: '?view=notifications', options: {}, tabs: tabsOf(), current: 'Notifications' },
  { id: 'language', query: '?view=language', options: { languages: ['en', 'es'] }, tabs: tabsOf({ language: true }), current: 'Language' },
  { id: 'students', query: '?view=students', options: { school: true }, tabs: tabsOf({ school: true }), current: 'My students' },
  // the school module is off: its view is not a page of its own, it is the account's
  { id: 'students-without-school-module', query: '?view=students', options: {}, tabs: tabsOf(), current: 'My Account', asAccount: true }
]

const themePrimary = {}
for (const view of VIEWS) {
  for (const design of DESIGNS) {
    for (const theme of THEMES) {
      test(`${view.id} · ${design.label} · ${theme}: the view, its tabs, no overflow, touch floor`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme, query: view.query, ...view.options })
        await ready(page, design.key, view.asAccount ? 'account' : view.id)
        const at = `[${view.id} ${design.key} ${theme} @ ${widthOf(page)}px]`

        await test.step('the tabs of the account over the page (the classic design\'s; the sheet has its side index instead)', async () => {
          if (design.key === 'record') {
            await expect(tabsBar(page)).toHaveCount(0)
          } else if (view.current) {
            await checkTabs(page, { current: view.current, expected: view.tabs })
          } else {
            // the school module is off: no tab of students, and no tab is the current one
            await expect(tabsBar(page)).toBeVisible()
            expect((await tabsBar(page).getByRole('link').allInnerTexts()).map((label) => label.trim())).toEqual(view.tabs)
            await expect(tabsBar(page).locator('a[aria-current=page]')).toHaveCount(0)
          }
        })

        await test.step('what the view says', async () => {
          if ((view.id === 'account' || view.asAccount) && design.key === 'classic') {
            await expect(root(page).getByRole('heading', { level: 1, name: 'My Account' })).toBeVisible()
            await expect(page.locator('[data-doc-control=profile-form]')).toBeVisible()
            await expect(page.locator('[data-row]')).toHaveCount(0)
            for (const name of ['name', 'lastname', 'email', 'telefono']) await expect(page.locator(`[data-doc-control=profile-form] input[name=${name}]`)).toBeVisible()
            await expect(saveButton(page)).toBeDisabled()
            await expect(saveButton(page)).toHaveText('No changes')
            await expect(logoutButton(page)).toBeVisible()
          }
          if ((view.id === 'account' || view.asAccount) && design.key === 'record') {
            // the page's title is for a screen reader; the sheet starts with who the customer is
            await expect(root(page).getByRole('heading', { level: 1 })).toHaveText('My Account')
            await expect(identityName(page)).toHaveText('Synthetic Profile Synthetic Customer')
            await expect(page.locator('[data-doc-control=profile-form]')).toHaveCount(0)
            for (const key of ['name', 'email', 'cellphone', 'birthdate', 'password']) await expect(row(page, key)).toBeVisible()
            await expect(root(page).getByRole('switch')).toHaveCount(3)
            await expect(logoutButton(page)).toBeVisible()
            // the page says who the customer is first, then the sections
            for (const heading of ['Personal details', 'Security', 'Preferences', 'Places', 'Session']) await expect(root(page).getByRole('heading', { level: 2, name: heading })).toBeVisible()
          }
          if (view.id === 'notifications') {
            await expect(root(page).getByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible()
            const group = root(page).getByRole('group', { name: 'Marketing Notifications' })
            await expect(group).toBeVisible()
            await expect(group.getByRole('switch')).toHaveCount(3)
            for (const name of ['Emails', 'Sms', 'Push Notifications']) await expect(group.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'false')
          }
          if (view.id === 'language') {
            await expect(root(page).getByRole('heading', { level: 1, name: 'Languages' })).toBeVisible()
            const choices = root(page).locator('[aria-pressed]')
            await expect(choices).toHaveCount(2)
            await expect(root(page).locator('[aria-pressed=true]')).toHaveText(/English/)
            await expect(root(page).locator('[aria-pressed]', { hasText: 'Español' })).toBeVisible()
          }
          if (view.id === 'students') {
            await expect(page.locator('[data-doc-section=school-students]')).toBeVisible({ timeout: 30_000 })
            await expect(page.locator('[data-doc-section=school-students]')).toContainText('Synthetic Student')
          }
          if (view.asAccount) {
            // nothing of students (no list, no form, no tab)
            await expect(page.locator('[data-doc-section=school-students]')).toHaveCount(0)
            await expect(root(page).getByText('Synthetic Student')).toHaveCount(0)
          }
        })

        await test.step('the theme paints it, the page does not scroll sideways, the phone floors hold', async () => {
          const primary = await colorOf(page, 'var(--ot-color-primary)')
          themePrimary[theme] = primary
          if (theme !== 'defaults') {
            const hex = envelopes[theme].values.tokens.color.primary
            expect(primary, `${at} the theme's primary`).toBe(await colorOf(page, hex))
          }
          await expectNoHorizontalScroll(page, at)
          expect(await smallTargets(page), `${at} controls under 44x44`).toEqual([])
          expect(await smallFonts(page), `${at} fields under 16 px on a phone`).toEqual([])
        })

        await shot(page, `${view.id}-${design.key}-${theme}`)
        const counts = await finish(app, sim, testInfo)
        expect(counts, 'reading a profile writes nothing').toEqual({})
      })
    }
  }
}

test('the tabs of a phone sit inside the surface of their bar (the bar is the pill the tabs scroll in)', async ({ app, page }, testInfo) => {
  test.skip(!isPhone(page), 'the row only scrolls on a phone')
  const sim = await open({ app, page }, { design: 'classic', theme: 'cafe' })
  await ready(page, 'classic')
  const list = tabsBar(page).locator('[data-slot=tabs-navigation]')
  const { scroll, client } = await list.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  expect(scroll, 'the tabs run past the surface they sit on').toBeLessThanOrEqual(client)
  await finish(app, sim, testInfo)
})

test('the three themes paint the profile differently', async () => {
  test.skip(Object.keys(themePrimary).length < THEMES.length, 'needs the matrix above in the same run')
  expect(new Set(THEMES.map((theme) => themePrimary[theme])).size, `the primary differs between themes: ${JSON.stringify(themePrimary)}`).toBe(3)
})

// ── what a customer does ───────────────────────────────────────────────────────────────────────────────────────────
const describedBy = (page, selector) => page.locator(selector).evaluate((el) => (el.getAttribute('aria-describedby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' | '))
const typeInto = async (locator, text) => { await locator.fill(''); await locator.pressSequentially(text) }
// what the API's SDK sends of `settings` is a JSON text
const settingsOf = (body) => ({ ...body, settings: typeof body.settings === 'string' ? JSON.parse(body.settings) : body.settings })
const SETTINGS = (email, sms, push) => ({ email: { newsletter: email, promotions: email }, notification: { newsletter: push, promotions: push }, sms: { newsletter: sms, promotions: sms } })

// the name row of the sheet or the form of the classic: the fields that hold the name, whatever the design
const nameFields = (page, design) => (design.key === 'classic' ? page.locator('[data-doc-control=profile-form]') : row(page, 'name'))
const openName = async (page, design) => { if (design.key === 'record') await press(rowAction(page, 'name')) }
const saveName = async (page, design) => { await press(design.key === 'classic' ? saveButton(page) : rowSave(page)) }
const openPhone = async (page, design) => { if (design.key === 'record') await press(rowAction(page, 'cellphone')) }
const savePhone = async (page, design) => { await press(design.key === 'classic' ? saveButton(page) : rowSave(page)) }

test.describe('the fields of the form on a phone', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: the fields of the form are 44 px tall`, async ({ app, page }, testInfo) => {
      test.skip(!isPhone(page), 'the 44 px floor is for a coarse pointer (the phone project)')
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      if (design.key === 'record') { await press(rowAction(page, 'cellphone')); await expect(phoneInput(page)).toBeVisible() }
      const small = (await smallTargets(page)).filter((entry) => FIELD_TARGETS.some((known) => known.test(entry)))
      expect(small, 'fields under 44x44').toEqual([])
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('what is missing to order', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: a complete profile says nothing is missing, and the phone is marked required for delivery`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, delivery: true })
      await ready(page, design.key)
      await expect(missingStrip(page)).toHaveCount(0)
      if (design.key === 'record') await expect(row(page, 'cellphone')).toContainText('Required to order')
      else await expect(page.locator('[data-doc-control=profile-form] label', { hasText: 'Phone' })).toContainText('Required to order')
      await finish(app, sim, testInfo)
    })

    test(`${design.label}: pickup asks no phone, so a profile with none misses nothing`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, delivery: false, user: { cellphone: '', country_phone_code: '' } })
      await ready(page, design.key)
      await expect(missingStrip(page)).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    // the account gate is mandatory, so a customer ordering for delivery with no phone does not reach the page:
    // the gate asks for it first (its own spec is e2e/docs/specs/verification-profile-completion.spec.js)
    test(`${design.label}: delivery with no phone: the account gate asks for it before the page`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, delivery: true, user: { cellphone: '', country_phone_code: '' } })
      await expect(page.getByRole('heading', { name: 'Complete your profile', level: 1 })).toBeVisible({ timeout: 30_000 })
      await expect(root(page)).toHaveCount(0)
      await expect(missingStrip(page)).toHaveCount(0)
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({})
    })
  }
})

test.describe('guests and visitors', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: a guest is invited to create an account, as before, and has no sign out`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, guest: true })
      const dialog = page.getByRole('dialog')
      await expect(dialog).toBeVisible({ timeout: 30_000 })
      await expect(dialog).toContainText('Create your account')
      await expect(dialog).toContainText('Profiles are for accounts. Create one with the details you already gave us.')
      await expect(dialog.getByRole('button', { name: 'Continue as guest' })).toBeVisible()
      await shot(page, `account-${design.key}-guest-invite`)
      await dialog.getByRole('button', { name: 'Continue as guest' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(root(page)).toHaveAttribute('data-profile-template', design.key)
      await expect(logoutButton(page), 'a guest has no session to end').toHaveCount(0)
      await expectNoHorizontalScroll(page, `guest ${design.key}`)
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({})
    })

    test(`${design.label}: with no session the page goes home, as before`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, anonymous: true })
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/profile')
      await expect(root(page)).toHaveCount(0)
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({})
    })
  }
})

test.describe('a form with errors', () => {
  test('A classic: emptying the name and the email says what is wrong under each field and focuses the first', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    const form = page.locator('[data-doc-control=profile-form]')
    await form.locator('input[name=name]').fill('')
    await form.locator('input[name=email]').fill('')
    await expect(saveButton(page)).toBeEnabled()
    await press(saveButton(page))
    await expect(form.getByText('Name is required', { exact: true })).toBeVisible()
    await expect(form.getByText('The field Email is required', { exact: true })).toBeVisible()
    await expect(form.locator('input[name=name]')).toBeFocused()
    await expect(form.locator('input[name=name]')).toHaveAttribute('aria-invalid', 'true')
    await expect(form.locator('input[name=email]')).toHaveAttribute('aria-invalid', 'true')
    expect(await describedBy(page, '[data-doc-control=profile-form] input[name=name]')).toBe('Name is required')
    expect(await describedBy(page, '[data-doc-control=profile-form] input[name=email]')).toBe('The field Email is required')
    expect(sim.writes, 'nothing is sent while the form has errors').toEqual([])
    await shot(page, 'account-classic-errors')
    // fixing a field clears its message and only its own
    await form.locator('input[name=name]').pressSequentially('Ana')
    await expect(form.getByText('Name is required', { exact: true })).toHaveCount(0)
    await expect(form.getByText('The field Email is required', { exact: true })).toBeVisible()
    await finish(app, sim, testInfo)
  })

  test('B record: an emptied name and an emptied email each say what is wrong in their row, and focus it', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record' })
    await ready(page, 'record')
    await press(rowAction(page, 'name'))
    await row(page, 'name').locator('input[name=name]').fill('')
    await press(rowSave(page))
    await expect(row(page, 'name').getByText('Name is required', { exact: true })).toBeVisible()
    await expect(row(page, 'name').locator('input[name=name]')).toBeFocused()
    await expect(row(page, 'name').locator('input[name=name]')).toHaveAttribute('aria-invalid', 'true')
    expect(await describedBy(page, '[data-row=name] input[name=name]')).toBe('Name is required')
    await shot(page, 'account-record-errors')
    // Cancel leaves what was saved
    await scrollSettled(page)
    await row(page, 'name').getByRole('button', { name: 'Cancel' }).click()
    await expect(row(page, 'name').locator('form')).toHaveCount(0)
    await expect(row(page, 'name')).toContainText('Synthetic Profile Synthetic Customer')
    await press(rowAction(page, 'email'))
    await row(page, 'email').locator('input[name=email]').fill('')
    await press(rowSave(page))
    await expect(row(page, 'email').getByText('The field Email is required', { exact: true })).toBeVisible()
    await expect(row(page, 'email').locator('input[name=email]')).toBeFocused()
    await row(page, 'email').locator('input[name=email]').pressSequentially('ana@')
    await press(rowSave(page))
    await expect(row(page, 'email').locator('input[name=email]')).toHaveAttribute('aria-invalid', 'true')
    expect(await describedBy(page, '[data-row=email] input[name=email]')).toMatch(/email/i)
    expect(sim.writes, 'nothing is sent while a row has errors').toEqual([])
    await finish(app, sim, testInfo)
  })
})

test.describe('saving', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: the name is shown in full to the store while it is typed, and saving sends exactly what changed`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await openName(page, design)
      const fields = nameFields(page, design)
      await expect(liveName(page)).toContainText('The store will see this name: Synthetic Profile Synthetic Customer')
      await typeInto(fields.locator('input[name=name]'), 'Ana')
      await expect(liveName(page)).toContainText('The store will see this name: Ana Synthetic Customer')
      await typeInto(fields.locator('input[name=lastname]'), 'Gomez Ruiz')
      await expect(liveName(page)).toContainText('The store will see this name: Ana Gomez Ruiz')
      expect(sim.writes, 'typing writes nothing').toEqual([])
      await shot(page, `account-${design.key}-typing-name`)
      await saveName(page, design)
      await expect.poll(() => sim.saves.length).toBe(1)
      expect(sim.bodies[0], 'the save sends only what changed').toEqual({ name: 'Ana', lastname: 'Gomez Ruiz' })
      if (design.key === 'classic') {
        await expect(page.getByText('Changes saved', { exact: true })).toBeVisible()
        await expect(saveButton(page)).toHaveText('No changes')
        await expect(page.locator('input[name=name]')).toBeEnabled()
        await expect(liveName(page)).toContainText('The store will see this name: Ana Gomez Ruiz')
      } else {
        await expect(row(page, 'name').locator('form')).toHaveCount(0)
        await expect(row(page, 'name')).toContainText('Ana Gomez Ruiz')
        await expect(row(page, 'name').getByRole('status')).toHaveText('Saved')
        await expect(identityName(page)).toHaveText('Ana Gomez Ruiz')
      }
      await page.waitForTimeout(500)
      const counts = await finish(app, sim, testInfo)
      expect(counts, 'one save, and nothing else').toEqual({ 'POST /users/:id': 1 })
    })

    test(`${design.label}: a save the server refuses keeps what was typed and says so`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await openName(page, design)
      const fields = nameFields(page, design)
      await typeInto(fields.locator('input[name=name]'), 'Ana')
      sim.saveStatus = 422
      await saveName(page, design)
      await expect(page.getByRole('dialog', { name: 'Profile' })).toBeVisible()
      await page.getByRole('dialog', { name: 'Profile' }).getByRole('button', { name: 'Accept' }).click()
      await expect(page.getByRole('dialog', { name: 'Profile' })).toHaveCount(0)
      await expect(fields.locator('input[name=name]')).toHaveValue('Ana')
      await expect(liveName(page)).toContainText('Ana')
      // and the retry goes through
      sim.saveStatus = null
      await saveName(page, design)
      await expect.poll(() => sim.saves.length).toBe(2)
      expect(sim.bodies[1]).toMatchObject({ name: 'Ana' })
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('B: one row open at a time', () => {
  test('asking for another row closes an untouched one; a row with a change asks first (Discard / Save)', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record' })
    await ready(page, 'record')

    await test.step('an untouched row gives way to the next one', async () => {
      await press(rowAction(page, 'name'))
      await expect(row(page, 'name').locator('form')).toHaveCount(1)
      await press(rowAction(page, 'email'))
      await expect(row(page, 'email').locator('form')).toHaveCount(1)
      await expect(row(page, 'name').locator('form')).toHaveCount(0)
      await expect(page.locator('[data-row] form')).toHaveCount(1)
      await expect(page.locator('[data-unsaved]')).toHaveCount(0)
    })

    await test.step('a row with a change says so instead of closing, and Discard goes on without it', async () => {
      await press(rowAction(page, 'name'))
      await typeInto(row(page, 'name').locator('input[name=name]'), 'Ana')
      await press(rowAction(page, 'email'))
      const warning = page.locator('[data-unsaved]')
      await expect(warning).toBeVisible()
      await expect(warning).toContainText('You have unsaved changes')
      await expect(warning).toBeFocused()
      await expect(row(page, 'name').locator('form')).toHaveCount(1)
      await expect(row(page, 'email').locator('form')).toHaveCount(0)
      await shot(page, 'account-record-unsaved')
      await warning.getByRole('button', { name: 'Discard' }).click()
      await expect(row(page, 'email').locator('form')).toHaveCount(1)
      await expect(row(page, 'name').locator('form')).toHaveCount(0)
      await expect(row(page, 'name')).toContainText('Synthetic Profile Synthetic Customer')
      expect(sim.writes, 'Discard writes nothing').toEqual([])
    })

    await test.step('Save in the warning saves the row and then opens the one that was asked for', async () => {
      await press(rowAction(page, 'name'))
      await typeInto(row(page, 'name').locator('input[name=name]'), 'Ana')
      await press(rowAction(page, 'email'))
      await page.locator('[data-unsaved]').getByRole('button', { name: 'Save', exact: true }).click()
      await expect.poll(() => sim.saves.length).toBe(1)
      expect(sim.bodies[0]).toEqual({ name: 'Ana' })
      await expect(row(page, 'email').locator('form')).toHaveCount(1)
      await expect(row(page, 'name').locator('form')).toHaveCount(0)
      await expect(row(page, 'name')).toContainText('Ana Synthetic Customer')
    })

    await test.step('Escape closes a row; with a change it asks first', async () => {
      await row(page, 'email').locator('input[name=email]').press('Escape')
      await expect(row(page, 'email').locator('form')).toHaveCount(0)
      await expect(rowAction(page, 'email')).toBeFocused()
      await press(rowAction(page, 'cellphone'))
      await typeInto(phoneInput(page), '2025550123')
      await phoneInput(page).press('Escape')
      await expect(page.locator('[data-unsaved]')).toBeVisible()
      await phoneInput(page).press('Escape').catch(() => {})
      await expect(row(page, 'cellphone').locator('form')).toHaveCount(1)
    })
    const counts = await finish(app, sim, testInfo)
    expect(counts).toEqual({ 'POST /users/:id': 1 })
  })
})

test.describe('the photo', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: upload a photo, then Remove photo (what each one sends is noted)`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      // one text action opens the picker; nothing sits over the photo
      await expect(page.getByRole('button', { name: 'Upload photo' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Change profile photo' })).toHaveCount(0)
      await expect(page.locator('[data-doc-control=profile-photo] button')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(0)
      await expect(root(page)).toContainText('JPG or PNG, up to 2 MB')
      await page.locator('input[type=file]').first().setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG })
      await expect.poll(() => sim.saves.length).toBe(1)
      expect(Object.keys(sim.bodies[0])).toEqual(['photo'])
      expect(sim.bodies[0].photo).toMatch(/^data:image\/png;base64,/)
      const removeButton = page.getByRole('button', { name: 'Remove photo' })
      await expect(removeButton).toBeVisible()
      await expect(root(page).locator('img[src*="synthetic-business-header"]').first()).toBeVisible()
      await shot(page, `account-${design.key}-photo`)
      await removeButton.click()
      await expect.poll(() => sim.saves.length).toBe(2)
      testInfo.annotations.push({ type: 'Remove photo sends', description: JSON.stringify(sim.bodies[1]) })
      expect(sim.bodies[1], 'removing sends the photo set to nothing, and nothing else').toEqual({ photo: null })
      await expect(removeButton).toHaveCount(0)
      expect(sim.user.photo).toBeNull()
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({ 'POST /users/:id': 2 })
    })

    for (const [what, file, message] of [
      ['is not an image', { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') }, 'Only images can be accepted'],
      ['is over 2 MB', { name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(2.5 * 1024 * 1024, 1) }, 'The maximum image size is 2 megabytes']
    ]) {
      test(`${design.label}: a file that ${what} is refused with its reason before anything is sent`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key })
        await ready(page, design.key)
        await page.locator('input[type=file]').first().setInputFiles(file)
        const dialog = page.getByRole('dialog')
        await expect(dialog).toContainText(message)
        await expect(dialog.getByRole('button', { name: 'Accept' })).toBeVisible()
        const counts = await finish(app, sim, testInfo)
        expect(counts).toEqual({})
      })
    }

    test(`${design.label}: Accept closes the alert of a refused file with a clean console`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await page.locator('input[type=file]').first().setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a photo') })
      await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })

    test(`${design.label}: a photo the server refuses is told, and nothing stays as the photo`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      sim.saveStatus = 422
      await page.locator('input[type=file]').first().setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG })
      await expect.poll(() => sim.saves.length).toBe(1)
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
      await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(0)
      await finish(app, sim, testInfo)
    })
  }
})

test.describe('the language', () => {
  const expectSpanish = async (page, classic = false) => {
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('language') || 'null')?.code)).toBe('es')
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    // the classic design's tabs are in Spanish too
    if (classic) await expect(tab(page, translations.MY_ACCOUNT.es)).toBeVisible({ timeout: 15_000 })
  }

  for (const design of DESIGNS) {
    test(`${design.label}: the language view has the selector and picking one changes the language`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, query: '?view=language', languages: ['en', 'es'] })
      await ready(page, design.key, 'language')
      await root(page).locator('[aria-pressed]', { hasText: 'Español' }).click()
      await expectSpanish(page, design.key === 'classic')
      await expect(root(page).locator('[aria-pressed=true]')).toHaveText(/Español/)
      await expect(root(page).getByRole('heading', { level: 1 })).toHaveText(translations.LANGUAGES.es)
      await expectNoHorizontalScroll(page, 'language es')
      const counts = await finish(app, sim, testInfo)
      expect(counts, 'a language is not a save').toEqual({})
    })

    test(`${design.label}: a store with one language says so in the language view`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, query: '?view=language', languages: ['en'] })
      await ready(page, design.key, 'language')
      await expect(root(page)).toContainText('This store is available in one language only.')
      await expect(root(page).locator('[aria-pressed]')).toHaveCount(0)
      await expect(tab(page, 'Language')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })
  }

  test('B record: the sheet\'s Language row opens the list in place, and Done closes it', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record', languages: ['en', 'es'] })
    await ready(page, 'record')
    await expect(row(page, 'language')).toContainText('English')
    await press(rowAction(page, 'language'))
    await expect(row(page, 'language').locator('[aria-pressed]')).toHaveCount(2)
    await row(page, 'language').locator('[aria-pressed]', { hasText: 'Español' }).click()
    await expectSpanish(page)
    await row(page, 'language').getByRole('button', { name: translations.PROFILE_DONE?.es ?? 'Done' }).click()
    await expect(row(page, 'language').locator('[aria-pressed]')).toHaveCount(0)
    await expect(row(page, 'language')).toContainText('Español')
    await finish(app, sim, testInfo)
  })
})

test.describe('the notifications', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: each switch of the notifications view saves its channel with one write`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, query: '?view=notifications' })
      await ready(page, design.key, 'notifications')
      const group = root(page).getByRole('group', { name: 'Marketing Notifications' })
      await group.getByRole('switch', { name: 'Emails' }).click()
      await expect.poll(() => sim.saves.length).toBe(1)
      expect(settingsOf(sim.bodies[0])).toEqual({ settings: SETTINGS(true, false, false) })
      await expect(group.getByRole('switch', { name: 'Emails' })).toHaveAttribute('aria-checked', 'true')
      await group.getByRole('switch', { name: 'Push Notifications' }).click()
      await expect.poll(() => sim.saves.length).toBe(2)
      expect(settingsOf(sim.bodies[1])).toEqual({ settings: SETTINGS(true, false, true) })
      await group.getByRole('switch', { name: 'Emails' }).click()
      await expect.poll(() => sim.saves.length).toBe(3)
      expect(settingsOf(sim.bodies[2])).toEqual({ settings: SETTINGS(false, false, true) })
      await expect(group.getByRole('switch', { name: 'Emails' })).toHaveAttribute('aria-checked', 'false')
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({ 'POST /users/:id': 3 })
    })
  }

  test('B record: the switches of the sheet save by themselves, and one row with a change holds them until it is saved', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record' })
    await ready(page, 'record')
    await press(root(page).getByRole('switch', { name: 'Sms' }))
    await expect.poll(() => sim.saves.length).toBe(1)
    expect(settingsOf(sim.bodies[0])).toEqual({ settings: SETTINGS(false, true, false) })
    await expect(root(page).getByRole('switch', { name: 'Sms' })).toHaveAttribute('aria-checked', 'true')
    await press(rowAction(page, 'name'))
    await typeInto(row(page, 'name').locator('input[name=name]'), 'Ana')
    await expect(root(page).getByRole('switch', { name: 'Emails' })).toHaveAttribute('aria-disabled', 'true')
    expect(sim.saves).toHaveLength(1)
    const counts = await finish(app, sim, testInfo)
    expect(counts).toEqual({ 'POST /users/:id': 1 })
  })
})

test.describe('sign out', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: Logout ends the session once and leaves the profile`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await expect(logoutButton(page)).toBeVisible()
      await press(logoutButton(page))
      await expect.poll(() => sim.logouts.length).toBe(1)
      await expect.poll(() => new URL(page.url()).pathname, { timeout: 30_000 }).not.toBe('/profile')
      await expect(root(page)).toHaveCount(0)
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({ 'POST /auth/logout': 1 })
    })
  }
})

test.describe('autofill and the phone', () => {
  const tokens = { name: 'given-name', lastname: 'family-name', email: 'email', telefono: 'tel' }
  const audit = (page, scope) => page.locator(scope).evaluate((el) => Object.fromEntries([...el.querySelectorAll('input:not([type=hidden]):not([type=file]),select')].filter((field) => field.name).map((field) => [field.name, { token: field.getAttribute('autocomplete'), type: field.type, inForm: !!field.form, hasId: !!field.id, offAncestors: (() => { const found = []; for (let node = field.parentElement; node; node = node.parentElement) if (node.getAttribute('autocomplete') === 'off') found.push(node.tagName); return found })() }])))
  const expectTokens = (fields, names) => {
    for (const name of names) {
      expect(fields[name], `field "${name}" is drawn`).toBeDefined()
      expect(fields[name].token, `autocomplete of "${name}"`).toBe(tokens[name])
      expect(fields[name].inForm, `"${name}" is in a real form`).toBe(true)
      expect(fields[name].offAncestors, `an ancestor of "${name}" turns autocomplete off`).toEqual([])
    }
    if (names.includes('email')) expect(fields.email.type).toBe('email')
    if (names.includes('telefono')) expect(fields.telefono.type).toBe('tel')
  }

  test('A classic: name, last name, email and phone say what the keyboard may fill in', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    expectTokens(await audit(page, '[data-doc-control=profile-form]'), Object.keys(tokens))
    await finish(app, sim, testInfo)
  })

  test('B record: each row, once open, says what the keyboard may fill in', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record' })
    await ready(page, 'record')
    for (const [key, names] of [['name', ['name', 'lastname']], ['email', ['email']], ['cellphone', ['telefono']]]) {
      await press(rowAction(page, key))
      expectTokens(await audit(page, `[data-row=${key}]`), names)
      await row(page, key).getByRole('button', { name: 'Cancel' }).click()
    }
    await finish(app, sim, testInfo)
  })

  for (const design of DESIGNS) {
    test(`${design.label}: the phone is saved with its country prefix (national, international, other country)`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await openPhone(page, design)
      await expect(phoneInput(page)).toHaveValue(/202/)
      await expect(page.locator('select[name=telefonoCountry]')).toHaveValue('US')

      await test.step('a national number is the site\'s country', async () => {
        await typeInto(phoneInput(page), '2025550123')
        await savePhone(page, design)
        await expect.poll(() => sim.saves.length).toBe(1)
        expect(sim.bodies[0]).toMatchObject({ cellphone: '2025550123', country_phone_code: '1', country_code: 'US' })
      })

      await test.step('an international number switches the country and is saved with its own prefix', async () => {
        await openPhone(page, design)
        // the form of the first save is still being reset: what is typed before it ends is lost, so type again until Save answers
        await expect(async () => {
          await phoneInput(page).fill('+34612345678')
          await expect(page.locator('select[name=telefonoCountry]')).toHaveValue('ES', { timeout: 1000 })
          await expect(design.key === 'classic' ? saveButton(page) : rowSave(page)).toBeEnabled({ timeout: 1000 })
        }).toPass({ timeout: 15_000 })
        await savePhone(page, design)
        await expect.poll(() => sim.saves.length).toBe(2)
        expect(sim.bodies[1]).toMatchObject({ cellphone: '612345678', country_phone_code: '34', country_code: 'ES' })
        expect(sim.bodies[1].cellphone, 'the number has no spaces or dashes').toMatch(/^\d+$/)
      })
      const counts = await finish(app, sim, testInfo)
      expect(counts).toEqual({ 'POST /users/:id': 2 })
    })

    test(`${design.label}: a saved number of another country is read back as that country, with no console error`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, user: { cellphone: '612345678', country_phone_code: '34' } })
      await ready(page, design.key)
      if (design.key === 'record') await expect(row(page, 'cellphone')).toContainText('+34 612345678')
      await openPhone(page, design)
      await expect(page.locator('select[name=telefonoCountry]')).toHaveValue('ES')
      await expect(phoneInput(page)).toHaveValue(/612/)
      if (design.key === 'classic') await expect(saveButton(page)).toBeDisabled()
      expect(sim.writes).toEqual([])
      await finish(app, sim, testInfo)
    })
  }
})

const CLASSIC = DESIGNS.filter(({ key }) => key === 'classic')

test.describe('the tabs and the addresses', () => {
  // the tabs are the classic design's. The sheet (record) has its side index, and the other pages of the account
  // (orders, invite, the address page, notifications, language) are in the app's side menu and in the sheet's rows.
  for (const query of ['', '?view=notifications', '?view=language']) {
    test(`B record: no tabs over the page (${query || 'account'}); the sheet is the page`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'record', languages: ['en', 'es'], query })
      await ready(page, 'record', query ? query.replace('?view=', '') : 'account')
      await expect(tabsBar(page)).toHaveCount(0)
      await expect(page.locator('nav[aria-label="Your account"]')).toHaveCount(0)
      await finish(app, sim, testInfo)
    })
  }

  for (const design of DESIGNS) {
    test(`${design.label}: "My addresses" is where the list opens on its own page (layout new_page)`, async ({ app, page }, testInfo) => {
      const onPage = await open({ app, page }, { design: design.key, layout: 'new_page' })
      await ready(page, design.key)
      if (design.key === 'classic') {
        await expect(tab(page, 'My addresses')).toBeVisible()
        await expect(tab(page, 'My addresses')).toHaveAttribute('href', '/profile/addresses')
        await expect(tab(page, 'Saved places')).toHaveCount(0)
        expect((await tabsBar(page).getByRole('link').allInnerTexts()).map((label) => label.trim())).toEqual(tabsOf({ addresses: true }))
      } else {
        // the sheet's Places row is the way to the page
        await expect(root(page).locator('[data-section=places]').getByRole('link', { name: /Saved places/ })).toHaveAttribute('href', '/profile/addresses')
      }
      await finish(app, onPage, testInfo)
    })

    test(`${design.label}: with the list in a window (popover, the default) it is "Saved places" and there is no "My addresses"`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, layout: 'popover' })
      await ready(page, design.key)
      if (design.key === 'classic') {
        await expect(tab(page, 'My addresses')).toHaveCount(0)
        await expect(tab(page, 'Saved places')).toHaveAttribute('href', '/profile?view=savedPlaces')
      } else {
        await expect(root(page).locator('[data-section=places]').getByRole('link', { name: /Saved places/ })).toHaveAttribute('href', '/profile?view=savedPlaces')
      }
      await finish(app, sim, testInfo)
    })
  }

  for (const design of CLASSIC) {
    test(`${design.label}: a tab opens its view, the design stays`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, languages: ['en', 'es'] })
      await ready(page, design.key)
      await tab(page, 'Notifications').click()
      await expect(page).toHaveURL(/\/profile\?view=notifications$/)
      await ready(page, design.key, 'notifications')
      await expect(root(page).getByRole('group', { name: 'Marketing Notifications' })).toBeVisible()
      await tab(page, 'Language').click()
      await expect(page).toHaveURL(/\/profile\?view=language$/)
      await expect(root(page).locator('[aria-pressed]')).toHaveCount(2)
      await tab(page, 'My Account').click()
      await expect(page).toHaveURL(/\/profile$/)
      await ready(page, design.key)
      await finish(app, sim, testInfo)
    })
  }

  test('B record: with the school module the sheet leads to My students', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record', school: true })
    await ready(page, 'record')
    await root(page).getByRole('link', { name: /My students/ }).first().click()
    await expect(page).toHaveURL(/\/profile\?view=students$/)
    await expect(page.locator('[data-doc-section=school-students]')).toBeVisible({ timeout: 30_000 })
    await finish(app, sim, testInfo)
  })
})

test.describe('which design a profile gets', () => {
  test('no choice in the theme and none in the address: record (the default)', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, {})
    await ready(page, undefined)
    await expect(root(page)).toHaveAttribute('data-profile-template', 'record')
    await expect(page.locator('[data-doc-section=user-profile-record]')).toBeVisible()
    await finish(app, sim, testInfo)
  })

  for (const theme of ['grill', 'cafe']) {
    test(`a ${theme} theme the builder resolved without a choice: record`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { theme })
      await ready(page, undefined)
      await finish(app, sim, testInfo)
    })
  }

  test('the theme\'s choice wins, and ?profile_template (DEV only) forces the other one; an unknown value is ignored', async ({ app, page }, testInfo) => {
    let sim = await open({ app, page }, { design: 'classic' })
    await ready(page, 'classic')
    await finish(app, sim, testInfo)
    await page.goto('/profile?profile_template=record', { waitUntil: 'domcontentloaded' })
    await ready(page, 'record')
    await page.goto('/profile?profile_template=nope', { waitUntil: 'domcontentloaded' })
    await ready(page, 'classic')
    await page.goto('/profile?profile_template=classic', { waitUntil: 'domcontentloaded' })
    await ready(page, 'classic')
    sim = null
  })
})

// ── right to left, and text 40 % bigger ────────────────────────────────────────────────────────────────────────────
const outOfPlace = (page) => page.evaluate(() => {
  const out = []
  const rootEl = document.querySelector('[data-doc-section=user-profile]')
  for (const el of rootEl.querySelectorAll('*')) {
    if (el.closest('[data-slot=tabs-scroll-area]') || el.closest('[aria-hidden=true]')) continue
    const r = el.getBoundingClientRect()
    const s = getComputedStyle(el)
    if (r.width <= 1 || r.height <= 1 || s.position === 'fixed' || s.visibility === 'hidden') continue
    const name = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
    if (r.right > document.documentElement.clientWidth + 1 || r.left < -1) out.push(`${name} sticks out of the window (${Math.round(r.left)}..${Math.round(r.right)})`)
    if (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim()) out.push(`${name} cuts its text (${el.scrollWidth} in ${el.clientWidth})`)
  }
  return out
})
// The page's own width: the app's header and its closed side menu are not Perfil's, and have their own test
const expectProfileFits = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => {
    const header = document.querySelector('[data-app-header]')
    const before = header?.style.display ?? ''
    header?.style.setProperty('display', 'none')
    const out = { scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }
    header?.style.setProperty('display', before)
    return out
  })
  expect(scroll, `${where}: the profile scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}
const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

test.describe('right to left and text 40 % bigger', () => {
  for (const design of DESIGNS) {
    test(`${design.label}: Arabic (rtl) reads from the right: the tabs (classic) or the sheet, no overflow, touch floor`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, rtl: true, delivery: true })
      await ready(page, design.key)
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
      if (design.key === 'classic') {
        const links = tabsBar(page).getByRole('link')
        await expect(links.first()).toHaveText(translations.MY_ACCOUNT.ar)
        const first = await links.first().boundingBox()
        const last = await links.last().boundingBox()
        expect(first.x, 'the first tab is at the right of the last one').toBeGreaterThan(last.x)
        if (isPhone(page)) expect(await tabsBar(page).locator('[data-slot=tabs-scroll-area]').evaluate((el) => el.scrollWidth > el.clientWidth), 'the row scrolls').toBe(true)
        expect(await tabsBar(page).locator('a[aria-current=page]').evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.right <= window.innerWidth + 1 }), 'the current tab is in view').toBe(true)
      }
      if (design.key === 'record') {
        // the photo is at the start of the identity, which is the right in rtl; an email is isolated so it does not flip
        const avatar = await page.locator('[data-doc-control=profile-photo]').boundingBox()
        expect(avatar.x + avatar.width / 2, 'the photo is at the right').toBeGreaterThan(widthOf(page) / 2)
        await expect(root(page).locator('bdi', { hasText: 'docs@e.invalid' }).first()).toBeVisible()
      } else {
        await expect(page.locator('[data-doc-control=profile-form] input[name=email]')).toHaveCSS('direction', 'rtl')
      }
      await expectProfileFits(page, `rtl ${design.key}`)
      expect(await outOfPlace(page), 'what is out of place').toEqual([])
      expect(await smallTargets(page), 'controls under 44x44').toEqual([])
      await shot(page, `account-${design.key}-rtl`)
      await finish(app, sim, testInfo)
    })

    test(`${design.label}: Arabic (rtl): the page itself does not scroll sideways`, async ({ app, page }, testInfo) => {
      test.skip(!isPhone(page), 'the closed side menu only sticks out on a phone')
      const sim = await open({ app, page }, { design: design.key, rtl: true })
      await ready(page, design.key)
      await expectNoHorizontalScroll(page, `rtl ${design.key}`)
      await finish(app, sim, testInfo)
    })

    for (const rtl of [false, true]) {
      test(`${design.label}: text 40 % bigger${rtl ? ' in Arabic' : ''}: nothing sticks out, nothing is cut, the page does not scroll sideways`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, rtl, delivery: true })
        await ready(page, design.key)
        await bigText(page)
        await (rtl ? expectProfileFits : expectNoHorizontalScroll)(page, 'account +40%')
        expect(await outOfPlace(page), 'account +40%: what is out of place').toEqual([])
        // the form open (the details at their most crowded)
        await openName(page, design)
        await expect(nameFields(page, design).locator('input[name=name]')).toBeVisible()
        await (rtl ? expectProfileFits : expectNoHorizontalScroll)(page, 'form +40%')
        expect(await outOfPlace(page), 'form +40%: what is out of place').toEqual([])
        expect(await smallTargets(page), 'controls under 44x44').toEqual([])
        await shot(page, `account-${design.key}-text140${rtl ? '-rtl' : ''}`)
        await finish(app, sim, testInfo)
      })
    }
  }
})

// ── the photo block and the sheet's action column ─────────────────────────────────────────────────────
// Every case reads or acts on the simulated backend only: the photo is a data URL, and every write is the simulation's.
const SCHEMA = JSON.parse(readFileSync(new URL('../../product.schema.json', import.meta.url), 'utf8'))
const SVG_PHOTO = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#c96"/></svg>').toString('base64')}`

test.describe('the photo block', () => {
  for (const theme of ['defaults', 'grill']) {
    for (const withPhoto of [false, true]) {
      test(`B record · ${theme} · ${withPhoto ? 'with a photo' : 'initials'}: an avatar of the theme's lg size, one text action, nothing on its edge`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: 'record', theme, user: withPhoto ? { photo: SVG_PHOTO } : {} })
        await ready(page, 'record')
        const box = page.locator('[data-doc-control=profile-photo]')
        const avatar = box.locator('[data-slot=avatar]')
        await expect(avatar).toBeVisible()
        // the theme's `lg` diameter, not the `xl` one
        const lg = envelopes[theme].values.components?.avatar?.sizes?.lg?.size ?? SCHEMA.components.avatar.sizes.lg.size.$value
        await expect(avatar).toHaveAttribute('data-size', 'lg')
        const rect = await avatar.boundingBox()
        expect(Math.round(rect.width), 'the avatar is the theme\'s lg diameter').toBe(lg)
        expect(Math.round(rect.height)).toBe(lg)
        // no control over the photo, and the avatar is not pressable
        await expect(box.locator('button, a, [role=button]')).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Change profile photo' })).toHaveCount(0)
        await expect(avatar).toHaveAttribute('role', 'img')
        // one action to put a photo, one to take it off only when there is one
        await expect(page.getByRole('button', { name: 'Upload photo' })).toHaveCount(1)
        await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(withPhoto ? 1 : 0)
        // the text actions start where the text above them starts (no padding of a button box) and reserve a 44 px touch area on a phone
        const actionsLeft = await page.getByRole('button', { name: 'Upload photo' }).evaluate((el) => el.getBoundingClientRect().left)
        const textLeft = await page.locator('[data-doc-section=user-profile-record] header h2').evaluate((el) => el.getBoundingClientRect().left)
        expect(Math.abs(actionsLeft - textLeft), 'Upload photo is aligned with the text').toBeLessThanOrEqual(1)
        if (isPhone(page)) {
          for (const name of withPhoto ? ['Upload photo', 'Remove photo'] : ['Upload photo']) {
            const touch = await page.getByRole('button', { name }).evaluate((el) => {
              const s = getComputedStyle(el, '::after')
              return { w: parseFloat(s.width) || 0, h: parseFloat(s.height) || 0 }
            })
            expect(touch.h, `${name}: touch area height`).toBeGreaterThanOrEqual(43.5)
          }
        }
        await expectNoHorizontalScroll(page, 'photo block')
        const counts = await finish(app, sim, testInfo)
        expect(counts).toEqual({})
      })
    }
  }

  test('B record: while the photo is sent the action is busy, and a refused photo is told in the alert, the action usable again', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record' })
    await ready(page, 'record')
    let release
    sim.hold = new Promise((resolve) => { release = resolve })
    sim.saveStatus = 422
    await page.locator('input[type=file]').first().setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG })
    await expect.poll(() => sim.saves.length).toBe(1)
    const upload = page.getByRole('button', { name: 'Upload photo' })
    await expect(upload).toHaveAttribute('aria-busy', 'true')
    await expect(upload).toBeDisabled()
    await expect(upload.locator('[data-slot=button-spinner]')).toBeVisible()
    release()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Accept' }).click()
    await expect(upload).toBeEnabled()
    await expect(upload).not.toHaveAttribute('aria-busy', 'true')
    await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(0)
    await finish(app, sim, testInfo)
  })

  test('A classic: Upload photo replaces the pencil; the card is still the drop zone', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'classic', user: { photo: SVG_PHOTO } })
    await ready(page, 'classic')
    const card = page.locator('[data-doc-control=profile-photo]')
    await expect(card.locator('button')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Change profile photo' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Upload photo' })).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Remove photo' })).toHaveCount(1)
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Upload photo' }).click()
    await chooser
    await finish(app, sim, testInfo)
  })
})

test.describe('preferences and the action column', () => {
  for (const theme of ['defaults', 'grill']) {
    test(`B record · ${theme}: the channels are rows separated by a line, with no box and no blue; the state is the switch's alone`, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: 'record', theme })
      await ready(page, 'record')
      const rows = page.locator('[data-row^="notifications-"]')
      await expect(rows).toHaveCount(3)
      await expect(root(page).locator('[data-slot=choice]')).toHaveCount(0)
      const look = () => rows.evaluateAll((els) => els.map((el) => {
        const s = getComputedStyle(el)
        return { background: s.backgroundColor, radius: s.borderTopLeftRadius, topWidth: s.borderTopWidth, topShadow: s.boxShadow, inCard: !!el.closest('[data-section=preferences]') }
      }))
      const before = await look()
      for (const row of before) {
        expect(row.background, 'no background on a channel row').toBe('rgba(0, 0, 0, 0)')
        expect(row.radius, 'no box of its own').toBe('0px')
      }
      // a line between one row and the next (the first row, under the language row or the card's edge, has its own)
      expect(before.slice(1).every((row) => row.topWidth !== '0px' || row.topShadow !== 'none'), `a line separates the rows: ${JSON.stringify(before)}`).toBe(true)
      // turning one on changes the switch only: the row stays as it was
      await press(page.locator('[data-row=notifications-email] label'))
      await expect(root(page).getByRole('switch', { name: 'Emails' })).toHaveAttribute('aria-checked', 'true')
      await expect.poll(() => sim.saves.length).toBe(1)
      expect(await look(), 'the row is the same after turning its switch on').toEqual(before)
      const track = await root(page).getByRole('switch', { name: 'Emails' }).locator('[data-slot=switch-mark]').evaluate((el) => getComputedStyle(el).backgroundColor)
      const trackOff = await root(page).getByRole('switch', { name: 'Sms' }).locator('[data-slot=switch-mark]').evaluate((el) => getComputedStyle(el).backgroundColor)
      expect(track, 'the switch shows the state').not.toBe(trackOff)
      await finish(app, sim, testInfo)
    })
  }

  for (const rtl of [false, true]) {
    for (const theme of ['defaults', 'grill']) {
      test(`B record · ${theme}${rtl ? ' · rtl' : ''}: Change, the switches and the chevron end on the same line of the rows`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: 'record', theme, rtl, languages: rtl ? ['ar'] : ['en', 'es'], layout: 'popover' })
        await ready(page, 'record')
        const edges = await page.evaluate((isRtl) => {
          const edge = (el) => { const r = el.getBoundingClientRect(); return isRtl ? r.left : r.right }
          const sheet = document.querySelector('[data-doc-section=user-profile-record]')
          return {
            change: [...sheet.querySelectorAll('[data-row-action]')].map(edge),
            switches: [...sheet.querySelectorAll('[role=switch] [data-slot=switch-mark]')].map(edge),
            // the glyph of the chevron, not its box
            chevron: [...sheet.querySelectorAll('[data-section=places] a path')].map(edge)
          }
        }, rtl)
        expect(edges.change.length, 'rows with an action').toBeGreaterThan(3)
        expect(edges.switches.length).toBeGreaterThanOrEqual(1)
        expect(edges.chevron.length).toBe(1)
        const all = [...edges.change, ...edges.switches, ...edges.chevron]
        // (the glyph's stroke draws 1 px past its path, so the chevron is allowed 2 px)
        expect(Math.max(...all) - Math.min(...all), `the actions end on one line: ${JSON.stringify(edges)}`).toBeLessThanOrEqual(2)
        // the column is as wide for every row: "Change" and "Add phone" do not move the line
        await (rtl ? expectProfileFits : expectNoHorizontalScroll)(page, 'sheet')
        await finish(app, sim, testInfo)
      })
    }
  }
})

test.describe('right to left and text 40 % bigger (the page as it opens, with no delivery gate)', () => {
  for (const design of DESIGNS) {
    for (const rtl of [false, true]) {
      test(`${design.label}${rtl ? ' · Arabic' : ''}: the photo block and the sheet at 140 %: nothing sticks out, nothing is cut, touch floor`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, rtl, user: { photo: SVG_PHOTO } })
        await ready(page, design.key)
        if (rtl) await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        await bigText(page)
        await (rtl ? expectProfileFits : expectNoHorizontalScroll)(page, 'photo block +40%')
        expect(await outOfPlace(page), 'what is out of place').toEqual([])
        expect(await smallTargets(page), 'controls under 44x44').toEqual([])
        // (the names are the language's, or English where the catalog has no Arabic text yet)
        const nameOf = (key, english) => (rtl ? translations[key]?.ar : null) || english
        const upload = page.getByRole('button', { name: nameOf('PROFILE_UPLOAD_PHOTO', 'Upload photo'), exact: true })
        await expect(upload).toBeVisible()
        await expect(page.getByRole('button', { name: nameOf('PROFILE_REMOVE_PHOTO', 'Remove photo'), exact: true })).toBeVisible()
        if (design.key === 'record') {
          // the avatar is at the start of the identity (the right in Arabic) and the text actions start with the text
          const avatar = await page.locator('[data-doc-control=profile-photo]').boundingBox()
          expect(avatar.x + avatar.width / 2 > widthOf(page) / 2, 'the photo is at the start').toBe(rtl)
          const text = await page.locator('[data-doc-section=user-profile-record] header h2').boundingBox()
          const action = await upload.boundingBox()
          expect(Math.abs(rtl ? (action.x + action.width) - (text.x + text.width) : action.x - text.x), 'Upload photo starts where the name starts').toBeLessThanOrEqual(1)
        }
        await shot(page, `photo-${design.key}-text140${rtl ? '-rtl' : ''}`)
        const counts = await finish(app, sim, testInfo)
        expect(counts).toEqual({})
      })
    }
  }
})

// the sheet draws no tabs, so every page of the account is a row of the sheet when the side menu is not there
test.describe('B record: the pages of the account without the side menu', () => {
  test('menu toggle off: My orders is a row of the sheet that opens the orders page (no tabs, no menu toggle)', async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: 'record', themeValues: { visibility: { 'header.menu_toggle': false } } })
    await ready(page, 'record')
    await expect(tabsBar(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Open menu' })).toHaveCount(0)
    const orders = page.locator('#activity').getByRole('link', { name: 'My orders' })
    await expect(orders).toBeVisible()
    await expect(orders).toHaveAttribute('href', '/profile/orders')
    // the side index of the sheet (SheetIndex in recordStyles) only draws from 900 px: a tablet at 768 has the rows alone
    if (widthOf(page) >= 900) await expect(page.locator('a[href="#activity"]')).toBeVisible()
    else await expect(page.locator('a[href="#activity"]')).toBeHidden()
    await finish(app, sim, testInfo)
  })
})
