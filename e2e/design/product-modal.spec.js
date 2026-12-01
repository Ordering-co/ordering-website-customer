import { expect, test } from '@playwright/test'
import {
  ADD, CHIP, CLOSE, LAYOUTS, STORES, WIDTHS, WINDOW,
  buildProductModalFixture, close, expectedVars, noOverflow, openWindow, pick
} from './product-modal-test-utils.js'
import { expectNoOverlap, expectRowAligned } from './geometry.helper.js'

// implementation notes, the product window in a real Chromium, against the app's own global CSS: what jsdom
// cannot say. The page (product-modal.fixture.jsx) is the preview's section: ProductModal around
// the real ProductForm and its controller, a store's product and an opener. No server: the fixture
// is bundled in memory and put in the page with setContent; every request to the network (the share
// script, a photo) is answered in the browser, so the spec needs none.
//
// Nothing here is a literal of a theme: what the window must paint is what the helpers answer for
// the theme the page really has, read in the page by `window.expected`, and `window.compare` puts
// that CSS on a probe element and asks the browser whether the piece paints the same.

let open
test.beforeAll(async () => {
  test.setTimeout(180000)
  open = await buildProductModalFixture()
})

const BORDER = ['border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-bottom-style', 'border-bottom-color']
const paints = async (page, selector, vars, spec, { meaningful = 2 } = {}) => {
  const checks = spec.flatMap(([name, prop, names, read]) => {
    const value = [].concat(names).map((variable) => vars[variable]).find((found) => found !== undefined)
    return value === undefined ? [] : [{ name, prop, value, read }]
  })
  const result = await page.evaluate(([sel, list]) => window.compare(sel, list), [selector, checks])
  expect(result.missing, `${selector} is on the page`).toBeUndefined()
  expect(result.mismatches, `${selector} paints what the theme says`).toEqual([])
  expect(result.meaningful, `${selector}: checks that differ from a bare element`).toBeGreaterThanOrEqual(meaningful)
}
const text = (prefix) => [
  ['font-family', 'font-family', `--ui-${prefix}-text-family`],
  ['font-size', 'font-size', `--ui-${prefix}-text-size`],
  ['font-weight', 'font-weight', `--ui-${prefix}-text-weight`],
  ['line-height', 'line-height', `--ui-${prefix}-text-line`]
]
const closeSpec = [
  ['background', 'background-color', '--ui-button-background'],
  ['color', 'color', '--ui-button-color'],
  ['border', 'border', '--ui-button-border', BORDER],
  ['radius', 'border-top-left-radius', '--ui-button-radius'],
  ['height', 'height', '--ui-button-height'],
  // the icon shape: a square of the size's height
  ['width', 'width', '--ui-button-height']
]
const chipSpec = (vars, { selected = false } = {}) => {
  const contour = vars['--ui-chip-border'] && vars['--ui-chip-border'] !== 'none'
  return [
    ['background', 'background-color', selected ? ['--ui-chip-selected-background', '--ui-chip-background'] : '--ui-chip-background'],
    ['color', 'color', selected ? ['--ui-chip-selected-color', '--ui-chip-color'] : '--ui-chip-color'],
    ['radius', 'border-top-left-radius', '--ui-chip-radius'],
    ['height', 'height', '--ui-chip-height'],
    ['padding', 'padding-left', '--ui-chip-padding-x'],
    ...text('chip'),
    ...(contour && !selected ? [['border', 'border', '--ui-chip-border', BORDER]] : [])
  ]
}

