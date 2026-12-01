import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { disableMotion } from '../docs/lib/capture.js'

// implementation notes / the saved cards (/profile/cards) in their two designs, `list` (Clear list, the default) and
// `wallet`, chosen by `components.saved_cards.base.template` of the theme, at 390 and 1440 (the projects of
// playwright.web.config.js), in three themes (`defaults` light, `grill` dark, `cafe` strong brand: the design system's own
// test themes), in Spanish, Arabic (rtl) and with text 40 % bigger.
//
// Safety. The whole API of the page is a small simulated backend (`Sim`, below) that answers in front of the docs
// network guard: the store's payment methods, the cards and the removal of one. Every write is counted with its path; a
// write nobody answers is aborted and recorded, and every test ends by proving that none was left unanswered and that no
// host but the dev server and the fixture's was reached. The gateway's own form (an iframe of the Braintree plugin) is
// answered with an empty page. Cards are the public test cards of the gateways (Visa 4242, Mastercard 4444, Amex 0005,
// Discover 1117, Diners 0004, JCB 0505, UnionPay 0005): only brand and last 4, as the page itself shows them.
const API = 'https://api.docs.invalid'
const BRAINTREE = 'https://paypal-braintree.plugins.orderingplus.com'
const USER_ID = 9301
const PAYMETHOD = 61
const CARDS_PATH = `/users/${USER_ID}/paymethods/${PAYMETHOD}/paymethods`
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const DESIGNS = [
  { key: 'list', label: 'list' },
  { key: 'wallet', label: 'wallet' }
]
const THEMES = ['defaults', 'grill', 'cafe']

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
const dictionaryOf = (code) => Object.fromEntries(Object.entries(translations).filter(([, texts]) => texts[code]).map(([key, texts]) => [key, texts[code]]))
const LANGUAGES = {
  en: { id: 1, code: 'en', rtl: false, name: 'English', enabled: true, default: true },
  es: { id: 2, code: 'es', rtl: false, name: 'Español', enabled: true },
  ar: { id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }
}
// a text of the catalog in a language, with its `_KEY_` placeholders filled
const say = (key, code, values = {}) => Object.entries(values).reduce((out, [name, value]) => out.replace(`_${name}_`, value), translations[key][code])

// ── the cards ──────────────────────────────────────────────────────────────────────────────────────────────────────
const card = (id, brand, last4, extra = {}) => ({ id, external_id: `tok_synthetic_${id}`, type: 'card', type_data: { brand, last4, ...extra } })
const ahead = (months) => {
  const date = new Date(new Date().getFullYear(), new Date().getMonth() + months, 1)
  return { exp_month: date.getMonth() + 1, exp_year: date.getFullYear() }
}
// one of each look: default and far from expiring, expiring soon, expired, and one that only gives brand and last 4
const MAIN = [
  card(9501, 'visa', '4242', { ...ahead(30), default: true }),
  card(9502, 'mastercard', '4444', ahead(1)),
  card(9503, 'amex', '0005', { exp_month: 1, exp_year: 2024 }),
  card(9504, 'discover', '1117')
]
const BRAND_ONLY = [card(9511, 'visa', '4242'), card(9512, 'mastercard', '4444')]
const MANY = [
  card(9521, 'visa', '4242', { ...ahead(30), default: true }), card(9522, 'mastercard', '4444', ahead(1)), card(9523, 'amex', '0005', { exp_month: 3, exp_year: 2023 }),
  card(9524, 'discover', '1117'), card(9525, 'diners', '0004'), card(9526, 'jcb', '0505'), card(9527, 'unionpay', '0005'), card(9528, 'visa', '1881', ahead(40))
]
const NAMES = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', diners: 'Diners Club', jcb: 'JCB', unionpay: 'UnionPay' }
const spokenOf = (entry, code = 'en') => say('CARD_ENDING_IN', code, { BRAND: NAMES[entry.type_data.brand], LAST4: entry.type_data.last4 })

// The simulated backend of one test.
//   paymethods  'ok' | 'none' (the store has no gateway to save cards) | 'error' (the API's `error`) | 'notlist' | 'cut' (the connection dies)
//   cardsMode   'ok' | 'error' | 'cut'
//   deleteFails the gateway refuses a removal
class Sim {
  constructor (cards) {
    this.cards = structuredClone(cards)
    this.paymethods = 'ok'
    this.cardsMode = 'ok'
    this.deleteFails = false
    this.reads = { paymethods: 0, cards: 0 }
    this.writes = []
    this.unmocked = []
    this.foreign = []
    this.frames = []
  }

