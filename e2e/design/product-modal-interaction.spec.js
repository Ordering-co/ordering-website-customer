import { expect, test } from '@playwright/test'
import {
  ADD, CHIP, CLOSE, LAYOUTS, ROW, STATUS, STORES, WINDOW,
  buildProductModalFixture, close, expectedVars, headerOf, openWindow, pick
} from './product-modal-test-utils.js'

let open
test.beforeAll(async () => {
  test.setTimeout(180000)
  open = await buildProductModalFixture()
})

const openGroups = (page) => page.locator('h3 button[aria-expanded=true]')

test('showcase keeps arrows, thumbnails and a titled video on its full-height photo', async ({ browser }) => {
  const scene = await open(browser, 'cafe', { layout: 'showcase', state: 'gallery' })
  const { page } = scene
  await openWindow(scene)
  const gallery = page.locator('.mySwiper2')
  const slides = page.locator('.product-thumb .swiper-slide')
  await expect(slides).toHaveCount(4)
  await gallery.getByRole('button', { name: 'Next' }).click()
  await expect(slides.nth(1)).toHaveClass(/swiper-slide-thumb-active/)
  await slides.last().click()
  await expect(gallery.locator('.swiper-slide-active iframe')).toHaveAttribute('title', 'Product video')
  const photo = await gallery.boundingBox()
  const thumbnails = await page.locator('.product-thumb').boundingBox()
  expect(thumbnails.y).toBeGreaterThan(photo.y)
  expect(thumbnails.y + thumbnails.height).toBeLessThanOrEqual(photo.y + photo.height)
  await close(scene)
})

test.describe('what is still to choose (missing_choices)', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}, jump: Add with a required group pending says "Still to choose" and the group takes the focus`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout, missing: 'jump', state: 'pending' })
      const { page } = scene
      await openWindow(scene)
      await expect(page.locator(ADD)).toContainText('Add to cart')
      await expect(page.locator(STATUS)).toHaveText('Still to choose: Filling and 1 more')
      const badge = page.locator('#id_11 [data-doc-variant]')
      await expect(badge).toHaveAttribute('data-doc-variant', 'neutral')
      const before = await badge.evaluate(el => getComputedStyle(el).backgroundColor)
      await expect(page.locator(STATUS)).toHaveAttribute('role', 'status')
      await page.locator(ADD).click()
      await expect(page.locator(STATUS)).toHaveText('Still to choose: Filling and 1 more')
      await expect(badge).toHaveAttribute('data-doc-variant', 'danger')
      await expect.poll(() => badge.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(before)
      await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest('#id_11')), 'the first group missing has the focus').toBe(true)
      expect(await page.evaluate(() => window.__added.length), 'nothing was added').toBe(0)
      await close(scene)
    })

    test(`${layout}, guide: the button says "Choose X" for the first group missing until nothing is, then adds`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout, missing: 'guide', state: 'pending' })
      const { page } = scene
      await openWindow(scene)
      await expect(page.locator(ADD)).toContainText('Choose Filling')
      await pick(scene, 11, 112)
      await expect(page.locator(ADD)).toContainText('Choose Dips')
      if (layout === 'steps') await expect(headerOf(page, 12)).toHaveAttribute('aria-expanded', 'true')
      await pick(scene, 12, 121)
      await expect(page.locator(ADD)).toContainText('Add to cart')
      await expect(page.locator(ADD)).toContainText('$6.50')
      await page.locator(ADD).click()
      await expect.poll(() => page.evaluate(() => window.__added)).toEqual([{ quantity: 1, total: 6.5, options: ['id:11', 'id:12'] }])
      await close(scene)
    })
  }
})

test.describe('the steps layout', () => {
  test('one group open at a time, a group completed opens the next, and a folded one says what was chosen', async ({ browser }) => {
    const scene = await open(browser, 'cafe', { layout: 'steps', state: 'pending', width: 390, height: 844 })
    const { page } = scene
    await openWindow(scene)
    await expect(openGroups(page)).toHaveCount(1)
    await expect(headerOf(page, 11)).toHaveAttribute('aria-expanded', 'true')
    // another group by hand: the one open is folded
    await headerOf(page, 13).click()
    await expect(openGroups(page)).toHaveCount(1)
    await expect(headerOf(page, 13)).toHaveAttribute('aria-expanded', 'true')
    await expect(headerOf(page, 11)).toHaveAttribute('aria-expanded', 'false')
    // a folded group keeps out of the tab order and of the accessibility tree
    expect(await page.locator('#content_11').evaluate((el) => getComputedStyle(el).visibility)).toBe('hidden')
    await headerOf(page, 11).click()
    await expect(openGroups(page)).toHaveCount(1)
    // a tap that completes a single-choice required group opens the next one
    await page.locator('[data-doc-suboption-id="112"]').click()
    await expect(headerOf(page, 12)).toHaveAttribute('aria-expanded', 'true')
    await expect(headerOf(page, 12)).toBeFocused()
    await expect(headerOf(page, 11)).toHaveAttribute('aria-expanded', 'false')
    await expect(openGroups(page)).toHaveCount(1)
    await expect(page.locator('#id_11 [data-doc-step-state=done]')).toContainText('Spiced potato')
    // the one that is not complete yet stays open
    await page.locator('[data-doc-suboption-id="121"]').click()
    await expect(openGroups(page)).toHaveCount(1)
    await close(scene)
  })
})

test.describe('the window is a portal', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}: the layer is outside the opener's tree, and closing it gives the focus back to the opener`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout })
      const { page } = scene
      await page.locator('#opener').focus()
      await page.keyboard.press('Enter')
      await page.locator(WINDOW).waitFor()
      expect(await page.evaluate((window) => {
        const dialog = document.querySelector(window)
        return { inMain: document.querySelector('main').contains(dialog), portal: !!dialog.closest('[data-base-ui-portal]'), parent: dialog.closest('[data-base-ui-portal]')?.parentElement?.tagName }
      }, WINDOW)).toEqual({ inMain: false, portal: true, parent: 'BODY' })
      await page.locator(CLOSE).click()
      await page.locator(WINDOW).waitFor({ state: 'hidden' })
      await expect(page.locator('#opener')).toBeFocused()
      await close(scene)
    })
  }
})

