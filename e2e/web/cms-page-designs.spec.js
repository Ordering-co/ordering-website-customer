import { readFileSync } from 'node:fs'
import { expect, test } from '../lib/fixtures.js'
import { disableMotion } from '../docs/lib/capture.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'

// implementation notes (Contenido): a page of the CMS (/pages/:slug) in its two designs, B `document` (the default: breadcrumb, index
// of sections, minutes to read, a way out) and A `reading` (a clean column), forced by the theme
// (`components.cms_page.base.template`), at 390 and 1440 (the projects of playwright.web.config.js), in three themes (`defaults`
// light, `grill` dark, `cafe` a strong brand), in Arabic and with the text 40 % bigger.
//
// Safety. Nothing here writes for real. The whole CMS API is a small simulated backend answered in front of the docs network
// guard: the pages and the footer are fixtures of this file (SYNTHETIC text; no real customer or store data); every write is
// counted and aborted (the page makes none: the specs expect zero); any host that is not the dev server or a fixture host is
// aborted. The fixture of e2e/lib/fixtures.js fails a test on console errors, page errors and raw text.
const API = 'https://api.docs.invalid'
// Set E2E_SHOTS_DIR to keep a capture of each check there (nothing is written otherwise)
const SHOTS = process.env.E2E_SHOTS_DIR
const THEMES = ['defaults', 'grill', 'cafe']
const KNOWN_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.onesignal.com', 'www.google-analytics.com', 'purecatamphetamine.github.io', 'google-redirect.plugins.orderingplus.com', new URL(APP_ORIGIN).host])

