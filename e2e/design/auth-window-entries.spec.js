import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { GUEST_CHECKOUT_ROUTE, withGuestCheckout } from '../lib/flows.js'
import { startAppServer } from '../lib/app-server.js'

// implementation notes, part A and the entries: the sign in window of the `classic` design (components.auth_page.base.template),
// and the places that ask for an account, which with `page` (the default) go to the access page (/acceso?volver=...)
// and with `classic` open the window. The real app runs over the docs fixtures (the whole API is simulated by
// e2e/docs/lib/network.js; this spec only changes the fixture's routes and values before the app boots), so no real
// store, account or code is used.
//
// Safety. Nothing is written for real: every write the app makes (POST /auth, /users, /users/forgot) is answered by a
// route of the fixture below and counted with its body (`writes`); a write nobody answers is blocked by the guard and
// fails the test (the `app` fixture's teardown). The e-mails, names and passwords typed here are invented and the
// session the simulated login returns is a fixture token. Run against a dev server of this checkout:
//   E2E_APP_PORT=<port> E2E_REUSE_SERVER=1 pnpm exec playwright test --config=playwright.design.config.js e2e/design/auth-window-entries.spec.js
// Screenshots (one per route and width) go to AUTH_ENTRIES_SHOTS when it is set, never into the repo.
const SHOTS = process.env.AUTH_ENTRIES_SHOTS
const API_BASE = '^/v400/en/docsmarket'
const EMAIL = 'ana.docs@example.invalid'
const PASSWORD = 'synthetic-pass-1'
const STORE = 'synthetic-market'
const STORE_PATH = `/store/${STORE}`
const CART = 'synthetic-cart-checkout'
const TOKEN = 'docs-fixture-auth-entries-token'
const THEMES = ['defaults', 'grill', 'cafe']
const WIDTHS = [
  { width: 390, height: 844, phone: true },
  { width: 1440, height: 900, phone: false }
]
const LANGS = ['ar', 'long']

test.use({ baseURL: APP_ORIGIN })

// --- helpers of the data --------------------------------------------------------------------------------------------

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)
const deepMerge = (base, extra) => {
  if (!isObject(base) || !isObject(extra)) return extra
  const out = { ...base }
  for (const [key, value] of Object.entries(extra)) out[key] = key in base ? deepMerge(base[key], value) : value
  return out
}

const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))
// +40 % of text: the same words with 40 % more letters (the placeholders _site_ stay whole)
const pad = (text) => `${text} ${text.replace(/_[a-z]+_/g, '').slice(0, Math.ceil(text.length * 0.4))}`.trim()
const padded = () => Object.fromEntries(Object.entries(dictionaryOf('es')).map(([key, text]) => [key, pad(text)]))

// A text of the app in `lang` (the stored translations; the English default where the key has none)
const say = (lang, key, fallback) => {
  const code = lang === 'long' ? 'es' : lang
  const text = translations[key]?.[code]
  if (!text) return translations[key]?.en ?? fallback
  return lang === 'long' ? pad(text) : text
}

let envelopes
let server
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180000)
  // the design config has no webServer: the spec starts the app's dev server itself (e2e/lib/app-server.js)
  server = await startAppServer()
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

const USER = {
  id: 9501,
  name: 'Ana',
  lastname: 'Synthetic',
  email: EMAIL,
  enabled: true,
  email_verified: true,
  phone_verified: true,
  level: 4,
  session: { access_token: TOKEN }
}
const ok = (result) => ({ error: false, result })
const fail = (...messages) => ({ error: true, result: messages })
const SERVER_DOWN = fail('The service is not available right now.')
const TAKEN = { error: true, result: ['The email has already been taken'], error_codes: ['email.unique'] }

// A route of the fixture (the guard answers it, counts it and records its body). `sequence`: what each request in turn
// gets (the last one repeats), `{ status, body }` each.
const setRoute = (fixture, method, path, sequence) => {
  const pattern = `${API_BASE}${path}$`
  let route = fixture.routes.find((entry) => entry.method === method && entry.pattern === pattern)
  if (!route) {
    route = { method, pattern }
    fixture.routes.push(route)
  }
  delete route.assert
  delete route.response
  route.responseSequence = sequence.map(({ body }) => body)
  route.transport = { statusSequence: sequence.map(({ status = 200 }) => status) }
}
const reply = (body, status = 200) => ({ body, status })

// Everything the window needs from the project: both ways in, the code, the social logins (the buttons only render:
// no provider is ever contacted) and the sign up's terms line.
const AUTH_CONFIGS = {
  email_password_login_enabled: '1',
  phone_password_login_enabled: '1',
  opt_email_enabled: '1',
  otp_cellphone_enabled: '1',
  google_login_enabled: '1',
  google_login_client_id: 'docs-google-client',
  google_login_auth_domain: 'docs.example.invalid',
  google_login_api_key: 'docs-google-key',
  apple_login_enabled: '1',
  apple_login_client_id: 'docs.example.invalid.client'
}
const withAuthConfigs = (fixture) => {
  fixture.firstLoad.configs ||= {}
  for (const [key, value] of Object.entries(AUTH_CONFIGS)) fixture.firstLoad.configs[key] = { key, value }
}