  reply (route, result, { status = 200, error = false } = {}) {
    return route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error: error || status >= 400, result }) })
  }

  get deletes () { return this.writes.filter(({ method }) => method === 'DELETE').map(({ path }) => path) }
}

// `options`
//   design     'list' | 'wallet' | undefined (no choice in the theme: the default)
//   theme      'defaults' | 'grill' | 'cafe'
//   cards      the gateway's cards
//   language   'en' | 'es' | 'ar'
//   sim        what differs in the simulated backend
const open = async ({ app, page }, { design, theme = 'defaults', cards = MAIN, language = 'en', sim: simExtra = {}, expectState = 'ready' } = {}) => {
  const sim = Object.assign(new Sim(cards), simExtra)
  // `app.open` installs the docs guard and then navigates; this spec needs its simulated backend in front of the guard
  // before the first request, so that navigation is held back here and made below, once the backend is installed.
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('saved-cards', '/profile/cards', {
      authenticated: true,
      clock: false,
      mutate: (fixture) => {
        const values = deepMerge(deepMerge(envelopes[theme].values, fixture.firstLoad.theme?.values ?? {}), design ? { components: { saved_cards: { base: { template: design } } } } : {})
        // a store that never chose a design has no key: the engine would write the schema's default
        if (!design) delete values.components?.saved_cards?.base?.template
        fixture.firstLoad.theme = { version: 2, values }
      }
    })
  } finally {
    page.goto = navigate
  }
  if (language !== 'en') {
    const { id, code, rtl } = LANGUAGES[language]
    await page.addInitScript((stored) => window.localStorage.setItem('language', JSON.stringify(stored)), { id, code, rtl })
  }
  const known = new Set([APP_ORIGIN, API, 'https://google-redirect.plugins.orderingplus.com'])
  await page.route('**/*', async (request) => {
    const entry = request.request()
    const url = new URL(entry.url())
    const method = entry.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    if (url.origin === BRAINTREE) {
      // the gateway's own form: an empty page, nothing is sent to it
      if (isWrite) { sim.foreign.push(`${method} ${url.host}${url.pathname}`); return request.abort('blockedbyclient') }
      sim.frames.push(`${url.origin}${url.pathname}`)
      return request.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stand-in</title>' })
    }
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
    if (method === 'GET' && path === '/paymethods') {
      sim.reads.paymethods += 1
      if (sim.paymethods === 'cut') return request.abort('failed')
      if (sim.paymethods === 'error') return sim.reply(request, ['Synthetic paymethods failure'], { status: 500 })
      if (sim.paymethods === 'notlist') return sim.reply(request, { unexpected: true })
      return sim.reply(request, sim.paymethods === 'none' ? [] : [{ id: PAYMETHOD, name: 'Synthetic vaulted cards', gateway: 'braintree', featured: ['get_cards'], enabled: true }])
    }
    if (method === 'GET' && path === CARDS_PATH) {
      sim.reads.cards += 1
      if (sim.cardsMode === 'cut') return request.abort('failed')
      if (sim.cardsMode === 'error') return sim.reply(request, ['Synthetic cards failure'], { status: 500 })
      return sim.reply(request, structuredClone(sim.cards))
    }
    const removal = path.match(new RegExp(`^${CARDS_PATH}/(\\d+)$`))
    if (method === 'DELETE' && removal) {
      sim.writes.push({ method, path })
      if (sim.deleteFails) return sim.reply(request, ['Synthetic gateway refusal'], { status: 422 })
      sim.cards = sim.cards.filter(({ id }) => id !== Number(removal[1]))
      return sim.reply(request, 'OK')
    }
    if (isWrite) {
      sim.unmocked.push(`${method} ${path}`)
      return request.abort('blockedbyclient')
    }
    if (/^\/languages$/.test(path)) return sim.reply(request, [LANGUAGES[language]])
    if (/^\/translations$/.test(path)) {
      const code = url.pathname.match(/^\/v400\/([a-z]{2})\//)[1]
      return sim.reply(request, code === 'en' ? {} : dictionaryOf(code))
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return request.fallback({ url: entry.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') })
  })
  await page.goto('/profile/cards', { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  await ready(page, { design, count: expectState === 'ready' ? cards.length : undefined, state: expectState })
  return sim
}

// ── helpers of the cases ───────────────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator('[data-doc-section=saved-cards]')
const items = (page) => root(page).locator('[data-doc-control=saved-card-item]')
const addButtons = (page) => root(page).locator('[data-doc-control=saved-card-add]')
const retryButton = (page) => root(page).locator('[data-doc-control=saved-cards-retry]')
const confirmation = (page) => page.locator('[data-doc-section=saved-card-delete-confirmation]')
const isPhone = (page) => page.viewportSize().width <= 430
const widthOf = (page) => page.viewportSize().width
// A phone's bottom bar covers the foot of the window: what a customer presses is first brought to the middle
const press = async (locator) => { await locator.evaluate((el) => el.scrollIntoView({ block: 'center' })); await locator.click() }

const ready = async (page, { design, count, state = 'ready' }) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-state', state, { timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design ?? 'list')
  if (count !== undefined && count > 0) await expect(items(page)).toHaveCount(count, { timeout: 30_000 })
}

// The end of every test: nothing the page wrote was left unanswered, nothing went to a host that is not the dev server or
// a fixture host, and the writes are the ones the test counts.
const finish = async (app, sim, writes = []) => {
  expect(sim.unmocked, 'writes that no simulation answered (they were aborted)').toEqual([])
  expect(sim.foreign, 'writes to a host that is not the dev server or a fixture').toEqual([])
  expect(app.requestLog.unknown.filter((entry) => /^(POST|PUT|PATCH|DELETE) /.test(entry)), 'writes of the docs guard').toEqual([])
  expect(sim.writes.map(({ method, path }) => `${method} ${path}`), 'the writes the page made').toEqual(writes)
}

const shot = (page, name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}-${widthOf(page)}.png`, fullPage: true })

// The page's own width: the app's header and its closed side menu are not the cards', and have their own test
const expectFits = async (page, where) => {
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

// What sticks out of the window or has its text cut, in the cards' page and in the layers it opens
const outOfPlace = (page) => page.evaluate(() => {
  const out = []
  // in rtl the app shell's closed side menu makes the document 5 px wider than the window (its own test below): that
  // slack is the shell's, not the cards', and everything is allowed to lean that far
  const slack = Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth)
  const origin = 0
  const width = document.documentElement.clientWidth + slack
  const scopes = [document.querySelector('[data-doc-section=saved-cards]'), ...document.querySelectorAll('[role=dialog]')].filter(Boolean)
  for (const scope of scopes) {
    const box = scope.getBoundingClientRect()
    if (box.left - origin < -1 - slack || box.right - origin > width + 1) out.push(`${scope.getAttribute('role') || 'page'} sticks out of the window (${Math.round(box.left - origin)}..${Math.round(box.right - origin)})`)
    for (const el of scope.querySelectorAll('*')) {
      if (el.closest('[aria-hidden=true]')) continue
      const r = el.getBoundingClientRect()
      const s = getComputedStyle(el)
      if (r.width <= 1 || r.height <= 1 || s.visibility === 'hidden') continue
      const name = `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
      if (r.right - origin > width + 1 || r.left - origin < -1 - slack) out.push(`${name} sticks out of the window (${Math.round(r.left - origin)}..${Math.round(r.right - origin)})`)
      if (['hidden', 'clip'].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim()) out.push(`${name} cuts its text (${el.scrollWidth} in ${el.clientWidth})`)
    }
  }
  return out
})