test.describe('the window against the theme, in each store, at each width and in each layout', () => {
  for (const themeId of STORES) {
    for (const width of WIDTHS) {
      for (const layout of LAYOUTS) {
        test(`${themeId} at ${width}px, ${layout}: its width, close, chips and button with the total paint the theme`, async ({ browser }) => {
          const scene = await open(browser, themeId, { width, layout })
          const { page } = scene
          await openWindow(scene)
          const vars = await expectedVars(page)

          // the window is the theme's width on a wide screen and never wider than the screen
          const box = await page.locator(WINDOW).evaluate((el) => el.getBoundingClientRect().width)
          if (width >= vars.width) expect(Math.abs(box - vars.width), `the window is ${box}px, the theme says ${vars.width}px`).toBeLessThanOrEqual(0.5)
          else expect(box).toBeLessThanOrEqual(width)
          await paints(page, WINDOW, { '--ui-modal-background': vars.modalBackground }, [['background', 'background-color', '--ui-modal-background']], { meaningful: 1 })

          // the window is named by the product's name
          await expect(page.locator(WINDOW)).toHaveRole('dialog')
          await expect(page.locator(WINDOW)).toHaveAccessibleName('Stuffed naan')

          // the close is the `product_modal.slots.close` button, at the top end, named
          await expect(page.locator(CLOSE)).toHaveAccessibleName('Close')
          const closeVars = vars.close
          await paints(page, CLOSE, closeVars, closeSpec, { meaningful: 3 })

          // the navigation chips (the sheet layout has them: the steps' groups are their own navigation)
          if (layout === 'sheet') {
            const chip = vars.chip
            await paints(page, `${CHIP}[data-selected]`, chip, chipSpec(chip, { selected: true }), { meaningful: 4 })
            await paints(page, `${CHIP}:not([data-selected])`, chip, chipSpec(chip), { meaningful: 4 })
            await expect(page.locator(CHIP).first()).toHaveAttribute('aria-current', 'true')
          } else if (layout === 'showcase') {
            await expect(page.getByRole('tablist').getByRole('tab')).toHaveCount(4)
          } else if (layout === 'card') {
            await expect(page.locator(CHIP)).toHaveCount(4)
          } else {
            await expect(page.locator(CHIP)).toHaveCount(0)
          }

          // the add button is its slot's, carries the total, and what the customer chooses moves it
          const add = page.locator(ADD)
          await expect(add).toContainText('Add to cart')
          await expect(add).toContainText('$6.50')
          // (its values are the theme's, as its slot resolves them: not a second Button drawn with the same code)
          await paints(page, ADD, vars.add, [
            ['background', 'background-color', '--ui-button-background'],
            ['color', 'color', '--ui-button-color'],
            ['radius', 'border-top-left-radius', '--ui-button-radius'],
            ['height', 'height', '--ui-button-height'],
            ...text('button')
          ], { meaningful: 4 })
          await pick(scene, 13, 131)
          await expect(add).toContainText('$9.50')
          await noOverflow(page, `${themeId} ${layout} at ${width}px`)
          await close(scene)
        })
      }
    }
  }

  test('the width is the theme\'s number: a theme that says 620px gets a 620px window, and the hot change moves it', async ({ browser }) => {
    for (const layout of LAYOUTS) {
      const scene = await open(browser, 'narrow', { layout })
      const { page } = scene
      await openWindow(scene)
      const width = () => page.locator(WINDOW).evaluate((el) => el.getBoundingClientRect().width)
      expect((await expectedVars(page)).width).toBe(620)
      expect(await width()).toBeCloseTo(620, 0)
      await page.evaluate(() => window.setTheme('cafe'))
      const wide = (await expectedVars(page)).width
      expect(wide).not.toBe(620)
      expect(await width(), `${layout}: the open window follows the new theme`).toBeCloseTo(wide, 0)
      await close(scene)
    }
  })
})

test.describe('the original layouts', () => {
  test('sheet: image beside the form on a desktop, a sheet that rises on a phone; steps: a panel from the right, full screen on a phone', async ({ browser }) => {
    const rect = (page, selector) => page.locator(selector).first().evaluate((el) => {
      const { left, right, top, bottom, width, height } = el.getBoundingClientRect()
      return { left, right, top, bottom, width, height, viewport: { width: innerWidth, height: innerHeight } }
    })
    const desktop = await open(browser, 'cafe', { layout: 'sheet' })
    await openWindow(desktop)
    const sheet = await rect(desktop.page, WINDOW)
    expect(Math.abs((sheet.left + sheet.right) / 2 - sheet.viewport.width / 2), 'the card is centered').toBeLessThanOrEqual(1)
    expect((await rect(desktop.page, `${WINDOW} img`)).right, 'the photo is beside the form, not over it').toBeLessThanOrEqual((await rect(desktop.page, '[data-doc-section=product-details]')).left + 1)
    expect(await desktop.page.locator(WINDOW).getAttribute('data-slot')).toBe('dialog-content')
    await close(desktop)

    const phone = await open(browser, 'cafe', { layout: 'sheet', width: 390, height: 844 })
    await openWindow(phone)
    const rising = await rect(phone.page, WINDOW)
    expect(rising.bottom, 'the sheet sits at the bottom').toBeGreaterThanOrEqual(rising.viewport.height - 1)
    expect(rising.width).toBeLessThanOrEqual(rising.viewport.width)
    await close(phone)

    const panel = await open(browser, 'cafe', { layout: 'steps' })
    await openWindow(panel)
    const side = await rect(panel.page, WINDOW)
    expect(Math.abs(side.right - side.viewport.width), 'the panel is on the right edge').toBeLessThanOrEqual(1)
    expect(side.height, 'and as tall as the screen').toBeGreaterThanOrEqual(side.viewport.height - 1)
    expect(await panel.page.locator(WINDOW).getAttribute('data-slot')).toBe('sheet-content')
    await close(panel)

    const full = await open(browser, 'cafe', { layout: 'steps', width: 390, height: 844 })
    await openWindow(full)
    const screen = await rect(full.page, WINDOW)
    expect(screen.width, 'full screen on a phone').toBeCloseTo(screen.viewport.width, 0)
    await close(full)
  })
})