// The language: another one than English is the stored language, its texts are answered by the translations route
const withLanguage = (fixture, lang) => {
  if (lang === 'en') return
  const code = lang === 'long' ? 'es' : lang
  const info = { id: code === 'ar' ? 999 : 2, code, rtl: code === 'ar' }
  fixture.localStorage = { ...fixture.localStorage, language: JSON.stringify(info) }
  for (const route of fixture.routes) route.pattern = route.pattern.replace('/v400/en/', `/v400/(?:en|${code})/`)
  const languages = fixture.routes.find((route) => route.method === 'GET' && route.pattern.includes('/languages'))
  if (languages) languages.response = ok([{ id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true }, { ...info, name: code, enabled: true }])
  fixture.routes.push({ method: 'GET', pattern: '^/v400/[a-z]{2}/docsmarket/translations(?:\\?.*)?$', response: ok(lang === 'long' ? padded() : dictionaryOf(code)) })
}

// Boots the app on `fixture` at `route` with a theme (the design system's light, dark and brand test themes), the
// choice of the auth design (`template`: none leaves the schema's default, `page`) and the language.
const open = async (app, { fixture, route, theme = 'defaults', template, lang = 'en', authenticated = false, mutate }) => {
  await app.open(fixture, route, {
    authenticated,
    clock: false,
    mutate: (data) => {
      const own = data.firstLoad.theme?.values ?? {}
      const choice = template ? { components: { auth_page: { base: { template } } } } : {}
      data.firstLoad.theme = { version: 2, values: deepMerge(deepMerge(envelopes[theme].values, own), choice) }
      withAuthConfigs(data)
      mutate?.(data)
      withLanguage(data, lang)
    }
  })
}

// --- helpers of the page ----------------------------------------------------------------------------------------------

const ring = (page) => page.viewportSize().width <= 430
const writesOf = (app, method, path) => app.requestLog.matched.filter((entry) => entry.method === method && entry.url.split('?')[0].endsWith(path))
const where = (page) => { const url = new URL(page.url()); return { path: url.pathname, params: Object.fromEntries(url.searchParams) } }
const dialogs = (page) => page.getByRole('dialog')
const loginWindow = (page) => page.locator('[data-doc-section=authentication-login]')
const signupWindow = (page) => page.locator('[data-doc-section=authentication-signup]')

const shot = async (page, name) => {
  if (!SHOTS) return
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize().width}.png` })
}

// A page that scrolls sideways, and what lies outside the window or cuts its text inside `scope`
const overflows = (page, scope, slack = 1) => page.evaluate(({ selector, slack }) => {
  const root = document.querySelector(selector) || document.body
  const width = document.documentElement.clientWidth
  const errors = []
  if (Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > width + slack - 1) errors.push(`the page scrolls sideways (${document.documentElement.scrollWidth}px in ${width}px)`)
  const box = root.getBoundingClientRect()
  const describe = (el) => `${el.tagName.toLowerCase()} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
  for (const el of root.querySelectorAll('*')) {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    if (rect.width < 1 || rect.height < 1 || style.display === 'none' || style.visibility === 'hidden' || el.closest('[aria-hidden=true]')) continue
    if (rect.left < box.left - slack || rect.right > box.right + slack || rect.left < -slack || rect.right > width + slack) errors.push(`${describe(el)} leaves its place (${Math.round(rect.left)}..${Math.round(rect.right)} of ${Math.round(box.left)}..${Math.round(box.right)})`)
    if (['hidden', 'clip'].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1 && (el.textContent || '').trim() && style.textOverflow !== 'ellipsis') errors.push(`${describe(el)} cuts its text (${el.scrollWidth}px in ${el.clientWidth}px)`)
  }
  return errors
}, { selector: scope, slack })

// Controls under 44x44 once the area that extends them is counted (a ::before / ::after of the control, or the wrapper a
// field reserves: `data-slot=input-touch`). Coarse pointer only. A word-link that is 44 high but narrower (the «Login» of
// the sign up's «Already have an account?») is a note of the test, not a failure: it sits in a sentence.
const smallTargets = async (page, scope) => {
  const { small, narrow } = await page.evaluate((selector) => {
    const small = []
    const narrow = []
    if (!window.matchMedia('(pointer: coarse)').matches) return { small: ['no coarse pointer: the phone project has to have one'], narrow }
    const name = (el) => (el.getAttribute('data-doc-control') || el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
    for (const host of document.querySelectorAll(selector)) {
      for (const el of host.querySelectorAll('button, a[href], input:not([type=radio]):not([type=checkbox]), select, textarea, [role=button], [role=radio], [role=tab], [role=switch]')) {
        const rect = el.getBoundingClientRect()
        const style = getComputedStyle(el)
        if (rect.width <= 1 || rect.height <= 1 || style.visibility === 'hidden' || style.display === 'none' || el.closest('[aria-hidden=true]')) continue
        let w = rect.width
        let h = rect.height
        // a field reserves the room of its touch area in a box of its own column: the `input-touch` wrapper, or the
        // row that also holds its suffix (the show-password button)
        if (el.tagName === 'INPUT') {
          let box = el.parentElement
          for (let depth = 0; depth < 2 && box; depth += 1, box = box.parentElement) {
            const area = box.getBoundingClientRect()
            if (area.height >= 43.5 && area.width <= rect.width + 2) {
              w = Math.max(w, area.width)
              h = Math.max(h, area.height)
              break
            }
          }
        }
        for (const pseudo of ['::before', '::after']) {
          const p = getComputedStyle(el, pseudo)
          if (p.content === 'none' || p.content === 'normal') continue
          w = Math.max(w, parseFloat(p.width) || 0)
          h = Math.max(h, parseFloat(p.height) || 0)
        }
        if (el.tagName === 'A' && h >= 43.5 && w >= 24) {
          if (w < 43.5) narrow.push(`a "${name(el)}" ${Math.round(w)}x${Math.round(h)}`)
          continue
        }
        if (w < 43.5 || h < 43.5) small.push(`${el.tagName.toLowerCase()} "${name(el)}" ${Math.round(w)}x${Math.round(h)}`)
      }
    }
    return { small, narrow }
  }, scope)
  for (const link of narrow) test.info().annotations.push({ type: 'noted, not failed', description: `word-link narrower than 44 px: ${link}` })
  return small
}

// The window of the auth forms: 440 px on a desktop, the whole screen on a phone
const expectWindowSize = async (page) => {
  const dialog = dialogs(page).first()
  const box = await dialog.boundingBox()
  // the layout viewport: a page that is 5 px wider than the screen (Arabic at 390, see the RTL test) widens it
  const view = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }))
  if (ring(page)) {
    expect(Math.round(box.width), 'full width on a phone').toBe(view.width)
    expect(Math.round(box.height), 'full height on a phone').toBe(view.height)
  } else {
    expect(Math.round(box.width), 'the window is 440 px on a desktop').toBe(440)
  }
}