// Controls under 44x44 once their touch area (a ::before / ::after that extends them) is counted. The floor is for a
// coarse pointer (a phone: project w390); with a mouse nothing is measured.
const smallTargets = (page) => page.evaluate(() => {
  if (!window.matchMedia('(pointer: coarse)').matches) return []
  const out = []
  const scopes = [document.querySelector('[data-doc-section=saved-cards]'), ...document.querySelectorAll('[role=dialog]')].filter(Boolean)
  for (const scope of scopes) {
    for (const el of scope.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=switch]')) {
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
      if (w < 43.5 || h < 43.5) out.push(`${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50)}" ${Math.round(w)}x${Math.round(h)}`)
    }
  }
  return out
})

// A full card number never shows: no run of digits that long, and nothing of the gateway's own reference
const expectNoFullNumber = async (page, where) => {
  const text = await page.evaluate(() => [...document.querySelectorAll('[data-doc-section=saved-cards], [role=dialog]')]
    .map((el) => `${el.innerText} ${[...el.querySelectorAll('[aria-label]')].map((node) => node.getAttribute('aria-label')).join(' ')}`).join(' '))
  expect(text, `${where}: a full card number`).not.toMatch(/(?:\d[ -]?){9,}/)
  expect(text, `${where}: the gateway's reference`).not.toMatch(/tok_synthetic/)
  expect(await page.content(), `${where}: the gateway's reference in the page`).not.toMatch(/tok_synthetic/)
}

