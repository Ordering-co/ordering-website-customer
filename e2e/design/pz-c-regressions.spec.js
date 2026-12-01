import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle'

let fixture
test.beforeAll(async () => {
  fixture = await bundleFixture('e2e/design/pz-c-regressions.fixture.jsx')
})

const mount = async (page, themeId, rtl, surface) => {
  await page.setContent('<html><body></body></html>')
  await page.addStyleTag({ content: fixture.css })
  await page.addScriptTag({ content: fixture.js })
  await page.evaluate(options => window.mountReview(options), { themeId, rtl, surface })
}

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    for (const rtl of [false, true]) {
      test(`B2 · the named Any professional member button activates with Enter and Space · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl, 'professionals')
        const option = page.getByRole('button', { name: 'Any professional member' })
        await expect(option.locator('p')).toHaveCount(0)
        await expect(option.locator('span')).toHaveCSS('text-overflow', 'ellipsis')
        await option.press('Enter')
        await expect(page.getByTestId('professional-changes')).toHaveText('1')
        await expect(option).toHaveAttribute('aria-pressed', 'true')
        await option.press('Space')
        await expect(page.getByTestId('professional-changes')).toHaveText('2')
      })

      test(`M5 · the custom tip editor restores focus on close · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl, 'tips')
        const custom = page.getByRole('radio', { name: 'Custom' })
        const input = page.getByRole('spinbutton')
        await custom.press('Enter')
        await expect(input).toBeFocused()
        await input.press('Escape')
        await expect(input).toBeHidden()
        await expect(custom).toBeFocused()
        await custom.press('Space')
        await page.getByRole('button', { name: 'Cancel' }).press('Enter')
        await expect(custom).toBeFocused()
        await custom.press('Space')
        await input.fill('25')
        await page.getByRole('button', { name: 'Apply Tip' }).press('Enter')
        const saved = page.getByRole('radio', { name: '25%', exact: true })
        await expect(saved).toBeFocused()
        await expect(saved).toBeChecked()
        await saved.press('Space')
        const preset = page.getByRole('radio', { name: '10%', exact: true })
        await preset.press('Space')
        await expect(preset).toBeFocused()
        await expect(preset).toBeChecked()
        await expect(input).toBeHidden()
      })

      test(`R3-M3 · compact category pills have room on both axes with and without arrows · ${theme} ${width}px RTL=${rtl}`, async ({ browser }) => {
        const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: true })
        try {
          for (const surface of ['compactTypes', 'longCompactTypes']) {
            await mount(page, theme, rtl, surface)
            const viewport = page.locator('#container')
            const arrows = viewport.locator('.left-autoscroll:visible, .right-autoscroll:visible')
            const scrolls = surface === 'longCompactTypes'
            await expect(arrows).toHaveCount(scrolls ? 1 : 0)
            const start = rtl ? 1 : -1
            for (const [label, direction] of [['A', start], ['Z', -start]]) {
              const chip = viewport.getByRole('button', { name: label, exact: true })
              await expect(chip).toBeVisible()
              if (label === 'Z' && scrolls) {
                const endArrow = viewport.locator(rtl ? '.left-autoscroll:visible' : '.right-autoscroll:visible')
                await expect.poll(async () => {
                  // Sticky arrows can mount in the scroll row as the sides
                  // change. Re-read that row's extent until the edge settles.
                  await viewport.evaluate((node, sign) => { node.scrollLeft = sign * node.scrollWidth }, rtl ? -1 : 1)
                  await viewport.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
                  return endArrow.count()
                }).toBe(0)
              }
              const { x, y, width, height } = await chip.boundingBox()
              expect(width).toBeLessThan(42)
              expect(height).toBe(32)
              const centerX = x + width / 2
              const centerY = y + height / 2
              const points = [[centerX + direction * 21, centerY], [centerX, centerY - 21], [centerX, centerY + 21]]
              for (const [x, y] of points) {
                const hit = await chip.evaluate((node, [x, y]) => {
                  const viewport = node.closest('#container')
                  const target = document.elementFromPoint(x, y)
                  const bounds = viewport.getBoundingClientRect()
                  return { matched: node.contains(target), target: target?.getAttribute('class'), left: bounds.left, right: bounds.right, scrollLeft: viewport.scrollLeft, scrollWidth: viewport.scrollWidth, clientWidth: viewport.clientWidth }
                }, [x, y])
                expect(hit.matched, `${surface} ${label} at ${x},${y}: ${JSON.stringify(hit)}`).toBe(true)
              }
            }
          }
        } finally {
          await page.close()
        }
      })

      test(`R3-M2 · arrows draft tips without writing · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        const values = () => page.evaluate(() => window.reviewWrites.values())
        const complete = index => page.evaluate(index => window.reviewWrites.complete(index), index)
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
        const backward = rtl ? 'ArrowRight' : 'ArrowLeft'
        const saved = page.getByTestId('saved-value')

        await mount(page, theme, rtl, 'deferredTips')
        const zero = page.getByRole('radio', { name: '0%', exact: true })
        const ten = page.getByRole('radio', { name: '10%', exact: true })
        await zero.press(forward)
        expect(await values()).toEqual([])
        await expect(ten).toBeChecked()
        await ten.press(backward)
        await expect(zero).toBeChecked()
        expect(await values()).toEqual([])
        expect(await complete(0)).toBe(false)
        await expect(saved).toHaveText('0')
        await zero.press(forward)
        await ten.press('Space')
        expect(await values()).toEqual([10])
        await expect(saved).toHaveText('0')
        expect(await complete(1)).toBe(false)
        expect(await complete(0)).toBe(true)
        await expect(saved).toHaveText('10')
      })

      test(`R3-M2 · arrows draft time without writing · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        const values = () => page.evaluate(() => window.reviewWrites.values())
        const complete = index => page.evaluate(index => window.reviewWrites.complete(index), index)
        const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
        const saved = page.getByTestId('saved-value')

        await mount(page, theme, rtl, 'deferredTime')
        await page.getByRole('button', { name: /Choose Time/ }).press('Enter')
        await page.getByRole('radio', { name: '09:00' }).press(forward)
        expect(await values()).toEqual([])
        const tenAm = page.getByRole('radio', { name: '10:00' })
        await expect(tenAm).toBeChecked()
        await tenAm.press(forward)
        const finalSlot = page.getByRole('radio', { name: '10:30' })
        await expect(finalSlot).toBeChecked()
        expect(await values()).toEqual([])
        await finalSlot.press('Enter')
        expect(await values()).toEqual(['10:30'])
        await expect(saved).toHaveText('09:00')
        expect(await complete(1)).toBe(false)
        expect(await complete(0)).toBe(true)
        await expect(saved).toHaveText('10:30')
      })

      test(`R3-M4 · Escape closes the editor from any control without closing the cart sheet · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        for (const surface of ['tips', 'tipsSheet']) {
          await mount(page, theme, rtl, surface)
          const custom = page.getByRole('radio', { name: 'Custom' })
          const input = page.getByRole('spinbutton')
          for (const control of [input, page.getByRole('button', { name: 'Apply Tip' }), page.getByRole('button', { name: 'Cancel' })]) {
            await custom.press('Enter')
            await input.fill('25')
            await control.press('Escape')
            await expect(input).toHaveCount(0)
            await expect(custom).toBeFocused()
            if (surface === 'tipsSheet') await expect(page.getByRole('dialog', { name: 'Your cart' })).toBeVisible()
          }
        }
      })

      test(`R3-M1 · collapsed time slots leave the focus order · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl, 'time')
        const header = page.getByRole('button', { name: /Choose Time/ })
        const after = page.getByRole('button', { name: 'After' })
        const group = page.getByRole('radiogroup', { name: 'Order time' })
        await header.focus()
        await page.keyboard.press('Tab')
        await expect(after).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(header).toBeFocused()
        await expect(group).toHaveCount(0)
        await header.press('Enter')
        await page.keyboard.press('Tab')
        await expect(group.getByRole('radio', { name: '09:00' })).toBeFocused()
        await page.keyboard.press(rtl ? 'ArrowLeft' : 'ArrowRight')
        await page.keyboard.press('Enter')
        await expect(header).toBeFocused()
        await expect(header).toHaveAttribute('aria-expanded', 'false')
        await expect(header).toContainText('10:00')
        await page.keyboard.press(rtl ? 'ArrowLeft' : 'ArrowRight')
        await expect(header).toContainText('10:00')
        await page.keyboard.press('Tab')
        await expect(after).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(header).toBeFocused()
      })

      test(`M4 · time slots skip busy choices and share a keyboard stop · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl, 'time')
        const header = page.getByRole('button', { name: /Choose Time/ })
        await header.click()
        const group = page.getByRole('radiogroup', { name: 'Order time' })
        const [first, busy, last] = await group.getByRole('radio').all()
        await expect(busy).toBeDisabled()
        await expect(busy.locator('span').first()).toHaveCSS('text-decoration-line', 'line-through')
        await header.focus()
        await page.keyboard.press('Tab')
        await expect(first).toBeFocused()
        await page.keyboard.press(rtl ? 'ArrowLeft' : 'ArrowRight')
        await expect(last).toBeFocused()
        await expect(last).toBeChecked()
        await expect(busy).not.toBeChecked()
        await page.keyboard.press('Tab')
        await expect(page.getByRole('button', { name: 'After' })).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(last).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(header).toHaveAttribute('aria-expanded', 'false')
      })

      test(`M4 · tips share one keyboard stop and custom remains actionable · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl, 'tips')
        const first = page.getByRole('radio', { name: '0%', exact: true })
        const second = page.getByRole('radio', { name: '10%', exact: true })
        const custom = page.getByRole('radio', { name: 'Custom' })
        await page.getByRole('button', { name: 'Before' }).focus()
        await page.keyboard.press('Tab')
        await expect(first).toBeFocused()
        await page.keyboard.press(rtl ? 'ArrowLeft' : 'ArrowRight')
        await expect(second).toBeFocused()
        await expect(second).toBeChecked()
        await page.keyboard.press('Tab')
        await expect(page.getByRole('button', { name: 'After' })).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(second).toBeFocused()
        await page.keyboard.press('ArrowDown')
        await page.keyboard.press('ArrowDown')
        await expect(custom).toBeFocused()
        await expect(custom).toBeChecked()
        await expect(page.getByRole('spinbutton')).toHaveCount(0)
        await page.keyboard.press('Space')
        await expect(page.getByRole('spinbutton')).toBeFocused()
      })
      test(`B1 · quick replies transition every legacy state property · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await mount(page, theme, rtl, 'messages')
        const chip = page.getByRole('button', { name: 'On my way' })
        await expect(chip).toHaveCSS('transition-property', 'background-color, color, border-color, box-shadow, opacity')
        await expect(chip).toHaveCSS('transition-duration', '0.16s')
      })
      test(`M3 · the order chat's participant rows honor motion · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await page.emulateMedia({ reducedMotion: 'no-preference' })
        await mount(page, theme, rtl, 'messages')
        const store = page.getByRole('button', { name: 'Corner Store Business' })
        const driver = page.getByRole('button', { name: 'Sample Driver Driver' })
        await expect(store).toHaveAttribute('aria-pressed', 'true')
        await expect(store).toHaveCSS('transition-duration', '0.16s')
        await expect(store).toHaveCSS('border-top-width', '1px')
        await driver.click()
        await expect(driver).toHaveAttribute('aria-pressed', 'true')
        await expect(driver).toHaveCSS('transition-duration', '0.16s')
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await expect(driver).toHaveCSS('transition-duration', '0s')
      })
      test(`M2 · All uses the chip color and Pharmacy keeps its muted initial · ${theme} ${width}px RTL=${rtl}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 })
        await mount(page, theme, rtl)
        const all = page.getByRole('button', { name: 'All' })
        const pharmacy = page.getByRole('button', { name: 'Pharmacy' })
        const glyph = all.locator('[data-slot=chip-edge-image] svg')
        const initial = pharmacy.locator('.type-image')
        const color = locator => locator.evaluate(node => getComputedStyle(node).color)
        await expect(all).toHaveAttribute('aria-pressed', 'true')
        await expect.poll(async () => await color(glyph) === await color(all)).toBe(true)
        const muted = await color(initial)
        await pharmacy.click()
        await expect(all).toHaveAttribute('aria-pressed', 'false')
        await expect.poll(async () => await color(glyph) === await color(all)).toBe(true)
        await expect(initial).toHaveCSS('color', muted)
      })
      test(`M1 · the small BusinessTypes pills have an unclipped touch target · ${theme} ${width}px RTL=${rtl}`, async ({ browser }) => {
        const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: true })
        try {
          await mount(page, theme, rtl)
          const all = page.getByRole('button', { name: 'All' })
          const pharmacy = page.getByRole('button', { name: 'Pharmacy' })
          await expect(all).toBeVisible()
          await expect(page.locator('#container').getByRole('button')).toHaveCount(2)
          for (const button of [all, pharmacy]) {
            const { x, y, width, height } = await button.boundingBox()
            expect(height).toBeLessThan(44)
            const center = { x: x + width / 2, y: y + height / 2 }
            for (const offset of [-21, 21]) {
              expect(await button.evaluate((node, { x, y }) => node.contains(document.elementFromPoint(x, y)), { x: center.x, y: center.y + offset })).toBe(true)
            }
          }
          const box = await pharmacy.boundingBox()
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2 - 21)
          await expect(pharmacy).toHaveAttribute('aria-pressed', 'true')
          await all.focus()
          await page.keyboard.press('Enter')
          await expect(all).toHaveAttribute('aria-pressed', 'true')
          await expect(all).toHaveCSS('outline-style', 'solid')
        } finally {
          await page.close()
        }
      })
    }
  }
}
