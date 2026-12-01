import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The Choice family of implementation notes (action rows, balance rows with an icon and a trailing amount, switch
// rows, a card with actions out of its radiogroup) and the Switch, in a real Chromium against the
// app's own global CSS: what jsdom cannot say. No server: the fixture (pieces-choice.fixture.jsx) is
// bundled in memory and put in the page with setContent. Nothing here is a literal of a theme: what
// a piece paints is compared with the variable it declares, read in the page.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-choice.fixture.jsx')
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
const box = (page, selector) => page.locator(selector).first().boundingBox()
const style = (page, selector, name, pseudo) => page.locator(selector).first().evaluate((el, [prop, after]) => getComputedStyle(el, after).getPropertyValue(prop), [name, pseudo])
const variable = (page, selector, name) => page.locator(selector).first().evaluate((el, prop) => el.style.getPropertyValue(prop), name)
// A row is the control and its touch area (`::after`) lies over its content, so a click on the text or
// the amount lands on the row itself: click at the point, as a finger does, and not on the child
// (Playwright's own click refuses a target that something else covers).
const clickAt = async (page, selector) => {
  await page.locator(selector).first().scrollIntoViewIfNeeded() // (the mouse does not scroll)
  const { x, y, width, height } = await box(page, selector)
  await page.mouse.click(x + width / 2, y + height / 2)
}
const paint = (page, value) => page.evaluate((v) => window.paint(v), value)

for (const theme of STORES) {
  for (const width of WIDTHS) {
    test.describe(`${theme} at ${width}px`, () => {
      test('an action row acts with a click, Enter and Space, also on the current one, and the arrows do nothing', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const count = page.getByTestId('action-count')
        const card = page.getByTestId('action-card')
        const cash = page.getByTestId('action-cash')
        await expect(card).toHaveAttribute('aria-pressed', 'true')
        await card.click()
        await expect(count).toContainText('Opened 1 times')
        await card.focus()
        for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'End']) await page.keyboard.press(key)
        await expect(card).toBeFocused()
        await expect(count).toContainText('Opened 1 times')
        await page.keyboard.press('Enter')
        await expect(count).toContainText('Opened 2 times')
        await cash.focus()
        await page.keyboard.press(' ')
        await expect(count).toContainText('Opened 3 times')
        await expect(cash).toHaveAttribute('aria-pressed', 'true')
        await expect(card).toHaveAttribute('aria-pressed', 'false')
        // the row looks like a choice (at least the height of its size) and reaches 44 px to touch on a phone
        const minimum = parseFloat(await variable(page, '[data-testid=action-cash]', '--ui-choice-height'))
        expect((await box(page, '[data-testid=action-cash]')).height).toBeGreaterThanOrEqual(minimum - 0.5)
        if (width < 576) expect(parseFloat(await style(page, '[data-testid=action-cash]', 'height', '::after'))).toBeGreaterThanOrEqual(44 - 0.5)
        await close(scene)
      })

      test('a balance row has its icon first, the amount at the end, and the confirmed one has no indicator', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const row = await box(page, '[data-testid=balance-cash]')
        const amount = await box(page, '[data-testid=balance-cash] [data-slot=choice-trailing]')
        const icon = await box(page, '[data-testid=balance-cash] [data-slot=choice-icon]')
        const middle = row.x + row.width / 2
        expect(amount.x + amount.width / 2).toBeGreaterThan(middle)
        expect(icon.x + icon.width / 2).toBeLessThan(middle)
        await expect(page.locator('[data-testid=balance-confirmed] [data-slot=choice-indicator]')).toHaveCount(0)
        await expect(page.locator('[data-testid=balance-cash] [data-slot=choice-indicator]')).toHaveCount(await page.locator('[data-testid=balance-points] [data-slot=choice-indicator]').count())
        // a click on the amount toggles the row
        await clickAt(page, '[data-testid=balance-cash] [data-slot=choice-trailing]')
        await expect(page.getByTestId('balance-cash')).toHaveAttribute('aria-checked', 'false')
        await close(scene)
      })

      test('a switch row is one target: its text toggles it, the thumb moves and the track takes the theme\'s color', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const row = page.getByTestId('switch-sms')
        const track = '[data-testid=switch-sms] [data-slot=switch-mark]'
        const thumb = '[data-testid=switch-sms] [data-slot=switch-thumb]'
        const off = await paint(page, await variable(page, '[data-testid=switch-sms]', '--ui-switch-off'))
        const on = await paint(page, await variable(page, '[data-testid=switch-sms]', '--ui-switch-on'))
        await expect(row).toHaveAttribute('aria-checked', 'false')
        expect(await style(page, track, 'background-color')).toBe(off)
        const before = await box(page, thumb)
        await clickAt(page, '[data-testid=switch-sms] [data-slot=choice-title]')
        await expect(row).toHaveAttribute('aria-checked', 'true')
        expect(await style(page, track, 'background-color')).toBe(on)
        const after = await box(page, thumb)
        expect(after.x).toBeGreaterThan(before.x)
        // the track is the height of the theme's switch and 40:26 wide
        const mark = await box(page, track)
        const height = parseFloat(await variable(page, '[data-testid=switch-sms]', '--ui-switch-height'))
        expect(mark.height).toBeCloseTo(height, 0)
        expect(mark.width).toBeCloseTo(height * 40 / 26, 0)
        // space toggles it too
        await row.focus()
        await page.keyboard.press(' ')
        await expect(row).toHaveAttribute('aria-checked', 'false')
        await close(scene)
      })

      test('the standalone switch is 44 px to touch and a disabled one does not move', async ({ browser }) => {
        const scene = await open(browser, theme, { width, hasTouch: true })
        const { page } = scene
        const target = page.getByTestId('switch-off')
        expect(parseFloat(await style(page, '[data-testid=switch-off]', 'height', '::after'))).toBeGreaterThanOrEqual(44 - 0.5)
        await target.click()
        await expect(target).toHaveAttribute('aria-checked', 'true')
        const disabled = page.getByTestId('switch-disabled')
        await disabled.click({ force: true })
        await expect(disabled).toHaveAttribute('aria-checked', 'false')
        await close(scene)
      })

      test('a card with actions out of its radiogroup: its actions lie on the row, and the row is hovered with them', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const row = await box(page, '[data-testid=address-work]')
        const actions = await box(page, '[data-testid=address-actions-work]')
        expect(Math.abs(actions.y - row.y)).toBeLessThan(1)
        expect(Math.abs(actions.height - row.height)).toBeLessThan(1)
        expect(Math.abs(actions.x - row.x)).toBeLessThan(1)
        // the radio is the card's text, the indicator is drawn and follows the selection
        const radio = page.getByTestId('address-radio-home')
        await expect(radio).toHaveAttribute('aria-checked', 'true')
        for (const [id, name] of [['home', '--ui-radio-checked'], ['work', '--ui-radio-unchecked']]) {
          const wanted = await paint(page, await variable(page, `[data-testid=address-${id}] [data-slot=choice-indicator]`, name))
          expect(await style(page, `[data-testid=address-${id}] [data-slot=radio-mark]`, 'color')).toBe(wanted)
        }
        // hover on the actions paints the row as hovered (the theme's hover background)
        const hover = await variable(page, '[data-testid=address-work]', '--ui-choice-hover')
        const resting = await style(page, '[data-testid=address-work]', 'background-color')
        await page.getByRole('button', { name: 'Edit work' }).hover()
        await expect(page.getByTestId('address-work')).toHaveAttribute('data-hovered', '')
        if (hover) expect(await style(page, '[data-testid=address-work]', 'background-color')).toBe(await paint(page, hover))
        else expect(await style(page, '[data-testid=address-work]', 'background-color')).toBe(resting)
        await close(scene)
      })
    })
  }
}

test('right to left: the trailing amount and the thumb mirror', async ({ browser }) => {
  const scene = await open(browser, 'defaults', { rtl: true })
  const { page } = scene
  const row = await box(page, '[data-testid=balance-cash]')
  const amount = await box(page, '[data-testid=balance-cash] [data-slot=choice-trailing]')
  const icon = await box(page, '[data-testid=balance-cash] [data-slot=choice-icon]')
  const middle = row.x + row.width / 2
  expect(amount.x + amount.width / 2).toBeLessThan(middle)
  expect(icon.x + icon.width / 2).toBeGreaterThan(middle)
  const sms = page.getByTestId('switch-sms')
  const before = await box(page, '[data-testid=switch-sms] [data-slot=switch-thumb]')
  await sms.click()
  const after = await box(page, '[data-testid=switch-sms] [data-slot=switch-thumb]')
  expect(after.x).toBeLessThan(before.x)
  await close(scene)
})
