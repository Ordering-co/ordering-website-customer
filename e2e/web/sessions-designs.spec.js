import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { resolve } from '@orderingco/ordering-theme-engine'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { expectNoLayoutDefects } from '../lib/layout-audit.js'

// the page of sessions (/sessions) in its two designs, `device` (B «Este dispositivo y los demás», the
// default) and `list` (A «Lista clara»), chosen by `components.sessions.base.template` of the theme, at 390 and 1440 (the
// projects of playwright.web.config.js), in three themes (light, dark, a strong brand), in English, Spanish, Arabic (RTL)
// and Spanish +40 % longer.
//
// Safety. The whole API is simulated (`Sim`, below) and answers FIRST: the list of sessions (and its failures), the user,
// the languages and their texts. Every write the page makes (the sign out of a session, of the others, of all) is answered by the simulation, counted with its body and asserted by
// the test; a write nobody answers is aborted and recorded, and every test ends by proving that none was left. Nothing
// here writes for real.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const USER_ID = 9301
const TOKEN = 'docs-fixture-sessions-ready-token'
const NOW_MS = Date.parse('2026-08-10T12:00:00-05:00')

const DESIGNS = [
  { key: 'device', label: 'B device' },
  { key: 'list', label: 'A list' }
]
// the design system's own light and dark test themes, and a strong brand made here (a saturated pink on pink, pill shapes)
const BRAND = {
  tokens: {
    font: { heading: 'montserrat', body: 'archivo' },
    color: {
      background: '#FFE3EC',
      surface: '#FFF5F8',
      surface_alt: '#FFC9DA',
      text: '#3A0A1C',
      text_muted: '#7A2A47',
      text_disabled: '#B58396',
      border: '#F2A8C0',
      border_strong: '#B0446A',
      primary: '#C2185B',
      on_primary: '#FFFFFF',
      secondary: '#FFD400',
      on_secondary: '#2A2300',
      danger: '#B3261E',
      on_danger: '#FFFFFF'
    },
    border_style: { radius: 'full', width: 'thin', style: 'solid' }
  }
}
const THEMES = [
  { id: 'light', envelope: 'defaults' },
  { id: 'dark', envelope: 'grill' },
  { id: 'brand', envelope: null, primary: '#C2185B' }
]
const LANGS = ['en', 'es', 'ar', 'long']

const LANGUAGES = {
  en: { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true },
  es: { id: 2, code: 'es', rtl: false, name: 'Español', enabled: true },
  ar: { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
}

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const deepMerge = (base, extra) => {
  if (!isObject(base) || !isObject(extra)) return extra
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) out[key] = key in base ? deepMerge(base[key], value) : value
  return out
}

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const schema = JSON.parse(readFileSync(new URL('../../product.schema.json', import.meta.url), 'utf8'))
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))
// +40 % of text: the same words with 40 % more letters (the placeholders _DEVICE_ stay whole)
const pad = (text) => `${text} ${text.replace(/_[A-Z]+_/g, '').slice(0, Math.ceil(text.length * 0.4))}`.trim()
const padded = () => Object.fromEntries(Object.entries(dictionaryOf('es')).map(([key, text]) => [key, pad(text)]))
// `long` is Spanish with 40 % more text (the app asks the API for the texts of a language other than English)
const say = (lang, key) => (lang === 'long' ? pad(translations[key].es) : translations[key][lang])

let envelopes
test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage()
  await page.route((url) => url.origin !== APP_ORIGIN, (route) => route.abort())
  const themesModule = '/src/ui/src/design-system/preview/themes.js'
  await page.goto(`${APP_ORIGIN}${themesModule}`)
  // a native import in the page (the path is a variable so the linter does not read it as a project import)
  envelopes = await page.evaluate(async (path) => (await import(path)).THEME_ENVELOPES, themesModule)
  await page.close()
})
const themeValues = (id) => (id === 'brand' ? resolve(schema, BRAND) : envelopes[THEMES.find((theme) => theme.id === id).envelope].values)

// ── the sessions the API would keep ───────────────────────────────────────────────────────────────────────────────
const stamp = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')
const ago = (days, hours = 0) => stamp(NOW_MS - days * 864e5 - hours * 36e5)
const ahead = (days) => stamp(NOW_MS + days * 864e5)
const session = (id, { days = 0, hours = 1, left = 27, current = false, device } = {}) => ({
  id,
  created_at: ago(days, hours),
  valid_thru: ahead(left),
  current,
  ...(device === undefined ? {} : { device })
})
const IPHONE = { type: 'mobile', os: 'iOS', browser: 'Safari' }
const MAC = { type: 'desktop', os: 'macOS', browser: 'Chrome' }
const WINDOWS = { type: 'desktop', os: 'Windows', browser: 'Edge' }
const ANDROID = { type: 'tablet', os: 'Android', browser: 'Chrome' }

