import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The base pieces of implementation notes (Sheet, Chip, Avatar, Tabs, Popover, Select, Textarea, Checkbox,
// Radio, Choice) in a real Chromium, against the app's own global CSS: what jsdom cannot say.
// No server: the fixture (pieces-pz1.fixture.jsx: the real ThemeProvider around every piece) is
// bundled in memory and put in the page with setContent.
//
// Nothing here is a literal of a theme: what a piece must paint is what `componentVars` (and the
// helpers the piece uses) answer for the theme the page really has, read in the page by
// `window.expected`, and `window.compare` puts that CSS on a probe element and asks the browser
// whether the piece paints the same. A check that expects what a bare element already has proves
// nothing, so each piece also needs a few checks that do (`meaningful`).

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-pz1.fixture.jsx')
})

const STORES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
const PHONE = 576 // the cut of `ui:max-mobile:` (a media query of the stylesheet, not a theme value)

const open = async (browser, themeId, { width = 1440, height = 900, rtl = false, borderStates = false, bottom = false, arrowVariant = false, migratedVariants = false, reducedMotion = 'reduce', ...context } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion, ...context })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountScene(id, options), [themeId, { rtl, borderStates, bottom, arrowVariant, migratedVariants }])
  return { page, ctx, errors, width }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    for (const [parent, child] of [['sheet', 'dialog'], ['sheet', 'sheet'], ['dialog', 'sheet']]) {
      test(`${child} in ${parent} stays on top in ${theme} at ${width}px`, async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const opener = page.getByRole('button', { name: `${child} in ${parent}`, exact: true })
        const parentPanel = page.getByRole('dialog', { name: `Parent ${parent}`, includeHidden: true })
        const childPanel = page.getByRole('dialog', { name: `Child ${child}`, exact: true })
        const trigger = parentPanel.getByRole('button', { name: 'Open child' })
        const accept = childPanel.getByRole('button', { name: 'Accept', exact: true })
        const expectedLayer = parent === 'sheet' ? '20601' : '20002'
        await opener.click()
        await trigger.press('Enter')
        await expect(childPanel).toBeVisible()
        const parentPortal = await parentPanel.elementHandle()
        expect(await childPanel.evaluate((panel, parentPanel) => {
          const host = panel.closest('[data-base-ui-portal]')
          return {
            nested: host.parentElement === parentPanel.closest('[data-base-ui-portal]'),
            childLayer: getComputedStyle(panel.parentElement).zIndex,
            parentLayer: getComputedStyle(parentPanel.parentElement).zIndex
          }
        }, parentPortal)).toEqual({ nested: true, childLayer: expectedLayer, parentLayer: expectedLayer })
        await expect.poll(() => childPanel.evaluate(panel => panel.contains(document.activeElement))).toBe(true)
        await page.keyboard.press('Tab')
        await expect.poll(() => childPanel.evaluate(panel => panel.contains(document.activeElement))).toBe(true)
        await accept.click()
        await expect(childPanel).toBeHidden()
        await expect(trigger).toBeFocused()
        await trigger.press('Enter')
        await expect(childPanel).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(childPanel).toBeHidden()
        await expect(trigger).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(parentPanel).toBeHidden()
        await expect(opener).toBeFocused()
        await close(scene)
      })
    }
  }
}

const probe = (name) => `[data-probe="${name}"]`
const expectedVars = (page, component, selection, group) => page.evaluate(([c, s, g]) => window.expected(c, s, g), [component, selection, group])
const tokens = (page) => page.evaluate(() => window.tokens())
const overflow = (page) => page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
const noOverflow = async (page, what) => {
  const { scroll, client } = await overflow(page)
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
}

// One check is `[name, cssProperty, variable | [variables, first one declared wins], longhands to read]`.
// A variable the theme leaves null declares nothing and the check is skipped.
const checksOf = (vars, spec) => spec.flatMap(([name, prop, names, read]) => {
  const value = [].concat(names).map((variable) => vars[variable]).find((found) => found !== undefined)
  return value === undefined ? [] : [{ name, prop, value, read }]
})
const paints = async (page, selector, vars, spec, { pseudo, meaningful = 2 } = {}) => {
  const result = await page.evaluate(([sel, checks, ps]) => window.compare(sel, checks, ps), [selector, checksOf(vars, spec), pseudo])
  expect(result.missing, `${selector} is on the page`).toBeUndefined()
  expect(result.mismatches, `${selector} paints what the theme says`).toEqual([])
  expect(result.meaningful, `${selector}: checks that differ from a bare element`).toBeGreaterThanOrEqual(meaningful)
}
// A literal check: this CSS value on this property (the value itself comes from the theme or a token).
const paintsValue = (page, selector, name, prop, value, read) => paints(page, selector, { '--v': value }, [[name, prop, '--v', read]], { meaningful: 0 })

const BORDER = ['border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color']
const text = (prefix) => [
  ['font-family', 'font-family', `--ui-${prefix}-text-family`],
  ['font-size', 'font-size', `--ui-${prefix}-text-size`],
  ['font-weight', 'font-weight', `--ui-${prefix}-text-weight`],
  ['line-height', 'line-height', `--ui-${prefix}-text-line`]
]
const itemText = [
  ['font-family', 'font-family', '--ui-menu-item-text-family'],
  ['font-size', 'font-size', '--ui-menu-item-text-size'],
  ['font-weight', 'font-weight', '--ui-menu-item-text-weight'],
  ['line-height', 'line-height', '--ui-menu-item-text-line']
]
const menuBox = [
  ['background', 'background-color', '--ui-menu-background'],
  ['border', 'border', '--ui-menu-border', BORDER],
  ['radius', 'border-top-left-radius', '--ui-menu-radius'],
  ['shadow', 'box-shadow', '--ui-menu-shadow']
]
const field = (vars, width) => {
  // (below the phone cut a field's text is at least 16px, so a phone does not zoom in: the registered exception of Input)
  const size = width < PHONE ? `max(${vars['--ui-input-text-size']}, 16px)` : vars['--ui-input-text-size']
  return { ...vars, '--field-size': size }
}
const fieldSpec = [
  ['background', 'background-color', '--ui-input-background'],
  ['color', 'color', '--ui-input-text-color'],
  ['border', 'border', '--ui-input-border', BORDER],
  ['radius', 'border-top-left-radius', '--ui-input-radius'],
  ['shadow', 'box-shadow', '--ui-input-shadow'],
  ['font-family', 'font-family', '--ui-input-text-family'],
  ['font-size', 'font-size', '--field-size'],
  ['font-weight', 'font-weight', '--ui-input-text-weight'],
  ['padding', 'padding-left', '--ui-input-padding-x']
]

const chipSpec = (vars, { selected = false } = {}) => {
  const contour = vars['--ui-chip-border'] && vars['--ui-chip-border'] !== 'none'
  return [
    ['background', 'background-color', selected ? ['--ui-chip-selected-background', '--ui-chip-background'] : '--ui-chip-background'],
    ['color', 'color', selected ? ['--ui-chip-selected-color', '--ui-chip-color'] : '--ui-chip-color'],
    ['radius', 'border-top-left-radius', '--ui-chip-radius'],
    ['height', 'height', '--ui-chip-height'],
    ['padding', 'padding-left', '--ui-chip-padding-x'],
    ['gap', 'column-gap', '--ui-chip-gap'],
    ...text('chip'),
    // without a contour of its own the chip has the thin border of a control, in its background's color
    ...(contour && !selected ? [['border', 'border', '--ui-chip-border', BORDER]] : []),
    ...(!contour ? [['border', 'border', '--thin', ['border-top-width', 'border-top-style']]] : [])
  ]
}

const TABS = {
  pill: 'tabs-pill',
  underline: 'tabs-underline',
  plain: 'tabs-plain'
}