const colorOf = (page, expression) => page.evaluate((value) => {
  const probe = document.createElement('div')
  probe.style.color = value
  document.body.append(probe)
  const color = getComputedStyle(probe).color
  probe.remove()
  return color
}, expression)

const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

// What every state of the page owes: it fits, nothing is out of place, a phone's touch floor, no card number
const holds = async (page, where) => {
  // the touch floor below is only measured with a coarse pointer: a phone has one, so it must be on
  if (isPhone(page)) expect(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches), `${where}: the phone project has a coarse pointer`).toBe(true)
  await expectFits(page, where)
  expect(await outOfPlace(page), `${where}: what is out of place`).toEqual([])
  expect(await smallTargets(page), `${where}: controls under 44x44`).toEqual([])
  await expectNoFullNumber(page, where)
}

// Opens the card at `index` the way the design does: the list has it in its row; the wallet selects its face (a phone
// opens its sheet)
const chooseCard = async (page, design, index) => {
  if (design === 'wallet') await press(items(page).nth(index))
}
const removeButton = (page, entry, code = 'en') => page.getByRole('button', { name: say('CARD_REMOVE_NAMED', code, { CARD: spokenOf(entry, code) }), exact: true })

// ── 1. the matrix: designs × themes ────────────────────────────────────────────────────────────────────────────────
const CELLS = [
  ...DESIGNS.flatMap(({ key }) => THEMES.map((theme) => ({ design: key, theme }))),
  { design: undefined, theme: 'defaults' }
]
for (const { design, theme } of CELLS) {
  test(`${design ?? 'no choice (the default)'} · ${theme}: four cards, the theme's colors, it fits, touch floor`, async ({ app, page }) => {
    const sim = await open({ app, page }, { design, theme })
    const at = `[${design ?? 'default'} ${theme} @ ${widthOf(page)}px]`
    await expect(root(page).getByRole('heading', { level: 1, name: 'My cards' })).toBeVisible()
    await expect(root(page).locator('[data-doc-section=saved-cards-trust]')).toBeVisible()
    await expect(root(page).locator(`[data-doc-template=${design ?? 'list'}]`)).toBeVisible()

    await test.step('what each design draws', async () => {
      if ((design ?? 'list') === 'list') {
        await expect(root(page).getByText('Visa •••• 4242')).toBeVisible()
        await expect(root(page).locator('[data-doc-control=saved-card-default]')).toHaveCount(1)
        await expect(root(page).locator('[data-doc-control=saved-card-soon]')).toHaveCount(1)
        await expect(root(page).locator('[data-doc-control=saved-card-expired]')).toHaveCount(1)
        // a card's Remove says what it is, in words and for a screen reader
        await expect(root(page).locator('[data-doc-control=saved-card-delete]')).toHaveCount(4)
        await expect(root(page).locator('[data-doc-control=saved-card-delete]').first()).toContainText('Remove')
        await expect(removeButton(page, MAIN[0])).toBeVisible()
        await expect(items(page).nth(3)).toContainText('Discover •••• 1117')
        // a long name breaks before the dots, never between them and the digits (seen at 390: "Mastercard ••••" / "4444")
        expect(await items(page).nth(1).locator('.name').evaluate((el) => el.textContent), 'the dots and the digits are one word').toContain('••••\u00A04444')
        await expect(items(page).nth(3)).not.toContainText('Expires')
      } else {
        await expect(items(page).first()).toContainText('•••• 4242')
        await expect(root(page).locator('[data-doc-section=saved-cards-expired]')).toContainText('American Express •••• 0005 has expired.')
        await expect(addButtons(page)).toHaveCount(1)
        if (isPhone(page)) await expect(root(page).locator('[data-doc-section=saved-card-details]')).toHaveCount(0)
        else await expect(root(page).locator('[data-doc-section=saved-card-details]')).toBeVisible()
      }
    })

    await test.step('the theme paints it', async () => {
      const primary = await colorOf(page, 'var(--ot-color-primary)')
      if (theme !== 'defaults') expect(primary, `${at} the theme's primary`).toBe(await colorOf(page, envelopes[theme].values.tokens.color.primary))
      const add = addButtons(page).first()
      const paint = await add.evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color, border: getComputedStyle(el).borderTopColor }))
      if ((design ?? 'list') === 'list') expect(paint.background, `${at} the add button wears the theme's primary`).toBe(primary)
      else {
        // an outline button writes in the theme's primary, or in the text-safe shade the design system derives for it
        // on the default colors; either way its text and its border are one color, and it is not the page's text
        expect(paint.color, `${at} the wallet's blank card: text and border are one color`).toBe(paint.border)
        if (theme !== 'defaults') expect(paint.color, `${at} the wallet's blank card wears the theme's primary`).toBe(primary)
        expect(paint.color, `${at} the wallet's blank card is not in the text's color`).not.toBe(await colorOf(page, 'var(--ot-color-text)'))
      }
      const background = await colorOf(page, 'var(--ot-color-background)')
      expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), `${at} the page is on the theme's background`).toBe(background)
    })

    await holds(page, at)
    await shot(page, `${design ?? 'default'}-${theme}`)
    await finish(app, sim)
  })
}