// this device is not first in what the API answers: the page puts it first
const standard = () => [
  session(9602, { days: 2, device: MAC }),
  session(9603, { days: 12, left: 17, device: WINDOWS }),
  session(9601, { days: 0, hours: 3, current: true, device: IPHONE }),
  session(9604, { days: 40, left: 2, device: ANDROID }),
  session(9605, { days: 5 })
]
const many = () => {
  const days = [0, 1, 2, 3, 5, 6, 8, 10, 15, 20, 28, 35, 60]
  const devices = [MAC, WINDOWS, ANDROID, { type: 'mobile', os: 'iOS', browser: 'Safari' }, { type: 'desktop', os: 'Linux', browser: 'Firefox' }, undefined]
  return [
    session(9601, { current: true, device: IPHONE, hours: 2 }),
    ...days.map((count, index) => session(9610 + index, { days: count, hours: 4 + index, device: devices[index % devices.length] }))
  ]
}

// The simulated backend of one test. `writes` is every write the page made, with its body; `unmocked` is every write
// nobody answered (aborted). `plan` says how each read of the list is answered: ok, error (the API says so) or abort
// (the network fails), in order; the last one repeats.
class Sim {
  constructor ({ strategy, sessions, languages, plan }) {
    this.user = {
      id: USER_ID,
      name: 'Synthetic Sessions',
      lastname: 'Synthetic Customer',
      email: 'docs@e.invalid',
      cellphone: '2025550199',
      country_phone_code: '1',
      enabled: true,
      email_verified: true,
      phone_verified: true,
      session_strategy: strategy,
      session: { access_token: TOKEN }
    }
    this.sessions = sessions
    this.languages = languages
    this.plan = plan
    this.gets = 0
    this.writes = []
    this.unmocked = []
    this.foreign = []
  }

  reply (route, result, status = 200) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: status >= 400, result }) })
  }

  get deletes () { return this.writes.filter(({ method }) => method === 'DELETE').map(({ path, body }) => ({ path, body })) }
  get logouts () { return this.writes.filter(({ path }) => /\/auth\/logout$/.test(path)) }
}

// `options`
//   design        'device' | 'list' | undefined (no choice in the theme: the default is device)
//   theme         'light' | 'dark' | 'brand'
//   lang          'en' | 'es' | 'ar' | 'long' (Spanish with 40 % more text)
//   sessions      what the API keeps (the default is `standard`)
//   strategy      the account's session_strategy ('jwt_session', or 'jwt' for an old account)
//   plan          how the reads of the list are answered
//   themeValues   what is merged over the theme's values
const open = async ({ app, page }, options = {}) => {
  const { design, theme = 'light', lang = 'en', sessions = standard(), strategy = 'jwt_session', plan = ['ok'], themeValues: extra } = options
  const code = lang === 'long' ? 'es' : lang
  const languages = code === 'es' ? [LANGUAGES.en, LANGUAGES.es] : [LANGUAGES[code]]
  const sim = new Sim({ strategy, sessions, languages, plan })

  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below, once the backend is installed.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('sessions', '/sessions', {
      authenticated: true,
      mutate: (fixture) => {
        const values = deepMerge(deepMerge(themeValues(theme), design ? { components: { sessions: { base: { template: design } } } } : {}), extra ?? {})
        fixture.firstLoad.theme = { version: 2, values }
        fixture.authSession.user = { ...fixture.authSession.user, session_strategy: strategy }
      }
    })
  } finally {
    page.goto = navigate
  }
  if (code !== 'en') {
    const language = LANGUAGES[code]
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
      if (method === 'DELETE' && path === `/users/${USER_ID}/sessions/all`) {
        sim.sessions = sim.sessions.filter(({ current }) => (body?.delete_current ? false : current))
        if (!body?.delete_current && sim.user.session_strategy === 'jwt') sim.user.session_strategy = 'jwt_session'
        return sim.reply(request, ['Synthetic sessions were revoked.'])
      }
      const one = path.match(new RegExp(`^/users/${USER_ID}/sessions/(\\d+)$`))
      if (method === 'DELETE' && one) {
        sim.sessions = sim.sessions.filter(({ id }) => id !== Number(one[1]))
        return sim.reply(request, { id: Number(one[1]) })
      }
      if (method === 'POST' && /^\/auth\/logout$/.test(path)) return sim.reply(request, 'ok')
      sim.writes.pop()
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (path === `/users/${USER_ID}/sessions`) {
      const how = sim.plan[Math.min(sim.gets, sim.plan.length - 1)]
      sim.gets += 1
      if (how === 'abort') return request.abort('failed')
      if (how === 'error') return sim.reply(request, ['Synthetic sessions failure.'], 422)
      return sim.reply(request, sim.sessions)
    }
    if (new RegExp(`^/users/${USER_ID}$`).test(path)) return sim.reply(request, sim.user)
    if (/^\/languages$/.test(path)) return sim.reply(request, sim.languages)
    if (/^\/translations$/.test(path)) {
      const asked = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, lang === 'long' ? padded() : asked === 'en' ? {} : dictionaryOf(asked))
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto('/sessions', { waitUntil: 'domcontentloaded' })
  return sim
}

