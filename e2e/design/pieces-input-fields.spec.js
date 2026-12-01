import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The field pieces of implementation notes (InputCode, InputPhone, SdkField, and the wide suffix of Input) in a real
// Chromium, against the app's own global CSS: what jsdom cannot say. No server: the fixture
// (pieces-input-fields.fixture.jsx: the real ThemeProvider around the showcase sections) is bundled in memory
// and put in the page with setContent. What a piece must paint is what `componentVars` answers for the theme
// the page really has (`window.expected`); `window.compare` puts that CSS on a probe element and asks the
// browser whether the piece paints the same.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-input-fields.fixture.jsx')
})

const STORES = ['defaults', 'grill']
const WIDTHS = [390, 1440]
const PHONE = 576 // the cut of `ui:max-mobile:` (a media query of the stylesheet, not a theme value)
const TOUCH = 44 // the touch area every control reserves (the accessibility floor)
const FLAG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="teal"/></svg>'

const open = async (browser, themeId, { width = 1440, height = 900, rtl = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' })
  // the flags are the library's pictures on its CDN: the page does not depend on the network
  await ctx.route(/country-flag-icons/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: FLAG }))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error}`))
  page.on('console', (message) => message.type() === 'error' && errors.push(`console: ${message.text()}`))
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${bundle.css}</style></head><body></body></html>`)
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(([id, options]) => window.mountScene(id, options), [themeId, { rtl }])
  return { page, ctx, errors, width, rtl }
}
const close = async ({ ctx, errors }) => {
  expect(errors, 'the console and the page have no errors').toEqual([])
  await ctx.close()
}

const expectedVars = (page, component, selection) => page.evaluate(([c, s]) => window.expected(c, s), [component, selection])
const noOverflow = async (page, what) => {
  const { scroll, client } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }))
  expect(scroll, `${what}: the page is not wider than the window (${scroll} > ${client})`).toBeLessThanOrEqual(client)
}

// One check is `[name, cssProperty, variable | [variables, first one declared wins], longhands to read]`.
// A variable the theme leaves null declares nothing and the check is skipped.
const checksOf = (vars, spec) => spec.flatMap(([name, prop, names, read]) => {
  const value = [].concat(names).map((variable) => vars[variable]).find((found) => found !== undefined)
  return value === undefined ? [] : [{ name, prop, value, read }]
})
const paints = async (page, selector, vars, spec, { meaningful = 2 } = {}) => {
  const result = await page.evaluate(([sel, checks]) => window.compare(sel, checks), [selector, checksOf(vars, spec)])
  expect(result.missing, `${selector} is on the page`).toBeUndefined()
  expect(result.mismatches, `${selector} paints what the theme says`).toEqual([])
  expect(result.meaningful, `${selector}: checks that differ from a bare element`).toBeGreaterThanOrEqual(meaningful)
}
const px = (value) => parseFloat(value)
const style = (locator, property) => locator.evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)

const BORDER = ['border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color']
const BOX = [
  ['background', 'background-color', '--ui-input-background'],
  ['radius', 'border-top-left-radius', '--ui-input-radius'],
  ['shadow', 'box-shadow', '--ui-input-shadow']
]
const resting = [...BOX, ['border', 'border', '--ui-input-border', BORDER]]
const errored = [...BOX, ['error border', 'border', ['--ui-input-error-border', '--ui-input-border'], BORDER]]
const focused = [...BOX, ['focus border', 'border', ['--ui-input-focus-border', '--ui-input-border'], BORDER]]

