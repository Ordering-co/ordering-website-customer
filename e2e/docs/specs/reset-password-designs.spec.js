import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { resolve as resolveTheme } from '@orderingco/ordering-theme-engine'
import { expect, test } from '../../lib/fixtures.js'
import { disableMotion } from '../lib/capture.js'
import { setSharedReadLimit } from '../lib/fixtures.js'
import { assertNoUnknownRequests } from '../lib/network.js'

// the new-password page (`/password/reset`) in both of its designs, in the browser, at 390 (project mobile-chromium)
// and 1440 (desktop-chromium), in three themes, right to left and with text 40 % longer.
//   classic    (A)  the page of today, refined: the hero of the theme and its sections, the rule in view, the expired link and the success in
//                   the form's place                                              components.reset_password.base.template = 'classic'
//   link_check (B)  the default: it asks the API about the link when the page opens (`POST /users/reset/check`) and says an expired link
//                   before anything is typed; no hero                              components.reset_password.base.template = 'link_check'
//
// Safety. No password is ever sent anywhere. The app boots on the docs fixture `reset-password` (a guest) behind the docs network guard:
// every request is answered by a fixture or blocked, and the three POSTs this page makes (the check of the link, the new password, the
// request of a new link) are answered by a small simulated API in front of the guard and logged in `net.posts`; any other write is
// aborted and fails the test. The codes in the links are made up. Set E2E_SHOTS_DIR to keep a screenshot of each layout check there
// (nothing is saved otherwise).
const API = 'https://api.docs.invalid'
const SHOTS = process.env.E2E_SHOTS_DIR
const DESIGNS = ['link_check', 'classic']
const CODE = 'DOCS-NOT-A-REAL-CODE'
const RANDOM = 'DOCS-NOT-A-REAL-RANDOM'
const EMAIL = 'ana.docs@example.com'
const LINK = `/password/reset?code=${CODE}&random=${RANDOM}`
const PASSWORD = 'docs-not-a-password-1'
// the hero's own colors in the tests that need to find it on the page
const HERO_BACKGROUND = '#7A1FA2'
const HERO_RGB = 'rgb(122, 31, 162)'

// ── the themes ──────────────────────────────────────────────────────────────────────────────────────────────────────
// The defaults (light), a dark theme with square corners (grill) and a strong brand with pill shapes (cafe): the colors and shapes of
// src/ui/src/design-system/preview/themes.js, resolved by the engine as the API serves a saved theme.
const SCHEMA = JSON.parse(readFileSync(new URL('../../../product.schema.json', import.meta.url), 'utf8'))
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
const THEME_IDS = Object.keys(THEMES)
// ── measures ────────────────────────────────────────────────────────────────────────────────────────────────────────
// All of them run in the page. `spill`: something visible whose box leaves the screen sideways (unless an ancestor clips or
// scrolls it on purpose); `clipped`: an element whose content is wider than it (scrollWidth > clientWidth, it clips or spills
// the text); `small`: a control whose box (with the touch area a ::before / ::after gives it) is under the floor, which is
// 44 px for a coarse pointer (the phone) and 24 px (WCAG 2.5.8) for a mouse.
const measureLayout = (rootSelector) => {
  const root = document.querySelector(rootSelector)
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
  // the page's own width: the app header is another zone (in right to left on a phone its `#left-side` ends 2 px outside the screen
  // and widens the whole document by 2 px: a known bug of the header, not of this page), so it is left out of the measure
  const header = document.querySelector('[data-app-header]')
  if (header) header.style.display = 'none'
  const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
  const width = document.documentElement.clientWidth
  const out = { width, coarse, document: scroll, spill: [], clipped: [], small: [], under44: [] }
  if (!root) { if (header) header.style.display = ''; return { ...out, missing: true } }
  for (const el of root.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement) || !visible(el)) continue
    const rect = el.getBoundingClientRect()
    if ((rect.right > width + 1 || rect.left < -1) && !scrolledByAncestor(el)) out.spill.push(`${describe(el)} ${Math.round(rect.left)}..${Math.round(rect.right)} of ${width}`)
    const style = getComputedStyle(el)
    const input = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
    if (!input && el.textContent.trim() && style.display !== 'inline' && !['auto', 'scroll'].includes(style.overflowX) && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) {
      out.clipped.push(`${describe(el)} ${el.scrollWidth} > ${el.clientWidth}`)
    }
  }
  for (const el of root.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=radio], [role=tab], [role=checkbox]')) {
    if (!(el instanceof HTMLElement) || !visible(el) || el.closest("[aria-hidden='true']")) continue
    const rect = el.getBoundingClientRect()
    let w = rect.width
    let h = rect.height
    // a plain field keeps its painted height and its wrapper is its touch box (Input.jsx, implementation notes): a tap on it focuses the field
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
    if (w < 43.5 || h < 43.5) out.under44.push(`${describe(el)} ${Math.round(w)}x${Math.round(h)}`)
  }
  if (header) header.style.display = ''
  return out
}

// Text 40 % longer, the way a translation can be: each text with letters gets the first 40 % of itself again
const lengthenText = (rootSelector) => {
  const root = document.querySelector(rootSelector)
  const done = (window.__LENGTHENED__ ||= new WeakSet())
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  let count = 0
  for (const node of nodes) {
    const text = node.nodeValue.trim()
    if (done.has(node) || !/\p{L}/u.test(text) || ['SCRIPT', 'STYLE'].includes(node.parentElement?.tagName)) continue
    const extra = Math.ceil(text.length * 0.4)
    node.nodeValue = `${node.nodeValue} ${`${text} ${text}`.slice(0, extra)}`
    done.add(node)
    count += 1
  }
  return count
}