// ── the themes (as in favorites-designs.spec.js) ───────────────────────────────────────────────────────────────────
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
const hexToRgb = (hex) => (/^#[0-9a-f]{6}$/i.test(hex) ? `rgb(${[1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(', ')})` : null)

// ── the pages (SYNTHETIC text; the shapes are the ones of a real owner's page: a <style> for body and .container, inline
// colors, a line-clamp, wide tables, an image and a frame) ──────────────────────────────────────────────────────────
const SECTION_TITLES = ['Introduction', 'Agreement to terms', 'Service provision', 'User responsibilities', 'Payment terms', 'Intellectual property', 'Termination', 'Disclaimers', 'Limitation of liability', 'Indemnification', 'Governing law', 'Changes to these terms', 'Contact']
const FILLER = 'Synthetic paragraph for a browser test: it is not a real policy and it says nothing. It only has enough words to wrap over several lines in a narrow column. '
const WIDE_TABLE = `<table><thead><tr>${Array.from({ length: 18 }, (_, i) => `<th>H${i + 1}</th>`).join('')}</tr></thead><tbody><tr>${Array.from({ length: 18 }, (_, i) => `<td>${1000000 + i}</td>`).join('')}</tr></tbody></table>`
const termsBody = () => `<style>
  body { box-shadow: 0 0 40px 10px rgb(255, 0, 255); max-width: 300px; background: rgb(255, 0, 255) !important; }
  .container { max-width: 280px; background: rgb(255, 0, 255); box-shadow: 0 0 20px rgb(255, 0, 255); padding: 40px; }
  h3 { color: rgb(255, 0, 0); }
</style>
<div class="container">
<h3>Terms and Conditions</h3>
${SECTION_TITLES.map((title, index) => `<h4>${index + 1}. ${title}</h4>
<p>${FILLER.repeat(2)}<strong>Bold on purpose.</strong> <a href="https://example.com/terms-${index}">A link</a>.</p>
${index === 4 ? `<p>Wide table (18 columns):</p>${WIDE_TABLE}` : ''}
${index === 5 ? `<p><img src="${API}/assets/wide.svg" alt="Synthetic wide picture"></p>` : ''}
${index === 6 ? `<p><iframe src="${API}/assets/embed.html" title="Synthetic frame" width="2000" height="900"></iframe></p>` : ''}`).join('\n')}
</div>`

const ANSWER = 'This is a long synthetic answer so that it needs many lines in any column: the store ships orders in a few days, it keeps the receipt, it answers on weekdays, and it never cuts an answer short with an ellipsis. '
const faqBody = () => `<div style="font-family: 'Comic Sans MS'; font-size: 10px; color: rgb(0, 0, 255); background: rgb(255, 255, 0)">
<h1>Owner's own first heading</h1>
${[1, 2, 3, 4, 5, 6].map((n) => `<h4 style="color: rgb(255, 0, 0); font-size: 11px">Question ${n}?</h4>
<button type="button">Edit</button>
<p style="color: rgb(0, 0, 255); font-size: 9px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; height: 30px">${ANSWER.repeat(3)}</p>`).join('\n')}
</div>`

const shortBody = () => '<p>Synthetic short page: one paragraph and nothing else.</p>'

// the page with every attack the sanitizer has to stop; its two headings are under the three an index needs
const unsafeBody = () => `<h4>Heading one</h4>
<script>window.__xss = 1</script>
<img src="${API}/assets/missing.png" alt="broken on purpose" onerror="window.__xss = 2">
<p><a href="javascript:window.__xss = 3">javascript link</a> <a href="https://example.com/a" title="<table onmouseover=window.__xss=4>" onclick="window.__xss = 5">link with a title that looks like a table</a></p>
<table onmouseover="window.__xss = 6"><tr><td onclick="window.__xss = 7">real table</td></tr></table>
<svg onload="window.__xss = 8"><circle r="4"/></svg>
<iframe src="javascript:window.parent.__xss = 9" title="bad frame"></iframe>
<h4>Heading two</h4>
<p>Last <b onmouseover="window.__xss = 10">bold</b> text.</p>`

const PAGES = {
  terms: { slug: 'terms', name: 'Terms and conditions', updated_at: '2024-05-20 21:35:49', seo_title: null, seo_description: null, body: termsBody() },
  faq: { slug: 'faq', name: 'Frequently asked questions', updated_at: '2025-01-09 10:00:00', seo_title: 'Synthetic FAQ for tests', seo_description: 'Synthetic description of the FAQ page.', body: faqBody() },
  // no date, a description without a title (the tab says the name)
  short: { slug: 'short', name: 'Delivery notes', updated_at: null, seo_title: null, seo_description: 'Synthetic description of the short page.', body: shortBody() },
  unsafe: { slug: 'unsafe', name: 'Unsafe page', updated_at: '2025-02-01 08:00:00', seo_title: null, seo_description: null, body: unsafeBody() }
}
// what each page must show
const EXPECT = {
  terms: { h1: 'Terms and conditions', date: 'Updated on May 20, 2024', tab: 'Terms and conditions', description: null, index: true },
  faq: { h1: 'Frequently asked questions', date: 'Updated on January 9, 2025', tab: 'Synthetic FAQ for tests', description: 'Synthetic description of the FAQ page.', index: true },
  short: { h1: 'Delivery notes', date: null, tab: 'Delivery notes', description: 'Synthetic description of the short page.', index: false },
  missing: { h1: 'This page does not exist' }
}
// the links of the site's footer: the other pages a page offers
const FOOTER = { id: 1, slug: 'footer', name: 'Footer', enabled: true, body: '<p><a href="/pages/terms">Terms</a> <a href="/pages/faq">FAQ</a> <a href="/pages/short">Delivery notes</a> <a href="/help">Help</a> <a href="https://example.com/pages/elsewhere">Elsewhere</a></p>' }
const OTHER_NAMES = { terms: ['FAQ', 'Delivery notes'], faq: ['Terms', 'Delivery notes'], short: ['Terms', 'FAQ'], missing: ['Terms', 'FAQ', 'Delivery notes'] }

const WIDE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="300" viewBox="0 0 1600 300"><rect width="1600" height="300" fill="#8aa"/><text x="40" y="160" font-size="60">Synthetic wide picture</text></svg>'
const EMBED = '<!doctype html><title>Synthetic frame</title><body style="margin:0;background:#cde;font:20px sans-serif">Synthetic frame</body>'

// A simulated CMS: `writes` every write the page tried (all aborted), `aborted` every host that is not a fixture, `reads` the pages asked.
class Cms {
  constructor () {
    this.writes = []
    this.aborted = []
    this.reads = []
  }
}

const reply = (route, result, status = 200, error = false) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ error, result }) })