// ── helpers ────────────────────────────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator('[data-doc-section=sessions-list]')
const items = (page) => root(page).locator('[data-doc-control=session-item]')
const control = (page, name) => root(page).locator(`[data-doc-control=${name}]`)
const itemOf = (page, text) => items(page).filter({ hasText: text })
const widthOf = (page) => page.viewportSize().width
const isPhone = (page) => widthOf(page) <= 430
// A phone's bottom bar covers the foot of the window: what a customer presses is first brought to the middle
const press = async (locator) => { await locator.evaluate((el) => el.scrollIntoView({ block: 'center' })); await locator.click() }

const ready = async (page, design, state = 'ready') => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-state', state, { timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design ?? 'device')
  if (state === 'ready') await expect(root(page).locator(`[data-doc-template=${design ?? 'device'}]`).first()).toBeVisible({ timeout: 30_000 })
}

// The end of every test: nothing the page wrote was left unanswered, nothing left for a host that is not the dev server or
// a fixture host, and the writes are the ones the test counts.
const finish = async (app, sim, expected = []) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
  expect(sim.writes.map(({ method, path, body }) => ({ method, path, body })), 'every write the page made').toEqual(expected)
}
const sessionsPath = (id) => `/users/${USER_ID}/sessions/${id}`
const deleteOne = (id) => ({ method: 'DELETE', path: sessionsPath(id), body: null })
const deleteAll = (deleteCurrent) => ({ method: 'DELETE', path: sessionsPath('all'), body: { delete_current: deleteCurrent } })

const colorOf = (page, expression) => page.evaluate((value) => {
  const probe = document.createElement('div')
  probe.style.color = value
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}, expression)

// What goes outside its place: any element of the list past the window's edges, or text cut by an `overflow: hidden`.
// Two things are only noted (annotations of the test), not failed: a label the design system's Button ends in … (its own
// rule: the button keeps its height), and a page that scrolls sideways only because of the app's header (not this page).
const overflows = async (page, testInfo) => {
  const { errors, notes } = await page.evaluate(() => {
    const list = document.querySelector('[data-doc-section=sessions-list]')
    const width = document.documentElement.clientWidth
    // in a right-to-left page the document may start at a negative scroll: positions are the document's own
    const shift = window.scrollX
    const errors = []
    const notes = []
    const tag = (el) => `${el.tagName.toLowerCase()}${el.getAttribute('data-doc-control') || el.getAttribute('data-doc-section') ? `[${el.getAttribute('data-doc-control') || el.getAttribute('data-doc-section')}]` : ''}`
    const describe = (el) => `${[el.parentElement?.parentElement, el.parentElement, el].filter(Boolean).map(tag).join(' > ')} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}" ${Math.round(el.getBoundingClientRect().width)}px`
    const scrollWidth = () => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
    if (scrollWidth() > width) {
      const header = document.querySelector('[data-app-header]')
      const old = header?.style.display
      if (header) header.style.display = 'none'
      const without = scrollWidth()
      if (header) header.style.display = old
      const text = `the page scrolls sideways (${scrollWidth()}px in a ${width}px window)`
      if (header && without <= width) notes.push(`${text}: only because of the app header, not this page`)
      else errors.push(text)
    }
    for (const el of [list, ...list.querySelectorAll('*')]) {
      const rect = el.getBoundingClientRect()
      const style = getComputedStyle(el)
      if (rect.width < 1 || rect.height < 1 || style.display === 'none' || style.visibility === 'hidden') continue
      if (rect.left + shift < -1 || rect.right + shift > width + 1) errors.push(`${describe(el)} is outside the window (${Math.round(rect.left + shift)}..${Math.round(rect.right + shift)} of ${width})`)
      if (['hidden', 'clip'].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1 && (el.textContent || '').trim()) {
        const text = `${describe(el)} cuts its text (${el.scrollWidth}px in ${el.clientWidth}px)`
        if (style.textOverflow === 'ellipsis') notes.push(`${text} with …`)
        else errors.push(text)
      }
    }
    return { errors, notes }
  })
  for (const note of notes) testInfo.annotations.push({ type: 'noted, not failed', description: note })
  return errors
}

