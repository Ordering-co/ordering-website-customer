import { expect, test } from '@playwright/test'

const origin = process.env.DS_REVIEW_ORIGIN
test.use({ hasTouch: true })

test.skip(!origin, 'Requires the DS_REVIEW dev server and a store fixture')

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`product search owns keyboard focus in ${theme} at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.route('**/*', route => route.request().method() === 'GET' ? route.continue() : route.abort())
      await page.routeWebSocket('**/*', socket => socket.close())
      await page.goto(`${origin}/store/cha_sha?ds_theme=${theme}`, { waitUntil: 'domcontentloaded' })
      const trigger = page.getByRole('button', { name: 'Search Products', exact: true })
      await trigger.press('Enter', { timeout: 30000 })
      const input = page.getByRole('textbox', { name: 'Search Products' })
      await expect(input).toBeFocused()
      await expect(page.locator('body')).toHaveCSS('overflow-y', 'hidden')
      await input.pressSequentially('qa-zz-no-result-123')
      const search = page.locator('[data-doc-section=business-product-search]')
      const empty = page.getByRole('heading', { name: 'No products match your filters', includeHidden: true })
      await expect(empty).toHaveCount(1)
      await expect(search.getByRole('status')).toHaveText('No products match your filters')
      await expect(page.getByRole('dialog', { name: 'Search Products' })).toBeVisible()
      for (const key of ['Tab', 'Shift+Tab']) {
        for (let step = 0; step < 6; step++) {
          await page.keyboard.press(key)
          await expect(search.locator(':focus')).toHaveCount(1)
        }
      }
      await search.getByRole('button', { name: 'Clear filters' }).press('Enter')
      await expect(input).toBeFocused()
      await expect(input).toHaveValue('')
      await input.pressSequentially('qa-zz-no-result-123')
      await search.getByRole('button', { name: 'Clear', exact: true }).press('Enter')
      await expect(input).toBeFocused()
      await expect(input).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(search).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await expect(page.locator('body')).not.toHaveCSS('overflow-y', 'hidden')
      await trigger.press('Enter')
      const cancel = search.getByRole('button', { name: 'Cancel', exact: true })
      if (width === 390) {
        await expect.poll(() => cancel.evaluate(button => getComputedStyle(button, '::after').minHeight)).toBe('44px')
      }
      await cancel.press('Enter')
      await expect(trigger).toBeFocused()
    })
  }
}

const configureTheme = async (page, values) => {
  await page.route(/\/preview\/themes\.js(?:\?|$)/, async (route) => {
    const response = await route.fetch()
    const body = await response.text()
    await route.fulfill({ response, body: `${body}\n Object.assign(THEME_ENVELOPES.defaults.values, ${JSON.stringify(values)});\n` })
  })
}

const openSearch = async (page, width) => {
  await page.setViewportSize({ width, height: 900 })
  await page.routeWebSocket('**/*', socket => socket.close())
  await page.goto(`${origin}/store/cha_sha?ds_theme=defaults`, { waitUntil: 'domcontentloaded' })
  const dialog = page.getByRole('dialog', { name: 'Search Products' })
  await page.getByRole('button', { name: 'Search Products', exact: true }).press('Enter', { timeout: 30000 })
  await expect(dialog).toBeVisible()
  return dialog
}

test('compact themed product search has separate 44px touch targets', async ({ page }) => {
  await configureTheme(page, { components: { input: { base: { icon_color: '#0b5f58', icon_size: 20 } }, search_bar: { base: { background: '#fff4db' }, sizes: { md: { height: 24 } } } } })
  const dialog = await openSearch(page, 390)
  const field = dialog.getByRole('textbox', { name: 'Search Products' })
  await expect(field).toHaveCSS('height', '24px')
  await expect(field).toHaveCSS('background-color', 'rgb(255, 244, 219)')
  const magnifier = dialog.locator('[data-slot=input-suffix] svg')
  await expect(magnifier).toHaveCSS('color', 'rgb(11, 95, 88)')
  await expect(magnifier).toHaveCSS('height', '20px')
  const fieldBox = await field.boundingBox()
  const tapField = async (offset) => {
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).focus()
    await page.touchscreen.tap(fieldBox.x + fieldBox.width / 3, fieldBox.y + fieldBox.height / 2 + offset)
    await expect(field).toBeFocused()
  }
  await tapField(-21)
  for (const dy of [-21, 21]) {
    await field.pressSequentially('qa-zz-no-result-123')
    const clear = dialog.getByRole('button', { name: 'Clear', exact: true })
    await expect(clear).toBeVisible()
    const box = await clear.boundingBox()
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    for (const dx of [-21, 21]) {
      expect(await clear.evaluate((button, point) => button.contains(document.elementFromPoint(...point)), [x + dx, y + dy])).toBe(true)
    }
    await tapField(dy)
    await page.touchscreen.tap(x, y + dy)
    await expect(field).toHaveValue('')
    await expect(field).toBeFocused()
  }
})

for (const width of [390, 1440]) {
  test(`search paints a single translucent backdrop at ${width}px and regular dialogs keep their surface`, async ({ page }) => {
    await configureTheme(page, {
      tokens: { color: { overlay: '#23456740', surface: '#fff4db' } },
      components: { modal: { base: { background: '#052942', overlay: '#24102066' } } }
    })
    const search = await openSearch(page, width)
    await expect(search).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    await expect(page.locator('[data-slot=dialog-overlay]')).toHaveCount(0)
    await expect(search.locator('[data-doc-section=business-product-search-backdrop]')).toHaveCSS('background-color', 'rgba(35, 69, 103, 0.25)')
    const field = search.getByRole('textbox', { name: 'Search Products' })
    const header = search.locator('[data-doc-section=business-product-search]').locator('> div').first()
    await expect(header).toHaveCSS('background-color', 'rgb(255, 244, 219)')
    await field.pressSequentially('qa-zz-no-result-123')
    await expect(search.locator('[data-doc-section=business-product-search-results]')).toHaveCSS('background-color', 'rgb(255, 244, 219)')
    await page.keyboard.press('Escape')
    await expect(search).toHaveCount(0)

    await page.locator('[data-doc-control=business-information]').filter({ visible: true }).first().click()
    const info = page.locator('[data-doc-section=business-information-dialog]')
    await expect(info).toHaveCSS('background-color', 'rgb(5, 41, 66)')
    await expect(page.locator('[data-slot=dialog-overlay]')).toHaveCSS('background-color', 'rgba(36, 16, 32, 0.4)')
  })
}