// Opens `route` over the docs `help-content-pages` fixture (a public page, no session).
//   themeId  'defaults' | 'grill' | 'cafe'
//   template 'reading' | 'document' | undefined (the store never chose: the default)
//   rtl      Arabic
const open = async ({ app, page }, route, { themeId = 'defaults', template, rtl = false } = {}) => {
  const net = new Cms()
  const navigate = page.goto.bind(page)
  page.goto = async () => null
  try {
    await app.open('help-content-pages', route, {
      authenticated: false,
      clock: false,
      mutate: (loaded) => {
        const values = structuredClone(envelopes[themeId].values)
        values.components ||= {}
        values.components.cms_page = { base: { ...(values.components.cms_page?.base ?? {}) } }
        // a store that never chose a design has no key: the page takes the default
        if (template) values.components.cms_page.base.template = template
        else delete values.components.cms_page.base.template
        // the site's name: the tab says `<site> - <title>` only for a site that has one (the fixture's theme has none)
        const merged = deepMerge(deepMerge(values, loaded.firstLoad.theme?.values ?? {}), { site: { name: 'Docs Market' } })
        if (template) merged.components.cms_page.base.template = template
        loaded.firstLoad.theme = { version: 2, values: merged }
        net.theme = merged
      }
    })
  } finally {
    page.goto = navigate
  }
  if (rtl) await page.addInitScript(() => window.localStorage.setItem('language', JSON.stringify({ id: 999, code: 'ar', rtl: true })))

  await page.route('**/*', async (pageRoute) => {
    const request = pageRoute.request()
    const url = new URL(request.url())
    const method = request.method()
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(method)
    if (url.origin !== API) {
      // a blob: URL is the page's own memory (WebKit lists it as a request), never a host
      if (url.protocol !== 'blob:' && !KNOWN_HOSTS.has(url.host)) {
        net.aborted.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      if (isWrite && url.origin !== APP_ORIGIN) {
        net.writes.push(`${method} ${url.host}${url.pathname}`)
        return pageRoute.abort('blockedbyclient')
      }
      return pageRoute.fallback()
    }
    if (isWrite) {
      net.writes.push(`${method} ${url.pathname}`)
      return pageRoute.abort('blockedbyclient')
    }
    if (url.pathname === '/assets/wide.svg') return pageRoute.fulfill({ status: 200, contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: WIDE_SVG })
    if (url.pathname === '/assets/embed.html') return pageRoute.fulfill({ status: 200, contentType: 'text/html', body: EMBED })
    if (url.pathname.startsWith('/assets/')) return pageRoute.fulfill({ status: 404, body: '' })
    const path = url.pathname.replace(/^\/v400\/[a-z]{2}\/docsmarket/, '')
    if (rtl && /\/languages$/.test(path)) return reply(pageRoute, [{ id: 999, code: 'ar', rtl: true, name: 'العربية', enabled: true }])
    if (rtl && /\/translations$/.test(path)) return reply(pageRoute, arabicDictionary())
    if (path === '/pages') {
      net.reads.push('/pages')
      return reply(pageRoute, [FOOTER, ...Object.values(PAGES).map(({ slug, name }, index) => ({ id: 10 + index, slug, name, enabled: true, body: '' }))])
    }
    const one = path.match(/^\/pages\/([^/]+)$/)
    if (one) {
      net.reads.push(`/pages/${one[1]}`)
      if (one[1] === 'footer') return reply(pageRoute, FOOTER)
      const found = PAGES[one[1]]
      if (found) return reply(pageRoute, { id: 20, enabled: true, ...found })
      return reply(pageRoute, ['Page not found'], 404, true)
    }
    // the fixture's reads carry `/en/`; another language asks with its own
    return pageRoute.fallback(rtl ? { url: request.url().replace(/\/v400\/[a-z]{2}\//, '/v400/en/') } : undefined)
  })
  await page.goto(route, { waitUntil: 'domcontentloaded' })
  await disableMotion(page)
  return net
}

// ── what the tests read and drive ──────────────────────────────────────────────────────────────────────────────────
const root = (page) => page.locator("[data-doc-section='content-page']")
const prose = (page) => page.locator("[data-doc-section='content-page-body']")
const endOf = (page) => page.locator("[data-doc-section='content-page-end']")
// the document's index is folded under the title below 900 px (DocumentCms WIDE) and fixed beside the text from there
const isPhone = (page) => page.viewportSize().width < 900
const widthOf = (page) => page.viewportSize().width
const DESIGN = { reading: 'reading', document: 'document' }

// The page is drawn: its design, and either its text or its missing state
const ready = async (page, design, { missing = false } = {}) => {
  await expect(root(page)).toBeVisible({ timeout: 30_000 })
  await expect(root(page)).toHaveAttribute('data-doc-template', design)
  if (missing) await expect(page.locator("[data-doc-state='error']")).toBeVisible({ timeout: 30_000 })
  else await expect(prose(page)).toBeVisible({ timeout: 30_000 })
  await expect(page.locator("[data-doc-state='loading']")).toHaveCount(0)
}

const expectNoWrites = (net) => {
  expect(net.writes, 'a write the page tried (every one is aborted)').toEqual([])
  expect(net.aborted, 'a request to a host that is not the dev server or a fixture').toEqual([])
}

const shot = (page, route, themeId) => SHOTS && page.screenshot({ path: `${SHOTS}/cms-${route}-${widthOf(page)}-${themeId}.png`, fullPage: true })

// the page's own overflow; the app header is another zone (as in the other designs specs)
const expectNoHorizontalScroll = async (page, where) => {
  const { scroll, client } = await page.evaluate(() => {
    const header = document.querySelector('[data-app-header]')
    if (header) header.style.display = 'none'
    const scroll = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
    if (header) header.style.display = ''
    return { scroll, client: document.documentElement.clientWidth }
  })
  expect(scroll, `${where}: the page scrolls horizontally (${scroll}px in a ${client}px window)`).toBeLessThanOrEqual(client)
}

// anything of the page's text that sticks out of the viewport sideways (a table and its box excepted: they scroll inside)
const spillingBlocks = (page) => page.evaluate(() => {
  const out = []
  const width = document.documentElement.clientWidth
  for (const el of document.querySelectorAll("[data-doc-section='content-page'] *")) {
    if (el.closest('.cms-table')) continue
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    if (r.right > width + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()} ${Math.round(r.left)}..${Math.round(r.right)} of ${width}`)
  }
  return out.slice(0, 8)
})

const bigText = (page) => page.evaluate(() => document.documentElement.style.setProperty('font-size', '140%', 'important'))

// ── what each design shows ──────────────────────────────────────────────────────────────────────────────────────────
const expectCommon = async (page, net, route, design) => {
  const want = EXPECT[route]
  // a single h1: the page's title; the owner's own h1 is a smaller heading
  // (the app's own hidden "No internet connection" h1 is not on screen)
  await expect(page.locator('h1:visible')).toHaveCount(1)
  await expect(page.locator('h1:visible')).toHaveText(want.h1)
  // the date of the API's updated_at, none when the page has none
  if (want.date) await expect(root(page)).toContainText(want.date)
  else await expect(root(page)).not.toContainText('Updated on')
  // the tab and the description
  await expect.poll(() => page.title()).toContain(want.tab)
  if (want.description) await expect(page.locator('meta[name=description]')).toHaveAttribute('content', want.description)
  // the page's HTML is the owner's structure with none of its styling or leftovers
  await expect(prose(page).locator('style, script, link, button, [style], [class]:not(.cms-table)')).toHaveCount(0)
  await expectNoHorizontalScroll(page, `${route} ${design}`)
  expect(await spillingBlocks(page), `${route} ${design}: blocks that stick out of the window`).toEqual([])
  expectNoWrites(net)
}

// the owner's <style> of the terms (body, .container, h3) and the inline colors of the FAQ do not reach the page
const expectOwnerStylesIgnored = async (page, net, route, themeId) => {
  const seen = await page.evaluate(() => {
    const body = getComputedStyle(document.body)
    const box = document.querySelector("[data-doc-section='content-page']")
    return {
      bodyShadow: body.boxShadow,
      bodyMax: body.maxWidth,
      bodyBackground: body.backgroundColor,
      sheetsWithOwnerRule: [...document.querySelectorAll('style')].filter((el) => /255,\s*0,\s*255/.test(el.textContent)).length,
      proseColor: getComputedStyle(document.querySelector("[data-doc-section='content-page-body']")).color,
      boxWidth: box.getBoundingClientRect().width,
      viewport: document.documentElement.clientWidth
    }
  })
  expect(seen.bodyShadow, 'the owner’s body shadow').toBe('none')
  expect(seen.bodyMax, 'the owner’s body max-width').toBe('none')
  expect(seen.bodyBackground, 'the owner’s body background').not.toBe('rgb(255, 0, 255)')
  expect(seen.sheetsWithOwnerRule, 'a <style> of the owner in the document').toBe(0)
  // the page keeps its own width (the owner's 280/300px do not narrow it)
  expect(seen.boxWidth, 'the page is as wide as the site gives it').toBeGreaterThan(Math.min(seen.viewport, 360) - 2)
  const expected = hexToRgb(net.theme.tokens?.color?.text)
  if (expected) expect(seen.proseColor, `${themeId}: the text wears the theme's text color`).toBe(expected)
  // headings: the owner's red h3/h4 is the theme's text color too
  const headingColors = await prose(page).locator('h2, h3, h4, h5').evaluateAll((els) => els.map((el) => getComputedStyle(el).color))
  for (const color of headingColors) expect(color, 'a heading wears the owner’s red').not.toBe('rgb(255, 0, 0)')
}

// the FAQ: answers are whole (no line-clamp, no fixed height, not the owner's blue/small letter)
const expectFaqWhole = async (page, net) => {
  const paragraphs = prose(page).locator('p')
  expect(await paragraphs.count()).toBe(6)
  const seen = await paragraphs.evaluateAll((els) => els.map((el) => {
    const style = getComputedStyle(el)
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4
    return { clamp: style.webkitLineClamp, display: style.display, overflow: style.overflow, lines: Math.round(el.getBoundingClientRect().height / lineHeight), cut: el.scrollHeight - el.clientHeight, color: style.color, size: parseFloat(style.fontSize), full: el.textContent.length }
  }))
  for (const answer of seen) {
    expect(answer.clamp, 'line-clamp of the owner').toBe('none')
    expect(answer.display, 'a box of the owner').not.toBe('-webkit-box')
    expect(answer.lines, 'an answer cut to two lines').toBeGreaterThan(3)
    expect(answer.cut, 'an answer with text hidden').toBeLessThanOrEqual(1)
    expect(answer.color, 'the owner’s blue').not.toBe('rgb(0, 0, 255)')
    expect(answer.size, 'the owner’s 9px').toBeGreaterThan(12)
  }
  expect(new Set(seen.map(({ color }) => color)).size, 'every answer reads in one color').toBe(1)
  expectNoWrites(net)
}

const expectReadingDesign = async (page) => {
  // A is the page and nothing around it: no breadcrumb, minutes, index nor way out
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toHaveCount(0)
  await expect(root(page)).not.toContainText(/min read/)
  await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /On this page/ })).toHaveCount(0)
  await expect(endOf(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Top' })).toHaveCount(0)
}

const expectDocumentDesign = async (page, route) => {
  const want = EXPECT[route]
  // the breadcrumb: Home > Pages > the page
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' })
  await expect(crumbs).toBeVisible()
  await expect(crumbs.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
  await expect(crumbs.getByRole('link', { name: 'Pages' })).toHaveAttribute('href', '/pages')
  await expect(crumbs.locator('[aria-current=page]')).toHaveText(want.h1)
  // the minutes to read
  await expect(root(page)).toContainText(/\d+ min read/)
  // the way out: help and the other pages of the footer (not the page itself, not a link out of the site)
  const end = endOf(page)
  await expect(end.getByRole('heading', { level: 2, name: 'Still have a question?' })).toBeVisible()
  await expect(end.getByRole('link', { name: 'Go to help' })).toHaveAttribute('href', '/help')
  const others = end.getByRole('navigation').getByRole('link')
  await expect(others).toHaveText(OTHER_NAMES[route])
  for (const [index, name] of OTHER_NAMES[route].entries()) {
    await expect(others.nth(index)).toHaveAttribute('href', new RegExp(`^/pages/${{ Terms: 'terms', FAQ: 'faq', 'Delivery notes': 'short' }[name]}$`))
  }
  // the index: from three sections; fixed beside the text on a wide screen, folded under the title on a phone
  const side = page.getByRole('navigation', { name: 'On this page' })
  const fold = page.getByRole('button', { name: /^On this page · \d+ sections$/ })
  if (!want.index) {
    await expect(side).toHaveCount(0)
    await expect(fold).toHaveCount(0)
    return
  }
  if (isPhone(page)) {
    await expect(fold).toBeVisible()
    await expect(fold).toHaveAttribute('aria-expanded', 'false')
    await expect(side).toBeHidden()
  } else {
    await expect(side).toBeVisible()
    await expect(fold).toHaveCount(0)
    expect(await side.getByRole('link').count()).toBeGreaterThanOrEqual(3)
    // beside the text, not over it
    const index = await side.boundingBox()
    const text = await prose(page).boundingBox()
    expect(index.x + index.width, 'the index overlaps the text').toBeLessThanOrEqual(text.x + 1)
  }
}

// ── 1. each route × theme × design ──────────────────────────────────────────────────────────────────────────────────
// (both designs in every theme for the two long pages; the short page and the missing one: B everywhere, A in the café)
const MATRIX = [
  ...['terms', 'faq'].flatMap((route) => THEMES.flatMap((themeId) => ['document', 'reading'].map((design) => ({ route, themeId, design })))),
  ...['short', 'missing'].flatMap((route) => THEMES.map((themeId) => ({ route, themeId, design: 'document' }))),
  { route: 'short', themeId: 'cafe', design: 'reading' },
  { route: 'missing', themeId: 'cafe', design: 'reading' }
]
// the captures: at most one for each route and width; each in a theme and a design the others do not take
const CAPTURE = { terms: ['grill', 'document'], faq: ['cafe', 'reading'], short: ['defaults', 'document'], missing: ['cafe', 'document'] }

test.describe('routes × themes × designs', () => {
  for (const { route, themeId, design } of MATRIX) {
    test(`/pages/${route} ${design} · ${themeId}`, async ({ app, page }) => {
      const net = await open({ app, page }, `/pages/${route}`, { themeId, template: design })
      if (route === 'missing') {
        await ready(page, design, { missing: true })
        await expect(page.locator('h1:visible')).toHaveCount(1)
        await expect(page.locator('h1:visible')).toHaveText(EXPECT.missing.h1)
        await expect(page.getByText('It may have moved or is no longer published.')).toBeVisible()
        // the way out: the list of pages and the home
        await expect(page.getByRole('button', { name: 'See all pages' })).toBeVisible()
        if (design === 'reading') {
          await expect(page.locator("[data-doc-state='error']").getByRole('button', { name: 'Go to home' })).toBeVisible()
        } else {
          await expect(page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/')
          // the pages the footer links to
          const maybe = page.getByText('You may be looking for:')
          await expect(maybe).toBeVisible()
          const list = page.locator("[data-doc-state='error'] ul").last().getByRole('link')
          await expect(list).toHaveText(OTHER_NAMES.missing)
        }
        await expectNoHorizontalScroll(page, `missing ${design}`)
        expect(await spillingBlocks(page), 'blocks that stick out of the window').toEqual([])
        expectNoWrites(net)
      } else {
        await ready(page, design)
        await expectCommon(page, net, route, design)
        if (design === 'reading') await expectReadingDesign(page)
        else await expectDocumentDesign(page, route)
        if (route === 'terms') await expectOwnerStylesIgnored(page, net, route, themeId)
        if (route === 'faq') await expectFaqWhole(page, net)
      }
      if (CAPTURE[route][0] === themeId && CAPTURE[route][1] === design) await shot(page, route, themeId)
    })
  }

  test('/pages/terms without a design in the theme is the document (B)', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/terms')
    expect(net.theme.components.cms_page.base.template).toBeUndefined()
    await ready(page, DESIGN.document)
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible()
    expectNoWrites(net)
  })

  test('/pages/terms with a design that does not exist is the document (B)', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/terms', { template: 'carousel' })
    await ready(page, DESIGN.document)
    expectNoWrites(net)
  })
})

// ── 2. the content: tables, pictures, frames ────────────────────────────────────────────────────────────────────────
test.describe('what the page holds', () => {
  for (const design of ['document', 'reading']) {
    test(`/pages/terms ${design}: a wide table scrolls in its box, the picture and the frame fit, bold and links stay`, async ({ app, page }) => {
      const net = await open({ app, page }, '/pages/terms', { template: design })
      await ready(page, design)
      const table = prose(page).locator('.cms-table')
      await expect(table).toHaveCount(1)
      await expect(table).toHaveAttribute('tabindex', '0')
      await expect(table).toHaveAttribute('role', 'region')
      await table.scrollIntoViewIfNeeded()
      const box = await table.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth, overflowX: getComputedStyle(el).overflowX }))
      expect(box.overflowX).toBe('auto')
      expect(box.scroll, 'the table is wider than its box (it scrolls there)').toBeGreaterThan(box.client)
      // a number in a cell is whole (not cut into digits to squeeze the table): one line high
      const cell = await table.locator('tbody td').first().evaluate((el) => ({ height: el.getBoundingClientRect().height, line: parseFloat(getComputedStyle(el).lineHeight) || parseFloat(getComputedStyle(el).fontSize) * 1.5 }))
      expect(cell.height, 'a number broken over lines').toBeLessThan(cell.line * 2.5)
      // the box scrolls by itself and the page does not
      await table.evaluate((el) => { el.scrollLeft = 120 })
      expect(await table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
      await expectNoHorizontalScroll(page, 'terms table scrolled')
      // the picture (1600 wide) and the frame (2000 wide) fit the text's column
      const column = await prose(page).boundingBox()
      const image = prose(page).locator('img')
      await image.scrollIntoViewIfNeeded()
      await expect.poll(() => image.evaluate((el) => el.complete && el.naturalWidth)).toBeGreaterThan(0)
      const imageBox = await image.boundingBox()
      expect(imageBox.width).toBeLessThanOrEqual(column.width + 1)
      const frame = prose(page).locator('iframe')
      await frame.scrollIntoViewIfNeeded()
      const frameBox = await frame.boundingBox()
      expect(frameBox.width).toBeLessThanOrEqual(column.width + 1)
      expect(frameBox.height, 'the frame keeps 16:9').toBeLessThan(frameBox.width)
      // structure kept: bold, links (the sanitizer sets nothing but safe attributes)
      expect(await prose(page).locator('strong').count()).toBe(13)
      expect(await prose(page).locator('a[href^="https://example.com/terms-"]').count()).toBe(13)
      await expectNoHorizontalScroll(page, 'terms content')
      expectNoWrites(net)
    })
  }
})

// ── 3. the index and the way up (B) ─────────────────────────────────────────────────────────────────────────────────
test.describe('the index of the document', () => {
  test('/pages/terms document: the index lists the 13 sections and follows the reading', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/terms', { template: 'document', themeId: 'cafe' })
    await ready(page, 'document')
    if (isPhone(page)) {
      const fold = page.getByRole('button', { name: 'On this page · 13 sections' })
      const panel = page.locator(`[id='${await fold.getAttribute('aria-controls')}']`)
      await expect(panel).toBeHidden()
      await fold.click()
      await expect(fold).toHaveAttribute('aria-expanded', 'true')
      await expect(panel).toBeVisible()
      await expect(panel.getByRole('link')).toHaveCount(13)
      // Esc closes it and gives the focus back to its button
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(fold).toHaveAttribute('aria-expanded', 'false')
      await expect(fold).toBeFocused()
      // a link goes to its section and folds the index
      await fold.click()
      await panel.getByRole('link', { name: '8. Disclaimers' }).click()
      await expect(panel).toBeHidden()
      const section = page.getByRole('heading', { name: '8. Disclaimers' })
      await expect(section).toBeInViewport()
      await expect(section).toBeFocused()
      // "Top": it appears after a screen of scroll, and takes the customer to the title
      await expect(page.getByRole('button', { name: 'Top' })).toBeVisible()
      await page.getByRole('button', { name: 'Top' }).click()
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5)
      await expect(page.locator('h1:visible')).toBeFocused()
      await expect(page.getByRole('button', { name: 'Top' })).toHaveCount(0)
    } else {
      const side = page.getByRole('navigation', { name: 'On this page' })
      await expect(side.getByRole('link')).toHaveCount(13)
      // (no section is marked until a title passes the top third of the screen)
      await expect(side.locator('[aria-current=location]')).toHaveCount(0)
      await side.getByRole('link', { name: '8. Disclaimers' }).click()
      await expect(page.getByRole('heading', { name: '8. Disclaimers' })).toBeInViewport()
      await expect(side.getByRole('link', { name: '8. Disclaimers' })).toHaveAttribute('aria-current', 'location')
      // it stays in view while the page goes down (it is fixed beside the text) and has no "Top"
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight * 0.6))
      await expect(side).toBeInViewport({ ratio: 0.5 })
      const sideBox = await side.boundingBox()
      expect(sideBox.y, 'the index follows the scroll').toBeLessThan(250)
      await expect(page.getByRole('button', { name: 'Top' })).toHaveCount(0)
    }
    expectNoWrites(net)
  })

  test('/pages/short document: under three sections there is no index', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/short', { template: 'document' })
    await ready(page, 'document')
    await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /On this page/ })).toHaveCount(0)
    // the way out is still there
    await expect(endOf(page)).toBeVisible()
    expectNoWrites(net)
  })

  test('/pages/unsafe document: two sections are still no index', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/unsafe', { template: 'document' })
    await ready(page, 'document')
    await expect(page.getByRole('navigation', { name: 'On this page' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: /On this page/ })).toHaveCount(0)
    expectNoWrites(net)
  })

  test('the way out of a missing page goes to the pages and to the other pages', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/missing', { template: 'document' })
    await ready(page, 'document', { missing: true })
    await page.locator("[data-doc-state='error'] ul").last().getByRole('link', { name: 'FAQ' }).click()
    await expect(page).toHaveURL(/\/pages\/faq$/)
    await ready(page, 'document')
    await expect(page.locator('h1:visible')).toHaveText(EXPECT.faq.h1)
    expectNoWrites(net)
  })

  test('the page does not exist (A): "Go to home" leaves the page', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/missing', { template: 'reading' })
    await ready(page, 'reading', { missing: true })
    await page.locator("[data-doc-state='error']").getByRole('button', { name: 'Go to home' }).click()
    await expect(page).not.toHaveURL(/\/pages\/missing/)
    expect(new URL(page.url()).pathname).not.toMatch(/^\/pages/)
    expectNoWrites(net)
  })

  test('the page does not exist (A): "See all pages" goes to /pages', async ({ app, page }) => {
    const net = await open({ app, page }, '/pages/missing', { template: 'reading' })
    await ready(page, 'reading', { missing: true })
    await page.getByRole('button', { name: 'See all pages' }).click()
    await expect(page).toHaveURL(/\/pages$/)
    expectNoWrites(net)
  })
})