// ── 2. zero, one and many cards ────────────────────────────────────────────────────────────────────────────────────
for (const { key: design } of DESIGNS) {
  test.describe(`${design}: how many cards`, () => {
    test('none: the empty state says so and has its way to add a card', async ({ app, page }) => {
      const sim = await open({ app, page }, { design, cards: [], expectState: 'empty' })
      await expect(root(page)).toContainText('You have no saved cards yet.')
      await expect(items(page)).toHaveCount(0)
      await expect(addButtons(page)).toHaveCount(1)
      await expect(addButtons(page).first()).toBeEnabled()
      await expect(addButtons(page).first()).toHaveText('Add card')
      await expect(root(page).locator('[data-doc-section=saved-cards-trust]')).toBeVisible()
      await holds(page, `${design} none`)
      await finish(app, sim)
    })

    test('one card', async ({ app, page }) => {
      const sim = await open({ app, page }, { design, cards: [MAIN[0]] })
      await expect(items(page)).toHaveCount(1)
      await expect(addButtons(page)).toHaveCount(1)
      await expect(items(page).first()).toContainText('4242')
      await holds(page, `${design} one`)
      await finish(app, sim)
    })

    test('eight cards: all of them, the page grows down and not sideways', async ({ app, page }) => {
      const sim = await open({ app, page }, { design, cards: MANY })
      await expect(items(page)).toHaveCount(8)
      for (const entry of MANY) await expect(root(page)).toContainText(entry.type_data.last4)
      await holds(page, `${design} eight`)
      if (design === 'wallet' && isPhone(page)) {
        // the faces are a grid of the phone's width: no row of them is wider than the window
        const rows = await items(page).evaluateAll((faces) => faces.map((face) => face.getBoundingClientRect().right))
        expect(Math.max(...rows)).toBeLessThanOrEqual(widthOf(page) + 1)
      }
      await shot(page, `${design}-many`)
      await finish(app, sim)
    })
  })
}

// ── 3. what the gateway gives ──────────────────────────────────────────────────────────────────────────────────────
test.describe('expired cards', () => {
  test('list: the row says Expired, in words and with its date', async ({ app, page }) => {
    const sim = await open({ app, page }, { design: 'list' })
    const row = items(page).nth(2)
    await expect(row).toHaveAttribute('data-doc-status', 'expired')
    await expect(row).toContainText('American Express •••• 0005')
    await expect(row.locator('[data-doc-control=saved-card-expired]')).toHaveText('Expired')
    await expect(row).toContainText('Expires 01/24')
    await expect(root(page).locator('[data-doc-section=saved-cards-expired]')).toHaveCount(0)
    await finish(app, sim)
  })

  test('wallet: a notice on top says which card expired and leads to it', async ({ app, page }) => {
    const sim = await open({ app, page }, { design: 'wallet' })
    const notice = root(page).locator('[data-doc-section=saved-cards-expired]')
    await expect(notice).toContainText('American Express •••• 0005 has expired.')
    await press(notice.getByRole('button', { name: 'See card' }))
    // beside the wallet on a desktop, in a sheet (a layer outside the page) on a phone
    const details = page.locator('[data-doc-section=saved-card-details]')
    await expect(details).toBeVisible()
    await expect(details.locator('h3')).toContainText('American Express •••• 0005')
    await expect(details.locator('[data-doc-control=saved-card-expired]')).toHaveText('Expired')
    await expect(items(page).nth(2)).toHaveAttribute('aria-pressed', 'true')
    await finish(app, sim)
  })
})