// `only`: judge just the elements that pattern names (a known bug's own test)
const expectFits = async (page, label, rootSelector, { only } = {}) => {
  const found = await page.evaluate(measureLayout, rootSelector)
  expect(found.missing, `${label}: ${rootSelector} is on the page`).toBeUndefined()
  const rest = (entries) => entries.filter((entry) => (!only || only.test(entry)))
  expect({
    'the page scrolls sideways': !only && found.document > found.width ? [`${found.document} > ${found.width}`] : [],
    'boxes that leave the screen': rest(found.spill),
    'elements whose content is wider than they are': rest(found.clipped),
    [`controls under ${found.coarse ? 44 : 24} px`]: rest(found.small)
  }, label).toEqual({
    'the page scrolls sideways': [],
    'boxes that leave the screen': [],
    'elements whose content is wider than they are': [],
    [`controls under ${found.coarse ? 44 : 24} px`]: []
  })
}

const themeEnvelope = (themeId, { template = 'link_check', hero = false, sections, dropTemplate = false }) => {
  const input = structuredClone(THEMES[themeId])
  input.components ||= {}
  input.components.reset_password = { base: { template, ...(hero ? { background: HERO_BACKGROUND, color: '#FFFFFF' } : {}) } }
  const values = resolveTheme(SCHEMA, input)
  // a store that never chose a design: the theme carries no template at all
  if (dropTemplate) delete values.components.reset_password.base.template
  // what the store orders and hides in the page (`pages.reset_password.sections`)
  if (sections) values.pages = { ...values.pages, reset_password: { footer: null, sections } }
  return { version: 2, values }
}

// ── the simulated API ───────────────────────────────────────────────────────────────────────────────────────────────
const reply = (route, result, extra = {}) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: false, result, ...extra }) })
const refuse = (route, ...messages) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: messages }) })
const status = (route, code) => route.fulfill({ status: code, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: true, result: 'Synthetic failure' }) })
const bodyOf = (request) => {
  try { return JSON.parse(request.postData() || '{}') } catch { return {} }
}

// How the API answers each of the three POSTs. `check`: valid | expired | invalid | 404 | 429 | 500 | network | malformed | api-error;
// `reset`: ok | link (the link is no good: ERROR_RESET_ERROR) | other (a refusal that is not the link); `forgot`: ok | refused.
const answerCheck = (route, net) => {
  const { kind } = net.check
  if (kind === 'valid') return reply(route, { status: 'valid', email: net.check.email ?? EMAIL })
  if (kind === 'expired' || kind === 'invalid') return reply(route, { status: kind, email: null })
  if (kind === 'network') return route.abort('failed')
  if (kind === 'malformed') return reply(route, { status: 'maybe', email: EMAIL })
  if (kind === 'api-error') return refuse(route, 'Synthetic failure')
  return status(route, Number(kind))
}