test.describe('implementation notes layout and shared controls', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}: a short product still leaves its action at the bottom`, async ({ browser }) => {
      for (const width of WIDTHS) {
        const scene = await open(browser, 'defaults', { width, layout, state: 'plain' })
        await openWindow(scene)
        const bottom = locator => locator.evaluate(el => el.getBoundingClientRect().bottom)
        expect(await bottom(scene.page.locator('[data-doc-section=product-actions]'))).toBeCloseTo(await bottom(scene.page.locator(WINDOW)), 0)
        await close(scene)
      }
    })
  }

  for (const themeId of STORES) {
    for (const width of [...WIDTHS, 768, 769]) {
      for (const layout of LAYOUTS) {
        test(`${themeId} ${width}px ${layout}: photo, scroller, footer and disclosure`, async ({ browser }) => {
          const scene = await open(browser, themeId, { width, layout, state: 'many' })
          const { page } = scene
          await openWindow(scene)
          const options = page.locator('[data-doc-section=product-main]')
          const image = page.locator('.mySwiper2').first()
          const getBox = locator => locator.evaluate(element => {
            const { left, right, top, bottom, height } = element.getBoundingClientRect()
            return { left, right, top, bottom, height, overflowY: getComputedStyle(element).overflowY }
          })
          const photo = await getBox(image)
          const main = await getBox(options.locator('[data-doc-section=product-details]'))
          const dialog = await getBox(page.locator(WINDOW))
          const bar = await getBox(page.locator('[data-doc-section=product-actions]'))
          const split = width >= 769 && (layout === 'sheet' || layout === 'showcase')
          if (split) expect(photo.right).toBeLessThan(main.left)
          else expect(photo.bottom).toBeLessThanOrEqual(main.top + 1)
          if (split && layout === 'showcase') {
            const scroller = await getBox(options)
            expect(scroller.overflowY).toBe('auto')
            expect(photo.height).toBeCloseTo(scroller.height, 0)
            expect(photo.height).toBeCloseTo(dialog.height, 0)
          }
          expect(bar.bottom).toBeCloseTo(dialog.bottom, 0)
          const navigation = page.locator('[data-doc-section=product-navigation]')
          if (layout === 'steps') await expect(navigation).toHaveCount(0)
          else {
            await expect(navigation.locator(CHIP)).toHaveCount(7)
            await expect(navigation).toHaveCSS('position', 'sticky')
          }
          const note = page.getByRole('button', { name: 'Additional instructions' })
          await expect(note).toHaveAttribute('aria-expanded', 'false')
          await note.click()
          const input = page.getByRole('textbox', { name: 'Additional instructions' })
          await input.fill('No salt')
          await note.click()
          await note.click()
          await expect(input).toHaveValue('No salt')
          await noOverflow(page, `${themeId} ${layout} at ${width}px`)
          await close(scene)
        })
      }
    }
  }
})

test.describe('the window\'s states', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}: choosing, a required group pending, no image, sold out and a closed store`, async ({ browser }) => {
      const facts = async (state) => {
        const scene = await open(browser, 'cafe', { layout, state })
        await openWindow(scene)
        const found = await scene.page.evaluate(([window, add]) => {
          const dialog = document.querySelector(window)
          const button = dialog.querySelector(add)
          return {
            images: dialog.querySelectorAll('img').length,
            add: button ? button.textContent : null,
            actions: dialog.querySelector('[data-doc-section=product-actions]')?.textContent,
            marked: [...dialog.querySelectorAll('[data-doc-state]')].map((el) => el.getAttribute('data-doc-state')),
            required: [...dialog.querySelectorAll('[data-doc-section=product-option][data-doc-required=true]')].length
          }
        }, [WINDOW, ADD])
        return { scene, found }
      }
      const choosing = await facts('choosing')
      expect(choosing.found.add).toContain('Add to cart')
      expect(choosing.found.images, 'the photo').toBeGreaterThan(0)
      expect(choosing.found.required).toBe(2)
      await close(choosing.scene)

      const pending = await facts('pending')
      expect(pending.found.add).toContain('Add to cart')
      await expect(pending.scene.page.locator('[data-doc-suboption-id="111"]')).toHaveAttribute('aria-checked', 'false')
      await close(pending.scene)

      const noImage = await facts('no-image')
      expect(noImage.found.images, 'no photo and no placeholder').toBe(0)
      expect(noImage.found.add).toContain('Add to cart')
      await close(noImage.scene)

      const soldOut = await facts('sold-out')
      expect(soldOut.found.add, 'no button to add').toBeNull()
      expect(soldOut.found.actions).toContain('Sold out')
      await close(soldOut.scene)

      const closed = await facts('closed')
      expect(closed.found.add, 'no button to add').toBeNull()
      expect(closed.found.actions).toContain('Closed')
      await close(closed.scene)
    })
  }
})