test.describe('the pieces against the theme, in each store and at each width', () => {
  for (const themeId of STORES) {
    for (const width of WIDTHS) {
      test(`${themeId} at ${width}px: chips, avatars, tabs, the text field and the choice controls paint the theme`, async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene
        const { thin } = await tokens(page)

        const chip = await expectedVars(page, 'chip')
        const base = { ...chip, '--thin': `${thin} solid` }
        await paints(page, probe('chip'), base, chipSpec(base), { meaningful: 6 })
        await paints(page, probe('chip-selected'), base, chipSpec(base, { selected: true }), { meaningful: 6 })
        await paints(page, probe('chip-static'), base, chipSpec(base), { meaningful: 6 })
        await paintsValue(page, probe('chip-disabled'), 'disabled opacity', 'opacity', 'var(--ot-opacity-disabled)')
        // a chip is a button (a toggle when it has a selection), a static one is a label
        expect(await page.locator(probe('chip')).evaluate((el) => el.tagName)).toBe('BUTTON')
        expect(await page.locator(probe('chip-static')).evaluate((el) => el.tagName)).toBe('SPAN')
        expect(await page.locator(probe('chip-selected')).getAttribute('aria-pressed')).toBe('true')
        expect(await page.locator(probe('chip-off')).getAttribute('aria-pressed')).toBe('false')
        await expect(page.getByRole('button', { name: /Address.*Completed/ })).toHaveCount(1)

        for (const [size, name] of [['md', 'avatar'], ['xl', 'avatar-text'], ['lg', 'avatar-photo']]) {
          const avatar = await expectedVars(page, 'avatar', { size })
          await paints(page, probe(name), avatar, [
            ['width', 'width', '--ui-avatar-size'],
            ['height', 'height', '--ui-avatar-size'],
            ['radius', 'border-top-left-radius', '--ui-avatar-radius'],
            ['border', 'border', '--ui-avatar-border', BORDER],
            ['shadow', 'box-shadow', '--ui-avatar-shadow']
          ], { meaningful: 3 })
          // the fallback (the photo of the third one is a teal square) is the theme's background and color
          if (name !== 'avatar-photo') {
            await paints(page, `${probe(name)} [data-slot=avatar-fallback]`, avatar, [
              ['background', 'background-color', '--ui-avatar-background'],
              ['color', 'color', '--ui-avatar-color'],
              ['size', 'font-size', '--ui-avatar-icon-size']
            ], { meaningful: 2 })
          }
        }
        await paints(page, `${probe('avatar')} svg`, await expectedVars(page, 'avatar', { size: 'md' }), [['icon', 'width', '--ui-avatar-icon-size'], ['icon', 'height', '--ui-avatar-icon-size']], { meaningful: 2 })

        for (const [variant, name] of Object.entries(TABS)) {
          const tabs = await expectedVars(page, 'tabs', { variant, size: 'md' })
          const list = `[data-slot=tabs-list][aria-label="${name}"]`
          await paints(page, list, tabs, [
            ['background', 'background-color', '--ui-tabs-background'],
            ['shadow', 'box-shadow', '--ui-tabs-shadow'],
            ...(variant === 'pill' ? [['radius', 'border-top-left-radius', '--ui-tabs-radius'], ['inset', 'padding-top', '--ui-tabs-inset']] : []),
            ...(variant === 'plain' ? [['height', 'height', '--ui-tabs-height'], ['border', 'border', '--ui-tabs-border', BORDER]] : [])
          ], { meaningful: 1 })
          const selected = probe(`${name}-a`)
          expect(await page.locator(selected).getAttribute('aria-selected')).toBe('true')
          await paints(page, selected, tabs, [
            ['color', 'color', '--ui-tabs-active'],
            ['background', 'background-color', '--ui-tabs-active-background'],
            ['padding', 'padding-left', '--ui-tabs-padding-x'],
            ...text('tabs'),
            ...(variant === 'pill' ? [['radius', 'border-top-left-radius', '--ui-tabs-tab-radius']] : [])
          ], { meaningful: 1 })
          await paints(page, probe(`${name}-b`), tabs, [['color', 'color', '--ui-tabs-inactive'], ...text('tabs')], { meaningful: 0 })
          if (variant === 'underline') {
            await paints(page, selected, tabs, [['indicator', 'background-color', '--ui-tabs-indicator'], ['thickness', 'height', '--ui-tabs-indicator-thickness']], { pseudo: '::after', meaningful: 1 })
          }
        }

        const input = field(await expectedVars(page, 'input'), width)
        await paints(page, probe('textarea'), input, fieldSpec, { meaningful: 3 })
        expect(parseFloat(await page.locator(probe('textarea')).evaluate((el) => getComputedStyle(el).height)), 'the textarea is not shorter than a field')
          .toBeGreaterThanOrEqual(parseFloat(input['--ui-input-height']))

        const checkbox = await expectedVars(page, 'checkbox')
        const mark = (name) => `${probe(name)} [data-slot=checkbox-mark]`
        await paints(page, probe('checkbox-alone'), checkbox, [['width', 'width', '--ui-checkbox-size'], ['height', 'height', '--ui-checkbox-size']], { meaningful: 2 })
        await paints(page, mark('checkbox-alone'), checkbox, [
          ['size', 'width', '--ui-checkbox-size'],
          ['checked', 'background-color', '--ui-checkbox-checked'],
          ['checked border', 'border-top-color', '--ui-checkbox-checked']
        ], { meaningful: 3 })
        await paints(page, mark('checkbox'), checkbox, [['border', 'border', '--ui-checkbox-border', BORDER], ['size', 'height', '--ui-checkbox-size']], { meaningful: 3 })
        await paintsValue(page, mark('checkbox'), 'unchecked is empty', 'background-color', 'transparent')
        const radio = await expectedVars(page, 'radio')
        await paints(page, `${probe('radio-m')} [data-slot=radio-mark]`, radio, [['checked', 'color', '--ui-radio-checked'], ['size', 'width', '--ui-radio-size']], { meaningful: 2 })
        await paints(page, `${probe('radio-s')} [data-slot=radio-mark]`, radio, [['unchecked', 'color', '--ui-radio-unchecked'], ['size', 'width', '--ui-radio-size']], { meaningful: 2 })

        const choice = await expectedVars(page, 'choice', { variant: 'default', radius: 'md' })
        const option = await expectedVars(page, 'product_option', {})
        // a row keeps its border's width in every state (choosing it does not resize it); with no border
        // of its own that width is reserved, transparent. The selected state changes its style and color.
        const none = (border) => !border || border === 'none'
        choice['--rest-border'] = none(choice['--ui-choice-border']) ? `${thin} solid transparent` : choice['--ui-choice-border']
        choice['--chosen-border'] = none(choice['--ui-choice-selected-border']) ? choice['--rest-border'] : choice['--ui-choice-selected-border']
        const rowSpec = (selected) => [
          ['background', 'background-color', selected ? ['--ui-choice-selected-background', '--ui-choice-background'] : '--ui-choice-background'],
          ['color', 'color', selected ? ['--ui-choice-selected-color', '--ui-choice-color'] : '--ui-choice-color'],
          ['radius', 'border-top-left-radius', '--ui-choice-radius'],
          ['shadow', 'box-shadow', '--ui-choice-shadow'],
          ...text('choice'),
          selected ? ['chosen border', 'border', '--chosen-border', ['border-top-style', 'border-top-color']] : ['border', 'border', '--rest-border', BORDER]
        ]
        await paints(page, probe('choice-thick'), choice, rowSpec(false), { meaningful: 3 })
        await paints(page, probe('choice-thin'), choice, rowSpec(true), { meaningful: 3 })
        const widths = async (name) => page.locator(probe(name)).evaluate((el) => getComputedStyle(el).borderTopWidth)
        expect(await widths('choice-thin'), 'choosing a row does not change its border\'s width').toBe(await widths('choice-thick'))
        expect(parseFloat(await page.locator(probe('choice-thick')).evaluate((el) => getComputedStyle(el).height)), 'a row is at least the theme\'s height')
          .toBeGreaterThanOrEqual(parseFloat(choice['--ui-choice-height']))
        await paints(page, `${probe('choice-thin')} [data-slot=choice-secondary]`, option, [
          ['color', 'color', '--ui-product-option-price-color'],
          ['font-size', 'font-size', '--ui-product-option-price-size'],
          ['font-weight', 'font-weight', '--ui-product-option-price-weight'],
          ['font-family', 'font-family', '--ui-product-option-price-family']
        ], { meaningful: 0 })

        await noOverflow(page, `${themeId} at ${width}px`)
        await close(scene)
      })
    }
  }
})