// Interactive controls under 44x44 once their touch area (a ::before / ::after that extends the control) is counted,
// inside `selector`. Only for a coarse pointer (the phone project); with a mouse nothing is measured.
const smallTargets = (page, selector) => page.evaluate((scope) => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const describe = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)
  for (const host of document.querySelectorAll(scope)) {
    for (const el of host.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=switch]')) {
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width <= 1 || r.height <= 1 || s.visibility === 'hidden' || s.display === 'none' || el.closest('[aria-hidden=true]')) continue
      let w = r.width
      let h = r.height
      for (const pseudo of ['::before', '::after']) {
        const p = getComputedStyle(el, pseudo)
        if (p.content === 'none' || p.content === 'normal') continue
        w = Math.max(w, parseFloat(p.width) || 0)
        h = Math.max(h, parseFloat(p.height) || 0)
      }
      if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${describe(el)}" ${Math.round(w)}x${Math.round(h)}`)
    }
  }
  return out
}, selector)

const axeOf = async (page, selector) => {
  // a layer opens with a fade: its colors are read once it is whole
  await page.waitForTimeout(600)
  const result = await new AxeBuilder({ page }).include(selector).withTags(['wcag2a', 'wcag2aa']).analyze()
  return result.violations
    .filter((violation) => ['critical', 'serious'].includes(violation.impact))
    .map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.slice(0, 3).map((node) => `${node.html.slice(0, 90)} => ${node.any[0]?.message ?? ''}`).join(' | ')}`)
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

// ── the matrix: 2 designs × 3 themes × 4 languages at the project's width ───────────────────────────────────────────
for (const design of DESIGNS) {
  for (const theme of THEMES) {
    for (const lang of LANGS) {
      test(`matrix ${design.label} · ${theme.id} · ${lang}: this device first, its controls, no overflow, touch floor, contrast`, async ({ app, page }, testInfo) => {
        const sim = await open({ app, page }, { design: design.key, theme: theme.id, lang })
        await ready(page, design.key)
        const at = `[${design.key} ${theme.id} ${lang} @ ${widthOf(page)}px]`

        await test.step('what the page says, in the language', async () => {
          await expect(root(page).getByText(say(lang, 'SESSIONS'), { exact: true }).first()).toBeVisible()
          await expect(items(page)).toHaveCount(5)
          await expect(items(page).first()).toHaveAttribute('data-doc-current', 'true')
          await expect(items(page).first()).toContainText('iPhone')
          await expect(items(page).first()).toContainText(say(lang, 'SESSIONS_THIS_DEVICE'))
          await expect(root(page).locator('[data-doc-current=true]')).toHaveCount(1)
          // the API's order is not the page's: this device is first whatever it was
          await expect(items(page).nth(1)).toContainText('Mac')
          if (design.key === 'device') {
            await expect(root(page).getByRole('heading', { level: 2, name: say(lang, 'SESSIONS_OTHERS_TITLE') })).toBeVisible()
            await expect(root(page).locator('[data-doc-section=sessions-help]')).toBeVisible()
          }
        })

        await test.step('the direction and the theme paint it', async () => {
          expect(await root(page).evaluate((el) => getComputedStyle(el).direction), `${at} direction`).toBe(lang === 'ar' ? 'rtl' : 'ltr')
          if (theme.primary) expect(await colorOf(page, 'var(--ot-color-primary)'), `${at} the theme's primary`).toBe(await colorOf(page, theme.primary))
          if (theme.id === 'dark') {
            const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
            const [r, g, b] = background.match(/\d+/g).map(Number)
            expect(r + g + b, `${at} the dark theme paints a dark page (${background})`).toBeLessThan(200)
          }
        })

        await test.step('the controls the page offers', async () => {
          await expect(control(page, 'sessions-delete-others')).toBeVisible()
          if (design.key === 'list') await expect(control(page, 'sessions-delete-all')).toBeVisible()
          else await expect(control(page, 'sessions-everywhere-toggle')).toBeVisible()
          await expect(root(page).locator('[data-doc-control=session-delete]:visible')).toHaveCount(5)
        })

        await test.step('nothing goes outside its place; the phone floor holds; the colors read', async () => {
          expect(await overflows(page, testInfo), `${at} what overflows`).toEqual([])
          // the layout audit: no label, icon or neighbor sticks out of its box (the «Sign out everywhere» label of B in Spanish +40 % was one line and its chevron fell outside the button)
          await expectNoLayoutDefects(page, at, { within: '[data-doc-section=sessions-list]' })
          if (isPhone(page)) {
            // the floor is measured with a coarse pointer: that this project has one is what keeps the check from being empty
            expect(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches), `${at} a phone has a coarse pointer`).toBe(true)
            expect(await smallTargets(page, '[data-doc-section=sessions-list]'), `${at} controls under 44x44`).toEqual([])
          }
          expect(await axeOf(page, '[data-doc-section=sessions-list]'), `${at} axe`).toEqual([])
        })

        await test.step('at the end of the page the last control is not under the bottom bar', async () => {
          // the app reserves the room of its bottom bar under the page: scrolled to the end, what is last is pressable
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
          const covered = await root(page).evaluate((rootEl) => {
            const buttons = [...rootEl.querySelectorAll('button')].filter((button) => button.getClientRects().length)
            const last = buttons[buttons.length - 1]
            const box = last.getBoundingClientRect()
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
            return { name: last.textContent.trim(), bottom: Math.round(box.bottom), viewport: window.innerHeight, reached: !!hit && last.contains(hit) }
          })
          expect(covered, `${at} the last control (${covered.name}) is reached`).toMatchObject({ reached: true })
          expect(covered.bottom, `${at} the last control ends inside the window`).toBeLessThanOrEqual(covered.viewport)
        })

        if (theme.id === 'light' && lang === 'en') await shot(page, `sessions-${design.key}`)
        await finish(app, sim)
      })
    }
  }
}