// How the header's Login opens the window on each width: a desktop has the button, a phone the menu's entry
const askLogin = async (page, kind = 'login', lang = 'en') => {
  if (ring(page)) {
    await page.getByRole('button', { name: say(lang, 'OPEN_SIDEBAR_MENU', 'Open menu'), exact: true }).click()
    await page.locator('#sidebar_menu').getByRole('button', { name: kind === 'login' ? say(lang, 'SIGN_IN', 'Sign in') : say(lang, 'SIGN_UP', 'Sign up'), exact: true }).click()
  } else {
    await page.locator(`[name=${kind === 'login' ? 'signin' : 'signup'}]`).click()
  }
}
const openerOf = (page) => (ring(page) ? page.getByRole('button', { name: 'Open menu', exact: true }) : page.locator('[name=signin]'))

// The access page's own login, driven only far enough to come back: the email, Continue, the password, Sign in
const signInAtAccessPage = async (page) => {
  await expect(page).toHaveURL(/\/acceso/)
  const email = page.locator('[data-access-form=start] input').first()
  await email.fill(EMAIL)
  await page.getByRole('button', { name: 'Continue', exact: true }).click()
  await page.locator('[data-access-form=password] input[type=password]').fill(PASSWORD)
  await page.locator('[data-access-form=password]').getByRole('button', { name: 'Sign in', exact: true }).click()
}

const widthsDescribe = (name, body) => {
  for (const view of WIDTHS) {
    test.describe(`${name} · ${view.width}`, () => {
      test.use({ viewport: { width: view.width, height: view.height }, isMobile: view.phone, hasTouch: view.phone, deviceScaleFactor: view.phone ? 3 : 1 })
      body(view)
    })
  }
}

// --- 1. the home with the classic design: the window A --------------------------------------------------------------------