test.describe('the layers the pieces open (the Popover, the Select list and the Sheet), in each store and at each width', () => {
  for (const themeId of STORES) {
    for (const width of WIDTHS) {
      test(`${themeId} at ${width}px: each one is in a portal that carries the theme, and the page does not widen`, async ({ browser }) => {
        const scene = await open(browser, themeId, { width })
        const { page } = scene

        const portalOf = (selector) => page.locator(selector).evaluate((el) => {
          const portal = el.closest('[data-base-ui-portal]')
          return portal ? { found: true, inline: Object.fromEntries(Array.from(portal.style).map((name) => [name, portal.style.getPropertyValue(name)])) } : { found: false }
        })

        // the Popover
        await page.locator(probe('popover-trigger')).click()
        await page.locator('[data-slot=popover-content]').waitFor()
        const menu = await expectedVars(page, 'popover')
        await paints(page, '[data-slot=popover-content]', menu, menuBox, { meaningful: 3 })
        // (the menu's own text may be the page's: this proves the title reads it, not that it differs)
        await paints(page, '[data-slot=popover-title]', menu, itemText, { meaningful: 0 })
        const popover = await portalOf('[data-slot=popover-content]')
        expect(popover.found, 'the popover is in a Base UI portal').toBe(true)
        expect(popover.inline['--ui-menu-background']).toBe(menu['--ui-menu-background'])
        await noOverflow(page, 'popover open')
        await page.keyboard.press('Escape')
        await page.locator('[data-slot=popover-content]').waitFor({ state: 'hidden' })

        // the Select: the trigger is a field, its list the menu
        const input = field(await expectedVars(page, 'input'), width)
        await paints(page, probe('select'), input, [...fieldSpec, ['height', 'height', '--ui-input-height']].filter(([name]) => name !== 'padding'), { meaningful: 3 })
        await page.locator(probe('select')).click()
        await page.locator('[data-slot=select-content]').waitFor()
        const list = await expectedVars(page, 'menu')
        await paints(page, '[data-slot=select-content]', list, menuBox, { meaningful: 3 })
        const phone = width < PHONE
        const item = { ...list, '--item-height': phone ? `max(${list['--ui-menu-item-height']}, 44px)` : list['--ui-menu-item-height'] }
        const itemSpec = [['height', 'min-height', '--item-height'], ['padding', 'padding-left', '--ui-menu-padding-x'], ...itemText]
        await paints(page, '[data-slot=select-item][data-selected]', { ...item, '--ui-menu-item-selected': list['--ui-menu-item-selected'] }, [...itemSpec, ['selected', 'background-color', '--ui-menu-item-selected']], { meaningful: 3 })
        await paints(page, '[data-slot=select-item]:not([data-selected])', item, itemSpec, { meaningful: 2 })
        const select = await portalOf('[data-slot=select-content]')
        expect(select.found, 'the select list is in a Base UI portal').toBe(true)
        expect(select.inline['--ui-menu-background']).toBe(list['--ui-menu-background'])
        await noOverflow(page, 'select open')
        await page.keyboard.press('Escape')
        await page.locator('[data-slot=select-content]').waitFor({ state: 'hidden' })

        // the Sheet (a bottom one)
        await page.locator(probe('sheet-trigger')).click()
        await page.locator('[data-slot=sheet-content]').waitFor()
        const sheet = await expectedVars(page, 'sheet')
        const { borderStrong } = await tokens(page)
        await paints(page, '[data-slot=sheet-content]', sheet, [
          ['background', 'background-color', '--ui-modal-background'],
          ['radius', 'border-top-left-radius', '--ui-modal-radius'],
          ['shadow', 'box-shadow', '--ui-modal-shadow']
        ], { meaningful: 2 })
        await paints(page, '[data-slot=dialog-overlay]', sheet, [['overlay', 'background-color', '--ui-modal-overlay']], { meaningful: 1 })
        await paints(page, '[data-slot=sheet-content] [data-slot=dialog-title]', sheet, [
          ['font-family', 'font-family', '--ui-modal-title-family'],
          ['font-size', 'font-size', '--ui-modal-title-size'],
          ['font-weight', 'font-weight', '--ui-modal-title-weight'],
          ['line-height', 'line-height', '--ui-modal-title-line']
        ], { meaningful: 3 })
        await paintsValue(page, '[data-slot=sheet-handle] > span', 'the grab bar', 'background-color', borderStrong)
        const sheetPortal = await portalOf('[data-slot=sheet-content]')
        expect(sheetPortal.found, 'the sheet is in a Base UI portal').toBe(true)
        expect(sheetPortal.inline['--ui-modal-background']).toBe(sheet['--ui-modal-background'])
        await noOverflow(page, 'sheet open')

        await close(scene)
      })
    }
  }
})

test.describe('the cascade: the global rules leave the pieces alone and keep the legacy elements', () => {
  test('a bare link keeps the theme\'s link color and a bare textarea is not the piece', async ({ browser }) => {
    const scene = await open(browser, 'grill')
    const { page } = scene
    const { link } = await tokens(page)
    await paintsValue(page, '#bare-a', 'a legacy link takes the global link color', 'color', link)

    const bare = await page.locator('#bare-textarea').evaluate((el) => ({ slot: el.dataset.slot ?? null, padding: getComputedStyle(el).paddingLeft, minHeight: getComputedStyle(el).minHeight }))
    const piece = await page.locator(probe('textarea')).evaluate((el) => ({ padding: getComputedStyle(el).paddingLeft, minHeight: getComputedStyle(el).minHeight }))
    expect(bare.slot).toBeNull()
    expect(bare.padding).not.toBe(piece.padding)
    expect(bare.minHeight).not.toBe(piece.minHeight)
    await close(scene)
  })

  test('a chip made a link (`render`) keeps its own color: the global `:where(a)` rule is outside every layer', async ({ browser }) => {
    const scene = await open(browser, 'grill')
    const { page } = scene
    const chip = await expectedVars(page, 'chip')
    // (its color is the page's text in grill, so only the background differs from a bare element: the link color is checked below)
    await paints(page, probe('chip-link'), chip, [['color', 'color', '--ui-chip-color'], ['background', 'background-color', '--ui-chip-background']], { meaningful: 1 })
    const { link } = await tokens(page)
    const [chipColor, linkColor] = await page.evaluate(([selector, value]) => {
      const probeEl = document.createElement('span')
      probeEl.style.color = value
      document.body.append(probeEl)
      const colors = [getComputedStyle(document.querySelector(selector)).color, getComputedStyle(probeEl).color]
      probeEl.remove()
      return colors
    }, [probe('chip-link'), link])
    expect(linkColor, 'grill gives links a color unlike the chip\'s').not.toBe(chipColor)
    await close(scene)
  })
})