test.describe('the keyboard', () => {
  for (const layout of LAYOUTS) {
    test(`${layout}: the focus starts inside, Tab and Shift+Tab never leave, Escape closes and the focus goes back`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout, state: 'pending' })
      const { page } = scene
      await page.locator('#opener').focus()
      await page.keyboard.press('Enter')
      await page.locator(WINDOW).waitFor()
      const inside = () => page.evaluate((window) => document.querySelector(window).contains(document.activeElement), WINDOW)
      await expect.poll(inside, 'the focus starts inside the window').toBe(true)
      const stops = []
      for (let step = 0; step < 40; step += 1) {
        await page.keyboard.press('Tab')
        stops.push(await page.evaluate(() => (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent).trim().slice(0, 30)))
        // (a Tab on the last control lands a moment on the layer's focus guard, which sends it back)
        await expect.poll(inside, `Tab ${step + 1} stays inside (${stops.at(-1)})`).toBe(true)
      }
      expect(new Set(stops).size, 'Tab reaches several controls, not one').toBeGreaterThan(5)
      for (let step = 0; step < 10; step += 1) {
        await page.keyboard.press('Shift+Tab')
        await expect.poll(inside, `Shift+Tab ${step + 1} stays inside`).toBe(true)
      }
      await page.keyboard.press('Escape')
      await page.locator(WINDOW).waitFor({ state: 'hidden' })
      await expect(page.locator('#opener')).toBeFocused()
      await close(scene)
    })

    test(`${layout}: the arrows choose through the radios of a single-choice group (one tab stop, the chosen one)`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout, state: 'pending' })
      const { page } = scene
      await openWindow(scene)
      await expect(page.locator('#id_11 [role=radiogroup]')).toHaveAccessibleName('Filling')
      const radio = (id) => page.locator(`[data-doc-suboption-id="${id}"]`)
      await expect(radio(111)).toHaveAttribute('tabindex', '0')
      await expect(radio(112)).toHaveAttribute('tabindex', '-1')
      await radio(111).focus()
      await page.keyboard.press('ArrowDown')
      await expect(radio(112)).toHaveAttribute('aria-checked', 'true')
      await expect(radio(111)).toHaveAttribute('aria-checked', 'false')
      await expect(radio(112)).toHaveAttribute('tabindex', '0')
      await close(scene)
    })

    // An arrow chooses the next radio and completes the group: the form neither takes the focus to the next
    // group still to choose (sheet) nor folds this one and moves it to a header (steps), so the keyboard walks the group.
    test(`${layout}: the focus stays on the radio an arrow chose`, async ({ browser }) => {
      const scene = await open(browser, 'cafe', { layout, state: 'pending' })
      const { page } = scene
      await openWindow(scene)
      await page.locator('[data-doc-suboption-id="111"]').focus()
      await page.keyboard.press('ArrowDown')
      await expect(page.locator('[data-doc-suboption-id="112"]')).toHaveAttribute('aria-checked', 'true')
      await page.waitForTimeout(500)
      await expect(page.locator('[data-doc-suboption-id="112"]'), 'the focus is still on the radio').toBeFocused({ timeout: 1000 })
      await scene.ctx.close()
    })
  }
})