widthsDescribe('1 home · classic window', () => {
  for (const theme of THEMES) {
    test(`${theme}: the header opens the window; segmented method, label above, error below, social row, use a code, no overflow, touch floor`, async ({ app, page }) => {
      await open(app, { fixture: 'sign-in-create-account', route: '/', theme, template: 'classic' })
      await expect(page.locator('main, #root').first()).toBeVisible()
      await askLogin(page)
      const login = loginWindow(page)
      await expect(login).toBeVisible({ timeout: 30_000 })
      await expect(dialogs(page)).toHaveCount(1)
      await expectWindowSize(page)
      expect(where(page).path, 'the window opens over the page, no navigation').toBe('/')

      await test.step('Email | Phone, two radios of one group', async () => {
        const group = login.getByRole('radiogroup')
        await expect(group.getByRole('radio')).toHaveCount(2)
        await expect(group.getByRole('radio').nth(0)).toHaveText('Email')
        await expect(group.getByRole('radio').nth(1)).toHaveText('Phone')
        await expect(login).toHaveAttribute('data-auth-method', 'email')
      })

      await test.step('the label is above its field; the error is below it, once the field is left', async () => {
        const email = login.locator('input[name=email]')
        const label = login.locator('label', { hasText: /^Email$/ })
        const lb = await label.boundingBox()
        const ib = await email.boundingBox()
        expect(lb.y + lb.height, 'the label ends where the field starts').toBeLessThanOrEqual(ib.y + 1)
        await email.fill('not-an-email')
        await expect(login.locator('p[id$="-email-error"]')).toHaveCount(0)
        await email.press('Tab')
        const error = login.locator('p[id$="-email-error"]')
        await expect(error).toHaveText('Check your email: it should look like name@example.com')
        // a centered window re-centers when the error makes it taller: the field is measured again, with the error
        const eb = await error.boundingBox()
        const after = await email.boundingBox()
        expect(eb.y, 'the error is under the field').toBeGreaterThanOrEqual(after.y + after.height - 1)
        await expect(email).toHaveAttribute('aria-describedby', /-email-error/)
      })

      await test.step('the social logins are one row, before «New to …? Create account»', async () => {
        const social = login.locator('[data-auth-social]')
        await expect(social).toBeVisible()
        const buttons = social.locator('button')
        expect(await buttons.count(), 'at least two providers').toBeGreaterThanOrEqual(2)
        const tops = await buttons.evaluateAll((nodes) => nodes.map((node) => Math.round(node.getBoundingClientRect().top)))
        expect(new Set(tops).size, `one row (${tops})`).toBe(1)
        const sb = await social.boundingBox()
        const newTo = login.locator('.new-account')
        await expect(newTo).toContainText('New to Ordering Demo Market?')
        await expect(newTo.getByRole('link', { name: 'Create account' }).or(newTo.getByRole('button', { name: 'Create account' }))).toBeVisible()
        const nb = await newTo.boundingBox()
        expect(sb.y + sb.height, 'social row above the sign up line').toBeLessThanOrEqual(nb.y + 1)
      })

      await test.step('Use a code instead', async () => {
        await expect(login.locator('[data-doc-control=authentication-use-code]')).toBeVisible()
      })

      await test.step('Phone is the other method of the same window', async () => {
        await login.locator('[data-doc-control=authentication-phone-tab]').click()
        await expect(login).toHaveAttribute('data-auth-method', 'phone')
        await expect(login.locator('input[type=tel]')).toBeVisible()
        await login.locator('[data-doc-control=authentication-email-tab]').click()
        await expect(login).toHaveAttribute('data-auth-method', 'email')
      })

      await test.step('geometry', async () => {
        expect(await overflows(page, '[role=dialog]'), 'what overflows').toEqual([])
        if (ring(page)) expect(await smallTargets(page, '[role=dialog]'), 'controls under 44x44').toEqual([])
      })
      if (theme === 'cafe') await shot(page, 'a-1-home-classic-login')
      expect(writesOf(app, 'POST', '/auth')).toHaveLength(0)
    })
  }

  test('Escape and the X close it and the focus goes back to the button that opened it', async ({ app, page }) => {
    await open(app, { fixture: 'sign-in-create-account', route: '/', template: 'classic' })
    const opener = openerOf(page)
    await askLogin(page)
    await expect(loginWindow(page)).toBeVisible({ timeout: 30_000 })
    await page.keyboard.press('Escape')
    await expect(dialogs(page)).toHaveCount(0)
    await expect(opener, 'Escape: the focus is back on the opener').toBeFocused()

    await askLogin(page)
    await expect(loginWindow(page)).toBeVisible()
    await dialogs(page).first().getByRole('button', { name: 'Close', exact: true }).click()
    await expect(dialogs(page)).toHaveCount(0)
    await expect(opener, 'the X: the focus is back on the opener').toBeFocused()
    expect(where(page).path).toBe('/')
  })

  test('a server error is told inside the window with Retry (no second dialog); the reply of the retry is the window\'s', async ({ app, page }) => {
    await open(app, {
      fixture: 'sign-in-create-account',
      route: '/',
      template: 'classic',
      mutate: (fixture) => setRoute(fixture, 'POST', '/auth', [reply(SERVER_DOWN, 500), reply(SERVER_DOWN, 500), reply(ok(USER))])
    })
    await askLogin(page)
    const login = loginWindow(page)
    await expect(login).toBeVisible({ timeout: 30_000 })
    await login.locator('input[name=email]').fill(EMAIL)
    await login.locator('input[type=password]').fill(PASSWORD)
    await login.locator('[data-doc-control=authentication-submit]').click()

    const notice = login.locator('[data-auth-notice]')
    await expect(notice).toBeVisible()
    await expect(notice).toContainText('Please try again')
    await expect(dialogs(page), 'no second dialog: the error is inside the window').toHaveCount(1)
    // over the submit button
    const nb = await notice.boundingBox()
    const sb = await login.locator('[data-doc-control=authentication-submit]').boundingBox()
    expect(nb.y + nb.height, 'the notice is over the submit').toBeLessThanOrEqual(sb.y + 1)
    expect(writesOf(app, 'POST', '/auth')).toHaveLength(1)

    await notice.locator('[data-auth-retry]').click()
    await expect.poll(() => writesOf(app, 'POST', '/auth').length, { message: 'Retry repeats the same request' }).toBe(2)
    const [first, second] = writesOf(app, 'POST', '/auth')
    expect(second.body).toEqual(first.body)
    await expect(notice).toBeVisible()
    await expect(dialogs(page)).toHaveCount(1)
    expect(await overflows(page, '[role=dialog]')).toEqual([])
    if (ring(page)) expect(await smallTargets(page, '[role=dialog] [data-auth-notice]')).toEqual([])
  })

  test('Use a code instead leaves the password and Sign in with password comes back', async ({ app, page }) => {
    await open(app, { fixture: 'sign-in-create-account', route: '/', template: 'classic' })
    await askLogin(page)
    const login = loginWindow(page)
    await expect(login).toBeVisible({ timeout: 30_000 })
    await expect(login.locator('input[type=password]')).toBeVisible()
    await login.locator('[data-doc-control=authentication-use-code]').click()
    await expect(login.locator('input[type=password]')).toHaveCount(0)
    await expect(login.locator('[data-doc-control=authentication-use-password]')).toBeVisible()
    await expect(login.locator('[data-doc-control=authentication-use-code]')).toHaveCount(0)
    expect(await overflows(page, '[role=dialog]')).toEqual([])
    await login.locator('[data-doc-control=authentication-use-password]').click()
    await expect(login.locator('input[type=password]')).toBeVisible()
  })

  test('Create account keeps the email typed; the sign up A shows who the store will see, the password rule live, and a used email gets the neutral message', async ({ app, page }) => {
    await open(app, {
      fixture: 'sign-in-create-account',
      route: '/',
      template: 'classic',
      mutate: (fixture) => setRoute(fixture, 'POST', '/users', [reply(TAKEN, 422)])
    })
    await askLogin(page)
    const login = loginWindow(page)
    await expect(login).toBeVisible({ timeout: 30_000 })
    await login.locator('input[name=email]').fill(EMAIL)
    await login.locator('.new-account').getByRole('link', { name: 'Create account' }).or(login.locator('.new-account').getByRole('button', { name: 'Create account' })).click()

    const signup = signupWindow(page)
    await expect(signup).toBeVisible()
    await expect(dialogs(page)).toHaveCount(1)
    await expectWindowSize(page)
    await expect(signup.locator('input[name=email]'), 'the email typed in the login is kept').toHaveValue(EMAIL)

    const preview = signup.locator('[data-auth-name-preview]')
    await expect(preview).toContainText('This is how the store will see you')
    await signup.locator('input[name=name]').fill('Ana')
    await expect(preview.locator('b')).toHaveText('Ana')
    if (await signup.locator('input[name=lastname]').count()) {
      await signup.locator('input[name=lastname]').fill('Gomez')
      await expect(preview.locator('b')).toHaveText('Ana Gomez')
    }

    const rule = signup.locator('[data-auth-password-rule]')
    await expect(rule).toHaveText('At least 8 characters')
    await expect(rule).toHaveAttribute('data-ok', 'false')
    const password = signup.locator('input[name=password]')
    await password.fill('short')
    await expect(rule, 'the rule is live: five characters do not meet it').toHaveAttribute('data-ok', 'false')
    await password.fill(PASSWORD)
    await expect(rule, 'the rule is live: it is met while typing').toHaveAttribute('data-ok', 'true')

    const terms = signup.locator('input[type=checkbox][name=acceptTerms]')
    if (await terms.count()) await terms.check({ force: true })
    expect(await overflows(page, '[role=dialog]')).toEqual([])
    if (ring(page)) expect(await smallTargets(page, '[role=dialog]')).toEqual([])
    await signup.locator('[data-doc-control=authentication-signup-submit]').click()

    const notice = signup.locator('[data-auth-notice]')
    await expect(notice).toContainText('We couldn’t create an account with this email')
    await expect(notice, 'neutral: it never says the email is taken').not.toContainText(/taken|already been/i)
    await expect(notice.locator('[data-auth-retry]'), 'trying again cannot help').toHaveCount(0)
    await expect(signup.locator('p[id$="-email-error"]'), 'no error under the email either').toHaveCount(0)
    await expect(dialogs(page)).toHaveCount(1)
    const [signUpRequest] = writesOf(app, 'POST', '/users')
    expect(signUpRequest.body.email).toBe(EMAIL)
  })

  test('Forgot password opens the current flow and ends in its «sent» state', async ({ app, page }) => {
    await open(app, {
      fixture: 'sign-in-create-account',
      route: '/',
      template: 'classic',
      mutate: (fixture) => setRoute(fixture, 'POST', '/users/forgot', [reply(ok('Synthetic reset link sent.'))])
    })
    await askLogin(page)
    const login = loginWindow(page)
    await expect(login).toBeVisible({ timeout: 30_000 })
    await login.getByText('Reset password', { exact: true }).click()
    const forgot = page.locator('[data-doc-section=password-recovery-request]')
    await expect(forgot).toBeVisible()
    await expect(forgot).toHaveAttribute('data-doc-state', 'empty')
    await expect(dialogs(page)).toHaveCount(1)
    await forgot.locator('input[name=email]').fill(EMAIL)
    await forgot.locator('[data-doc-control=password-recovery-submit]').click()
    await expect(forgot).toHaveAttribute('data-doc-state', 'sent')
    await expect(forgot.locator('[data-auth-sent]')).toContainText(EMAIL)
    expect(writesOf(app, 'POST', '/users/forgot')).toHaveLength(1)
    expect(await overflows(page, '[role=dialog]')).toEqual([])
    if (ring(page)) expect(await smallTargets(page, '[role=dialog]')).toEqual([])
  })
})

