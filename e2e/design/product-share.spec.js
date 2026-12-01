import { expect, test } from '@playwright/test'

const origin = process.env.DS_REVIEW_ORIGIN
test.skip(!origin, 'Requires the DS_REVIEW dev server and Cha Sha')

const openProduct = async (page, width, theme) => {
  await page.setViewportSize({ width, height: 800 })
  await page.route(/^https:\/\/api\.(ordering\.co|orderingplus\.com)\//, async route => {
    const request = route.request()
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method())) {
      await route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: { error: false, result: [] }
      })
      return
    }
    const url = new URL(request.url())
    // The public menu read also supports showing products outside opening hours.
    if (request.method() === 'GET' && url.pathname.endsWith('/business/cha_sha') &&
      !url.searchParams.has('ignore_menu_schedule')) {
      url.searchParams.set('ignore_menu_schedule', '1')
      const response = await route.fetch({ url: url.href })
      await route.fulfill({ response })
      return
    }
    await route.continue()
  })
  await page.routeWebSocket('**/*', socket => socket.close())
  await page.goto(`${origin}/store/cha_sha${theme ? `?ds_theme=${theme}` : ''}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('heading', { name: 'Featured items' }).scrollIntoViewIfNeeded()
  await page.getByText('Stuffed Naan', { exact: true }).first().click()
  const product = page.getByRole('dialog', { name: 'Stuffed Naan' })
  await expect(product.getByRole('heading', { name: 'Stuffed Naan' })).toBeVisible()
  await expect(product).toHaveCSS('opacity', '1')
  return product
}

const matrix = [
  ...[360, 390, 600, 1024].map(width => ({ width })),
  ...['defaults', 'grill'].flatMap(theme => [390, 1440].map(width => ({ width, theme })))
]

for (const { width, theme } of matrix) {
  test(`implementation notes Share hit areas in ${theme ?? 'Cha Sha'} at ${width}px`, async ({ page }, testInfo) => {
    const product = await openProduct(page, width, theme)
    const share = product.getByRole('button', { name: 'Share', exact: true })
    const details = product.locator('[data-doc-section=product-details]')
    const name = details.getByRole('heading', { name: 'Stuffed Naan' })
    const price = details.getByText(/15\.59/)
    const menu = product.locator('.a2a_kit')
    await share.click()
    await expect(share).toHaveAttribute('aria-expanded', 'true')
    await expect(menu).toHaveCSS('visibility', 'visible')
    await expect(menu.locator('a > .a2a_svg')).toHaveCount(5, { timeout: 15000 })
    await expect(name).toBeVisible()
    await expect(price).toBeVisible()

    const geometry = await menu.evaluate(kit => {
      const box = element => {
        const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
        return { left, right, top, bottom, width, height }
      }
      const product = kit.closest('[role=dialog]')
      const details = product.querySelector('[data-doc-section=product-details]')
      const targets = Array.from(kit.children, control => {
        const rect = box(control)
        const target = getComputedStyle(control, '::after')
        const dx = Math.max(rect.width, parseFloat(target.minWidth) || 0) / 2
        const dy = Math.max(rect.height, parseFloat(target.minHeight) || 0) / 2
        const x = rect.left + rect.width / 2
        const y = rect.top + rect.height / 2
        const area = { left: x - dx, right: x + dx, top: y - dy, bottom: y + dy }
        const points = [
          [x, y], [area.left + 1, y], [area.right - 1, y], [x, area.top + 1], [x, area.bottom - 1]
        ]
        return {
          name: control.getAttribute('aria-label'),
          href: control.getAttribute('href'),
          area,
          width: getComputedStyle(control).width,
          hits: points.map(([x, y]) => control.contains(document.elementFromPoint(x, y)))
        }
      })
      const text = Array.from(details.querySelectorAll('h2 span, p'))
        .filter(element => element.matches('h2 span') || /15\.59/.test(element.textContent))
        .map(box)
      return {
        menu: box(kit),
        targets,
        text,
        image: box(product.querySelector('[data-doc-section=product-image]')),
        visibility: getComputedStyle(kit).visibility
      }
    })
    await testInfo.attach('share geometry and hit testing', {
      body: JSON.stringify(geometry, null, 2),
      contentType: 'application/json'
    })
    const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
    expect(geometry.text).toHaveLength(2)
    expect(geometry.targets.map(target => target.name)).toEqual([
      'Copy URL', 'Share on Facebook', 'Share on WhatsApp', 'Share on Twitter', 'Share by email', 'More sharing options'
    ])
    expect(geometry.targets.filter(({ area }) => geometry.text.some(text => overlaps(area, text))).map(({ name }) => name)).toEqual([])
    expect(geometry.menu.top).toBeGreaterThanOrEqual(geometry.image.top)
    expect(geometry.menu.bottom).toBeLessThanOrEqual(geometry.image.bottom)
    for (const { name, area, hits, width } of geometry.targets) {
      expect(hits, name).toEqual([true, true, true, true, true])
      expect(width, name).toEqual(geometry.targets[0].width)
      expect(area.top, name).toBeGreaterThanOrEqual(geometry.menu.top)
      expect(area.bottom, name).toBeLessThanOrEqual(geometry.menu.bottom)
      expect(area.left, name).toBeGreaterThanOrEqual(geometry.menu.left)
      expect(area.right, name).toBeLessThanOrEqual(geometry.menu.right)
    }
    expect(geometry.targets.slice(1, 5).map(({ href }) => new URL(href, origin).hash)).toEqual([
      '#facebook', '#whatsapp', '#twitter', '#email'
    ])
    await expect(menu.locator('.a2a_dd')).toHaveAttribute('href', /addtoany\.com\/share/)
    if (process.env.PRODUCT_SHARE_SCREENSHOTS && (!theme || (theme === 'defaults' && width === 1440))) {
      await page.screenshot({
        path: testInfo.outputPath('share.png'),
        style: '[data-ds-review] { display: none }'
      })
    }
    await share.click()
    await expect(menu).toHaveCSS('visibility', 'hidden')
    await product.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(product).toHaveCount(0)
  })
}

for (const width of [360, 1440]) {
  for (const closeWith of ['X', 'Escape']) {
    test(`implementation notes Copy URL returns focus after ${closeWith} at ${width}px`, async ({ page }, testInfo) => {
      const product = await openProduct(page, width)
      const share = product.getByRole('button', { name: 'Share', exact: true })
      await share.press('Enter')
      await page.keyboard.press('Tab')
      await expect(product.getByRole('button', { name: 'Copy URL' })).toBeFocused()
      await page.keyboard.press('Enter')

      const copy = page.getByRole('dialog', { name: 'Copy URL' })
      const close = copy.getByRole('button', { name: 'Close' })
      await expect(copy).toBeVisible()
      await expect(copy).toHaveCSS('opacity', '1')
      if (closeWith === 'X') {
        await close.click()
      } else {
        await page.keyboard.press('Escape')
      }

      await expect(copy).toHaveCount(0)
      await expect(product).toBeVisible()
      const activeControl = () => page.evaluate(() => {
        const element = document.activeElement
        return { tag: element.tagName, label: element.getAttribute('aria-label') ?? element.textContent.trim().slice(0, 80) }
      })
      await testInfo.attach('focus after close', {
        body: JSON.stringify(await activeControl()),
        contentType: 'application/json'
      })
      await expect(share).toBeFocused()
      const traversal = {}
      for (const key of ['Tab', 'Shift+Tab']) {
        traversal[key] = []
        for (let step = 0; step < 20; step++) {
          await page.keyboard.press(key)
          await expect(product.locator(':focus')).toHaveCount(1)
          traversal[key].push(await activeControl())
          if (await share.evaluate(button => button === document.activeElement)) break
        }
        await expect(share).toBeFocused()
      }
      await testInfo.attach('keyboard traversal', { body: JSON.stringify(traversal), contentType: 'application/json' })
      await product.getByRole('button', { name: 'Close', exact: true }).click()
      await expect(product).toHaveCount(0)
    })
  }
}
