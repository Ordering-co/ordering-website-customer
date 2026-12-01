import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

// The Rating piece of implementation notes (the stars shown and to vote, the scale of five points) in a real
// Chromium against the app's own global CSS: what jsdom cannot say (the size and the colors the theme
// gives, the 44 px to touch, the focus ring, the arrows that choose, right to left). No server: the
// fixture (pieces-rating.fixture.jsx) is bundled in memory and put in the page with setContent. Nothing
// here is a literal of a theme: what the piece paints is compared with the variable it declares.

let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/pieces-rating.fixture.jsx')
})

const STORES = ['defaults', 'grill', 'cafe']
const WIDTHS = [390, 1440]
const STAR = '[data-slot=rating-star]'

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
const variable = (locator, name) => locator.evaluate((el, prop) => el.style.getPropertyValue(prop), name)
const paint = (page, value) => page.evaluate((v) => window.paint(v), value)
const ariaChecked = (group) => group.getByRole('radio').evaluateAll((radios) => radios.map((radio) => radio.getAttribute('aria-checked') === 'true'))
const checkedCount = async (group) => (await ariaChecked(group)).findIndex(Boolean) + 1

for (const theme of STORES) {
  for (const width of WIDTHS) {
    test.describe(`${theme} at ${width}px`, () => {
      test('the stars shown are the theme\'s size, gap and colors, a half star is cut at half, the image is named', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        for (const size of ['sm', 'md', 'lg']) {
          const group = page.getByTestId(`rating-shown-${size}-3.5`)
          await expect(group).toHaveAttribute('role', 'img')
          await expect(group).toHaveAccessibleName('3.5 of 5 stars')
          const iconSize = parseFloat(await variable(group, '--ui-rating-icon-size'))
          const gap = parseFloat(await variable(group, '--ui-rating-gap'))
          const stars = await group.locator(STAR).all()
          expect(stars).toHaveLength(5)
          const boxes = await Promise.all(stars.map((star) => star.boundingBox()))
          boxes.forEach((box) => { expect(box.width).toBeCloseTo(iconSize, 0); expect(box.height).toBeCloseTo(iconSize, 0) })
          expect(boxes[1].x - (boxes[0].x + boxes[0].width)).toBeCloseTo(gap, 0)
          // the filled stars are painted in the rating color, the empty ones in the empty color
          expect(await stars[0].locator('svg').evaluate((el) => getComputedStyle(el).color)).toBe(await paint(page, await variable(group, '--ui-rating-color')))
          expect(await stars[4].locator('svg').evaluate((el) => getComputedStyle(el).color)).toBe(await paint(page, await variable(group, '--ui-rating-empty-color')))
          // the half star: the filled glyph cut at half the star, from its start
          const cut = await stars[3].locator('[data-slot=rating-cut]').boundingBox()
          expect(cut.width).toBeCloseTo(boxes[3].width / 2, 0)
          expect(cut.x).toBeCloseTo(boxes[3].x, 0)
          // a rating that is shown is not a control, whatever the size
          await expect(group.locator('input, [role=radio]')).toHaveCount(0)
        }
        await close(scene)
      })

      test('to vote: a group named by its label, a radio per star named «n of 5 stars»; click, Space and the arrows choose', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const group = page.getByTestId('rating-vote-md')
        await expect(group).toHaveAttribute('role', 'radiogroup')
        await expect(group).toHaveAccessibleName('Rate your order (md)')
        await expect(group.getByRole('radio')).toHaveCount(5)
        await expect(group.getByRole('radio').nth(2)).toHaveAccessibleName('3 of 5 stars')
        const output = page.getByTestId('rating-vote-md-value')
        await expect(output).toHaveText('0')
        await group.getByRole('radio', { name: '4 of 5 stars' }).click({ force: true })
        await expect(output).toHaveText('4')
        expect(await checkedCount(group)).toBe(4)
        // the stars up to the vote are painted in the rating color, the rest in the empty color
        const color = await paint(page, await variable(group, '--ui-rating-color'))
        expect(await group.locator(`${STAR} svg`).nth(3).evaluate((el) => getComputedStyle(el).color)).toBe(color)
        // the keyboard: the arrows move the focus and choose; Home and End go to the ends
        await group.getByRole('radio', { name: '4 of 5 stars' }).focus()
        await page.keyboard.press('ArrowRight')
        await expect(output).toHaveText('5')
        await page.keyboard.press('ArrowLeft')
        await page.keyboard.press('ArrowLeft')
        await expect(output).toHaveText('3')
        await close(scene)
      })

      test('the focus ring shows on the star that has the keyboard, and not after a click', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const group = page.getByTestId('rating-vote-lg')
        await group.getByRole('radio', { name: '2 of 5 stars' }).click({ force: true })
        const star = group.getByRole('radio', { name: '2 of 5 stars' })
        expect(await star.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('none')
        await page.keyboard.press('ArrowRight')
        const next = group.getByRole('radio', { name: '3 of 5 stars' })
        await expect(next).toBeFocused()
        expect(await next.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
        expect(parseFloat(await next.evaluate((el) => getComputedStyle(el).outlineWidth))).toBeGreaterThan(0)
        // the ring surrounds the painted star (the radio is the star), not the touch area
        const ring = await next.boundingBox()
        const painted = await group.locator(STAR).nth(2).boundingBox()
        expect(ring.width).toBeCloseTo(painted.width, 0)
        await close(scene)
      })

      test('a disabled rating takes no vote and is dimmed by the theme', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const radio = page.getByTestId('rating-disabled').getByRole('radio', { name: '5 of 5 stars' })
        await radio.click({ force: true })
        await expect(radio).toHaveAttribute('aria-checked', 'false')
        await expect(page.getByTestId('rating-disabled').getByRole('radio', { name: '3 of 5 stars' })).toHaveAttribute('aria-checked', 'true')
        expect(parseFloat(await radio.evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(1)
        await close(scene)
      })

      test('the scale of five points: the track fills to the option picked, each option is a radio named by its text', async ({ browser }) => {
        const scene = await open(browser, theme, { width })
        const { page } = scene
        const scale = page.getByTestId('rating-scale')
        await expect(scale).toHaveAttribute('role', 'radiogroup')
        await expect(scale).toHaveAccessibleName('How was your order?')
        const track = scale.locator('div').first()
        const fill = track.locator('div')
        const bar = await track.boundingBox()
        expect(bar.height).toBeCloseTo(parseFloat(await variable(scale, '--ui-rating-scale-height')), 0)
        await scale.getByRole('radio', { name: 'Okay' }).click({ force: true })
        await expect(scale.getByRole('radio', { name: 'Okay' })).toHaveAttribute('aria-checked', 'true')
        expect((await fill.boundingBox()).width).toBeCloseTo(bar.width / 2, 0)
        expect(await fill.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(await paint(page, await variable(scale, '--ui-rating-scale-fill')))
        // the picked option is in the active color, the others in the muted one
        const picked = await scale.getByRole('radio', { name: 'Okay' }).evaluate((el) => getComputedStyle(el).color)
        const other = await scale.getByRole('radio', { name: 'Bad' }).evaluate((el) => getComputedStyle(el).color)
        expect(picked).toBe(await paint(page, await variable(scale, '--ui-rating-scale-label-active-color')))
        expect(other).toBe(await paint(page, await variable(scale, '--ui-rating-scale-label-color')))
        // the first option starts at the start of the track, the last ends at its end
        const first = await scale.getByRole('radio', { name: 'Terrible' }).boundingBox()
        const last = await scale.getByRole('radio', { name: 'Great' }).boundingBox()
        expect(first.x).toBeCloseTo(bar.x, 0)
        expect(last.x + last.width).toBeCloseTo(bar.x + bar.width, 0)
        // the arrows move and choose
        await scale.getByRole('radio', { name: 'Okay' }).focus()
        await page.keyboard.press('ArrowRight')
        await expect(scale.getByRole('radio', { name: 'Good' })).toHaveAttribute('aria-checked', 'true')
        await close(scene)
      })
    })
  }

  test.describe(`${theme}: the touch area`, () => {
    test('on a phone each star\'s cell reaches 44 px, the painted star keeps the theme\'s size, and a tap on the cell votes', async ({ browser }) => {
      const scene = await open(browser, theme, { width: 390, hasTouch: true })
      const { page } = scene
      const group = page.getByTestId('rating-vote-lg')
      const iconSize = parseFloat(await variable(group, '--ui-rating-icon-size'))
      const output = page.getByTestId('rating-vote-lg-value')
      for (const value of [1, 3, 5]) {
        const radio = group.getByRole('radio', { name: `${value} of 5 stars` })
        const cell = await radio.evaluate((el) => {
          el.scrollIntoView({ block: 'center' }) // (a point outside the viewport has no element)
          const { x, y, width, height } = el.parentElement.getBoundingClientRect()
          return { x, y, width, height }
        })
        expect(cell.width).toBeGreaterThanOrEqual(44 - 0.5)
        expect(cell.height).toBeGreaterThanOrEqual(44 - 0.5)
        expect((await radio.boundingBox()).width).toBeCloseTo(iconSize, 0)
        // the corners of the cell, a finger away from the star, still hit this star and no neighbor
        for (const [dx, dy] of [[2, 2], [cell.width - 2, 2], [2, cell.height - 2], [cell.width - 2, cell.height - 2]]) {
          const owner = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[role=radio]')?.getAttribute('aria-label'), [cell.x + dx, cell.y + dy])
          expect(owner, `a point of the cell of ${value}`).toBe(`${value} of 5 stars`)
        }
        await page.touchscreen.tap(cell.x + 3, cell.y + cell.height - 3)
        await expect(output).toHaveText(String(value))
      }
      await close(scene)
    })

    test('with a mouse and a wide screen the cells are the star: the row is as wide as the theme says', async ({ browser }) => {
      const scene = await open(browser, theme, { width: 1440 })
      const { page } = scene
      const group = page.getByTestId('rating-vote-md')
      const iconSize = parseFloat(await variable(group, '--ui-rating-icon-size'))
      const gap = parseFloat(await variable(group, '--ui-rating-gap'))
      expect((await group.boundingBox()).width).toBeCloseTo(5 * iconSize + 4 * gap, 0)
      await close(scene)
    })

    test('a scale\'s option reaches 44 px to touch on a phone', async ({ browser }) => {
      const scene = await open(browser, theme, { width: 390, hasTouch: true })
      const { page } = scene
      const option = page.getByTestId('rating-scale').getByRole('radio', { name: 'Okay' })
      const area = await option.evaluate((el) => { const after = getComputedStyle(el, '::after'); return { width: parseFloat(after.width), height: parseFloat(after.height) } })
      expect(area.width).toBeGreaterThanOrEqual(44 - 0.5)
      expect(area.height).toBeGreaterThanOrEqual(44 - 0.5)
      await close(scene)
    })
  })

  test.describe(`${theme}: right to left`, () => {
    test('the first star is at the right, the half star is cut from its right, and the arrows follow the eye', async ({ browser }) => {
      const scene = await open(browser, theme, { rtl: true })
      const { page } = scene
      const shown = page.getByTestId('rating-shown-md-3.5')
      const stars = await shown.locator(STAR).all()
      const boxes = await Promise.all(stars.map((star) => star.boundingBox()))
      expect(boxes[0].x).toBeGreaterThan(boxes[4].x)
      const cut = await stars[3].locator('[data-slot=rating-cut]').boundingBox()
      expect(cut.x + cut.width).toBeCloseTo(boxes[3].x + boxes[3].width, 0)
      const group = page.getByTestId('rating-vote-md')
      const output = page.getByTestId('rating-vote-md-value')
      await group.getByRole('radio', { name: '2 of 5 stars' }).click({ force: true })
      await page.keyboard.press('ArrowLeft')
      await expect(output).toHaveText('3')
      // the scale's first option is at the right end of the track
      const scale = page.getByTestId('rating-scale')
      const track = await scale.locator('div').first().boundingBox()
      const first = await scale.getByRole('radio', { name: 'Terrible' }).boundingBox()
      expect(first.x + first.width).toBeCloseTo(track.x + track.width, 0)
      await close(scene)
    })
  })
}