test.describe('the segmented radio group is the look of the tabs', () => {
  for (const rtl of [false, true]) {
    test(`joined pill keeps both outside corners in ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
      const scene = await open(browser, 'joined', { width: rtl ? 390 : 1440, rtl })
      const { page } = scene
      const tabs = await expectedVars(page, 'tabs', { variant: 'pill', size: 'md' })
      const radius = tabs['--ui-tabs-tab-radius']
      expect(Number.parseFloat(radius)).toBeGreaterThan(0)
      const corners = async (key) => page.locator(probe(`seg-pill-${key}`)).evaluate(el => {
        const css = getComputedStyle(el)
        return [css.borderTopLeftRadius, css.borderTopRightRadius]
      })
      expect(await corners('a')).toEqual(rtl ? ['0px', radius] : [radius, '0px'])
      expect(await corners('b')).toEqual(['0px', '0px'])
      expect(await corners('c')).toEqual(rtl ? [radius, '0px'] : ['0px', radius])
      await close(scene)
    })
  }

  for (const themeId of STORES) {
    test(`${themeId}: a bar of capsules paints components.tabs in each variant, as Tabs does, and the arrows choose`, async ({ browser }) => {
      const scene = await open(browser, themeId)
      const { page } = scene
      for (const variant of ['pill', 'underline', 'plain']) {
        const tabs = await expectedVars(page, 'tabs', { variant, size: 'md' })
        const bar = `[data-slot=radio-group][aria-label="seg-${variant}"]`
        await paints(page, bar, tabs, [
          ['background', 'background-color', '--ui-tabs-background'],
          ['shadow', 'box-shadow', '--ui-tabs-shadow'],
          ...(variant === 'pill' ? [['radius', 'border-top-left-radius', '--ui-tabs-radius'], ['inset', 'padding-top', '--ui-tabs-inset']] : []),
          ...(variant === 'plain' ? [['height', 'height', '--ui-tabs-height'], ['border', 'border', '--ui-tabs-border', BORDER]] : [])
        ], { meaningful: 1 })
        const selected = probe(`seg-${variant}-b`)
        expect(await page.locator(selected).getAttribute('aria-checked')).toBe('true')
        expect(await page.locator(selected).getAttribute('role')).toBe('radio')
        await paints(page, selected, tabs, [
          ['color', 'color', '--ui-tabs-active'],
          ['background', 'background-color', '--ui-tabs-active-background'],
          ['padding', 'padding-left', '--ui-tabs-padding-x'],
          ...text('tabs'),
          ...(variant === 'pill' ? [['radius', 'border-top-left-radius', '--ui-tabs-tab-radius']] : [])
        ], { meaningful: 1 })
        await paints(page, probe(`seg-${variant}-a`), tabs, [['color', 'color', '--ui-tabs-inactive'], ...text('tabs')], { meaningful: 0 })
        if (variant === 'underline') {
          await paints(page, selected, tabs, [['indicator', 'background-color', '--ui-tabs-indicator'], ['thickness', 'height', '--ui-tabs-indicator-thickness']], { pseudo: '::before', meaningful: 1 })
        }
      }
      await page.locator(probe('seg-pill-b')).focus()
      await page.keyboard.press('ArrowRight')
      await expect(page.locator(probe('seg-pill-c'))).toBeFocused()
      await expect(page.locator(probe('seg-pill-c'))).toHaveAttribute('aria-checked', 'true')
      await expect(page.locator(probe('seg-pill-b'))).toHaveAttribute('aria-checked', 'false')
      await close(scene)
    })
  }
})

test.describe('a group\'s scope', () => {
  test('inside a group the chip, the checkbox, the radio, the choice and the tabs take the group\'s look and not the global one; a group with no changes keeps the global look', async ({ browser }) => {
    const scene = await open(browser, 'scoped')
    const { page } = scene
    const radius = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).borderTopLeftRadius)
    const size = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).width)

    const global = await expectedVars(page, 'chip')
    const scoped = await expectedVars(page, 'chip', undefined, 'product_option')
    expect(scoped['--ui-chip-radius'], 'the test theme makes the group differ').not.toBe(global['--ui-chip-radius'])
    await paints(page, probe('scoped-chip'), scoped, [['radius', 'border-top-left-radius', '--ui-chip-radius']], { meaningful: 1 })
    expect(await radius(probe('chip'))).not.toBe(await radius(probe('scoped-chip')))

    const choice = await expectedVars(page, 'choice', { variant: 'default', radius: 'md' }, 'product_option')
    expect(choice['--ui-choice-radius']).not.toBe((await expectedVars(page, 'choice', { variant: 'default', radius: 'md' }))['--ui-choice-radius'])
    await paints(page, probe('scoped-choice'), choice, [['radius', 'border-top-left-radius', '--ui-choice-radius']], { meaningful: 1 })
    expect(await radius(probe('choice-thin'))).not.toBe(await radius(probe('scoped-choice')))

    const checkbox = await expectedVars(page, 'checkbox', undefined, 'product_option')
    expect(checkbox['--ui-checkbox-size']).not.toBe((await expectedVars(page, 'checkbox'))['--ui-checkbox-size'])
    await paints(page, `${probe('scoped-checkbox')}`, checkbox, [['size', 'width', '--ui-checkbox-size']], { meaningful: 1 })
    await paints(page, `${probe('scoped-checkbox')} [data-slot=checkbox-mark]`, checkbox, [['size', 'width', '--ui-checkbox-size']], { meaningful: 1 })
    expect(await size(probe('checkbox'))).not.toBe(await size(probe('scoped-checkbox')))

    // the header's tabs are underlined in this theme, the others pill
    expect(await page.locator('[data-slot=tabs]:has([aria-label="tabs-scoped"])').getAttribute('data-variant')).toBe('underline')
    expect(await page.locator('[data-slot=tabs]:has([aria-label="tabs-pill"])').getAttribute('data-variant')).toBe('pill')
    await close(scene)

    // a group that changes nothing for the piece (here: product option in a store theme) is the global look
    const store = await open(browser, 'cafe')
    const same = await expectedVars(store.page, 'chip', undefined, 'product_option')
    expect(same).toEqual(await expectedVars(store.page, 'chip'))
    expect(await store.page.locator(probe('scoped-chip')).evaluate((el) => getComputedStyle(el).borderTopLeftRadius))
      .toBe(await store.page.locator(probe('chip')).evaluate((el) => getComputedStyle(el).borderTopLeftRadius))
    await close(store)
  })
})

test.describe('a theme that changes while a layer is open', () => {
  test('the open Popover, Select list and Sheet follow the new theme with no reload', async ({ browser }) => {
    const scene = await open(browser, 'cafe')
    const { page } = scene
    const switchTo = async (id) => {
      await page.evaluate((next) => window.setTheme(next), id)
    }
    const background = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).backgroundColor)

    const layers = [
      ['popover', () => page.locator(probe('popover-trigger')).click(), '[data-slot=popover-content]', 'popover', [['background', 'background-color', '--ui-menu-background'], ['radius', 'border-top-left-radius', '--ui-menu-radius'], ['border', 'border', '--ui-menu-border', BORDER]]],
      ['select', () => page.locator(probe('select')).click(), '[data-slot=select-content]', 'menu', [['background', 'background-color', '--ui-menu-background'], ['radius', 'border-top-left-radius', '--ui-menu-radius'], ['border', 'border', '--ui-menu-border', BORDER]]],
      ['sheet', () => page.locator(probe('sheet-trigger')).click(), '[data-slot=sheet-content]', 'sheet', [['background', 'background-color', '--ui-modal-background'], ['radius', 'border-top-left-radius', '--ui-modal-radius'], ['shadow', 'box-shadow', '--ui-modal-shadow']]]
    ]
    for (const [name, openIt, selector, component, spec] of layers) {
      await openIt()
      await page.locator(selector).waitFor()
      const before = await expectedVars(page, component)
      await paints(page, selector, before, spec, { meaningful: 2 })
      const seen = await background(selector)

      await switchTo('grill')
      const after = await expectedVars(page, component)
      expect(after, `${name}: the two themes differ`).not.toEqual(before)
      await paints(page, selector, after, spec, { meaningful: 2 })
      expect(await background(selector), `${name}: its background changed`).not.toBe(seen)
      expect(await page.locator(selector).count(), `${name}: still the same open layer`).toBe(1)

      await page.keyboard.press('Escape')
      await page.locator(selector).waitFor({ state: 'hidden' })
      await switchTo('cafe')
    }
    await close(scene)
  })
})

test.describe('the keyboard', () => {
  test('Tab reaches every interactive piece, in order, with the global focus ring, and no static one', async ({ browser }) => {
    const scene = await open(browser, 'cafe')
    const { page } = scene
    const stops = []
    const rings = {}
    const ring = (await tokens(page)).focusRing
    for (let press = 0; press < 80; press += 1) {
      await page.keyboard.press('Tab')
      const where = await page.evaluate(() => {
        const el = document.activeElement
        const style = getComputedStyle(el)
        return {
          probe: el.dataset?.probe ?? null,
          visible: el.matches(':focus-visible'),
          outline: { width: style.outlineWidth, style: style.outlineStyle, color: style.outlineColor, offset: style.outlineOffset }
        }
      })
      if (where.probe && stops.includes(where.probe)) break
      stops.push(where.probe)
      rings[where.probe] = where
    }
    const expected = [
      'chip', 'chip-selected', 'chip-off', 'chip-status', 'chip-link', 'tabs-pill-a', 'tabs-underline-a', 'tabs-plain-a', 'tabs-scoped-a',
      'popover-trigger', 'select', 'sheet-trigger', 'sheet-right-trigger', 'textarea', 'bare-textarea', 'bare-a', 'button',
      'checkbox', 'checkbox-alone', 'radio-m', 'choice-thin', 'choice-cheese', 'choice-bacon', 'scoped-chip', 'scoped-checkbox', 'scoped-choice'
    ]
    for (const name of expected) expect(stops, `Tab reaches ${name}`).toContain(name)
    for (const name of ['chip-static', 'chip-disabled', 'avatar', 'tabs-pill-b', 'radio-s', 'radio-l', 'choice-thick']) expect(stops, `${name} is not a tab stop`).not.toContain(name)
    expect(stops.indexOf('chip')).toBeLessThan(stops.indexOf('tabs-pill-a'))
    expect(stops.indexOf('select')).toBeLessThan(stops.indexOf('textarea'))

    // the global ring (`tokens.focus_ring`) on each one that has no focus border of its own
    for (const name of expected) {
      const where = rings[name]
      if (['textarea', 'select'].includes(name)) continue
      expect(where.visible, `${name} is :focus-visible by keyboard`).toBe(true)
      expect(where.outline.style, `${name} has a ring`).toBe('solid')
      await page.evaluate(() => document.activeElement.blur())
    }
    await page.evaluate(([focusRing]) => {
      const el = document.createElement('div')
      el.id = 'ring-probe'
      el.style.cssText = `outline: ${focusRing.width} solid ${focusRing.color}; outline-offset: ${focusRing.offset}`
      document.body.append(el)
    }, [ring])
    const want = await page.locator('#ring-probe').evaluate((el) => { const s = getComputedStyle(el); return { width: s.outlineWidth, color: s.outlineColor, offset: s.outlineOffset } })
    for (const name of ['chip', 'chip-selected', 'chip-link', 'popover-trigger', 'sheet-trigger', 'checkbox', 'checkbox-alone', 'radio-m', 'choice-thin', 'choice-cheese', 'scoped-chip', 'bare-a', 'button']) {
      expect({ width: rings[name].outline.width, color: rings[name].outline.color }, `${name}: the ring is the theme's`).toEqual({ width: want.width, color: want.color })
      expect(rings[name].outline.offset, `${name}: its offset is the theme's`).toBe(want.offset)
    }
    // (a tab bar that scrolls draws it inside the tab, so it is not cut)
    for (const name of ['tabs-pill-a', 'tabs-underline-a', 'tabs-scoped-a']) {
      expect({ width: rings[name].outline.width, color: rings[name].outline.color }, `${name}: the ring is the theme's`).toEqual({ width: want.width, color: want.color })
    }
    await close(scene)
  })

  test('the text field and the select show the theme\'s focus: its own border when it has one, else the ring', async ({ browser }) => {
    for (const themeId of STORES) {
      const scene = await open(browser, themeId)
      const { page } = scene
      const input = await expectedVars(page, 'input')
      const own = input['--ui-input-focus-border'] && input['--ui-input-focus-border'] !== input['--ui-input-border']
      const { focusRing } = await tokens(page)
      for (const name of ['textarea', 'select']) {
        await page.locator(probe(name)).focus()
        await page.keyboard.press('Shift+Tab')
        await page.keyboard.press('Tab')
        const outline = await page.locator(probe(name)).evaluate((el) => ({ style: getComputedStyle(el).outlineStyle, width: getComputedStyle(el).outlineWidth }))
        if (own) {
          await paints(page, probe(name), input, [['focus border', 'border', '--ui-input-focus-border', ['border-top-color', 'border-top-style']]], { meaningful: 0 })
        } else {
          expect(outline.style, `${themeId} ${name}: the ring`).toBe('solid')
          await paintsValue(page, probe(name), `${name} ring`, 'outline-width', focusRing.width)
        }
      }
      await close(scene)
    }
  })

  test('Escape closes the Popover, the Select list and the Sheet and the focus goes back to what opened them', async ({ browser }) => {
    const scene = await open(browser, 'cafe')
    const { page } = scene
    for (const [trigger, layer] of [['popover-trigger', '[data-slot=popover-content]'], ['select', '[data-slot=select-content]'], ['sheet-trigger', '[data-slot=sheet-content]'], ['sheet-right-trigger', '[data-slot=sheet-content]']]) {
      await page.locator(probe(trigger)).focus()
      await page.keyboard.press('Enter')
      await page.locator(layer).waitFor()
      await page.keyboard.press('Escape')
      await page.locator(layer).waitFor({ state: 'hidden' })
      await expect(page.locator(probe(trigger)), `${trigger}: the focus is back on it`).toBeFocused()
    }
    await close(scene)
  })

  test('the arrows move between the tabs and between the radios of a group', async ({ browser }) => {
    const scene = await open(browser, 'cafe')
    const { page } = scene
    await page.locator(probe('tabs-pill-a')).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator(probe('tabs-pill-b'))).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator(probe('tabs-pill-c'))).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(page.locator(probe('tabs-pill-b'))).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator(probe('tabs-pill-b'))).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tabpanel')).toHaveCount(4)

    await page.locator(probe('radio-m')).focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator(probe('radio-l'))).toBeFocused()
    await expect(page.locator(probe('radio-l'))).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator(probe('radio-m'))).toHaveAttribute('aria-checked', 'false')

    await page.locator(probe('choice-thin')).focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.locator(probe('choice-thick'))).toBeFocused()
    await expect(page.locator(probe('choice-thick'))).toHaveAttribute('aria-checked', 'true')
    await close(scene)
  })
})