// the theme with no choice (the default, device) and with a value the code does not know
test.describe('the design the theme asks for', () => {
  for (const [what, themeValuesOf, expected] of [
    ['no choice in the theme → device (the default)', {}, 'device'],
    ['a value the code does not know → device', { components: { sessions: { base: { template: 'zzz' } } } }, 'device'],
    ['list', { components: { sessions: { base: { template: 'list' } } } }, 'list']
  ]) {
    test(what, async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { themeValues: themeValuesOf })
      await ready(page, expected)
      await expect(root(page).locator(`[data-doc-template=${expected}]`).first()).toBeVisible()
      await finish(app, sim)
    })
  }
})

// ── the device of each session ───────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`${design.label}: the device`, () => {
    test('with device: the name of each one and when it signed in; this device first', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      await expect(items(page).first()).toContainText('iPhone · Safari')
      await expect(items(page).first()).toHaveAttribute('data-doc-current', 'true')
      await expect(itemOf(page, 'Mac · Chrome')).toContainText('Signed in')
      await expect(itemOf(page, 'Mac · Chrome')).toContainText('Expires in 27 days')
      await expect(itemOf(page, 'Windows · Edge')).toBeVisible()
      await expect(itemOf(page, 'Android · Chrome')).toBeVisible()
      // the one without device says its day, never "undefined" or an empty name
      await expect(itemOf(page, 'Session from')).toHaveCount(1)
      expect((await items(page).allInnerTexts()).join('\n')).not.toMatch(/undefined|null|NaN/)
      await finish(app, sim)
    })

    test('without device (null, absent, text that is not JSON, an empty object): only dates, no errors', async ({ app, page }, testInfo) => {
      const sessions = [
        session(9601, { current: true, hours: 3 }),
        session(9602, { days: 2, device: null }),
        session(9603, { days: 3, device: '{not json' }),
        session(9604, { days: 4, device: {} }),
        session(9605, { days: 5, device: '' })
      ]
      const sim = await open({ app, page }, { design: design.key, sessions })
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(5)
      for (const text of await items(page).allInnerTexts()) {
        expect(text, 'a session with no device says its day').toMatch(/Session from [A-Za-z]{3,4}\.? \d{1,2}|\d{1,2} [A-Za-z]{3,4}/)
        expect(text, 'no device, no device text').not.toMatch(/·|iPhone|Mac|undefined|null|NaN|Invalid/)
        expect(text, 'no device, no "Signed in" line').not.toContain('Signed in')
      }
      await expect(items(page).first()).toHaveAttribute('data-doc-current', 'true')
      await finish(app, sim)
    })

    test('with device as JSON text (what the API may send)', async ({ app, page }, testInfo) => {
      const sessions = [session(9601, { current: true, device: JSON.stringify(IPHONE) }), session(9602, { days: 1, device: JSON.stringify(MAC) })]
      const sim = await open({ app, page }, { design: design.key, sessions })
      await ready(page, design.key)
      await expect(items(page).first()).toContainText('iPhone · Safari')
      await expect(items(page).nth(1)).toContainText('Mac · Chrome')
      await finish(app, sim)
    })
  })
}