// ── 4. a page that attacks ──────────────────────────────────────────────────────────────────────────────────────────
test.describe('sanitized page', () => {
  for (const design of ['document', 'reading']) {
    test(`/pages/unsafe ${design}: nothing runs and no event attribute is left`, async ({ app, page }) => {
      const net = await open({ app, page }, '/pages/unsafe', { template: design })
      await ready(page, design)
      // give a late handler (an image that fails, a frame that loads) the time to fire
      await expect(prose(page).locator('img')).toHaveCount(1)
      await page.waitForTimeout(800)
      // touch what the page offered: the link with a title that looks like a table, the table, the bold text
      await prose(page).getByRole('link', { name: 'link with a title that looks like a table' }).hover()
      await prose(page).locator('table').hover()
      await prose(page).locator('b').hover()
      await prose(page).locator('td').click()
      expect(await page.evaluate(() => window.__xss), 'something of the page ran').toBeUndefined()
      const left = await page.evaluate(() => {
        const withHandler = [...document.querySelectorAll('*')].filter((el) => [...el.attributes].some((attr) => /^on/i.test(attr.name))).map((el) => el.tagName)
        const body = document.querySelector("[data-doc-section='content-page-body']")
        return {
          withHandler,
          scripts: body.querySelectorAll('script, svg, style').length,
          javascriptLinks: [...document.querySelectorAll('[href], [src]')].filter((el) => /^\s*javascript:/i.test(el.getAttribute('href') || el.getAttribute('src'))).length,
          frames: body.querySelectorAll('iframe').length,
          title: body.querySelector('a[href="https://example.com/a"]')?.getAttribute('title'),
          tables: body.querySelectorAll('table').length,
          boxes: body.querySelectorAll('.cms-table').length,
          rel: body.querySelector('a[href="https://example.com/a"]')?.getAttribute('rel')
        }
      })
      expect(left.withHandler, 'elements with an on* attribute').toEqual([])
      expect(left.scripts).toBe(0)
      expect(left.javascriptLinks, 'a javascript: link or source').toBe(0)
      expect(left.frames, 'the javascript: frame').toBe(0)
      // the title that looked like a table is only text: one table, in one box
      expect(left.title).toBe('<table onmouseover=window.__xss=4>')
      expect(left.tables).toBe(1)
      expect(left.boxes).toBe(1)
      await expectNoHorizontalScroll(page, `unsafe ${design}`)
      expectNoWrites(net)
    })
  }
})