test.describe('the 44px touch floor', () => {
  // How far the element answers the pointer: from its center, 1px at a time, as long as the
  // element at that point is it or in it (a pseudo-element is its element's), up and down, left and right.
  const reach = (page, selector) => page.evaluate((sel) => {
    const el = document.querySelector(sel)
    el.scrollIntoView({ block: 'center', inline: 'center' })
    const box = el.getBoundingClientRect()
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    const hit = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && el.contains(found) }
    // (a sample at each half pixel, so a 44px area measures 22 on each side)
    const run = (dx, dy) => { let n = 0; while (n < 100 && hit(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
    return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1), box: { width: box.width, height: box.height } }
  }, selector)

  const SPOTS = [
    // [what, selector, which sides must be 44px]
    ['an interactive chip', probe('chip'), ['height', 'width']],
    ['a pill tab of a bar that scrolls', probe('tabs-pill-b'), ['height']],
    ['an underlined tab of a bar that scrolls', probe('tabs-underline-b'), ['height']],
    ['a tab of a bar that fills', probe('tabs-plain-b'), ['height', 'width']],
    ['a checkbox alone', probe('checkbox-alone'), ['height', 'width']],
    ['a checkbox with its label', 'label:has([data-probe="checkbox"])', ['height']],
    ['a radio with its label', 'label:has([data-probe="radio-s"])', ['height']],
    ['a choice', probe('choice-thick'), ['height']],
    ['the select trigger', probe('select'), ['height', 'width']]
  ]

  for (const [name, options] of [
    ['a phone (390px, touch)', { width: 390, height: 844, hasTouch: true, isMobile: true }],
    ['a tablet (1024px, touch): wider than the phone cut, coarse pointer only', { width: 1024, height: 768, hasTouch: true, isMobile: true }]
  ]) {
    test(`on ${name}: the pieces answer in at least 44px`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', options)
      const { page } = scene
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'the pointer is coarse').toBe(true)
      expect(await page.evaluate(() => matchMedia('(width < 576px)').matches)).toBe(options.width < PHONE)
      for (const [what, selector, sides] of SPOTS) {
        const found = await reach(page, selector)
        for (const side of sides) expect.soft(found[side], `${what}: ${side} (its box is ${found.box[side]}px)`).toBeGreaterThanOrEqual(44)
      }

      // the select's items and the sheet's handle (inside the layers)
      await page.locator(probe('select')).click()
      await page.locator('[data-slot=select-item]').first().waitFor()
      for (const item of await page.locator('[data-slot=select-item]').all()) {
        expect.soft((await item.boundingBox()).height, 'an item of the select list').toBeGreaterThanOrEqual(44)
      }
      await page.keyboard.press('Escape')
      await page.locator('[data-slot=select-content]').waitFor({ state: 'hidden' })

      await page.locator(probe('sheet-trigger')).click()
      await page.locator('[data-slot=sheet-handle]').waitFor()
      // the handle is in the DOM while the popup still waits below the screen (`data-starting-style`): measure once it has opened
      const popup = page.locator('[data-slot=sheet-content]')
      await expect(popup).not.toHaveAttribute('data-starting-style')
      await popup.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)))
      const handle = await reach(page, '[data-slot=sheet-handle]')
      expect.soft(handle.height, `the sheet's handle answers in ${handle.height}px (its box is ${handle.box.height}px)`).toBeGreaterThanOrEqual(44)
      await close(scene)
    })
  }

  test('the `end` slot of a choice: its button answers in 44px on a phone, is reachable above the row\'s touch area and does not toggle the row', async ({ browser }) => {
    const scene = await open(browser, 'cafe', { width: 390, height: 844, hasTouch: true, isMobile: true })
    const { page } = scene
    const button = page.locator(probe('choice-end-button'))
    await button.scrollIntoViewIfNeeded()
    const box = await button.boundingBox()
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)
    // the row's touch area (an `after` over the whole row) is not on top of it
    const top = await button.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) === el
    })
    expect(top, 'the point at the center of the button is the button').toBe(true)
    await button.tap()
    expect(await page.locator(probe('choice-end')).getAttribute('aria-checked')).toBe('false')
    await page.locator(probe('choice-end')).tap({ position: { x: 4, y: 4 } })
    expect(await page.locator(probe('choice-end')).getAttribute('aria-checked')).toBe('true')
    await close(scene)
  })

  test('with a mouse the floor does not apply: a chip is as high as the theme says', async ({ browser }) => {
    const scene = await open(browser, 'cafe')
    const { page } = scene
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)
    const chip = await expectedVars(page, 'chip')
    const found = await reach(page, probe('chip'))
    expect(found.height).toBeLessThan(44)
    expect(`${found.box.height}px`).toBe(chip['--ui-chip-height'])
    await close(scene)
  })
})