for (const theme of STORES) {
  for (const width of WIDTHS) {
    for (const rtl of [false, true]) {
      const where = `${theme} ${width}px RTL=${rtl}`

      test(`InputCode paints the code size of the theme and works from the keyboard · ${where}`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, rtl })
        const { page } = scene
        const code = await expectedVars(page, 'input', { variant: 'default', size: 'code', radius: 'md' })
        const group = page.locator('[data-testid=code-default]')
        const boxes = group.getByRole('textbox')
        await expect(boxes).toHaveCount(4)

        await paints(page, '[data-testid=code-default] input', code, [...resting, ['width', 'width', '--ui-input-width'], ['height', 'height', '--ui-input-height']], { meaningful: 3 })
        // the gap is fluid (implementation notes M5: it gives way before the boxes shrink on a narrow screen), so measure the
        // space really left between two boxes: the theme's gap when there is room for it
        const [b0, b1] = [await boxes.nth(0).boundingBox(), await boxes.nth(1).boundingBox()]
        const gapSeen = rtl ? b0.x - (b1.x + b1.width) : b1.x - (b0.x + b0.width)
        expect(Math.abs(gapSeen - px(code['--ui-input-gap'])), 'the boxes are the theme\'s gap apart').toBeLessThanOrEqual(0.5)
        expect(await style(boxes.first(), 'text-align'), 'the digit is centered').toBe('center')
        expect(px(await style(boxes.first(), 'width')), 'a box is no narrower than the touch area').toBeGreaterThanOrEqual(Math.min(px(code['--ui-input-width']), TOUCH))
        const [first, second] = [await boxes.nth(0).boundingBox(), await boxes.nth(1).boundingBox()]
        expect(first.x > second.x, 'the first box is at the start of the line').toBe(rtl)
        await paints(page, '[data-testid=code-invalid] input', code, errored)

        // typing moves on, Backspace on an empty box goes back and clears the previous, the arrows follow what is seen
        const [back, next] = rtl ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight']
        await boxes.first().click()
        await page.keyboard.type('123')
        await expect(page.getByTestId('input-code-value')).toHaveText('123')
        await expect(boxes.nth(3)).toBeFocused()
        await page.keyboard.press('Backspace')
        await expect(page.getByTestId('input-code-value')).toHaveText('12')
        await expect(boxes.nth(2)).toBeFocused()
        await page.keyboard.press(back)
        await expect(boxes.nth(1)).toBeFocused()
        await page.keyboard.press(next)
        await expect(boxes.nth(2)).toBeFocused()

        // pasting the whole code, as a phone offers it
        await boxes.nth(2).evaluate((el) => {
          const data = new DataTransfer()
          data.setData('text', '4821')
          el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
        })
        await expect(page.getByTestId('input-code-value')).toHaveText('4821')
        await expect(boxes.nth(3)).toBeFocused()
        await expect(boxes.nth(0)).toHaveValue('4')
        await expect(boxes.first()).toHaveAttribute('autocomplete', 'one-time-code')

        await expect(group.getByRole('textbox').last()).toBeEnabled()
        await expect(page.locator('[data-testid=code-disabled] input').first()).toBeDisabled()
        await noOverflow(page, `code ${where}`)
        await close(scene)
      })

      test(`InputPhone is the theme's field with a country control beside it · ${where}`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, rtl })
        const { page } = scene
        const input = await expectedVars(page, 'input', { variant: 'default', radius: 'md' })
        // (below the phone cut a field's text is at least 16px, so a phone does not zoom in)
        const text = width < PHONE ? { ...input, '--field-size': `max(${input['--ui-input-text-size']}, 16px)` } : { ...input, '--field-size': input['--ui-input-text-size'] }
        const number = page.getByTestId('phone-default')
        const country = page.locator('[data-slot=input-phone-country]').first()

        await paints(page, '[data-testid=phone-default]', text, [...resting, ['color', 'color', '--ui-input-text-color'], ['font-size', 'font-size', '--field-size'], ['height', 'height', '--ui-input-height'], ['padding', 'padding-left', '--ui-input-padding-x']], { meaningful: 4 })
        await paints(page, '[data-slot=input-phone-country]', input, resting, { meaningful: 2 })
        const [numberBox, countryBox] = [await number.boundingBox(), await country.boundingBox()]
        expect(countryBox.height, 'the country control is as tall as the number').toBeCloseTo(numberBox.height, 0)
        expect(countryBox.x < numberBox.x, 'the country control is at the start of the line').toBe(!rtl)
        await expect(country.locator('img')).toHaveAttribute('src', /\/US\.svg$/)
        await expect(page.getByTestId('input-phone-value')).toHaveText('+12133734253')

        // the select is the platform's, invisible over the flag
        const select = country.getByRole('combobox', { name: 'Country' })
        expect(await style(select, 'opacity')).toBe('0')
        // (it fills the padding box of the control, inside its border)
        const gap = await select.evaluate((el) => { const box = el.getBoundingClientRect(); const parent = el.parentElement.getBoundingClientRect(); return Math.max(parent.width - box.width, parent.height - box.height) })
        expect(gap, 'only the border is left outside the select').toBeLessThanOrEqual(2 * px(input['--ui-input-border']) + 1)
        await select.selectOption('FR')
        await expect(country.locator('img')).toHaveAttribute('src', /\/FR\.svg$/)

        // the keyboard focus of the invisible select shows on the control (the app's ring)
        await number.focus()
        await page.keyboard.press('Shift+Tab')
        await expect(select).toBeFocused()
        // (a theme whose focus border is its own indicator shows that border instead of the ring)
        if (input['--ui-input-focus-border'] === undefined) expect(await style(country, 'outline-style'), 'the focus ring is drawn on the country control').toBe('solid')
        else await paints(page, '[data-slot=input-phone-country]', input, focused, { meaningful: 2 })

        // the number starts at the start of the line, as every field, unless `align='center'` says so (a piece's option, not a container's rule)
        expect(await style(number, 'text-align')).toBe('start')
        expect(await style(page.getByTestId('phone-centered'), 'text-align')).toBe('center')

        await paints(page, '[data-testid=phone-invalid]', input, errored)
        await expect(page.getByTestId('phone-disabled')).toBeDisabled()
        expect(await style(page.locator('[data-testid=phone-disabled]').locator('xpath=ancestor::*[@data-slot="input-phone"]').locator('[data-slot=input-phone-country]'), 'cursor')).toBe('not-allowed')
        await noOverflow(page, `phone ${where}`)
        await close(scene)
      })

      test(`SdkField gives an SDK's control the box, label, focus and error of the field · ${where}`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, rtl })
        const { page } = scene
        const input = await expectedVars(page, 'input', { variant: 'default', radius: 'md' })
        const field = await expectedVars(page, 'field')
        const box = page.locator('[data-slot=sdk-field-box]').first()

        await paints(page, '[data-slot=sdk-field-box]', input, [...resting, ['padding', 'padding-left', '--ui-input-padding-x']], { meaningful: 3 })
        expect(px(await style(box, 'min-height')), 'the box is as tall as a field').toBe(px(input['--ui-input-height']))
        const label = page.locator('[data-slot=sdk-field-label]').first()
        await paints(page, '[data-slot=sdk-field-label]', field, [
          ['color', 'color', '--ui-field-label-color'],
          ['font-size', 'font-size', '--ui-field-label-size'],
          ['font-weight', 'font-weight', '--ui-field-label-weight'],
          ['gap to the control', 'margin-bottom', '--ui-field-label-gap']
          // (the probe takes the element's font size, and the label's color may be the page's own: those two can match a bare element)
        ], { meaningful: 2 })
        await expect(label).toHaveAttribute('for', 'sdk-card')

        // the focus is the SDK's: while it is inside the box, the box shows the theme's focus border
        await page.getByTestId('sdk-frame').first().focus()
        await paints(page, '[data-slot=sdk-field-box]', input, focused, { meaningful: 2 })
        await page.getByTestId('sdk-frame').first().blur()

        // the error marks the box and says it under the field
        await paints(page, '[data-slot=sdk-field-box][data-invalid]', input, errored, { meaningful: 2 })
        await paints(page, '[data-slot=sdk-field-error]', field, [
          ['color', 'color', '--ui-field-error-color'],
          ['font-size', 'font-size', '--ui-field-error-size'],
          ['gap from the control', 'margin-top', '--ui-field-message-gap']
        ], { meaningful: 2 })
        await expect(page.getByRole('alert').first()).toHaveText('Your card number is incomplete.')

        // an input the SDK creates is the box itself
        const places = page.getByTestId('sdk-places')
        await paints(page, '[data-testid=sdk-places]', input, [...errored, ['height', 'height', '--ui-input-height']], { meaningful: 3 })
        await expect(places).toHaveAttribute('aria-invalid', 'true')
        await expect(places).toHaveAttribute('aria-describedby', /.+/)

        // what Stripe is given is the theme's text
        const options = JSON.parse(await page.getByTestId('sdk-stripe-options').textContent())
        expect(options.style.base.color).toBe(input['--ui-input-text-color'])
        expect(options.style.base.fontFamily).toBe(input['--ui-input-text-family'])
        expect(options.style.base['::placeholder'].color).toBe(input['--ui-input-placeholder'])
        await noOverflow(page, `sdk field ${where}`)
        await close(scene)
      })

      test(`Input suffixWide reserves the width of a stepper and gives each control a touch slot · ${where}`, async ({ browser }) => {
        const scene = await open(browser, theme, { width, rtl })
        const { page } = scene
        const input = await expectedVars(page, 'input', { variant: 'default', radius: 'md' })
        const wide = page.locator('[data-probe=wide]')
        const suffix = wide.locator('xpath=..').locator('[data-slot=input-suffix]')
        await expect(suffix.getByRole('button')).toHaveCount(2)

        const [fieldBox, suffixBox] = [await wide.boundingBox(), await suffix.boundingBox()]
        // (the field's room follows the suffix once the browser has measured it)
        await expect.poll(async () => px(await style(wide, 'padding-inline-end')), 'the text stops before the stepper').toBeGreaterThanOrEqual(suffixBox.width)
        expect(suffixBox.x >= fieldBox.x && suffixBox.x + suffixBox.width <= fieldBox.x + fieldBox.width, 'the stepper is inside the field').toBe(true)
        expect(rtl ? suffixBox.x - fieldBox.x : fieldBox.x + fieldBox.width - suffixBox.x - suffixBox.width, 'the stepper is at the end of the line').toBeLessThanOrEqual(px(input['--ui-input-icon-gap']) + 1)

        // each button has a slot of at least the touch area on a phone (its box and its margins), and the slots do not overlap
        const slots = await suffix.evaluate((el) => [...el.querySelectorAll(':scope > button')].map((button) => {
          const box = button.getBoundingClientRect()
          const margin = getComputedStyle(button)
          return [box.x - parseFloat(margin.marginLeft), box.width + parseFloat(margin.marginLeft) + parseFloat(margin.marginRight)]
        }))
        expect(slots).toHaveLength(2)
        for (const [, slotWidth] of slots) expect(slotWidth, 'a control\'s slot').toBeGreaterThanOrEqual(width < PHONE ? TOUCH : 1)
        const ordered = [...slots].sort((a, b) => a[0] - b[0])
        expect(ordered[1][0], 'the slots do not overlap').toBeGreaterThanOrEqual(ordered[0][0] + ordered[0][1] - 0.5)

        // a plain icon suffix still reserves what it did
        const icon = page.locator('[data-probe=icon]')
        expect(px(await style(icon, 'padding-inline-end'))).toBeCloseTo(px(input['--ui-input-padding-x']) + px(input['--ui-input-icon-size']) + px(input['--ui-input-icon-gap']), 0)
        await noOverflow(page, `wide suffix ${where}`)
        await close(scene)
      })
    }
  }
}