// right to left (Arabic, the app's own texts) and every text 40 % longer (Spanish): the window and the sign up in it
widthsDescribe('1 home · classic window · RTL and +40 %', () => {
  for (const lang of LANGS) {
    test(`${lang}: login and sign up fit, nothing leaves the window, the floor holds`, async ({ app, page }) => {
      await open(app, { fixture: 'sign-in-create-account', route: '/', theme: 'grill', template: 'classic', lang })
      // Found by this test, outside the window: in Arabic at 390 the home itself is 5 px wider than the screen before anything
      // opens (the header's container and a hidden input sit at -5 px), so the layout viewport is 395 and the window, which fills
      // it, starts 5 px off the screen. The window's own checks allow that 5 px there; nothing else is relaxed.
      const slack = lang === 'ar' && ring(page) ? 6 : 1
      if (slack > 1) test.info().annotations.push({ type: 'noted, not failed', description: 'ar at 390: the home scrolls 5 px sideways before the window opens (pre-existing, outside the window)' })
      await askLogin(page, 'login', lang)
      const login = loginWindow(page)
      await expect(login).toBeVisible({ timeout: 30_000 })
      await expect(login.getByRole('radiogroup').getByRole('radio')).toHaveCount(2)
      const direction = await login.evaluate((node) => getComputedStyle(node).direction)
      expect(direction).toBe(lang === 'ar' ? 'rtl' : 'ltr')
      await expectWindowSize(page)
      await login.locator('input[name=email]').fill('x')
      await login.locator('input[name=email]').press('Tab')
      await expect(login.locator('p[id$="-email-error"]')).toBeVisible()
      expect(await overflows(page, '[role=dialog]', slack), `${lang} login overflow`).toEqual([])
      if (ring(page)) expect(await smallTargets(page, '[role=dialog]'), `${lang} login floor`).toEqual([])

      await login.locator('.new-account a, .new-account button').first().click()
      const signup = signupWindow(page)
      await expect(signup).toBeVisible()
      await expect(signup.locator('[data-auth-name-preview]')).toBeVisible()
      await signup.locator('input[name=password]').fill('short')
      await signup.locator('[data-doc-control=authentication-signup-submit]').click()
      await expect(signup.locator('[data-auth-password-rule]')).toBeVisible()
      expect(await overflows(page, '[role=dialog]', slack), `${lang} sign up overflow`).toEqual([])
      if (ring(page)) expect(await smallTargets(page, '[role=dialog]'), `${lang} sign up floor`).toEqual([])
    })
  }
})