test.describe('reduced motion', () => {
  // the transition durations of an element, in seconds
  const durations = (page, selector, pseudo) => page.locator(selector).first().evaluate((el, ps) => getComputedStyle(el, ps).transitionDuration.split(',').map((value) => parseFloat(value)), pseudo)
  const seconds = (vars, name) => parseFloat(vars[name]) / 1000

  const spots = [
    ['a chip', probe('chip'), 'chip', '--ui-chip-motion-duration'],
    ['a tab', probe('tabs-pill-a'), 'tabs', '--ui-tabs-motion-duration', { variant: 'pill', size: 'md' }],
    ['a choice row', probe('choice-thick'), 'choice', '--ui-choice-motion-duration', { variant: 'default', radius: 'md' }],
    ['a checkbox mark', `${probe('checkbox')} [data-slot=checkbox-mark]`, 'checkbox', '--ui-checkbox-motion-duration'],
    ['a radio mark', `${probe('radio-s')} [data-slot=radio-mark]`, 'radio', '--ui-radio-motion-duration']
  ]

  test('with reduced motion there is no transition anywhere, even when the theme animates', async ({ browser }) => {
    const scene = await open(browser, 'animated', { reducedMotion: 'reduce' })
    const { page } = scene
    for (const [what, selector, component, variable, selection] of spots) {
      const vars = await expectedVars(page, component, selection)
      expect(seconds(vars, variable), `${what}: the theme animates it`).toBeGreaterThan(0)
      expect((await durations(page, selector)).every((value) => value === 0), `${what} has no transition`).toBe(true)
    }
    await page.locator(probe('popover-trigger')).click()
    await page.locator('[data-slot=popover-content]').waitFor()
    await page.waitForTimeout(400)
    expect((await durations(page, '[data-slot=popover-content]')).every((value) => value === 0), 'the popover has none').toBe(true)
    await page.keyboard.press('Escape')
    await page.locator('[data-slot=popover-content]').waitFor({ state: 'hidden' })
    await page.locator(probe('sheet-trigger')).click()
    await page.locator('[data-slot=sheet-content]').waitFor()
    await page.waitForTimeout(400)
    expect((await durations(page, '[data-slot=sheet-content]')).every((value) => value === 0), 'the sheet has none').toBe(true)
    await close(scene)
  })

  test('without a preference they run as long as the theme says (and not at all in a theme that does not animate them)', async ({ browser }) => {
    const moving = await open(browser, 'animated', { reducedMotion: 'no-preference' })
    for (const [what, selector, component, variable, selection] of spots) {
      const vars = await expectedVars(moving.page, component, selection)
      expect(await durations(moving.page, selector), `${what}: the theme's speed`).toContain(seconds(vars, variable))
    }
    const menu = await expectedVars(moving.page, 'popover')
    await moving.page.locator(probe('popover-trigger')).click()
    await moving.page.locator('[data-slot=popover-content]').waitFor()
    // (Base UI sets `transition: none` on the first frame of an opening layer)
    await expect.poll(() => durations(moving.page, '[data-slot=popover-content]'), 'the popover: the menu\'s speed').toContain(seconds(menu, '--ui-menu-motion-duration'))
    await moving.page.keyboard.press('Escape')
    await moving.page.locator('[data-slot=popover-content]').waitFor({ state: 'hidden' })
    const sheet = await expectedVars(moving.page, 'sheet')
    await moving.page.locator(probe('sheet-trigger')).click()
    await moving.page.locator('[data-slot=sheet-content]').waitFor()
    await expect.poll(() => durations(moving.page, '[data-slot=sheet-content]'), 'the sheet: the modal\'s speed').toContain(seconds(sheet, '--ui-modal-motion-duration'))
    await close(moving)

    const still = await open(browser, 'cafe', { reducedMotion: 'no-preference' })
    for (const [what, selector, component, variable, selection] of spots) {
      const vars = await expectedVars(still.page, component, selection)
      expect(seconds(vars, variable), `${what}: the theme does not animate it`).toBe(0)
      expect((await durations(still.page, selector)).every((value) => value === 0), `${what}: no transition`).toBe(true)
    }
    await close(still)
  })
})

test.describe('right to left', () => {
  for (const width of WIDTHS) {
    test(`at ${width}px: the page does not widen, and the icons and the close are on the logical side`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { width, rtl: true })
      const { page } = scene
      expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl')
      await noOverflow(page, `rtl at ${width}px`)

      // the side of an element's center against the center of its container: the end of the line is on the left
      const side = (selector, container) => page.evaluate(([sel, outer]) => {
        const el = document.querySelector(sel).getBoundingClientRect()
        const box = document.querySelector(outer).getBoundingClientRect()
        return el.left + el.width / 2 < box.left + box.width / 2 ? 'left' : 'right'
      }, [selector, container])
      expect(await side(`${probe('select')} [data-slot=select-icon]`, probe('select')), 'the select\'s arrow is at the end').toBe('left')
      expect(await side(`${probe('chip-status')} [data-slot=chip-status]`, probe('chip-status')), 'the chip\'s status glyph follows its label').toBe('left')

      await page.locator(probe('sheet-trigger')).click()
      await page.locator('[data-slot=sheet-content]').waitFor()
      expect(await side('[data-slot=sheet-content] [data-slot=dialog-close-button]', '[data-slot=sheet-content]'), 'the sheet\'s close is at the end').toBe('left')
      await noOverflow(page, `rtl sheet at ${width}px`)
      await page.keyboard.press('Escape')
      await page.locator('[data-slot=sheet-content]').waitFor({ state: 'hidden' })

      await close(scene)
    })
  }

  // The Sheet documents `side='right'` as the physical side, also in a right-to-left language.
  test('a sheet that opens from the right stays on the right, as documented', async ({ browser }) => {
    const scene = await open(browser, 'cafe', { rtl: true })
    const { page } = scene
    await page.locator(probe('sheet-right-trigger')).click()
    await page.locator('[data-slot=sheet-content]').waitFor()
    const box = await page.locator('[data-slot=sheet-content]').boundingBox()
    expect(box.x + box.width, 'its right edge is the window\'s').toBeGreaterThanOrEqual(1440 - 1)
    await noOverflow(page, 'rtl side sheet')
    await close(scene)
  })
})