// ── signing out ────────────────────────────────────────────────────────────────────────────────────────────────────
const dialog = (page) => page.getByRole('dialog')

for (const design of DESIGNS) {
  test.describe(`${design.label}: signing out`, () => {
    test('another device: asked where it is (the row in B, a layer in A), and only THAT session is deleted', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      const row = itemOf(page, 'Mac · Chrome')
      await press(row.locator('[data-doc-control=session-delete]'))
      if (design.key === 'device') {
        const question = row.locator('[data-doc-section=sessions-confirmation]')
        await expect(question).toBeVisible()
        await expect(question).toContainText('Sign out Mac · Chrome?')
        await expect(question).toContainText('That device will be signed out and will have to sign in again.')
        await expect(question.locator('p.title')).toBeFocused()
        await expect(dialog(page)).toHaveCount(0)
        expect(sim.writes, 'asking writes nothing').toEqual([])
        await press(question.locator('[data-doc-control=session-delete-confirm]'))
        await expect(question).toHaveCount(0)
      } else {
        await expect(dialog(page)).toBeVisible()
        await expect(dialog(page)).toContainText('Sign out Mac · Chrome?')
        await expect(dialog(page)).toContainText('That device will be signed out and will have to sign in again.')
        expect(sim.writes, 'asking writes nothing').toEqual([])
        await dialog(page).getByRole('button', { name: 'Sign out', exact: true }).click()
        await expect(dialog(page)).toHaveCount(0)
      }
      await expect.poll(() => sim.deletes.length).toBe(1)
      await expect(items(page)).toHaveCount(4)
      await expect(itemOf(page, 'Mac · Chrome')).toHaveCount(0)
      await expect(items(page).first()).toContainText('iPhone')
      await finish(app, sim, [deleteOne(9602)])
    })

    test('Escape closes the question and the focus goes back to what asked it; nothing is deleted', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      const trigger = itemOf(page, 'Windows · Edge').locator('[data-doc-control=session-delete]')
      await press(trigger)
      if (design.key === 'device') {
        const question = itemOf(page, 'Windows · Edge').locator('[data-doc-section=sessions-confirmation]')
        await expect(question).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(question).toHaveCount(0)
      } else {
        await expect(dialog(page)).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(dialog(page)).toHaveCount(0)
      }
      await expect(trigger).toBeFocused()
      await expect(items(page)).toHaveCount(5)
      await finish(app, sim)
    })

    test('the other sessions: asked in a layer, and the action is «all but this one» (delete_current false)', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      const trigger = control(page, 'sessions-delete-others')
      await press(trigger)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page)).toContainText('Sign out the other sessions?')
      await expect(dialog(page)).toContainText('This device stays signed in.')
      // Escape: back to the button, nothing written
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
      await expect(trigger).toBeFocused()
      expect(sim.writes).toEqual([])
      await press(trigger)
      await dialog(page).getByRole('button', { name: 'Sign out the others' }).click()
      await expect(dialog(page)).toHaveCount(0)
      await expect.poll(() => sim.deletes.length).toBe(1)
      await expect(items(page)).toHaveCount(1)
      await expect(items(page).first()).toHaveAttribute('data-doc-current', 'true')
      if (design.key === 'device') await expect(root(page).locator('[data-doc-section=sessions-no-others]')).toBeVisible()
      await expect(control(page, 'sessions-delete-others')).toHaveCount(0)
      await finish(app, sim, [deleteAll(false)])
    })

    test('this device: a layer says you leave; Escape cancels; accepting deletes THIS session and the customer leaves', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      const trigger = items(page).first().locator('[data-doc-control=session-delete]')
      await press(trigger)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page)).toContainText('Sign out of this device?')
      await expect(dialog(page)).toContainText('You will leave your account on this device and will have to sign in again.')
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
      await expect(trigger).toBeFocused()
      expect(sim.writes).toEqual([])
      await press(trigger)
      await dialog(page).getByRole('button', { name: 'Sign out', exact: true }).click()
      await expect.poll(() => sim.deletes.length).toBe(1)
      // the controller's logout is local: the token and the user leave the browser (it is not a request)
      await expect.poll(() => page.evaluate(() => window.localStorage.getItem('token'))).toBeNull()
      await finish(app, sim, [deleteOne(9601)])
    })

    test('everywhere, this device too: a layer says every device and this one go; accepting sends delete_current true', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key })
      await ready(page, design.key)
      if (design.key === 'device') {
        // folded in this device's card
        await expect(control(page, 'sessions-delete-all')).toHaveCount(0)
        await press(control(page, 'sessions-everywhere-toggle'))
        await expect(control(page, 'sessions-everywhere-toggle')).toHaveAttribute('aria-expanded', 'true')
      }
      const trigger = control(page, 'sessions-delete-all')
      await press(trigger)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page)).toContainText('Sign out everywhere?')
      await expect(dialog(page)).toContainText('this one included')
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
      await expect(trigger).toBeFocused()
      expect(sim.writes).toEqual([])
      await press(trigger)
      await dialog(page).getByRole('button', { name: 'Sign out everywhere' }).click()
      await expect.poll(() => sim.deletes.length).toBe(1)
      await expect.poll(() => page.evaluate(() => window.localStorage.getItem('token'))).toBeNull()
      await finish(app, sim, [deleteAll(true)])
    })
  })
}