// ── 5. Arabic (right to left) and text 40 % bigger ──────────────────────────────────────────────────────────────────
test.describe('Arabic and bigger text', () => {
  for (const route of ['terms', 'faq', 'short', 'missing']) {
    for (const design of ['document', 'reading']) {
      test(`/pages/${route} ${design}: Arabic reads from the right, no overflow`, async ({ app, page }) => {
        const ar = arabicDictionary()
        const net = await open({ app, page }, `/pages/${route}`, { template: design, themeId: 'cafe', rtl: true })
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
        await ready(page, design, { missing: route === 'missing' })
        if (route === 'missing') await expect(page.locator('h1:visible')).toHaveText(ar.CMS_PAGE_NOT_FOUND_TITLE)
        else {
          await expect(page.locator('h1:visible')).toHaveText(EXPECT[route].h1)
          if (EXPECT[route].date) await expect(root(page)).toContainText(ar.CMS_PAGE_UPDATED.replace('_date_', '').trim())
        }
        if (design === 'document') {
          await expect(page.getByRole('navigation', { name: ar.CMS_PAGE_BREADCRUMB })).toBeVisible()
          // the index of a wide screen is on the right, before the text in reading order
          if (route === 'terms' && !isPhone(page)) {
            const side = await page.getByRole('navigation', { name: ar.CMS_PAGE_INDEX }).boundingBox()
            const text = await prose(page).boundingBox()
            expect(side.x, 'the index is on the right of the text').toBeGreaterThan(text.x + text.width - 1)
          }
        }
        await expectNoHorizontalScroll(page, `${route} ${design} rtl`)
        expect(await spillingBlocks(page), 'blocks that stick out of the window').toEqual([])
        expectNoWrites(net)
      })

      for (const rtl of route === 'terms' || route === 'missing' ? [false, true] : [false]) {
        test(`/pages/${route} ${design}: text 40 % bigger${rtl ? ' in Arabic' : ''}: nothing sticks out`, async ({ app, page }) => {
          const net = await open({ app, page }, `/pages/${route}`, { template: design, rtl })
          await ready(page, design, { missing: route === 'missing' })
          await bigText(page)
          await expectNoHorizontalScroll(page, `${route} ${design} text +40%${rtl ? ' rtl' : ''}`)
          expect(await spillingBlocks(page), 'blocks that stick out of the window').toEqual([])
          if (design === 'document' && route !== 'missing' && isPhone(page) && EXPECT[route].index) {
            // the button of the index wraps its text instead of cutting it
            const fold = page.getByRole('button', { name: /On this page|في هذه الصفحة/ })
            const clipped = await fold.evaluate((el) => el.scrollWidth > el.clientWidth + 1)
            expect(clipped, 'the index button cuts its text').toBe(false)
          }
          expectNoWrites(net)
        })
      }
    }
  }
})