test.describe('a gateway that only gives brand and last 4 (Braintree)', () => {
  for (const { key: design } of DESIGNS) {
    test(`${design}: no expiry, no badges, no "default" guessed`, async ({ app, page }) => {
      const sim = await open({ app, page }, { design, cards: BRAND_ONLY })
      await expect(items(page)).toHaveCount(2)
      await expect(root(page)).toContainText('4242')
      await expect(root(page)).not.toContainText(/Expires|Expired|Default/)
      for (const badge of ['default', 'soon', 'expired']) await expect(root(page).locator(`[data-doc-control=saved-card-${badge}]`)).toHaveCount(0)
      await expect(root(page).locator('[data-doc-section=saved-cards-expired]')).toHaveCount(0)
      if (design === 'wallet' && !isPhone(page)) await expect(root(page).locator('[data-doc-section=saved-card-details] dt')).toHaveText(['Brand', 'Ending in'])
      await holds(page, `${design} brand only`)
      await finish(app, sim)
    })
  }
})

// ── 4. loading, error and no gateway ───────────────────────────────────────────────────────────────────────────────
for (const { key: design } of DESIGNS) {
  test.describe(`${design}: error and no gateway`, () => {
    for (const mode of ['error', 'notlist', 'cut']) {
      test(`/paymethods fails (${mode}): the error says so with Retry, and Retry with the route fixed shows the cards`, async ({ app, page }) => {
        const sim = await open({ app, page }, { design, sim: { paymethods: mode }, expectState: 'error' })
        await expect(root(page)).toContainText('We could not load your cards.')
        await expect(retryButton(page)).toBeVisible()
        await expect(retryButton(page)).toHaveText('Retry')
        await expect(addButtons(page)).toHaveCount(0)
        await expect(items(page)).toHaveCount(0)
        await holds(page, `${design} error ${mode}`)
        if (mode === 'error') await shot(page, `${design}-error`)
        const before = sim.reads.paymethods
        sim.paymethods = 'ok'
        await press(retryButton(page))
        await ready(page, { design, count: MAIN.length })
        expect(sim.reads.paymethods, 'Retry asks the payment methods again').toBe(before + 1)
        await expect(retryButton(page)).toHaveCount(0)
        await finish(app, sim)
      })
    }

    test('the cards fail to load (the gateway is there): the error says so, and Retry asks the cards again', async ({ app, page }) => {
      const sim = await open({ app, page }, { design, sim: { cardsMode: 'error' }, expectState: 'error' })
      await expect(root(page)).toContainText('We could not load your cards.')
      await expect(retryButton(page)).toBeVisible()
      await holds(page, `${design} cards error`)
      sim.cardsMode = 'ok'
      await press(retryButton(page))
      await ready(page, { design, count: MAIN.length })
      expect(sim.reads.cards).toBe(2)
      await finish(app, sim)
    })

    test('no gateway to save cards: "not available", and nothing to retry or to add', async ({ app, page }) => {
      const sim = await open({ app, page }, { design, sim: { paymethods: 'none' }, expectState: 'unavailable' })
      await expect(root(page)).toContainText('This store does not save cards. You will enter your card each time you pay.')
      await expect(retryButton(page)).toHaveCount(0)
      await expect(addButtons(page)).toHaveCount(0)
      await expect(items(page)).toHaveCount(0)
      expect(sim.reads.cards, 'no cards are asked of a store with no gateway').toBe(0)
      await holds(page, `${design} unavailable`)
      await finish(app, sim)
    })
  })
}

