import { expect, test } from '../lib/fixtures.js'
import { APP_ORIGIN } from '../docs/lib/server.cjs'
import { auditLayout } from '../lib/layout-audit.js'

// implementation notes (Billetera y Promociones): the wallet (/wallets) in its two designs, `single_page` (the default) and
// `classic`, and the promotions (/promotions) in `coupon` (the default) and `classic`, forced in development by
// `?wallets_template=` and `?promotions_template=`, over the docs fixtures `wallets` and `promotions` (the whole API is the
// fixture; nothing is written), in three themes (`defaults` light, `grill` dark, `cafe` a strong brand), at the widths of
// playwright.web.config.js, with the text 40 % bigger and with the page mirrored (right to left).
// What it asserts is what a green functional test does not: that the page fits. No text sticks out of its button or card,
// no two neighbors cross, no text is cut with no «…», no icon is off its label's line, the page does not scroll sideways
// (the audit of e2e/lib/layout-audit.js).

const THEMES = ['defaults', 'grill', 'cafe']
// each page: its fixture, the state to wait for, and its designs
const PAGES = [
  { name: 'wallets', fixture: 'wallets', route: (design, wallet) => `/wallets?wallet=${wallet}&wallets_template=${design}`, designs: ['single_page', 'classic'], section: 'wallets', states: [['cash', 'cash'], ['points', 'credit_point']] },
  { name: 'promotions', fixture: 'promotions', route: (design) => `/promotions?promotions_template=${design}`, designs: ['coupon', 'classic'], section: 'promotions', states: [['offers', null], ['empty', null, 'empty'], ['error', null, 'error']] }
]
const VARIANTS = [['', false, false], ['text +40 %', true, false], ['mirrored', false, true]]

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

for (const spec of PAGES) {
  for (const themeId of THEMES) {
    for (const design of spec.designs) {
      for (const [stateName, wallet, scenario] of spec.states) {
        for (const [label, bigText, mirrored] of VARIANTS) {
          test(`/${spec.name} ${design} · ${themeId} · ${stateName}${label ? ` · ${label}` : ''}: it fits`, async ({ app, page }) => {
            await app.open(spec.fixture, spec.route(design, wallet), {
              authenticated: true,
              mutate: (loaded) => {
                loaded.firstLoad.theme = { version: 2, values: deepMerge(structuredClone(envelopes[themeId].values), loaded.firstLoad.theme?.values ?? {}) }
                if (scenario) {
                  const offers = loaded.routes.find((route) => route.method === 'GET' && /offers\/public/.test(route.pattern))
                  offers.response = loaded.scenarioResponses[scenario]
                }
              }
            })
            const root = page.locator(`[data-doc-section=${spec.section}]`)
            await expect(root).toBeVisible({ timeout: 30_000 })
            await app.settle()
            if (bigText) await page.addStyleTag({ content: 'html { font-size: 140% !important; }' })
            if (mirrored) await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'))
            await page.waitForTimeout(150)
            const defects = await auditLayout(page, { within: `[data-doc-section=${spec.section}]` })
            expect(defects.map((d) => `${d.kind}: ${d.where} "${d.text}" ${d.detail}`)).toEqual([])
          })
        }
      }
    }
  }
}