test.describe('dragging the Sheet by its handle', () => {
  const drag = async (page, fraction) => {
    const sheet = await page.locator('[data-slot=sheet-content]').boundingBox()
    const handle = await page.locator('[data-slot=sheet-handle]').boundingBox()
    const x = handle.x + handle.width / 2
    const y = handle.y + handle.height / 2
    const distance = sheet.height * fraction
    await page.mouse.move(x, y)
    await page.mouse.down()
    // slowly, and at a stop before letting go: it is the distance that decides, not the speed of the throw
    const steps = 8
    for (let step = 1; step <= steps; step += 1) {
      await page.mouse.move(x, y + (distance * step) / steps)
      await page.waitForTimeout(60)
    }
    await page.waitForTimeout(400)
    const moved = (await page.locator('[data-slot=sheet-content]').boundingBox()).y - sheet.y
    await page.mouse.up()
    return { sheet, distance, moved }
  }

  test('a drag of more than half closes it, a short one does not', async ({ browser }) => {
    const scene = await open(browser, 'cafe', { width: 390, height: 844 })
    const { page } = scene
    await page.locator(probe('sheet-trigger')).click()
    await page.locator('[data-slot=sheet-content]').waitFor()
    await page.waitForTimeout(300)

    const home = (await page.locator('[data-slot=sheet-content]').boundingBox()).y
    const { sheet, distance, moved } = await drag(page, 0.2)
    expect(distance, 'a short drag').toBeLessThan(sheet.height / 2)
    expect(moved, 'the sheet followed the pointer while it was held').toBeGreaterThan(0)
    await page.waitForTimeout(300)
    await expect(page.locator('[data-slot=sheet-content]')).toBeVisible()
    expect((await page.locator('[data-slot=sheet-content]').boundingBox()).y, 'it came back to its place').toBeCloseTo(home, 0)

    const long = await drag(page, 0.7)
    expect(long.distance, 'a long drag').toBeGreaterThan(long.sheet.height / 2)
    await page.locator('[data-slot=sheet-content]').waitFor({ state: 'hidden', timeout: 5000 })
    await close(scene)
  })
})

const fieldGeometry = (el) => el.evaluate((node) => {
  const css = getComputedStyle(node)
  const n = (property) => parseFloat(css[property])
  const rect = node.getBoundingClientRect()
  let labelStart = null
  if (node.dataset.slot === 'select-trigger') {
    const label = node.firstElementChild.getBoundingClientRect()
    labelStart = css.direction === 'rtl' ? rect.right - label.right : label.left - rect.left
  }
  return {
    height: rect.height,
    width: rect.width,
    start: n('paddingInlineStart') + n('borderInlineStartWidth'),
    end: n('paddingInlineEnd') + n('borderInlineEndWidth'),
    top: n('paddingTop') + n('borderTopWidth'),
    inlineStart: n('paddingInlineStart'),
    paddingBottom: n('paddingBottom'),
    border: n('borderBottomWidth'),
    labelStart
  }
})

for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    for (const rtl of [false, true]) {
      for (const bottom of [false, true]) {
        test(`changed border weight preserves field geometry in ${theme}, ${width}, ${rtl ? 'RTL' : 'LTR'}, ${bottom ? 'bottom' : 'all'}`, async ({ browser }) => {
          const scene = await open(browser, theme, { width, rtl, borderStates: true, bottom })
          const { page } = scene
          const outside = page.locator(probe('outside'))
          for (const name of ['border-textarea', 'border-select']) {
            const field = page.locator(probe(name))
            await outside.focus()
            await outside.hover()
            const rest = await fieldGeometry(field)
            expect(rest.border).toBe(1)
            if (name === 'border-select') await field.press('ArrowDown')
            else await field.focus()
            const active = await fieldGeometry(field)
            expect(active.border).toBe(2)
            expect(active.start).toBe(rest.start)
            expect(active.end).toBe(rest.end)
            expect(active.height).toBe(rest.height)
            if (!bottom) expect(active.inlineStart).toBe(rest.inlineStart - 1)
            if (name === 'border-textarea') {
              expect(active.top).toBe(rest.top)
              expect(active.paddingBottom).toBe(rest.paddingBottom - 1)
            }
            if (name === 'border-select') {
              expect(active.labelStart).toBe(rest.labelStart)
              const list = page.getByRole('listbox')
              await list.getByRole('option', { name: 'Pickup' }).press('Escape')
              await expect(list).toBeHidden()
              await expect(field).toBeFocused()
            }
            await outside.focus()
            await expect(outside).toBeFocused()
            expect(await fieldGeometry(field)).toEqual(rest)
            if (name === 'border-textarea') {
              await field.hover()
              const hover = await fieldGeometry(field)
              expect(hover.border).toBe(3)
              expect(hover.start).toBe(rest.start)
              expect(hover.height).toBe(rest.height)
            }
          }
          await close(scene)
        })
      }
    }
  }
}

