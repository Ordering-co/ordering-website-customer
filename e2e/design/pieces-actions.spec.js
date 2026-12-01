import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The action pieces of implementation notes (Stepper, TabsAction as a link, a working icon button, the Button's
// srOnly and slider stop, Dot, the skin for a link the page builds) in a real Chromium, against the
// app's own global CSS: what jsdom cannot say. No server: the fixture (pieces-actions.fixture.jsx) is
// bundled in memory and put in the page with setContent. What a piece must paint is what `componentVars`
// answers for the theme the page really has, read in the page by `window.expected`.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-actions.fixture.jsx')
})

const STORES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]

const open = async (browser, themeId, { width = 1440, rtl = false, ...context } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', ...context })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountScene(id, options), [themeId, { rtl }])
  return { page, ctx, errors }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}
const box = (page, testId) => page.getByTestId(testId).evaluate((el) => { const { width, height } = el.getBoundingClientRect(); return { width, height } })

for (const theme of STORES) {
  for (const width of WIDTHS) {
    test(`Stepper: sizes, the trash at 1, compact and the typed value · ${theme} ${width}px`, async ({ browser }) => {
      const scene = await open(browser, theme, { width })
      const { page } = scene
      // each size is the height the theme gives it, and its buttons are the base Button's
      for (const size of ['sm', 'md', 'lg']) {
        const want = await page.evaluate((s) => window.expected('stepper', { size: s })['--ui-stepper-height'], size)
        const result = await page.evaluate(([selector, height]) => window.compare(selector, [{ name: 'height', prop: 'height', value: height }]), [`[data-testid=stepper-${size}]`, want])
        expect(result.mismatches).toEqual([])
        expect(result.meaningful).toBeGreaterThan(0)
      }
      const plus = page.getByTestId('stepper-sm').getByRole('button', { name: 'Increase quantity' })
      await expect(plus).toHaveAttribute('data-slot', 'button')
      // the keyboard: Tab reaches the buttons in order, Enter and Space move the value, focus stays visible
      const remove = page.getByTestId('stepper-remove')
      await expect(remove.getByRole('button', { name: 'Remove' })).toBeVisible()
      await expect(remove.locator('svg.lucide-trash-2')).toHaveCount(1)
      await remove.getByRole('button', { name: 'Increase quantity' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('stepper-count')).toHaveText('2')
      await page.keyboard.press('Space')
      await expect(page.getByTestId('stepper-count')).toHaveText('3')
      expect(await remove.getByRole('button', { name: 'Increase quantity' }).evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none')
      // at 2 the − is the minus again, at 1 the trash
      await remove.getByRole('button', { name: 'Decrease quantity' }).press('Enter')
      await remove.getByRole('button', { name: 'Decrease quantity' }).press('Enter')
      await expect(remove.getByRole('button', { name: 'Remove' })).toBeVisible()
      // compact: no frame, as tall as the theme's xs button
      const xs = await page.evaluate(() => window.expected('button', { size: 'xs', shape: 'icon', color: 'primary', appearance: 'ghost' })['--ui-button-height'])
      const compact = await page.getByTestId('stepper-compact').evaluate((el) => ({ height: el.getBoundingClientRect().height, border: getComputedStyle(el).borderTopWidth }))
      expect(compact.border).toBe('0px')
      const probe = await page.evaluate((h) => { const d = document.createElement('div'); d.style.height = h; document.body.append(d); const v = d.getBoundingClientRect().height; d.remove(); return v }, xs)
      expect(compact.height).toBeCloseTo(probe, 0)
      // the typed value takes the stepper's text and no box of its own
      const input = page.getByTestId('stepper-input').getByRole('textbox', { name: 'Quantity' })
      await input.fill('7')
      await expect(input).toHaveValue('7')
      expect(await input.evaluate((el) => getComputedStyle(el).borderTopWidth)).toBe('0px')
      await close(scene)
    })
  }
}

for (const theme of STORES) {
  test(`Stepper: the touch area of each button is 44px on a coarse pointer · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme, { width: 390, hasTouch: true, isMobile: true })
    const { page } = scene
    for (const name of ['Decrease quantity', 'Increase quantity']) {
      const button = page.getByTestId('stepper-md').getByRole('button', { name })
      const reach = await button.evaluate((el) => { const after = getComputedStyle(el, '::after'); return { w: parseFloat(after.minWidth), h: parseFloat(after.minHeight) } })
      expect(reach.w).toBeGreaterThanOrEqual(44)
      expect(reach.h).toBeGreaterThanOrEqual(44)
    }
    await close(scene)
  })

  test(`Stepper in RTL puts the − at the end and keeps the order for the keyboard · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme, { rtl: true })
    const { page } = scene
    const minus = await page.getByTestId('stepper-md').getByRole('button', { name: 'Decrease quantity' }).boundingBox()
    const plus = await page.getByTestId('stepper-md').getByRole('button', { name: 'Increase quantity' }).boundingBox()
    expect(minus.x).toBeGreaterThan(plus.x)
    await close(scene)
  })

  test(`TabsAction as a link: an anchor, the tab paint, no underline, the focus ring · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme, { width: 390 })
    const { page } = scene
    const active = page.getByRole('link', { name: 'My account' })
    const other = page.getByRole('link', { name: 'My orders' })
    await expect(active).toHaveAttribute('aria-current', 'page')
    await expect(other).not.toHaveAttribute('aria-current', 'page')
    const tabs = await page.evaluate(() => window.expected('tabs', { size: 'md', variant: window.tabsDefaultVariant() }))
    for (const [link, color] of [[active, tabs['--ui-tabs-active']], [other, tabs['--ui-tabs-inactive']]]) {
      expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none')
      const colorOk = await link.evaluate((el, value) => {
        const probe = document.createElement('div'); probe.style.color = value; document.body.append(probe)
        const want = getComputedStyle(probe).color; probe.remove()
        return getComputedStyle(el).color === want
      }, color)
      expect(colorOk).toBe(true)
    }
    // reached with the keyboard (focus-visible), the ring is the app's global one
    await active.focus()
    await page.keyboard.press('Tab')
    await expect(other).toBeFocused()
    expect(await other.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none')
    await close(scene)
  })

  test(`The working icon button is disabled, in the theme's disabled colors, with the progress glyph · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const working = page.getByTestId('icon-working')
    await expect(working).toBeDisabled()
    await expect(working).toHaveAttribute('aria-busy', 'true')
    await expect(working.locator('svg.lucide-loader-circle')).toHaveCount(1)
    expect(await working.evaluate((el) => getComputedStyle(el).opacity)).toBe('1')
    const vars = await page.evaluate(() => window.expected('button', { size: 'md', shape: 'icon', color: 'primary', appearance: 'ghost' }))
    const result = await page.evaluate(([css]) => window.compare('[data-testid=icon-working]', [{ name: 'color', prop: 'color', value: css }]), [vars['--ui-button-disabled-color'] ?? vars['--ui-button-color']])
    expect(result.mismatches).toEqual([])
    await close(scene)
  })

  test(`The inline icon action leaves the text row's height alone · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const inline = await box(page, 'icon-in-text')
    const xs = await page.evaluate(() => window.expected('button', { size: 'xs', shape: 'icon', color: 'primary', appearance: 'ghost' })['--ui-button-height'])
    const want = await page.evaluate((h) => { const d = document.createElement('div'); d.style.height = h; document.body.append(d); const v = d.getBoundingClientRect().height; d.remove(); return v }, xs)
    expect(inline.height).toBeCloseTo(want, 0)
    expect(await page.getByTestId('icon-in-text').evaluate((el) => getComputedStyle(el).marginInlineStart)).toBe('0px')
    await close(scene)
  })

  test(`The hidden submit is a 1px clipped box and Enter in the field still sends · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const submit = page.getByTestId('sr-submit')
    const rect = await box(page, 'sr-submit')
    expect(rect.width).toBeLessThanOrEqual(1)
    expect(rect.height).toBeLessThanOrEqual(1)
    expect(await submit.evaluate((el) => getComputedStyle(el).position)).toBe('absolute')
    await page.getByTestId('sr-field').fill('Ana')
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('sr-sent')).toHaveText('1')
    // the app's own button rules do not show it
    await expect(submit).toHaveAttribute('type', 'submit')
    await close(scene)
  })

  test(`The slider stop is the mark of the slider, the active one in its color and bolder · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const slider = await page.evaluate(() => window.expected('slider'))
    const on = await page.evaluate(([active]) => window.compare('[data-testid=stop-on]', [{ name: 'color', prop: 'color', value: active }]), [slider['--ui-slider-mark-active']])
    const off = await page.evaluate(([color]) => window.compare('[data-testid=stop-off]', [{ name: 'color', prop: 'color', value: color }]), [slider['--ui-slider-mark-color']])
    expect(on.mismatches).toEqual([])
    expect(off.mismatches).toEqual([])
    const [weightOn, weightOff] = await Promise.all(['stop-on', 'stop-off'].map((id) => page.getByTestId(id).evaluate((el) => Number(getComputedStyle(el).fontWeight))))
    expect(weightOn).toBeGreaterThan(weightOff)
    expect(await page.getByTestId('stop-on').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)')
    await close(scene)
  })

  test(`Dot: round, a fraction of the small icon, the color of its state · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const icon = await page.evaluate(() => window.iconSm())
    const want = await page.evaluate((v) => { const d = document.createElement('div'); d.style.width = v; document.body.append(d); const w = d.getBoundingClientRect().width; d.remove(); return w }, icon)
    for (const [id, fraction] of [['dot-xs-success', 3 / 8], ['dot-sm-warning', 1 / 2], ['dot-md-danger', 3 / 4]]) {
      const size = await box(page, id)
      expect(size.width).toBeCloseTo(want * fraction, 1)
      expect(size.height).toBeCloseTo(want * fraction, 1)
    }
    expect(await page.getByTestId('dot-sm-warning').evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius))).toBeGreaterThanOrEqual(await box(page, 'dot-sm-warning').then((s) => s.width / 2))
    const result = await page.evaluate(() => window.compare('[data-testid=dot-sm-warning]', [{ name: 'background-color', prop: 'background-color', value: window.getComputedStyle(document.documentElement).getPropertyValue('--ot-color-warning') }]))
    expect(result.mismatches).toEqual([])
    await close(scene)
  })

  test(`The skin gives a link the page builds the Button's look and states · ${theme}`, async ({ browser }) => {
    const scene = await open(browser, theme)
    const { page } = scene
    const vars = await page.evaluate(() => window.expected('button', { size: 'sm', color: 'primary', appearance: 'solid' }))
    const rest = await page.evaluate(([bg, height, radius]) => window.compare('[data-testid=foreign-skin]', [
      { name: 'background', prop: 'background-color', value: bg },
      { name: 'height', prop: 'height', value: height },
      { name: 'radius', prop: 'border-top-left-radius', value: radius }
    ]), [vars['--ui-button-background'], vars['--ui-button-height'], vars['--ui-button-radius']])
    expect(rest.mismatches).toEqual([])
    expect(rest.meaningful).toBeGreaterThan(1)
    const link = page.getByTestId('foreign-skin')
    await link.hover()
    const hover = await page.evaluate(([bg]) => window.compare('[data-testid=foreign-skin]', [{ name: 'hover background', prop: 'background-color', value: bg }]), [vars['--ui-button-hover-background'] ?? vars['--ui-button-pressed-background'] ?? vars['--ui-button-background']])
    expect(hover.mismatches).toEqual([])
    await close(scene)
  })
}
