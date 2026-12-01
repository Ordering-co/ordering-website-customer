import { expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { bundleFixture } from './bundle.js'

export const STORES = ['defaults', 'grill', 'cafe']
export const WIDTHS = [390, 1440]
export const LAYOUTS = ['card', 'showcase', 'sheet', 'steps']
export const WINDOW = '[data-doc-section=product-customization-dialog]'
export const CLOSE = '[data-slot=dialog-close-button]'
export const ADD = '[data-doc-control=add-product-to-cart]'
export const STATUS = '[data-doc-section=product-missing-choices]'
export const CHIP = '[data-doc-control=product-navigation-tab]'
export const ROW = '[data-doc-control=product-suboption]'
const EMPTY_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'
export const translations = JSON.parse(readFileSync(new URL('../../i18n/translations.json', import.meta.url), 'utf8'))

export const buildProductModalFixture = async () => {
  const bundle = await bundleFixture('e2e/design/product-modal.fixture.jsx')

  return async (browser, themeId, { width = 1440, height = 900, rtl = false, locale, messageOverrides, reducedMotion = 'reduce', layout = 'sheet', missing = 'jump', state = 'choosing', ...context } = {}) => {
    const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion, ...context })
    // the network: the share script and a photo are answered here (empty), never fetched
    await ctx.route(/^https?:/, (route) => {
      const script = route.request().resourceType() === 'script'
      return route.fulfill({ status: 200, contentType: script ? 'text/javascript' : 'image/svg+xml', body: script ? '' : EMPTY_SVG })
    })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
    page.on('console', (message) => ['error', 'warning'].includes(message.type()) && errors.push(`console ${message.type()}: ${message.text()}`))
    await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
    await page.addScriptTag({ content: bundle.js })
    // what each scroll the page makes asks for (`behavior`), to tell a smooth scroll from an instant one
    await page.evaluate(() => {
      window.__scrolls = []
      const scrollTo = Element.prototype.scrollTo
      Element.prototype.scrollTo = function (...args) {
        window.__scrolls.push(args[0]?.behavior ?? 'auto')
        return scrollTo.apply(this, args)
      }
    })
    const messages = locale && { ADD_TO_CART: translations.ADD_TO_CART[locale], ...messageOverrides }
    await page.evaluate(([id, options]) => window.mountScene(id, options), [themeId, { rtl, locale, messages, layout, missing, state }])
    return { page, ctx, errors, width, layout }
  }
}

export const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}
export const openWindow = async (scene) => {
  await scene.page.locator('#opener').click()
  await scene.page.locator(WINDOW).waitFor()
  // (the window is open and its form drawn)
  await scene.page.locator(ADD + ', [data-doc-section=product-actions]').first().waitFor()
}

export const expectedVars = (page) => page.evaluate(() => window.expected())
const overflow = (page) => page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
export const noOverflow = async (page, what) => {
  const { scroll, client } = await overflow(page)
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
  const inner = await page.locator(WINDOW).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }))
  expect(inner.scroll, `${what}: the window has no sideways scroll (${inner.scroll} > ${inner.client})`).toBeLessThanOrEqual(inner.client)
}

// The groups: a group to open when the steps layout has it folded.
export const headerOf = (page, optionId) => page.locator(`#id_${optionId} h3 button`)
const isOpen = async (page, optionId) => (await headerOf(page, optionId).getAttribute('aria-expanded')) === 'true'
export const pick = async (scene, optionId, suboptionId) => {
  const { page, layout } = scene
  if (layout === 'steps' && !(await isOpen(page, optionId))) await headerOf(page, optionId).click()
  await page.locator(`[data-doc-suboption-id="${suboptionId}"]`).click()
}