// Opens `route` as a guest with the theme and the design the test asks for, and the simulated API in front of the guard.
const open = async ({ app, page }, route, { design = 'link_check', themeId = 'defaults', hero = false, sections, dropTemplate = false, check = 'valid', checkEmail, reset = 'ok', forgot = 'ok', hold = false, rtl = false } = {}) => {
  const net = { posts: [], aborted: [], check: { kind: check, email: checkEmail }, reset, forgot, release: null }
  const held = hold ? new Promise((resolve) => { net.release = resolve }) : null
  // `app.open` installs the docs guard and then navigates; the simulated API must sit in front of the guard before the first
  // request, so that navigation is held back here and made below, once it is installed
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('reset-password', route, {
      authenticated: false,
      mutate: (loaded) => {
        for (const endpoint of ['languages', 'configs', 'pages']) setSharedReadLimit(loaded, endpoint, 8)
        loaded.firstLoad.theme = themeEnvelope(themeId, { template: design, hero, sections, dropTemplate })
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))

  await page.route((url) => url.origin === API, async (apiRoute) => {
    const request = apiRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && method === 'GET' && path === '/languages') return reply(apiRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && method === 'GET' && path === '/translations') return reply(apiRoute, {})
    if (method === 'POST' && path === '/users/reset/check') {
      net.posts.push({ path, body: bodyOf(request) })
      if (held) await held
      return answerCheck(apiRoute, net)
    }
    if (method === 'POST' && path === '/users/reset') {
      net.posts.push({ path, body: bodyOf(request) })
      if (net.reset === 'link') return refuse(apiRoute, 'ERROR_RESET_ERROR')
      if (net.reset === 'other') return refuse(apiRoute, 'Synthetic: this password was refused.')
      return reply(apiRoute, ['Synthetic password reset, nothing was changed.'])
    }
    if (method === 'POST' && path === '/users/forgot') {
      net.posts.push({ path, body: bodyOf(request) })
      return net.forgot === 'refused' ? refuse(apiRoute, 'Synthetic: that email is not accepted.') : reply(apiRoute, 'Synthetic link, nothing was sent.')
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      net.aborted.push(`${method} ${path}`)
      return apiRoute.abort('blockedbyclient')
    }
    return apiRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// What the page asked that nothing answered, and any write nobody simulated
const expectGuarded = (app, net) => {
  expect(net.aborted, 'a write nobody simulates').toEqual([])
  assertNoUnknownRequests(app.requestLog)
}
const countPosts = (net, path) => net.posts.filter((post) => post.path === path).length

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const ROOT = "[data-doc-section='password-reset']"
const root = (page) => page.locator(ROOT)
const passwordField = (page) => root(page).locator("input[name='password']")
const confirmField = (page) => root(page).locator("input[name='confirm-password']")
const submitButton = (page) => root(page).locator("[data-doc-control='password-reset-submit']")
const signInControl = (page) => root(page).locator("[data-doc-control='password-reset-sign-in']")
const newLink = (page) => root(page).locator("[data-doc-section='password-reset-new-link']")
const ruleOf = (page) => root(page).getByRole('listitem').filter({ hasText: 'At least 8 characters' })
const dialogs = (page) => page.locator("[role='dialog'], [role='alertdialog']")
const HERO_TEXT = 'Choose a new password for your account'

// the page in a state: the link says what it is, and the form (or what takes its place) is on screen
const stateOf = async (page, expected, linkCheck) => {
  await expect(root(page)).toHaveAttribute('data-doc-state', expected, { timeout: 15_000 })
  if (linkCheck) await expect(root(page)).toHaveAttribute('data-link-check', linkCheck)
}
const typeNew = async (page, password = PASSWORD, confirmation = password) => {
  await passwordField(page).fill(password)
  await confirmField(page).fill(confirmation)
}
const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
}
// the first box is before the second one in the reading direction of the page (the left one in left to right)
const before = async (first, second, rtl, what) => {
  const a = await first.boundingBox()
  const b = await second.boundingBox()
  expect(a, `${what}: first box on screen`).not.toBeNull()
  expect(b, `${what}: second box on screen`).not.toBeNull()
  if (rtl) expect(a.x + a.width / 2, `${what}: right first`).toBeGreaterThan(b.x + b.width / 2)
  else expect(a.x + a.width / 2, `${what}: left first`).toBeLessThan(b.x + b.width / 2)
}
// the box of the first element is above the second one's
const above = async (first, second, what) => {
  const a = await first.boundingBox()
  const b = await second.boundingBox()
  expect(a, `${what}: first box on screen`).not.toBeNull()
  expect(b, `${what}: second box on screen`).not.toBeNull()
  expect(a.y + a.height / 2, `${what}: above`).toBeLessThan(b.y + b.height / 2)
}
// the colors a page paints are readable: axe's serious and critical failures inside the page of the password
// Known and not this page's: the message under a field is the shared Field piece's, painted with components.field.error_color (the theme's
// `danger`, 4.2:1 on the dark test theme's surface); the page's own errors use `danger_text`. It is left out of this check.
const FIELD_MESSAGE = /-(password|confirm-password)-error$/
const expectReadable = async (page, label) => {
  const result = await new AxeBuilder({ page }).include(ROOT).withTags(['wcag2a', 'wcag2aa']).analyze()
  const serious = result.violations
    .filter((violation) => ['critical', 'serious'].includes(violation.impact))
    .map((violation) => ({ ...violation, nodes: violation.nodes.filter((node) => !(violation.id === 'color-contrast' && FIELD_MESSAGE.test(node.target.join(' ')))) }))
    .filter((violation) => violation.nodes.length > 0)
  expect(serious.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(' ')).slice(0, 3).join(' | ')}`), `${label}: axe`).toEqual([])
}
// the background a heading is painted over: the first ancestor with a color of its own
const paintedBehind = (locator) => locator.evaluate((el) => {
  for (let node = el; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor
    if (color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent') return color
  }
  return null
})
const expectPage = async (page, label) => {
  await expectFits(page, label, ROOT)
  await expectReadable(page, label)
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 1. B · link_check: the page asks about the link when it opens
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
test.describe('link_check · the link is checked when the page opens', () => {
  test('a valid link says whom it is for and shows the form; the check carries the code and random, nothing else', async ({ app, page }) => {
    const net = await open({ app, page }, LINK)
    await stateOf(page, 'new-password', 'valid')
    await expect(root(page).getByRole('status').filter({ hasText: 'Link verified for' })).toContainText(EMAIL)
    await expect(passwordField(page)).toBeVisible()
    await expect(confirmField(page)).toBeVisible()
    await expect(submitButton(page)).toHaveText('Save password')
    expect(net.posts).toEqual([{ path: '/users/reset/check', body: { code: CODE, random: RANDOM } }])
    // the account is in the page for the password manager, out of sight and out of the tab order
    const username = root(page).locator("input[name='username']")
    await expect(username).toHaveValue(EMAIL)
    await expect(username).toHaveAttribute('autocomplete', 'username')
    await expect(username).toHaveAttribute('tabindex', '-1')
    // no hero of the theme: its text, its title and its color are not in the page
    await expect(page.getByText(HERO_TEXT)).toHaveCount(0)
    expectGuarded(app, net)
  })

  test('while the API has not answered the page says it is checking and shows no form; then the form', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { hold: true })
    await stateOf(page, 'checking', 'checking')
    await expect(root(page).getByRole('status')).toContainText('Checking your link')
    await expect(root(page).locator('input')).toHaveCount(0)
    await expect(submitButton(page)).toHaveCount(0)
    net.release()
    await stateOf(page, 'new-password', 'valid')
    await expect(passwordField(page)).toBeVisible()
    expectGuarded(app, net)
  })

  for (const kind of ['expired', 'invalid']) {
    test(`a link that is ${kind} is said before anything is typed, with no form, and another one is asked for with the email`, async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { check: kind })
      await stateOf(page, 'link-failed', kind)
      await expect(root(page).getByRole('heading', { level: 1 })).toHaveText(kind === 'expired' ? 'This link has expired' : 'This link no longer works')
      await expect(root(page).getByRole('alert')).toContainText(kind === 'expired' ? 'Reset links stop working after a while.' : 'This link is incomplete or no longer valid.')
      // nothing to type a password in
      await expect(root(page).locator("input[type='password'], input[name='password'], input[name='confirm-password']")).toHaveCount(0)
      await expect(submitButton(page)).toHaveCount(0)
      // the way out is in the page: the email and one button
      const email = newLink(page).locator("input[name='email']")
      await expect(email).toBeVisible()
      await expect(email).toHaveAttribute('autocomplete', 'email')
      await newLink(page).locator("[data-doc-control='password-reset-new-link']").click()
      await expect(newLink(page).getByRole('alert')).toContainText('Invalid email address')
      expect(countPosts(net, '/users/forgot')).toBe(0)
      await email.fill('Ana.Docs@Example.com')
      await newLink(page).locator("[data-doc-control='password-reset-new-link']").click()
      await expect(newLink(page).getByRole('status')).toContainText('If an account exists with this email, we sent a new link.')
      await expect(newLink(page).locator("[data-doc-control='password-reset-new-link']")).toHaveText('Link Sent')
      await expect(newLink(page).locator("[data-doc-control='password-reset-new-link']")).toBeDisabled()
      expect(net.posts.filter((post) => post.path === '/users/forgot').map((post) => post.body.email)).toEqual([EMAIL])
      // no password was ever sent
      expect(countPosts(net, '/users/reset')).toBe(0)
      expectGuarded(app, net)
    })
  }

  test('a refused request for a new link is said where it was made', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { check: 'expired', forgot: 'refused' })
    await stateOf(page, 'link-failed', 'expired')
    await newLink(page).locator("input[name='email']").fill('ana@example.com')
    await newLink(page).locator("[data-doc-control='password-reset-new-link']").click()
    // the page never shows the server's own words: a refusal it has no wording for is "Please try again"
    await expect(newLink(page).getByRole('alert')).toHaveText('Please try again')
    await expect(newLink(page).locator("[data-doc-control='password-reset-new-link']")).toBeEnabled()
    expect(countPosts(net, '/users/reset')).toBe(0)
    expectGuarded(app, net)
  })

  // The API has no endpoint yet (404), it fails (500), it throttles (429), the network is down, or it answers something this page does
  // not know: the page is the form, with no error and no word about the check, and the API says at submit that the link was bad.
  for (const kind of ['404', '500', '429', 'network', 'malformed', 'api-error']) {
    test(`the check is ${kind}: the page is the form with no error, and at submit it says the link expired`, async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { check: kind, reset: 'link' })
      await stateOf(page, 'new-password', 'unknown')
      await expect(passwordField(page)).toBeVisible()
      await expect(root(page).getByRole('alert')).toHaveCount(0)
      await expect(root(page).locator("[data-status='valid']")).toHaveCount(0)
      await expect(root(page)).not.toContainText(/Link verified|expired|no longer works|Checking your link/i)
      expect(await app.textSeen()).toEqual([])
      await expect(dialogs(page)).toHaveCount(0)
      expect(countPosts(net, '/users/reset/check')).toBe(1)
      await typeNew(page)
      await submitButton(page).click()
      // submit sent the password (to the simulated API) and the API said the link is no good: the page says so and offers another one
      await stateOf(page, 'link-failed')
      await expect(root(page).getByRole('heading', { level: 1 })).toHaveText('This link no longer works')
      await expect(root(page).getByRole('alert')).toContainText('This password reset link is invalid or expired. Request a new one.')
      await expect(newLink(page)).toBeVisible()
      expect(net.posts.filter((post) => post.path === '/users/reset')).toEqual([{ path: '/users/reset', body: expect.objectContaining({ code: CODE, random: RANDOM, password: PASSWORD }) }])
      await expect(dialogs(page)).toHaveCount(0)
      expectGuarded(app, net)
    })
  }

  test('a check that never answers is given up on after a few seconds and the page is the form', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { hold: true })
    await stateOf(page, 'checking', 'checking')
    await page.clock.fastForward(6000)
    await stateOf(page, 'new-password', 'unknown')
    await expect(passwordField(page)).toBeVisible()
    await expect(root(page).getByRole('alert')).toHaveCount(0)
    net.release()
    // the late answer ("expired") does not take the form away from who may already be typing
    await page.waitForTimeout(300)
    await expect(root(page)).toHaveAttribute('data-link-check', 'unknown')
    expectGuarded(app, net)
  })

  test('a theme that never chose a design shows this one, the default', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { dropTemplate: true })
    await stateOf(page, 'new-password', 'valid')
    expect(countPosts(net, '/users/reset/check')).toBe(1)
    expectGuarded(app, net)
  })

  // a pill theme (radius "full") once turned the panel into an oval that its fields stuck out of
  test('with a pill theme the panel keeps corners its fields fit in', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { themeId: 'cafe' })
    await stateOf(page, 'new-password', 'valid')
    const radius = await root(page).locator(':scope > div').first().evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))
    expect(radius).toBeGreaterThan(0)
    expect(radius).toBeLessThanOrEqual(48)
    expectGuarded(app, net)
  })

  test('the hero and the sections the store set are not drawn, and they come back with classic', async ({ app, page }) => {
    const sections = [{ key: 'form', visible: true }, { key: 'hero', visible: true }]
    const net = await open({ app, page }, LINK, { design: 'link_check', hero: true, sections })
    await stateOf(page, 'new-password', 'valid')
    await expect(page.getByText(HERO_TEXT)).toHaveCount(0)
    expect(await root(page).evaluate((el, rgb) => [...el.querySelectorAll('*')].filter((node) => getComputedStyle(node).backgroundColor === rgb).length, HERO_RGB)).toBe(0)
    expectGuarded(app, net)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 2. A · classic: the hero of the theme and its sections
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
test.describe('classic · the hero and the sections of the theme', () => {
  test('the hero of components.reset_password is drawn, with its color and its text, and no check is made', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic', hero: true })
    await stateOf(page, 'new-password')
    await expect(page.getByRole('heading', { level: 1, name: 'Reset password' })).toBeVisible()
    await expect(page.getByText(HERO_TEXT)).toBeVisible()
    expect(await paintedBehind(page.getByText(HERO_TEXT))).toBe(HERO_RGB)
    await expect(root(page).locator('[data-link-check]')).toHaveCount(0)
    await expect(root(page).locator("[data-status='valid']")).toHaveCount(0)
    expect(net.posts).toEqual([])
    await expect(submitButton(page)).toHaveText('Change password')
    expectGuarded(app, net)
  })

  test('the hero is hidden by pages.reset_password: it does not show, the title stays for a screen reader, the form is still there', async ({ app, page }) => {
    const sections = [{ key: 'hero', visible: false }, { key: 'form', visible: true }]
    const net = await open({ app, page }, LINK, { design: 'classic', hero: true, sections })
    await stateOf(page, 'new-password')
    await expect(page.getByText(HERO_TEXT)).toHaveCount(0)
    expect(await root(page).evaluate((el, rgb) => [...el.querySelectorAll('*')].filter((node) => getComputedStyle(node).backgroundColor === rgb).length, HERO_RGB)).toBe(0)
    const title = page.getByRole('heading', { level: 1, name: 'Reset password' })
    await expect(title).toHaveCount(1)
    const box = await title.boundingBox()
    expect(box === null || (box.width <= 1 && box.height <= 1), 'the page title only for assistive technology').toBe(true)
    await expect(passwordField(page)).toBeVisible()
    expectGuarded(app, net)
  })

  test('the form cannot be hidden, and the order the theme gives the sections is the one drawn', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic', hero: true, sections: [{ key: 'form', visible: true }, { key: 'hero', visible: true }] })
    await stateOf(page, 'new-password')
    const hero = page.getByText(HERO_TEXT)
    // the hero beside the form from 992 px, over it below: the form comes first when the theme says so
    if (page.viewportSize().width >= 992) await before(passwordField(page), hero, false, 'form before hero')
    else await above(passwordField(page), hero, 'form above hero')
    expectGuarded(app, net)
  })

  test('a theme that hides the form still shows it', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic', sections: [{ key: 'hero', visible: false }, { key: 'form', visible: false }] })
    await stateOf(page, 'new-password')
    await expect(passwordField(page)).toBeVisible()
    await expect(submitButton(page)).toBeVisible()
    expectGuarded(app, net)
  })

  test('the hero comes first by default', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic', hero: true })
    await stateOf(page, 'new-password')
    const hero = page.getByText(HERO_TEXT)
    if (page.viewportSize().width >= 992) await before(hero, passwordField(page), false, 'hero before form')
    else await above(hero, passwordField(page), 'hero above form')
    expectGuarded(app, net)
  })

  test('a link the API says is bad at submit takes the form\'s place, in the page, with the way to another link and no window', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic', reset: 'link' })
    await stateOf(page, 'new-password')
    await typeNew(page)
    await submitButton(page).click()
    await stateOf(page, 'link-expired')
    await expect(root(page).getByRole('heading', { level: 2, name: 'This link no longer works' })).toBeVisible()
    await expect(root(page).getByRole('alert')).toContainText('This password reset link is invalid or expired. Request a new one.')
    await expect(passwordField(page)).toHaveCount(0)
    await expect(dialogs(page)).toHaveCount(0)
    await newLink(page).locator("input[name='email']").fill('ana@example.com')
    await newLink(page).locator("[data-doc-control='password-reset-new-link']").click()
    await expect(newLink(page).getByRole('status')).toContainText('we sent a new link')
    expectGuarded(app, net)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 3. The form, in both designs
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
for (const design of DESIGNS) {
  test.describe(`${design} · the new password`, () => {
    test('the rule of 8 characters is in view and follows what is typed; the eye shows both fields; "match" says so when they do', async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { design })
      await stateOf(page, 'new-password')
      const rule = ruleOf(page)
      await expect(rule).toBeVisible()
      await expect(rule).not.toHaveAttribute('data-met')
      await expect(rule).toContainText('pending')
      await passwordField(page).fill('abc')
      await expect(rule).not.toHaveAttribute('data-met')
      await passwordField(page).fill('abcdefg')
      await expect(rule).not.toHaveAttribute('data-met')
      await passwordField(page).fill('abcdefgh')
      await expect(rule).toHaveAttribute('data-met', '')
      await expect(rule).toContainText('done')
      await passwordField(page).fill('abcdefg')
      await expect(rule).not.toHaveAttribute('data-met')
      // the strength is a hint of the link check design only
      if (design === 'link_check') {
        const bars = root(page).locator('[data-level]')
        await passwordField(page).fill('abc')
        await expect(bars).toHaveAttribute('data-level', '1')
        await expect(root(page)).toContainText('Weak')
        await passwordField(page).fill('abcdefgh')
        await expect(bars).toHaveAttribute('data-level', '2')
        await expect(root(page)).toContainText('Fair')
        await passwordField(page).fill('Abcdefgh1234')
        await expect(bars).toHaveAttribute('data-level', '3')
        await expect(root(page)).toContainText('Strong')
      } else {
        await expect(root(page).locator('[data-level]')).toHaveCount(0)
      }
      // what is typed is hidden until the eye is pressed, in both fields, and the eye says what it does
      await passwordField(page).fill(PASSWORD)
      await expect(passwordField(page)).toHaveAttribute('type', 'password')
      await expect(confirmField(page)).toHaveAttribute('type', 'password')
      const eye = root(page).getByRole('button', { name: 'Show password' })
      await expect(eye).toHaveAttribute('aria-pressed', 'false')
      await eye.click()
      await expect(passwordField(page)).toHaveAttribute('type', 'text')
      await expect(confirmField(page)).toHaveAttribute('type', 'text')
      await expect(root(page).getByRole('button', { name: 'Hide password' })).toHaveAttribute('aria-pressed', 'true')
      await root(page).getByRole('button', { name: 'Hide password' }).click()
      await expect(passwordField(page)).toHaveAttribute('type', 'password')
      // "Passwords match" only when they do
      await expect(root(page)).not.toContainText('Passwords match')
      await confirmField(page).fill('different-one')
      await expect(root(page)).not.toContainText('Passwords match')
      await confirmField(page).fill(PASSWORD)
      await expect(root(page).getByRole('listitem').filter({ hasText: 'Passwords match' })).toHaveAttribute('data-met', '')
      // the password manager is offered a new password for both fields, and the fields are not guessed at
      await expect(passwordField(page)).toHaveAttribute('autocomplete', 'new-password')
      await expect(confirmField(page)).toHaveAttribute('autocomplete', 'new-password')
      expect(countPosts(net, '/users/reset')).toBe(0)
      expectGuarded(app, net)
    })

    test('too short, empty or different passwords are said under their field and nothing is sent', async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { design })
      await stateOf(page, 'new-password')
      await submitButton(page).click()
      await expect(root(page)).toContainText('The field password is required')
      await expect(root(page)).toContainText('The field password confirm is required')
      await expect(passwordField(page)).toHaveAttribute('aria-invalid', 'true')
      await passwordField(page).fill('short')
      await confirmField(page).fill('short')
      await submitButton(page).click()
      await expect(root(page)).toContainText('must be at least 8 characters')
      await typeNew(page, PASSWORD, `${PASSWORD}-x`)
      await submitButton(page).click()
      await expect(root(page)).toContainText('The passwords do not match')
      await expect(confirmField(page)).toHaveAttribute('aria-invalid', 'true')
      expect(countPosts(net, '/users/reset')).toBe(0)
      await expect(dialogs(page)).toHaveCount(0)
      expectGuarded(app, net)
    })

    test('saving sends the codes and the password once, and the success takes the form\'s place with no window stacked', async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { design })
      await stateOf(page, 'new-password')
      await typeNew(page)
      await submitButton(page).click()
      await stateOf(page, 'done')
      await expect(root(page).getByRole('status')).toBeVisible()
      await expect(root(page)).toContainText(design === 'link_check' ? 'Your password was changed. Sign in with it to continue.' : 'Password changed successfully')
      await expect(passwordField(page)).toHaveCount(0)
      expect(net.posts.filter((post) => post.path === '/users/reset')).toEqual([{ path: '/users/reset', body: expect.objectContaining({ code: CODE, random: RANDOM, password: PASSWORD }) }])
      // no "Password changed" window, no sign-in window: the button is the way
      await expect(dialogs(page)).toHaveCount(0)
      await expect(signInControl(page)).toBeVisible()
      await expect(signInControl(page)).toBeEnabled()
      expectGuarded(app, net)
    })

    test('a refusal of the new password that is not the link is said and the form stays with what was typed', async ({ app, page }) => {
      const net = await open({ app, page }, LINK, { design, reset: 'other' })
      await stateOf(page, 'new-password')
      await typeNew(page)
      await submitButton(page).click()
      if (design === 'link_check') {
        await expect(root(page).getByRole('alert')).toHaveText('Please try again')
      } else {
        // the classic page tells it in the app's own window, once
        await expect(page.getByRole('alertdialog').or(page.getByRole('dialog'))).toContainText('Please try again')
        await expect(dialogs(page)).toHaveCount(1)
        await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).last().click()
        await expect(dialogs(page)).toHaveCount(0)
      }
      await stateOf(page, 'new-password')
      await expect(passwordField(page)).toHaveValue(PASSWORD)
      await expect(submitButton(page)).toBeEnabled()
      expectGuarded(app, net)
    })

    test('without code and random: the way to ask for a link, and the codes of the email folded', async ({ app, page }) => {
      const net = await open({ app, page }, '/password/reset', { design })
      await stateOf(page, 'manual-codes')
      await expect(root(page)).toContainText('Open the link from your email to choose a new password.')
      await expect(newLink(page)).toBeVisible()
      await expect(passwordField(page)).toHaveCount(0)
      // no link, no check
      expect(net.posts).toEqual([])
      const disclosure = root(page).getByRole('button', { name: /I have the codes from the email/ })
      await expect(disclosure).toHaveAttribute('aria-expanded', 'false')
      await expect(root(page).locator("input[name='code'], input[name='random']")).toHaveCount(0)
      await disclosure.click()
      await expect(disclosure).toHaveAttribute('aria-expanded', 'true')
      await expect(root(page).locator("input[name='code']")).toBeVisible()
      await expect(root(page).locator("input[name='random']")).toBeVisible()
      // the codes of the email take the page to its form
      await root(page).locator("input[name='code']").fill(CODE)
      await root(page).locator("input[name='random']").fill(RANDOM)
      await root(page).getByRole('button', { name: 'Submit codes' }).click()
      await expect(page).toHaveURL(new RegExp(`/password/reset\\?code=${CODE}&random=${RANDOM}$`))
      await stateOf(page, 'new-password')
      await expect(passwordField(page)).toBeVisible()
      if (design === 'link_check') expect(net.posts).toEqual([{ path: '/users/reset/check', body: { code: CODE, random: RANDOM } }])
      else expect(net.posts).toEqual([])
      expectGuarded(app, net)
    })

    test('a link with only half of its codes asks only for the other half', async ({ app, page }) => {
      const net = await open({ app, page }, `/password/reset?code=${CODE}`, { design })
      await stateOf(page, 'manual-codes')
      await root(page).getByRole('button', { name: /I have the codes from the email/ }).click()
      await expect(root(page).locator("input[name='random']")).toBeVisible()
      await expect(root(page).locator("input[name='code']")).toHaveCount(0)
      await root(page).getByRole('button', { name: 'Submit codes' }).click()
      await expect(root(page)).toContainText('The field random is required')
      expect(net.posts).toEqual([])
      expectGuarded(app, net)
    })

    test('the old address /reset_password?code=&random= still reaches the page, with its parameters', async ({ app, page }) => {
      const net = await open({ app, page }, `/reset_password?random=${RANDOM}&utm_source=email&code=${CODE}`, { design })
      await expect(page).toHaveURL(/\/password\/reset\?/)
      const url = new URL(page.url())
      expect(url.pathname).toBe('/password/reset')
      expect(Object.fromEntries(url.searchParams)).toEqual({ random: RANDOM, utm_source: 'email', code: CODE })
      await stateOf(page, 'new-password')
      await expect(passwordField(page)).toBeVisible()
      await typeNew(page)
      await submitButton(page).click()
      await stateOf(page, 'done')
      expect(net.posts.filter((post) => post.path === '/users/reset').map((post) => post.body)).toEqual([expect.objectContaining({ code: CODE, random: RANDOM, password: PASSWORD })])
      expectGuarded(app, net)
    })

    test('the old address without parameters reaches the page, which asks for the link', async ({ app, page }) => {
      const net = await open({ app, page }, '/reset_password', { design })
      await expect(page).toHaveURL(/\/password\/reset$/)
      await stateOf(page, 'manual-codes')
      expectGuarded(app, net)
    })
  })
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 4. After saving: the way to sign in
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
test.describe('link_check · "Sign in" after the password is saved', () => {
  const hrefOf = async (page) => {
    const href = await signInControl(page).getAttribute('href')
    expect(href, 'the control is a link').not.toBeNull()
    const url = new URL(href, 'http://page.invalid')
    return { path: url.pathname, query: Object.fromEntries(url.searchParams), href }
  }

  test('it links to /acceso with the email of the link and the home to come back to', async ({ app, page }) => {
    const net = await open({ app, page }, LINK)
    await stateOf(page, 'new-password', 'valid')
    await typeNew(page)
    await submitButton(page).click()
    await stateOf(page, 'done')
    await expect(signInControl(page)).toHaveAttribute('role', 'link')
    await expect(signInControl(page)).toHaveText('Sign in')
    const { path, query, href } = await hrefOf(page)
    expect({ path, query }).toEqual({ path: '/acceso', query: { correo: EMAIL, volver: '/' } })
    expect(href.startsWith('/acceso?correo=')).toBe(true)
    // saving the password gives no session: nothing was stored for a customer
    expect(await page.evaluate(() => Object.keys(window.localStorage).filter((key) => /^(token|user|user-customer)$/.test(key)))).toEqual([])
    await expect(dialogs(page)).toHaveCount(0)
    expectGuarded(app, net)
  })

  test('with no email in the check it links to /acceso with only where to come back to', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { check: '404', reset: 'ok' })
    await stateOf(page, 'new-password', 'unknown')
    await typeNew(page)
    await submitButton(page).click()
    await stateOf(page, 'done')
    const { path, query } = await hrefOf(page)
    expect({ path, query }).toEqual({ path: '/acceso', query: { volver: '/' } })
    expectGuarded(app, net)
  })

  // `location.state.from` is the router's location object; an address that leaves the site, or the verification page, is not one to come back to
  const FROM = [
    [{ pathname: '/store/docs-kitchen', search: '?menu=1', hash: '' }, '/store/docs-kitchen?menu=1'],
    ['/checkout', '/checkout'],
    [{ pathname: '//evil.example', search: '', hash: '' }, '/'],
    ['//evil.example/phish', '/'],
    ['https://evil.example', '/'],
    [{ pathname: '/verify', search: '?x=1', hash: '' }, '/']
  ]
  for (const [from, expected] of FROM) {
    const label = typeof from === 'string' ? from : `${from.pathname}${from.search}`
    test(`where the customer came from (${label}) is ${expected === '/' ? 'not a page to come back to: the home is' : 'the page to come back to'}`, async ({ app, page }) => {
      const net = await open({ app, page }, LINK)
      await stateOf(page, 'new-password', 'valid')
      // the router keeps where the customer came from in the entry of the history; a reload keeps that entry
      await page.evaluate((value) => window.history.replaceState({ key: 'docs1', state: { from: value } }, ''), from)
      await app.reload()
      await stateOf(page, 'new-password', 'valid')
      await typeNew(page)
      await submitButton(page).click()
      await stateOf(page, 'done')
      const { path, query } = await hrefOf(page)
      expect({ path, query }).toEqual({ path: '/acceso', query: { correo: EMAIL, volver: expected } })
      expectGuarded(app, net)
    })
  }
})

test.describe('classic · "Sign in" after the password is saved opens the sign-in once, when it is pressed', () => {
  test('one window, only on the press', async ({ app, page }) => {
    const net = await open({ app, page }, LINK, { design: 'classic' })
    await stateOf(page, 'new-password')
    await typeNew(page)
    await submitButton(page).click()
    await stateOf(page, 'done')
    await expect(dialogs(page)).toHaveCount(0)
    await signInControl(page).click()
    await expect(dialogs(page)).toHaveCount(1)
    expectGuarded(app, net)
  })
})

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 5. EACH DESIGN IN EACH THEME, RIGHT TO LEFT AND WITH LONGER TEXT
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// The page does not scroll sideways, nothing is wider than its box, every control is at least 44 px on a phone (24 for a mouse),
// and the colors the theme paints are readable (axe's color contrast, inside the page).
for (const themeId of THEME_IDS) {
  for (const design of DESIGNS) {
    test(`layout · ${design} · ${themeId}: the form with its rule, the eye and the success fit, and every control can be touched`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, LINK, { design, themeId, hero: design === 'classic' })
      await stateOf(page, 'new-password')
      await expectPage(page, `${design} ${themeId} empty`)
      await shot(page, `reset-${design}-${themeId}-empty-${testInfo.project.name}`)
      await typeNew(page, 'Abcdefgh1234')
      await root(page).getByRole('button', { name: 'Show password' }).click()
      await expectPage(page, `${design} ${themeId} typed`)
      await submitButton(page).click()
      await stateOf(page, 'done')
      await expectPage(page, `${design} ${themeId} saved`)
      await shot(page, `reset-${design}-${themeId}-saved-${testInfo.project.name}`)
      expectGuarded(app, net)
    })

    test(`layout · ${design} · ${themeId}: the expired link and the request of another one fit`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, LINK, { design, themeId, hero: design === 'classic', check: 'expired', reset: 'link' })
      if (design === 'classic') {
        await stateOf(page, 'new-password')
        await typeNew(page)
        await submitButton(page).click()
        await stateOf(page, 'link-expired')
      } else {
        await stateOf(page, 'link-failed', 'expired')
      }
      await expectPage(page, `${design} ${themeId} expired`)
      await newLink(page).locator("input[name='email']").fill('ana@example.com')
      await newLink(page).locator("[data-doc-control='password-reset-new-link']").click()
      await expect(newLink(page).getByRole('status')).toBeVisible()
      await expectPage(page, `${design} ${themeId} new link sent`)
      await shot(page, `reset-${design}-${themeId}-expired-${testInfo.project.name}`)
      expectGuarded(app, net)
    })

    test(`layout · ${design} · ${themeId}: the page that asks for the link, with the codes open`, async ({ app, page }) => {
      const net = await open({ app, page }, '/password/reset', { design, themeId, hero: design === 'classic' })
      await stateOf(page, 'manual-codes')
      await expectPage(page, `${design} ${themeId} no link`)
      await root(page).getByRole('button', { name: /I have the codes from the email/ }).click()
      await expect(root(page).locator("input[name='code']")).toBeVisible()
      await expectPage(page, `${design} ${themeId} codes`)
      expectGuarded(app, net)
    })
  }
}

// right to left (Arabic: the page's direction and what is on each side) and text 40 % longer, each in its own theme
const VARIANTS = [
  { name: 'right to left', themeId: 'grill', rtl: true, longer: false },
  { name: 'text 40 % longer', themeId: 'cafe', rtl: false, longer: true },
  { name: 'right to left and text 40 % longer', themeId: 'defaults', rtl: true, longer: true }
]
for (const variant of VARIANTS) {
  for (const design of DESIGNS) {
    test(`layout · ${design} · ${variant.name}`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, LINK, { design, themeId: variant.themeId, hero: design === 'classic', rtl: variant.rtl })
      await stateOf(page, 'new-password')
      if (variant.rtl) {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        expect(await root(page).evaluate((el) => getComputedStyle(el).direction)).toBe('rtl')
        // the eye is at the end of the field: the left side in right to left
        const eye = root(page).getByRole('button', { name: 'Show password' })
        const [eyeBox, fieldBox] = [await eye.boundingBox(), await passwordField(page).boundingBox()]
        expect(eyeBox.x + eyeBox.width / 2, 'the eye is at the end of the field (the left side)').toBeLessThan(fieldBox.x + fieldBox.width / 2)
        // in the classic page the hero comes first: at the starting side (the right) from 992 px
        if (design === 'classic' && page.viewportSize().width >= 992) await before(page.getByText(HERO_TEXT), passwordField(page), true, 'hero at the starting side')
      }
      await typeNew(page, 'Abcdefgh1234')
      if (variant.longer) expect(await page.evaluate(lengthenText, ROOT)).toBeGreaterThan(3)
      await shot(page, `reset-${design}-${variant.name.replaceAll(' ', '-')}-form-${testInfo.project.name}`)
      await expectPage(page, `${design} ${variant.name} form`)
      // each failure to type is said in its own box too
      await passwordField(page).fill('short')
      await confirmField(page).fill('different')
      await submitButton(page).click()
      await expect(root(page)).toContainText(/at least 8 characters|8/)
      if (variant.longer) await page.evaluate(lengthenText, ROOT)
      await expectPage(page, `${design} ${variant.name} errors`)
      expectGuarded(app, net)
    })

    test(`layout · ${design} · ${variant.name} · the expired link`, async ({ app, page }, testInfo) => {
      const net = await open({ app, page }, LINK, { design, themeId: variant.themeId, hero: design === 'classic', rtl: variant.rtl, check: 'expired', reset: 'link' })
      if (design === 'classic') {
        await stateOf(page, 'new-password')
        await typeNew(page)
        await submitButton(page).click()
        await stateOf(page, 'link-expired')
      } else {
        await stateOf(page, 'link-failed', 'expired')
      }
      if (variant.rtl) await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
      if (variant.longer) expect(await page.evaluate(lengthenText, ROOT)).toBeGreaterThan(3)
      await shot(page, `reset-${design}-${variant.name.replaceAll(' ', '-')}-expired-${testInfo.project.name}`)
      await expectPage(page, `${design} ${variant.name} expired`)
      expectGuarded(app, net)
    })
  }
}

// the sign-in link of the saved page, with a long email and in right to left, keeps the email readable left to right
test('link_check · the verified email is shown left to right inside a right to left page', async ({ app, page }) => {
  const net = await open({ app, page }, LINK, { rtl: true, checkEmail: 'a.very.long.address.for.the.docs.only@example.com' })
  await stateOf(page, 'new-password', 'valid')
  const email = root(page).locator('bdi')
  await expect(email).toHaveText('a.very.long.address.for.the.docs.only@example.com')
  await expect(email).toHaveAttribute('dir', 'ltr')
  await expectFits(page, 'long email rtl', ROOT)
  expectGuarded(app, net)
})
