import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The layers and selection pieces of implementation notes (MenuSurface, Tooltip, PopoverArrow, the Select variants,
// DateField) in a real Chromium, against the app's own global CSS: what jsdom cannot say. No server: the
// fixture (pieces-overlay.fixture.jsx) is bundled in memory and put in the page with setContent. What a piece
// must paint is what `componentVars` answers for the theme the page really has (`window.expected`).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-overlay.fixture.jsx')
})

const STORES = ['defaults', 'grill']
const WIDTHS = [390, 1440]

const open = async (browser, themeId, { width = 1440, height = 900, rtl = false, wide = false, reducedMotion = 'reduce', ...context } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion, ...context })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountScene(id, options), [themeId, { rtl, wide }])
  return { page, ctx, errors, width }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}
const probe = (name) => `[data-probe="${name}"]`
const expectedVars = (page, component, selection) => page.evaluate(([c, s]) => window.expected(c, s), [component, selection])
const noOverflow = async (page, what) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
}
const BORDER = ['border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color']
const checksOf = (vars, spec) => spec.flatMap(([name, prop, variable, read]) => (vars[variable] === undefined ? [] : [{ name, prop, value: vars[variable], read }]))
const paints = async (page, selector, vars, spec, { meaningful = 2 } = {}) => {
  const result = await page.evaluate(([sel, checks]) => window.compare(sel, checks), [selector, checksOf(vars, spec)])
  expect(result.missing, `${selector} is on the page`).toBeUndefined()
  expect(result.mismatches, `${selector} paints what the theme says`).toEqual([])
  expect(result.meaningful, `${selector}: checks that differ from a bare element`).toBeGreaterThanOrEqual(meaningful)
}
const menuBox = [
  ['background', 'background-color', '--ui-menu-background'],
  ['border', 'border', '--ui-menu-border', BORDER],
  ['radius', 'border-top-left-radius', '--ui-menu-radius'],
  ['shadow', 'box-shadow', '--ui-menu-shadow']
]
const tooltipBox = [
  ['background', 'background-color', '--ui-tooltip-background'],
  ['color', 'color', '--ui-tooltip-color'],
  ['radius', 'border-top-left-radius', '--ui-tooltip-radius'],
  ['padding', 'padding-top', '--ui-tooltip-padding'],
  ['font-size', 'font-size', '--ui-tooltip-text-size']
]