test.describe('the 44px touch floor', () => {
  // How far the element answers the pointer: from its center, a half pixel at a time, as long as the
  // element at that point is it or in it (a pseudo-element is its element's), up and down, left and right.
  // `row`: the element is measured as the widest ancestor that is clickable with it (a header whose
  // whole row answers the press while its button is the name).
  const reach = (page, selector, { row = false } = {}) => page.locator(`${selector}:visible`).first().evaluate((target, climb) => {
    let el = target
    if (climb) while (el.parentElement && getComputedStyle(el.parentElement).cursor === 'pointer') el = el.parentElement
    el.scrollIntoView({ block: 'center', inline: 'center' })
    const box = el.getBoundingClientRect()
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    const hit = (x, y) => { const found = document.elementFromPoint(x, y); return !!found && el.contains(found) }
    const run = (dx, dy) => { let n = 0; while (n < 100 && hit(cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n += 1; return n }
    return { width: run(-1, 0) + run(1, 0), height: run(0, -1) + run(0, 1), box: { width: box.width, height: box.height } }
  }, row)

  for (const [name, options] of [
    ['a phone (390px, touch)', { width: 390, height: 844, hasTouch: true, isMobile: true }],
    ['a tablet (1024px, touch): wider than the phone cut, coarse pointer only', { width: 1024, height: 768, hasTouch: true, isMobile: true }]
  ]) {
    for (const layout of LAYOUTS) {
      test(`${layout} on ${name}: the close, the chips, the rows and the controls of a row's end slot answer in at least 44px`, async ({ browser }) => {
        const scene = await open(browser, 'cafe', { ...options, layout, state: 'pending' })
        const { page } = scene
        await openWindow(scene)
        expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'the pointer is coarse').toBe(true)
        const spots = [['the close', CLOSE, ['height', 'width']], ['a choice row', ROW, ['height']], ['the quantity stepper', '[data-doc-control=product-quantity-increment]', ['height', 'width']]]
        if (layout === 'showcase') spots.push(['a navigation tab', CHIP, ['height', 'width']])
        if (layout === 'sheet') spots.push(['a navigation chip', `${CHIP}:not([data-selected])`, ['height', 'width']])
        if (layout === 'steps') spots.push(['a step header (its row)', '#id_13 h3 button', ['height'], { row: true }])
        for (const [what, selector, sides, measure] of spots) {
          const found = await reach(page, selector, measure)
          for (const side of sides) expect.soft(found[side], `${what}: ${side} (its box is ${found.box[side]}px)`).toBeGreaterThanOrEqual(44)
        }

        // the end slot of a row: the stepper of a chosen extra
        await pick(scene, 13, 131)
        for (const label of ['Decrease quantity', 'Increase quantity']) {
          const selector = `#id_13 button[aria-label="${label}"]`
          const found = await reach(page, selector)
          for (const side of ['height', 'width']) expect.soft(found[side], `the extra's ${label} button: ${side} (its box is ${found.box[side]}px)`).toBeGreaterThanOrEqual(44)
        }
        // and it does not toggle the row
        await page.locator('#id_13 button[aria-label="Increase quantity"]').click()
        await expect(page.locator('[data-doc-suboption-id="131"]')).toHaveAttribute('aria-checked', 'true')
        await expect(page.locator('[data-doc-suboption-id="131"]')).toContainText('2')
        await close(scene)
      })
    }
  }

  test('with a mouse on a wide screen the touch floor does not apply: the rows keep the theme\'s height', async ({ browser }) => {
    const scene = await open(browser, 'cafe', { layout: 'sheet' })
    await openWindow(scene)
    expect(await scene.page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(false)
    const found = await reach(scene.page, `${CHIP}:not([data-selected])`)
    expect(found.height, 'the chip answers in its own height').toBeLessThan(44)
    await close(scene)
  })
})

test.describe('reduced motion', () => {
  const dialogMotion = (page) => page.locator(WINDOW).evaluate((el) => ({ duration: getComputedStyle(el).transitionDuration, property: getComputedStyle(el).transitionProperty }))

  for (const layout of LAYOUTS) {
    test(`${layout}: with reduced motion the window has no transition and scrolls at once; otherwise it follows the theme`, async ({ browser }) => {
      const animated = []
      for (const themeId of STORES) {
        const moving = await open(browser, themeId, { layout, reducedMotion: 'no-preference', state: 'pending' })
        await moving.page.locator('#opener').click()
        await moving.page.locator(WINDOW).waitFor()
        const vars = await expectedVars(moving.page)
        const ms = parseFloat(vars.motion)
        if (ms > 0) {
          animated.push(themeId)
          // (read while it opens: the transition's duration is the theme's modal speed)
          expect((await dialogMotion(moving.page)).duration, `${themeId}: the window's transition is the theme's`).toBe(`${ms / 1000}s`)
          await moving.page.locator(ADD).click()
          await expect.poll(() => moving.page.evaluate(() => window.__scrolls), `${themeId}: a smooth scroll to the group`).toContain('smooth')
        }
        await close(moving)

        const still = await open(browser, themeId, { layout, reducedMotion: 'reduce', state: 'pending' })
        await still.page.locator('#opener').click()
        await still.page.locator(WINDOW).waitFor()
        expect((await dialogMotion(still.page)).duration, `${themeId}: no transition`).toBe('0s')
        await still.page.locator(ADD).click()
        await expect(still.page.locator(STATUS)).toContainText('Still to choose')
        const scrolls = await still.page.evaluate(() => window.__scrolls)
        expect(scrolls.every((behavior) => behavior === 'auto'), `${themeId}: every scroll is instant (${scrolls})`).toBe(true)
        await close(still)
      }
      expect(animated.length, 'at least one store theme animates the window (otherwise this proves nothing)').toBeGreaterThan(0)
    })
  }
})