// --- helpers of the entries to the access page ---------------------------------------------------------------------------

const noSideways = (page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth)

// Where an entry took the visitor: /acceso with exactly these params, and no window opened
const expectAccessPage = async (page, params) => {
  await expect(page).toHaveURL(/\/acceso/)
  expect(where(page)).toEqual({ path: '/acceso', params })
  await expect(dialogs(page), 'no window opens').toHaveCount(0)
}
const backTo = async (page, path) => {
  await page.goBack()
  await expect.poll(() => where(page).path).toBe(path)
}
// the sidebar may still be open after coming back: close it first so the toggle always says «Open menu»
const openMenu = async (page) => {
  const close = page.getByRole('button', { name: 'Close menu', exact: true })
  if (await close.isVisible()) await close.click()
  await page.getByRole('button', { name: 'Open menu', exact: true }).click()
  await expect(page.locator('#sidebar_menu')).toBeVisible()
}
const noWrites = (app) => {
  expect(app.requestLog.matched.filter((entry) => entry.method !== 'GET'), 'nothing is written').toEqual([])
}

// --- 2. the home with the default design (nothing chosen): every entry goes to the access page ------------------------

widthsDescribe('2 home · page (the default)', (view) => {
  for (const theme of THEMES) {
    test(`${theme}: Login, Sign up, the menu${view.phone ? ', the bottom bar and the hero' : ''} go to /acceso?volver=/ and open no window`, async ({ app, page }) => {
      await open(app, { fixture: 'sign-in-create-account', route: '/', theme })
      await expect(page.locator('#root')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Open menu', exact: true })).toBeVisible({ timeout: 30_000 })
      const start = where(page).path
      const volver = { volver: start }

      if (!view.phone) {
        await page.locator('[name=signin]').click()
        await expectAccessPage(page, volver)
        await backTo(page, start)
        await page.locator('[name=signup]').click()
        await expectAccessPage(page, { paso: 'registro', ...volver })
        await backTo(page, start)
      }

      await openMenu(page)
      if (view.phone) expect(await smallTargets(page, '#sidebar_menu'), 'the menu\'s entries').toEqual([])
      await page.locator('#sidebar_menu').getByRole('button', { name: 'Sign in', exact: true }).click()
      await expectAccessPage(page, volver)
      await backTo(page, start)
      await openMenu(page)
      await page.locator('#sidebar_menu').getByRole('button', { name: 'Sign up', exact: true }).click()
      await expectAccessPage(page, { paso: 'registro', ...volver })
      await backTo(page, start)

      if (view.phone) {
        const bar = page.locator('[data-doc-section=mobile-bottom-navigation]')
        expect(await smallTargets(page, '[data-doc-section=mobile-bottom-navigation]'), 'the bottom bar').toEqual([])
        // with no account Explore asks for one
        await bar.getByRole('button', { name: 'Explore', exact: true }).click()
        await expectAccessPage(page, volver)
        await backTo(page, start)
        await page.getByRole('button', { name: 'Log in', exact: true }).click()
        await expectAccessPage(page, volver)
        await backTo(page, start)
      }
      expect(await noSideways(page), 'sideways scroll').toBeLessThanOrEqual(0)
      noWrites(app)
    })
  }
})

// --- 3. the store: the entries that ask for an account, and the reservations -------------------------------------------

const withLogin = (fixture) => setRoute(fixture, 'POST', '/auth', [reply(ok(USER))])
const loggedInAt = async (app, page, path) => {
  await expect(page).toHaveURL(`${APP_ORIGIN}${path}`)
  expect(writesOf(app, 'POST', '/auth'), 'one login').toHaveLength(1)
  expect(writesOf(app, 'POST', '/auth')[0].body.email).toBe(EMAIL)
}

widthsDescribe('3 store · page', () => {
  for (const theme of THEMES) {
    test(`${theme}: the store's and a product's favorite go to /acceso?volver=${STORE_PATH}; after the login it is the store again`, async ({ app, page }) => {
      await open(app, { fixture: 'business-menu', route: STORE_PATH, theme, mutate: withLogin })
      const favorite = page.getByRole('button', { name: 'Favorite', exact: true }).first()
      await expect(favorite).toBeVisible({ timeout: 30_000 })
      await favorite.click()
      await expectAccessPage(page, { volver: STORE_PATH })
      await backTo(page, STORE_PATH)

      // the theme decides whether a product has a heart (grill and cafe hide it): then the store's is the entry that signs in
      const product = page.locator('[data-doc-control=business-product-favorite]').first()
      if (await product.count()) {
        await product.scrollIntoViewIfNeeded()
        // a product with no photo (the fixture's) puts the "+" over the heart's lower right (found by this spec, in the
        // menu layout, not in the entry): the tap goes to the corner that is free
        await product.click({ position: { x: 5, y: 5 } })
      } else {
        test.info().annotations.push({ type: 'noted, not failed', description: `${theme}: the theme hides the product heart; the store's heart is the entry` })
        await favorite.click()
      }
      await expectAccessPage(page, { volver: STORE_PATH })
      await signInAtAccessPage(page)
      await loggedInAt(app, page, STORE_PATH)
      await expect(page.getByText('Synthetic Market Kitchen').first()).toBeVisible()
      expect(await noSideways(page), 'sideways scroll').toBeLessThanOrEqual(0)
    })
  }
})

// The store of the manage-cart fixture with a guest session (the session a visitor has once a reservation asks for one), the
// reservation order type (9) and the reservations on: the project does not let a guest reserve, so the button asks for an account
const withReservations = (fixture) => {
  withLogin(fixture)
  Object.assign(fixture.authSession.user, { guest_id: 4242, name: '', lastname: '', email: '', cellphone: '' })
  const options = fixture.routes.find((route) => route.method === 'GET' && route.pattern.includes('/order_options'))
  options.response.result = { ...options.response.result, type: 9, carts: [] }
  const business = fixture.routes.find((route) => route.method === 'GET' && route.pattern.includes('/business/synthetic-market'))
  business.response.result.configs = [{ key: 'reservation_enabled', value: '1' }]
  fixture.firstLoad.configs.guest_checkout_enabled = { key: 'guest_checkout_enabled', value: '0' }
  // the project offers the reservation type, so the order context keeps it
  fixture.firstLoad.configs.order_types_allowed = { key: 'order_types_allowed', value: '1|2|9' }
}
const reservePanel = (page) => dialogs(page).filter({ has: page.getByRole('heading', { name: 'Table Size' }) })

widthsDescribe('3 store · reservations ', () => {
  test('page: the button goes to /acceso with the mark; back from the login the panel opens and the mark leaves the URL', async ({ app, page }) => {
    await open(app, { fixture: 'manage-cart', route: STORE_PATH, theme: 'grill', authenticated: true, mutate: withReservations })
    const reserve = page.locator('[data-doc-control=business-reservation-entry]:visible').first()
    await expect(reserve).toBeVisible({ timeout: 30_000 })
    // nothing opened on its own: a visitor that did not press the button is not sent away
    expect(where(page).path).toBe(STORE_PATH)
    await reserve.click()
    await expectAccessPage(page, { volver: `${STORE_PATH}?reservar=1` })
    await signInAtAccessPage(page)
    await expect.poll(() => where(page).path).toBe(STORE_PATH)
    await expect(reservePanel(page)).toBeVisible({ timeout: 30_000 })
    expect(where(page).params, 'the mark is out of the URL').toEqual({})
    expect(writesOf(app, 'POST', '/auth')).toHaveLength(1)
    if (!ring(page)) await page.keyboard.press('Escape')
    await shot(page, 'a-3-store-reservations-back')
  })

  test('classic: the window opens by itself as it does today; closed, the button opens it again; the login after it opens the panel', async ({ app, page }) => {
    await open(app, { fixture: 'manage-cart', route: STORE_PATH, template: 'classic', authenticated: true, mutate: withReservations })
    const login = loginWindow(page)
    // a visitor who has to have an account to reserve is asked as soon as the store is open (the behavior of main)
    await expect(login).toBeVisible({ timeout: 30_000 })
    await expectWindowSize(page)
    expect(where(page).path, 'the window opens over the store').toBe(STORE_PATH)
    expect(where(page).params).toEqual({})
    await page.keyboard.press('Escape')
    await expect(dialogs(page)).toHaveCount(0)
    const reserve = page.locator('[data-doc-control=business-reservation-entry]:visible').first()
    await reserve.click()
    await expect(login).toBeVisible()
    await login.locator('input[name=email]').fill(EMAIL)
    await login.locator('input[type=password]').fill(PASSWORD)
    await login.locator('[data-doc-control=authentication-submit]').click()
    await expect(reservePanel(page)).toBeVisible({ timeout: 30_000 })
    await expect(login).toHaveCount(0)
    expect(writesOf(app, 'POST', '/auth')).toHaveLength(1)
  })
})

// --- 4. the checkout: Login and Sign up, with a guest session ------------------------------------------------------------

const CHECKOUT_PATH = `/checkout/${CART}`
// The checkout of the docs fixture for a guest (session with a guest_id). `guests`: whether the project lets a guest order
const checkoutFixture = (guests) => (fixture) => {
  withGuestCheckout(fixture)
  withLogin(fixture)
  fixture.firstLoad.configs.guest_checkout_enabled = { key: 'guest_checkout_enabled', value: guests ? '1' : '0' }
  fixture.firstLoad.configs.allowed_order_types_guest_checkout = { key: 'allowed_order_types_guest_checkout', value: 'delivery|pickup' }
}
const GUEST_ID = 4242
// the cart in the page: the lines of the summary on a desktop, the folded «Your order · 3 items» on a phone, and the totals
const summaryOf = (page) => page.locator('[data-doc-section=checkout-order-summary], [data-doc-section=checkout-summary-toggle]').filter({ hasText: /Synthetic Custom Bowl|3 items/ }).first()
const expectCart = async (page) => {
  await expect(summaryOf(page), 'the cart is still in the summary').toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[data-doc-section=checkout-totals]').first()).toContainText('USD 19.00')
}
// back at the checkout of the same cart, with the cart still there and one login that carried the guest
const expectBackAtCheckout = async (app, page) => {
  await expect(page).toHaveURL(`${APP_ORIGIN}${CHECKOUT_PATH}`)
  await expectCart(page)
  const [login] = writesOf(app, 'POST', '/auth')
  expect(writesOf(app, 'POST', '/auth')).toHaveLength(1)
  expect(login.body.guest_token, 'the login carries the guest\'s token').toBe(GUEST_ID)
}

test('the checkout fixture is the one of the guest checkout', () => {
  expect(GUEST_CHECKOUT_ROUTE).toBe(CHECKOUT_PATH)
})

widthsDescribe('4 checkout · page', () => {
  for (const theme of THEMES) {
    test(`${theme}: a guest the project does not let order: Login and Sign up go to /acceso?volver=${CHECKOUT_PATH}; after the login the checkout is the same`, async ({ app, page }) => {
      await open(app, { fixture: 'complete-checkout', route: CHECKOUT_PATH, theme, authenticated: true, mutate: checkoutFixture(false) })
      const login = page.locator('[data-checkout-auth=login]').first()
      await expect(login).toBeVisible({ timeout: 30_000 })
      await expectCart(page)
      await expect(login).toHaveText('Login')
      await login.click()
      await expectAccessPage(page, { volver: CHECKOUT_PATH })
      await backTo(page, CHECKOUT_PATH)
      await page.locator('[data-checkout-auth=signup]').first().click()
      await expectAccessPage(page, { paso: 'registro', volver: CHECKOUT_PATH })
      await backTo(page, CHECKOUT_PATH)
      await page.locator('[data-checkout-auth=login]').first().click()
      await expectAccessPage(page, { volver: CHECKOUT_PATH })
      // a guest stays on the access page to sign in: it does not send them back on its own
      await expect(page.locator('[data-access-form=start]')).toBeVisible()
      await signInAtAccessPage(page)
      await expectBackAtCheckout(app, page)
      expect(await noSideways(page), 'sideways scroll').toBeLessThanOrEqual(0)
    })
  }

  test('a guest the project lets order: «Log in for faster checkout» opens the access page and stays on it until they sign in', async ({ app, page }) => {
    await open(app, { fixture: 'complete-checkout', route: CHECKOUT_PATH, authenticated: true, mutate: checkoutFixture(true) })
    const faster = page.locator('[data-checkout-auth=login]').filter({ hasText: 'Log in for faster checkout' }).first()
    await expect(faster).toBeVisible({ timeout: 30_000 })
    await faster.click()
    await expectAccessPage(page, { volver: CHECKOUT_PATH })
    const form = page.locator('[data-access-form=start]')
    await expect(form).toBeVisible()
    // still there a moment later: the guest session does not bounce the page away
    await page.waitForTimeout(1500)
    expect(where(page).path).toBe('/acceso')
    await expect(form).toBeVisible()
    await signInAtAccessPage(page)
    await expectBackAtCheckout(app, page)
  })
})

widthsDescribe('4 checkout · classic', () => {
  test('Login opens the window A over the checkout (as today); after the login the checkout and its cart are the same', async ({ app, page }) => {
    await open(app, { fixture: 'complete-checkout', route: CHECKOUT_PATH, theme: 'cafe', template: 'classic', authenticated: true, mutate: checkoutFixture(false) })
    const button = page.locator('[data-checkout-auth=login]').first()
    await expect(button).toBeVisible({ timeout: 30_000 })
    await button.click()
    const login = loginWindow(page)
    await expect(login).toBeVisible()
    await expect(dialogs(page)).toHaveCount(1)
    await expectWindowSize(page)
    expect(where(page).path, 'the window opens over the checkout').toBe(CHECKOUT_PATH)
    await shot(page, 'a-4-checkout-classic-login')
    await login.locator('input[name=email]').fill(EMAIL)
    await login.locator('input[type=password]').fill(PASSWORD)
    await login.locator('[data-doc-control=authentication-submit]').click()
    await expect(login).toHaveCount(0)
    expect(where(page).path).toBe(CHECKOUT_PATH)
    await expectCart(page)
    expect(writesOf(app, 'POST', '/auth')).toHaveLength(1)
  })

  test('«Log in for faster checkout» opens the same window and Escape gives the focus back to it', async ({ app, page }) => {
    await open(app, { fixture: 'complete-checkout', route: CHECKOUT_PATH, template: 'classic', authenticated: true, mutate: checkoutFixture(true) })
    const faster = page.locator('[data-checkout-auth=login]').filter({ hasText: 'Log in for faster checkout' }).first()
    await expect(faster).toBeVisible({ timeout: 30_000 })
    await faster.click()
    await expect(loginWindow(page)).toBeVisible()
    await expectWindowSize(page)
    await page.keyboard.press('Escape')
    await expect(dialogs(page)).toHaveCount(0)
    await expect(faster).toBeFocused()
    expect(where(page).path).toBe(CHECKOUT_PATH)
  })
})
