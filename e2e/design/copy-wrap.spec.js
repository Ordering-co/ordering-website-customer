import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// implementation notes, B3: the destination help of the home hero takes two lines (English at 320, Bulgarian at 390) and a
// past order's number and date drop to their own line when they compete with the actions (French at 390): no
// ellipsis hides any of it. The real styled pieces, with the languages' own texts (i18n/translations.json).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/copy-wrap.fixture.jsx')
})

const open = async (browser, width, options) => {
  const ctx = await browser.newContext({ viewport: { width, height: 650 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate((opts) => window.mountCopy(opts), options)
  await page.waitForTimeout(100)
  return { page, ctx }
}

const HELP = {
  en: 'Enter where you want your order delivered.',
  bg: 'Въведете къде искате да бъде доставена поръчката ви.'
}
const ORDER = { number: 'Numéro de commande 1234567', date: '12/05/2026 19:45', review: 'Évaluer', reorder: 'Commander à nouveau' }

for (const themeId of ['defaults', 'grill', 'cafe']) {
  for (const [lang, width] of [['en', 320], ['bg', 390]]) {
    test(`${themeId}: the destination help in ${lang} at ${width}px shows whole, in at most two lines`, async ({ browser }) => {
      const { page, ctx } = await open(browser, width, { themeId, kind: 'hero', texts: { help: HELP[lang] } })
      const m = await page.evaluate(() => {
        const label = document.querySelector('[data-testid=label]')
        const field = document.querySelector('[data-testid=field]')
        const style = getComputedStyle(label)
        const line = parseFloat(style.lineHeight)
        return { overflowX: label.scrollWidth > label.clientWidth, textOverflow: style.textOverflow, whiteSpace: style.whiteSpace, lines: Math.round(label.getBoundingClientRect().height / line), insideField: label.getBoundingClientRect().bottom <= field.getBoundingClientRect().bottom + 0.5 && label.getBoundingClientRect().top >= field.getBoundingClientRect().top - 0.5, right: label.getBoundingClientRect().right <= field.getBoundingClientRect().right + 0.5 }
      })
      expect(m.overflowX).toBe(false)
      expect(m.textOverflow).toBe('clip')
      expect(m.whiteSpace).toBe('normal')
      expect(m.lines).toBeLessThanOrEqual(2)
      expect(m.insideField && m.right).toBe(true)
      await ctx.close()
    })
  }

  test(`${themeId}: the order's number and date drop to their own line beside the actions (French at 390)`, async ({ browser }) => {
    const { page, ctx } = await open(browser, 390, { themeId, kind: 'order', texts: ORDER })
    const m = await page.evaluate(() => {
      const box = (id) => document.querySelector(`[data-testid=${id}]`).getBoundingClientRect()
      const facts = document.querySelector('[data-testid=facts]')
      const style = getComputedStyle(facts)
      return { number: box('number'), date: box('date'), actions: box('actions'), clipped: facts.scrollWidth > facts.clientWidth, textOverflow: style.textOverflow, whiteSpace: style.whiteSpace }
    })
    expect(m.clipped).toBe(false)
    expect(m.textOverflow).toBe('clip')
    expect(m.whiteSpace).toBe('normal')
    // the date is under the number (its own line), and neither goes under the actions
    expect(m.date.top).toBeGreaterThanOrEqual(m.number.bottom - 1)
    for (const fact of [m.number, m.date]) expect(fact.right).toBeLessThanOrEqual(m.actions.left + 0.5)
    await ctx.close()
  })
}