// The search fields (the leading-icon search, the text search with Clear, the one with the magnifier) keep
// the padding and the bottom border the theme gives each state, left to right and right to left, with the
// border all around or only under the field. The expected values are the theme's: the field's padding_x and icon
// (components.search_bar, inheriting components.input), the md, sm and xxxl spaces, and its three border widths.
// The room the decoration takes is kept at rest, hovered and focused (a long text never runs under the Clear
// action, the magnifier or the leading icon), and the border's change is taken from the padding so the text does
// not move.
for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    for (const rtl of [false, true]) {
      for (const bottom of [false, true]) {
        test(`search padding and border follow the theme in ${theme}, ${width}, ${rtl ? 'RTL' : 'LTR'}, ${bottom ? 'bottom' : 'all'}`, async ({ browser }) => {
          const scene = await open(browser, theme, { width, rtl, borderStates: true, bottom })
          const { page } = scene
          const outside = page.locator(probe('outside'))
          const field = await page.evaluate(() => window.expected('search_bar', { variant: 'default', radius: 'md', inherits: 'input' }))
          const lengths = (expressions) => page.evaluate((list) => list.map((expression) => {
            const box = document.body.appendChild(document.createElement('div'))
            box.style.width = expression
            const width = box.getBoundingClientRect().width
            box.remove()
            return width
          }), expressions)
          const [P, icon, md, sm, xxxl] = await lengths([field['--ui-input-padding-x'], field['--ui-input-icon-size'], 'var(--ot-space-md)', 'var(--ot-space-sm)', 'var(--ot-space-xxxl)'])
          const borderWidth = (border) => Number.parseFloat(border)
          const widths = { rest: borderWidth(field['--ui-input-border']), hover: borderWidth(field['--ui-input-hover-border']), focus: borderWidth(field['--ui-input-focus-border']) }
          // the three differ, so a border that does not follow its state is seen
          expect(new Set(Object.values(widths)).size).toBe(3)
          const room = md + icon + sm
          // the room each kind reserves at rest, at its start and its end (the others: the regular padding)
          const resting = { search: [room, P], clear: [P, xxxl], magnifier: [P, room] }
          const measure = (el) => el.evaluate((node) => {
            const style = getComputedStyle(node)
            return { start: Number.parseFloat(style.paddingInlineStart), end: Number.parseFloat(style.paddingInlineEnd), top: Number.parseFloat(style.paddingTop), bottom: Number.parseFloat(style.paddingBottom), border: Number.parseFloat(style.borderBottomWidth) }
          })
          const states = {
            rest: async () => { await outside.focus(); await outside.hover() },
            focus: async (el) => { await outside.hover(); await el.focus() },
            hover: async (el) => { await outside.focus(); await el.hover() }
          }
          for (const kind of ['search', 'clear', 'magnifier']) {
            const el = page.locator(probe(`border-${kind}`))
            for (const [state, enter] of Object.entries(states)) {
              await enter(el)
              const delta = widths[state] - widths.rest
              const [start, end] = resting[kind]
              const expected = bottom
                // a line under the field: no side borders, so the sides are the padding as it is, and the line's change
                // is made up above the text
                ? { start, end, top: Math.max(0, delta), bottom: Math.max(0, -delta), border: widths[state] }
                // the border all around: its change is taken from the sides, so the text keeps its place
                : { start: start - delta, end: end - delta, top: 0, bottom: 0, border: widths[state] }
              const got = await measure(el)
              for (const side of Object.keys(expected)) expect(got[side], `${kind} ${state} ${side}: ${JSON.stringify(got)} vs ${JSON.stringify(expected)}`).toBeCloseTo(expected[side], 0)
              // a long text: its column never reaches the decoration (the Clear button, the magnifier, the leading icon)
              await el.fill('a very long search text that runs past the end of the field '.repeat(3))
              await enter(el)
              const overlap = await el.evaluate((node) => {
                const css = getComputedStyle(node)
                const box = node.getBoundingClientRect()
                const column = { left: box.left + Number.parseFloat(css.borderLeftWidth) + Number.parseFloat(css.paddingLeft), right: box.right - Number.parseFloat(css.borderRightWidth) - Number.parseFloat(css.paddingRight) }
                const decorations = [...node.parentElement.querySelectorAll('[data-slot=input-prefix], [data-slot=input-suffix]')].map((item) => item.querySelector('button, svg') ?? item).map((item) => item.getBoundingClientRect())
                return decorations.map((item) => Math.min(column.right, item.right) - Math.max(column.left, item.left)).filter((width) => width > 0.5)
              })
              expect(overlap, `${kind} ${state}: the text column overlaps a decoration`).toEqual([])
              await el.fill(kind === 'search' ? 'Pizza' : kind === 'clear' ? 'Pizza' : '')
            }
          }
          await close(scene)
        })
      }
    }
  }
}

for (const theme of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    test(`the Categories arrow keeps its geometry despite larger store spacing in ${theme}, ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
      const scene = await open(browser, theme, { rtl, arrowVariant: true })
      const arrow = scene.page.locator('[data-slot=popover-arrow]')
      await expect(arrow).toHaveCSS('width', '14px')
      await expect(arrow).toHaveCSS('height', '8px')
      await expect(arrow).toHaveCSS('top', '-8px')
      await close(scene)
    })
  }
}

for (const theme of ['defaults', 'grill']) {
  for (const width of WIDTHS) {
    for (const rtl of [false, true]) {
      test(`migrated Select and Categories use the theme in ${theme}, ${width}, ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
        const phone = width < PHONE
        const scene = await open(browser, theme, { width, rtl, migratedVariants: true, hasTouch: phone })
        const { page } = scene
        const trigger = page.locator(probe('migrated-select'))
        const input = field(await expectedVars(page, 'input'), width)
        await paints(page, probe('migrated-select'), input, [...fieldSpec, ['height', 'height', '--ui-input-height']], { meaningful: 4 })
        await expect(trigger).toHaveAccessibleDescription('Pickup')
        await trigger.press('ArrowDown')
        const list = page.getByRole('listbox', { name: 'Delivery method' })
        await expect(list).toBeVisible()
        expect(await list.evaluate(node => Boolean(node.closest('[data-slot=sheet-content]')))).toBe(phone)
        const menu = await expectedVars(page, 'menu')
        if (!phone) await paints(page, '[data-slot=select-list]', menu, menuBox, { meaningful: 2 })
        const itemSelector = '[data-slot=select-item][aria-selected=true]'
        await paints(page, itemSelector, menu, [...itemText, ['padding', 'padding-inline-start', '--ui-menu-padding-x']], { meaningful: 1 })
        await paints(page, itemSelector, menu, [
          ['selected paint', 'background-color', '--ui-menu-item-selected'],
          ['painted height', 'height', '--ui-menu-item-height']
        ], { pseudo: '::before', meaningful: 2 })
        const selected = list.getByRole('option', { name: 'Pickup' })
        await expect(selected).toBeFocused()
        const bounds = await selected.boundingBox()
        expect(bounds.height).toBeGreaterThanOrEqual(phone ? 44 : parseFloat(menu['--ui-menu-item-height']))
        await selected.press('ArrowDown')
        await expect(list.getByRole('option', { name: 'Delivery' })).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(trigger).toBeFocused()
        await expect(trigger).toHaveAccessibleDescription('Delivery')

        const categories = page.getByRole('button', { name: 'Choose category' })
        await categories.press('Enter')
        const bowls = page.getByRole('button', { name: 'Bowls' })
        await expect(bowls).toBeVisible()
        if (phone) expect(await bowls.evaluate(node => Boolean(node.closest('[data-slot=sheet-content]')))).toBe(true)
        else await paints(page, '#categories-popover', menu, menuBox, { meaningful: 2 })
        await bowls.press('Escape')
        await expect(bowls).toBeHidden()
        await expect(categories).toBeFocused()
        const single = page.getByRole('group', { name: 'Student' })
        await expect(single).toHaveAttribute('aria-invalid', 'true')
        await expect(single).toHaveAccessibleDescription('Pickup')
        await paints(page, probe('invalid-single'), input, [['error border', 'border', '--ui-input-error-border', BORDER]], { meaningful: 1 })
        await noOverflow(page, 'migrated variants')
        await close(scene)
      })
    }
  }
}

for (const theme of ['defaults', 'grill']) {
  for (const rtl of [false, true]) {
    test(`Categories paints the arrow above a scrolling panel in ${theme}, ${rtl ? 'RTL' : 'LTR'}`, async ({ browser }) => {
      const scene = await open(browser, theme, { rtl, migratedVariants: true })
      const { page } = scene
      await page.getByRole('button', { name: 'Choose category' }).click()
      const panel = page.locator('#categories-popover')
      const arrow = panel.locator('[data-slot=popover-arrow]')
      await expect(arrow).toBeVisible()
      await expect.poll(() => arrow.evaluate((node) => {
        const rect = node.getBoundingClientRect()
        const y = rect.bottom - 2
        const panelRect = node.parentElement.getBoundingClientRect()
        return y < panelRect.top && document.elementFromPoint(rect.left + rect.width / 2, y) === node
      })).toBe(true)
      const scroll = panel.locator('[data-slot=popover-scroll]')
      expect(await scroll.evaluate((node) => {
        const overflowing = node.scrollHeight > node.clientHeight
        node.scrollTop = node.scrollHeight
        return overflowing && node.scrollTop > 0 && getComputedStyle(node).overflowY === 'auto'
      })).toBe(true)
      await close(scene)
    })
  }
}

for (const theme of ['defaults', 'grill']) {
  for (const outside of [false, true]) {
    test(`pointer-opened Select restores only owned focus during loading in ${theme} (outside: ${outside})`, async ({ browser }) => {
      const scene = await open(browser, theme, { rtl: true, migratedVariants: true })
      const { page } = scene
      const trigger = page.locator(probe('migrated-select'))
      const other = page.getByRole('button', { name: 'Choose category' })
      await trigger.click()
      await expect(trigger).toBeFocused()
      await expect(page.getByRole('listbox')).toBeVisible()
      if (outside) await other.focus()
      await page.evaluate(() => window.setMigrationLoading(true))
      await expect(page.getByRole('listbox')).toBeHidden()
      await expect(outside ? other : trigger.locator('..')).toBeFocused()
      await close(scene)
    })
  }
}