for (const themeId of STORES) {
  for (const width of WIDTHS) {
    test.describe(`${themeId} at ${width}px`, () => {
      test('MenuSurface paints components.menu and scrolls when its height is capped', async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene
        await paints(page, probe('menu-surface'), await expectedVars(page, 'menu', { radius: 'md' }), menuBox, { meaningful: 2 })
        const metrics = await page.locator(probe('menu-surface')).evaluate((node) => ({ overflowY: getComputedStyle(node).overflowY, scrolls: node.scrollHeight > node.clientHeight }))
        expect(metrics).toEqual({ overflowY: 'auto', scrolls: true })
        await noOverflow(page, 'menu surface')
        await close(scene)
      })

      test('Tooltip opens with the keyboard focus, paints components.tooltip inside the window and closes with Escape', async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene
        await page.locator(probe('tooltip-trigger')).focus()
        const tip = page.locator(probe('tooltip'))
        await expect(tip).toBeVisible()
        await expect(tip).toHaveAttribute('role', 'tooltip')
        await paints(page, probe('tooltip'), await expectedVars(page, 'tooltip'), tooltipBox, { meaningful: 2 })
        const box = await tip.boundingBox()
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        await page.keyboard.press('Escape')
        await expect(tip).toBeHidden()
        await expect(page.locator(probe('tooltip-trigger'))).toBeFocused()
        await close(scene)
      })

      test('Select: the slot size changes the height, the side space stays the field\'s', async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene
        const lg = await expectedVars(page, 'select-input', { size: 'lg' })
        const md = await expectedVars(page, 'select-input', {})
        const spec = [['height', 'height', '--ui-input-height'], ['padding', 'padding-left', '--ui-input-padding-x']]
        await paints(page, probe('select-lg'), lg, spec, { meaningful: 1 })
        await paints(page, probe('select-md'), md, spec, { meaningful: 1 })
        expect(lg['--ui-input-height']).not.toBe(md['--ui-input-height'])
        await close(scene)
      })

      test('a rich list in a segmented bar: it opens from the segment, shows a check on the chosen one and stays in the window', async ({ browser }) => {
        const scene = await open(browser, themeId, { width, hasTouch: width < 576 })
        const { page } = scene
        const segment = page.locator(probe('bar-select'))
        const variant = await page.locator('[data-slot=radio-group]').first().getAttribute('data-variant')
        const tabs = await expectedVars(page, 'tabs', { variant, size: 'md' })
        await paints(page, probe('bar-select'), tabs, [['padding', 'padding-left', '--ui-tabs-padding-x'], ['font-size', 'font-size', '--ui-tabs-text-size']], { meaningful: 1 })
        await segment.press('ArrowDown')
        const list = page.locator('[data-slot=select-list]')
        await expect(list).toBeVisible()
        const options = list.getByRole('option')
        await expect(options).toHaveCount(3)
        await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
        await expect(options.nth(1).locator('[data-selected]')).toBeVisible()
        await expect(options.nth(0).locator('svg').last()).not.toBeVisible()
        const box = await list.boundingBox()
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        await paints(page, '[data-slot=select-content]', await expectedVars(page, 'menu', { radius: 'md' }), menuBox, { meaningful: 2 })
        await page.keyboard.press('Escape')
        await expect(segment).toBeFocused()
        await noOverflow(page, 'segmented bar')
        await close(scene)
      })

      // implementation notes M1 and M3: a bar in a capsule paints no box (its size and inset stay) and its arrows only move the focus
      for (const rtl of [false, true]) {
        test(`a capsule bar paints no box (its size and inset stay) and the arrows move the focus without choosing in ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
          const scene = await open(browser, themeId, { width, hasTouch: width < 576, rtl })
          const { page } = scene
          const read = (selector) => page.locator(selector).evaluate((el) => {
            const css = getComputedStyle(el)
            return { height: css.height, padding: css.paddingTop, shadow: css.boxShadow, bg: css.backgroundColor, borderWidth: css.borderTopWidth, borderColor: css.borderTopColor, bottomColor: css.borderBottomColor }
          })
          const boxed = await read('[data-slot=radio-group][aria-label="Order type bar"]')
          const capsule = await read(probe('cap-bar'))
          expect(capsule.bg).toBe('rgba(0, 0, 0, 0)')
          expect(capsule.shadow).toBe('none')
          expect(capsule.borderColor).toBe('rgba(0, 0, 0, 0)')
          expect(capsule.bottomColor).toBe('rgba(0, 0, 0, 0)')
          expect({ height: capsule.height, padding: capsule.padding, borderWidth: capsule.borderWidth }).toEqual({ height: boxed.height, padding: boxed.padding, borderWidth: boxed.borderWidth })
          const stops = [probe('cap-delivery'), probe('cap-dinein'), probe('cap-select')]
          const order = rtl ? [...stops].reverse() : stops
          await page.locator(order[0]).focus()
          for (const next of [order[1], order[2], order[0]]) {
            await page.keyboard.press('ArrowRight')
            await expect(page.locator(next)).toBeFocused()
          }
          await expect(page.locator(probe('cap-delivery'))).toHaveAttribute('aria-checked', 'true')
          await expect(page.locator(probe('cap-dinein'))).toHaveAttribute('aria-checked', 'false')
          await page.locator(probe('cap-dinein')).focus()
          await page.keyboard.press('Enter')
          await expect(page.locator(probe('cap-dinein'))).toHaveAttribute('aria-checked', 'true')
          await page.locator(probe('cap-delivery')).focus()
          await page.keyboard.press('Space')
          await expect(page.locator(probe('cap-delivery'))).toHaveAttribute('aria-checked', 'true')
          await close(scene)
        })
      }

      test('DateField is the theme\'s field, opens the calendar inside the window and a day pressed applies and closes it', async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene
        const field = page.locator(probe('date-field'))
        await paints(page, probe('date-field'), await expectedVars(page, 'select-input', {}), [['height', 'height', '--ui-input-height'], ['border', 'border', '--ui-input-border', BORDER], ['radius', 'border-top-left-radius', '--ui-input-radius']], { meaningful: 2 })
        await field.focus()
        await field.press('ArrowDown')
        const dialog = page.getByRole('dialog', { name: 'Birthdate' })
        await expect(dialog).toBeVisible()
        const box = await dialog.boundingBox()
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(width)
        await paints(page, '[data-slot=popover-content]', await expectedVars(page, 'menu', { radius: 'md' }), menuBox, { meaningful: 2 })
        await expect(dialog.locator('.rdrDay:focus')).toHaveCount(1)
        await dialog.locator('.rdrDay:not(.rdrDayPassive):not(.rdrDayDisabled)', { hasText: /^20$/ }).dispatchEvent('mousedown')
        await expect(dialog).toBeHidden()
        await expect(field).toContainText('Nov 20, 2026')
        await expect(field).toBeFocused()
        await noOverflow(page, 'date field')
        await close(scene)
      })
    })
  }
}

test('Select narrowCap: at 320px the trigger is at most 37.5% of the window; at 390px it is not capped', async ({ browser }) => {
  const narrow = await open(browser, 'defaults', { width: 320 })
  const cap = await narrow.page.locator(probe('select-narrow')).evaluate((node) => node.getBoundingClientRect().width)
  expect(cap).toBeLessThanOrEqual(320 * 0.375 + 1)
  await close(narrow)
  const wider = await open(browser, 'defaults', { width: 390 })
  const free = await wider.page.locator(probe('select-narrow')).evaluate((node) => node.getBoundingClientRect().width)
  expect(free).toBeGreaterThan(390 * 0.375)
  await close(wider)
})

for (const themeId of STORES) {
  for (const rtl of [false, true]) {
    test(`the popover arrow keeps its 14 by 8 geometry despite larger store spacing in ${themeId}, ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
      const scene = await open(browser, themeId, { rtl, wide: true })
      const arrow = scene.page.locator(probe('arrow'))
      await expect(arrow).toHaveCSS('width', '14px')
      await expect(arrow).toHaveCSS('height', '8px')
      await expect(arrow).toHaveCSS('top', '-8px')
      // the surface it points from is the caller's when it gives one
      await expect(arrow).toHaveCSS('background-color', 'rgb(1, 2, 3)')
      await close(scene)
    })
  }
}