// ── the states ───────────────────────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test.describe(`${design.label}: states`, () => {
    test('only this session (positive): nothing to sign out but this device', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, sessions: [session(9601, { current: true, device: IPHONE })] })
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(1)
      await expect(control(page, 'sessions-delete-others')).toHaveCount(0)
      if (design.key === 'device') {
        await expect(root(page).locator('[data-doc-section=sessions-no-others]')).toContainText('Your account is open only on this device.')
        await expect(root(page).locator('[data-doc-section=sessions-help]')).toBeVisible()
      }
      await finish(app, sim)
    })

    test('no sessions at all is the empty state, not an error', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, sessions: [] })
      await ready(page, design.key, 'empty')
      await expect(root(page)).toContainText("You don't have any sessions")
      await expect(control(page, 'sessions-retry')).toHaveCount(0)
      await finish(app, sim)
    })

    test('14 sessions: all of them, grouped in B, in the page without overflowing', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, sessions: many() })
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(14)
      await expect(items(page).first()).toHaveAttribute('data-doc-current', 'true')
      if (design.key === 'device') {
        for (const group of ['today', 'week', 'month', 'earlier']) await expect(root(page).locator(`[data-doc-section=sessions-group-${group}]`)).toBeVisible()
        await expect(root(page).locator('[data-doc-section^=sessions-group-] li')).toHaveCount(13)
      }
      expect(await overflows(page, testInfo)).toEqual([])
      if (isPhone(page)) expect(await smallTargets(page, '[data-doc-section=sessions-list]')).toEqual([])
      await shot(page, `sessions-${design.key}-14`)
      await finish(app, sim)
    })

    test('a list that fails to load is an error with Retry, not an empty list; Retry reads again', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, plan: ['error', 'ok'] })
      await ready(page, design.key, 'error')
      await expect(root(page)).toContainText('We could not load your sessions.')
      await expect(root(page)).not.toContainText("You don't have any sessions")
      await expect(items(page)).toHaveCount(0)
      expect(await smallTargets(page, '[data-doc-section=sessions-list]')).toEqual([])
      await press(control(page, 'sessions-retry'))
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(5)
      expect(sim.gets).toBe(2)
      await finish(app, sim)
    })

    test('a network failure is the same error, and Retry can fail again and still recover', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, plan: ['abort', 'abort', 'ok'] })
      await ready(page, design.key, 'error')
      await expect(root(page)).not.toContainText("You don't have any sessions")
      await press(control(page, 'sessions-retry'))
      await expect.poll(() => sim.gets).toBe(2)
      await ready(page, design.key, 'error')
      await press(control(page, 'sessions-retry'))
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(5)
      await finish(app, sim)
    })

    test('an old account (not jwt_session): the page offers «Turn on», asks first, and turning on signs the others out', async ({ app, page }, testInfo) => {
      const sim = await open({ app, page }, { design: design.key, strategy: 'jwt', sessions: [session(9601, { current: true, device: IPHONE })] })
      await ready(page, design.key, 'inactive')
      expect(sim.gets, 'an old account asks for no list').toBe(0)
      await expect(root(page)).toContainText('Turn on session control to see your devices')
      await expect(items(page)).toHaveCount(0)
      const trigger = control(page, 'sessions-activate')
      await press(trigger)
      await expect(dialog(page)).toBeVisible()
      await expect(dialog(page)).toContainText('Turn on session control?')
      await expect(dialog(page)).toContainText('Turning it on signs out your other devices')
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
      await expect(trigger).toBeFocused()
      expect(sim.writes).toEqual([])
      await press(trigger)
      await dialog(page).getByRole('button', { name: 'Turn on', exact: true }).click()
      await expect.poll(() => sim.deletes.length).toBe(1)
      await ready(page, design.key)
      await expect(items(page)).toHaveCount(1)
      await finish(app, sim, [deleteAll(false)])
    })
  })
}