test.describe('a theme that changes while the window is open', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}: the open window, its close and its button follow the new theme with no reload`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout })
      const { page } = scene
      await openWindow(scene)
      const seen = () => page.evaluate((window) => ({
        background: getComputedStyle(document.querySelector(window)).backgroundColor,
        close: getComputedStyle(document.querySelector('[data-slot=dialog-close-button]')).backgroundColor,
        add: getComputedStyle(document.querySelector('[data-doc-control=add-product-to-cart]')).backgroundColor
      }), WINDOW)
      const before = await seen()
      const cafe = await expectedVars(page)
      await page.evaluate(() => window.setTheme('grill'))
      const grill = await expectedVars(page)
      expect(grill.close, 'the two themes differ').not.toEqual(cafe.close)
      await paints(page, CLOSE, grill.close, closeSpec, { meaningful: 3 })
      if (layout === 'sheet') await paints(page, `${CHIP}[data-selected]`, grill.chip, chipSpec(grill.chip, { selected: true }), { meaningful: 4 })
      const after = await seen()
      expect(after.background, 'its surface changed').not.toBe(before.background)
      expect(after.add, 'its button changed').not.toBe(before.add)
      expect(await page.locator(WINDOW).count(), 'still the one open window').toBe(1)
      // what was chosen is kept
      await expect(page.locator(ADD)).toContainText('$6.50')
      await page.keyboard.press('Escape')
      await page.locator(WINDOW).waitFor({ state: 'hidden' })
      await close(scene)
    })
  }
})

// the action row of the window (the quantity stepper and its two buttons, and the button with the total)
// is one row of controls: the same lines, the same height, none over another
test.describe('the action row is aligned', () => {
  for (const themeId of STORES) {
    for (const width of WIDTHS) {
      for (const layout of LAYOUTS) {
        test(`${themeId} at ${width}px, ${layout}: the stepper, its buttons and Add to cart share their lines`, async ({ browser }) => {
          const scene = await open(browser, themeId, { width, layout, state: 'many' })
          const { page } = scene
          await openWindow(scene)
          const bar = page.locator('[data-doc-section=product-actions]')
          const row = {
            stepper: bar.locator('[data-slot=stepper]'),
            decrease: bar.getByRole('button', { name: 'Decrease quantity' }),
            increase: bar.getByRole('button', { name: 'Increase quantity' }),
            add: bar.locator(ADD)
          }
          // (a themed stepper has its own border: its two buttons are inside it, a border's width shorter)
          await expectRowAligned({ stepper: row.stepper, add: row.add }, { what: `${themeId} ${layout} ${width} actions` })
          await expectRowAligned({ decrease: row.decrease, increase: row.increase }, { what: `${themeId} ${layout} ${width} stepper buttons` })
          await expectNoOverlap({ decrease: row.decrease, increase: row.increase, add: row.add }, { what: `${themeId} ${layout} ${width} actions` })
          await close(scene)
        })
      }
    }
  }
})

test.describe('right to left', () => {
  for (const layout of LAYOUTS) {
    for (const width of WIDTHS) {
      test(`${layout} at ${width}px: the close and the form are mirrored and nothing overflows`, async ({ browser }) => {
        const scene = await open(browser, 'cafe', { layout, width, rtl: true })
        const { page } = scene
        await openWindow(scene)
        expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl')
        await noOverflow(page, `rtl ${layout} at ${width}px`)
        const place = await page.evaluate(([window, close]) => {
          const dialog = document.querySelector(window).getBoundingClientRect()
          const x = document.querySelector(close).getBoundingClientRect()
          const img = document.querySelector(`${window} img`)?.getBoundingClientRect()
          const info = document.querySelector('[data-doc-section=product-details]').getBoundingClientRect()
          return { dialog: { left: dialog.left, right: dialog.right }, close: { left: x.left, right: x.right }, img: img && { left: img.left, right: img.right }, info: { left: info.left, right: info.right }, view: innerWidth }
        }, [WINDOW, CLOSE])
        // the close is at the start of a right-to-left window: its left side
        expect(place.close.left - place.dialog.left, 'the close is at the left').toBeLessThan(place.dialog.right - place.close.right)
        // two columns (the sheet on a desktop): the photo is at the start, which is the right
        if (['sheet', 'showcase'].includes(layout) && width >= 1440) expect(place.img.left, 'the photo is right of the form').toBeGreaterThanOrEqual(place.info.right - 1)
        await close(scene)
      })
    }
  }
})