// ── 5. removing a card ─────────────────────────────────────────────────────────────────────────────────────────────
for (const { key: design } of DESIGNS) {
  test.describe(`${design}: removing a card`, () => {
    test('the button names the card, the confirmation names it too, the removal is a DELETE and the row goes', async ({ app, page }) => {
      const sim = await open({ app, page }, { design })
      const target = MAIN[1]
      const spoken = spokenOf(target)
      await chooseCard(page, design, 1)
      const remove = removeButton(page, target)
      await expect(remove).toBeVisible()
      await expect(remove).toHaveAttribute('aria-label', `Remove ${spoken}`)
      await press(remove)
      await expect(confirmation(page)).toBeVisible()
      await expect(confirmation(page)).toContainText(`Remove ${spoken}?`)
      await expect(confirmation(page)).toContainText('This cannot be undone')
      expect(sim.writes, 'asking is not removing').toEqual([])
      await holds(page, `${design} confirmation`)
      if (design === 'list' || !isPhone(page)) await shot(page, `${design}-confirm`)
      await confirmation(page).getByRole('button', { name: 'Remove card', exact: true }).click()
      await expect.poll(() => sim.deletes).toEqual([`${CARDS_PATH}/${target.id}`])
      await expect(items(page)).toHaveCount(MAIN.length - 1)
      await expect(root(page)).not.toContainText('4444')
      await expect(root(page)).toContainText('4242')
      await expect(page.getByText('Card removed', { exact: true })).toBeAttached()
      await expect(confirmation(page)).toHaveCount(0)
      await expect(addButtons(page).first()).toBeFocused()
      await expectNoFullNumber(page, `${design} removed`)
      await finish(app, sim, [`DELETE ${CARDS_PATH}/${target.id}`])
    })

    test('a removal the gateway refuses says so in the same place and Retry removes it', async ({ app, page }) => {
      const sim = await open({ app, page }, { design })
      const target = MAIN[0]
      await chooseCard(page, design, 0)
      await press(removeButton(page, target))
      sim.deleteFails = true
      await confirmation(page).getByRole('button', { name: 'Remove card', exact: true }).click()
      await expect(confirmation(page)).toContainText('We could not remove the card. Try again.')
      await expect(confirmation(page)).toContainText('Synthetic gateway refusal')
      await expect(items(page)).toHaveCount(MAIN.length)
      await expect(root(page)).toContainText('4242')
      await holds(page, `${design} removal failed`)
      sim.deleteFails = false
      await confirmation(page).getByRole('button', { name: 'Retry', exact: true }).click()
      await expect(items(page)).toHaveCount(MAIN.length - 1)
      await expect(root(page)).not.toContainText('4242')
      await finish(app, sim, [`DELETE ${CARDS_PATH}/${target.id}`, `DELETE ${CARDS_PATH}/${target.id}`])
    })

    test('Escape closes the question, nothing is removed, and the focus goes back to what asked', async ({ app, page }) => {
      const sim = await open({ app, page }, { design })
      const target = MAIN[0]
      await chooseCard(page, design, 0)
      await press(removeButton(page, target))
      await expect(confirmation(page)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(confirmation(page)).toHaveCount(0)
      await expect(items(page)).toHaveCount(MAIN.length)
      await expect(removeButton(page, target)).toBeFocused()
      if (design === 'wallet' && isPhone(page)) {
        // the sheet is a layer of its own: a second Escape closes it and the focus goes back to the card's face
        await page.keyboard.press('Escape')
        await expect(root(page).locator('[data-doc-section=saved-card-details]')).toHaveCount(0)
        await expect(items(page).first()).toBeFocused()
      }
      await finish(app, sim)
    })
  })
}

// ── 6. adding a card ───────────────────────────────────────────────────────────────────────────────────────────────
for (const { key: design } of DESIGNS) {
  test(`${design}: Add card opens the gateway's form in a layer as before, and sends nothing`, async ({ app, page }) => {
    const sim = await open({ app, page }, { design })
    await press(addButtons(page).first())
    const dialog = page.getByRole('dialog', { name: 'Add card' })
    await expect(dialog).toBeVisible()
    const frame = dialog.locator('iframe[title="Card form"]')
    await expect(frame).toHaveCount(1)
    const src = await frame.getAttribute('src')
    expect(src, 'the gateway plugin\'s card form for this customer').toMatch(new RegExp(`^${BRAINTREE.replace(/\./g, '\\.')}/docsmarket/views/card_form/user/${USER_ID}/business/-1\\?`))
    await expect.poll(() => sim.frames).toEqual([`${BRAINTREE}/docsmarket/views/card_form/user/${USER_ID}/business/-1`])
    expect(await dialog.boundingBox().then((box) => box.x + box.width), 'the layer is inside the window').toBeLessThanOrEqual(widthOf(page) + 0.5)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await finish(app, sim)
  })
}

// ── 7. Spanish, Arabic (rtl) and text 40 % bigger ──────────────────────────────────────────────────────────────────
const SITUATIONS = [
  { id: 'es', label: 'Spanish', language: 'es', theme: 'cafe', big: false },
  { id: 'ar', label: 'Arabic (rtl)', language: 'ar', theme: 'grill', big: false },
  { id: 'big', label: 'text 40 % bigger', language: 'en', theme: 'defaults', big: true },
  { id: 'big-ar', label: 'Arabic (rtl) and text 40 % bigger', language: 'ar', theme: 'cafe', big: true },
  { id: 'big-es', label: 'Spanish and text 40 % bigger', language: 'es', theme: 'grill', big: true }
]
for (const { key: design } of DESIGNS) {
  for (const situation of SITUATIONS) {
    test(`${design} · ${situation.label} · ${situation.theme}: the page, the card, its removal, nothing out of place`, async ({ app, page }) => {
      const { language } = situation
      const sim = await open({ app, page }, { design, theme: situation.theme, language, cards: MAIN })
      if (situation.big) await bigText(page)
      const at = `[${design} ${situation.id} ${situation.theme} @ ${widthOf(page)}px]`
      await expect(page.locator('html')).toHaveAttribute('lang', language)
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
      await expect(root(page).getByRole('heading', { level: 1 })).toHaveText(translations.MY_CARDS[language])
      if (language !== 'en') await expect(root(page)).not.toContainText(/\bMy cards\b|\bAdd card\b|\bRemove\b/)
      await expect(addButtons(page).first()).toHaveText(translations.ADD_CARD[language])
      if (language === 'ar' && design === 'list') {
        // the brand is at the start of the row, which is the right: it must come before the name from the right
        const row = items(page).first()
        const mark = await row.locator('svg').first().boundingBox()
        const name = await row.locator('.name').boundingBox()
        expect(mark.x, `${at} the brand's drawing is at the right of the card's name`).toBeGreaterThan(name.x)
      }
      await holds(page, at)
      if (language === 'ar' && design === 'wallet') {
        // the number is one run: "•••• 4242" keeps its digits together whatever the direction
        await expect(items(page).first().locator('bdi')).toContainText('4242')
      }

      // the card's removal in the language: its button, its question, and the layer fits
      await chooseCard(page, design, 0)
      const remove = removeButton(page, MAIN[0], language)
      await expect(remove).toBeVisible()
      await press(remove)
      await expect(confirmation(page)).toContainText(say('CARD_REMOVE_TITLE', language, { CARD: spokenOf(MAIN[0], language) }))
      await expect(confirmation(page).getByRole('button', { name: translations.CARD_REMOVE_CONFIRM[language], exact: true })).toBeVisible()
      await holds(page, `${at} removal`)
      await page.keyboard.press('Escape')
      await expect(confirmation(page)).toHaveCount(0)
      // last: a full-page screenshot resets the phone emulation (the coarse pointer), so nothing is measured after it
      await shot(page, `${design}-${situation.id}`)
      await finish(app, sim)
    })
  }
}

test.describe('error in another language', () => {
  test('Spanish: the error and its Retry are in Spanish and fit', async ({ app, page }) => {
    const sim = await open({ app, page }, { design: 'list', language: 'es', theme: 'cafe', sim: { paymethods: 'error' }, expectState: 'error' })
    await expect(root(page)).toContainText(translations.SAVED_CARDS_LOAD_FAILED.es)
    await expect(retryButton(page)).toHaveText(translations.RETRY.es)
    await holds(page, 'error es')
    await finish(app, sim)
  })
})

test('Arabic (rtl): the page itself does not scroll sideways', async ({ app, page }) => {
  test.skip(!isPhone(page), 'the closed side menu only sticks out on a phone')
  const sim = await open({ app, page }, { design: 'list', language: 'ar' })
  const { scroll, client } = await page.evaluate(() => ({ scroll: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }))
  expect(scroll, `the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
  await finish(app, sim)
})