// ── the section of the page: bulk_actions ────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test(`${design.label}: pages.sessions with bulk_actions hidden removes the group actions (and keeps signing out one)`, async ({ app, page }, testInfo) => {
    const hidden = { pages: { sessions: { sections: [{ key: 'bulk_actions', visible: false }] } } }
    const sim = await open({ app, page }, { design: design.key, themeValues: hidden })
    await ready(page, design.key)
    await expect(items(page)).toHaveCount(5)
    for (const name of ['sessions-delete-others', 'sessions-delete-all', 'sessions-everywhere-toggle']) await expect(control(page, name)).toHaveCount(0)
    await expect(root(page).getByRole('button', { name: /everywhere|other sessions/i })).toHaveCount(0)
    await expect(root(page).locator('[data-doc-control=session-delete]:visible')).toHaveCount(5)
    expect(await overflows(page, testInfo)).toEqual([])
    await finish(app, sim)
  })

  test(`${design.label}: with the section visible (the default) the group actions are there`, async ({ app, page }, testInfo) => {
    const shown = { pages: { sessions: { sections: [{ key: 'bulk_actions', visible: true }] } } }
    const sim = await open({ app, page }, { design: design.key, themeValues: shown })
    await ready(page, design.key)
    await expect(control(page, 'sessions-delete-others')).toBeVisible()
    await finish(app, sim)
  })
}

// ── the layers on a phone ─────────────────────────────────────────────────────────────────────────────────────────────
for (const design of DESIGNS) {
  test(`${design.label}: the question and the layers fit the window and their buttons reach 44 px on a phone`, async ({ app, page }, testInfo) => {
    const sim = await open({ app, page }, { design: design.key, lang: 'long', theme: 'dark' })
    await ready(page, design.key)
    const row = itemOf(page, 'Mac · Chrome')
    await press(row.locator('[data-doc-control=session-delete]'))
    if (design.key === 'device') {
      const question = row.locator('[data-doc-section=sessions-confirmation]')
      await expect(question).toBeVisible()
      expect(await overflows(page, testInfo), 'the question in the row').toEqual([])
      if (isPhone(page)) expect(await smallTargets(page, '[data-doc-section=sessions-confirmation]'), 'the question buttons').toEqual([])
      expect(await axeOf(page, '[data-doc-section=sessions-confirmation]'), 'axe of the question').toEqual([])
      await shot(page, `sessions-${design.key}-question`)
      await page.keyboard.press('Escape')
      await expect(question).toHaveCount(0)
    } else {
      await expect(dialog(page)).toBeVisible()
      const box = await dialog(page).boundingBox()
      const view = page.viewportSize()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(view.width + 0.5)
      expect(box.y + box.height).toBeLessThanOrEqual(view.height + 0.5)
      if (isPhone(page)) expect(await smallTargets(page, '[role=dialog]'), 'the layer buttons').toEqual([])
      expect(await axeOf(page, '[role=dialog]'), 'axe of the layer').toEqual([])
      await page.keyboard.press('Escape')
      await expect(dialog(page)).toHaveCount(0)
    }
    await finish(app, sim)
  })
}
