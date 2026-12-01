import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { bundleFixture } from './bundle.js'

const index = readFileSync('index.html', 'utf8')
let bundle
test.beforeAll(async () => {
  test.setTimeout(180000)
  bundle = await bundleFixture('e2e/design/appearance.fixture.jsx')
})

const cases = [
  { setting: 'both', system: 'light', expected: 'light' },
  { setting: 'both', system: 'dark', expected: 'dark' },
  { setting: 'light', system: 'dark', expected: 'light' },
  { setting: 'dark', system: 'light', expected: 'dark' }
]

for (const { setting, system, expected } of cases) {
  test(`first frame: ${setting} / system ${system}`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: system, serviceWorkers: 'block' })
    const page = await context.newPage()
    await page.emulateMedia({ colorScheme: system })
    const values = { components: { theme: { base: { appearance: setting } } } }
    const html = index.replace('</head>', `<script>window.__FIRST_LOAD__ = ${JSON.stringify({ theme: { values } })}</script></head>`)
      .replace('<div id="root"></div>', '<div id="root"></div><p>First paint probe</p>')
    await page.route('**/*', async route => {
      if (route.request().url() === 'http://appearance.test/') return route.fulfill({ status: 200, contentType: 'text/html', body: html })
      return route.abort()
    })
    await page.addInitScript(() => {
      window.__frames = []
      requestAnimationFrame(() => {
        window.__frames.push({ mode: document.documentElement.getAttribute('data-appearance'), rootChildren: document.getElementById('root')?.childElementCount, time: performance.now() })
      })
    })
    await page.goto('http://appearance.test/', { waitUntil: 'load' })
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0)).toBeGreaterThan(0)
    const result = await page.evaluate(() => ({ frame: window.__frames[0], paint: performance.getEntriesByName('first-contentful-paint')[0].startTime }))
    expect(result.frame.mode).toBe(expected)
    expect(result.frame.rootChildren).toBe(0)
    expect(result.frame.time).toBeLessThanOrEqual(result.paint)
    console.log(`first-frame ${setting}/${system}: mode=${result.frame.mode}, frame=${result.frame.time.toFixed(1)}ms, FCP=${result.paint.toFixed(1)}ms, app-mounted=false`)
    await context.close()
  })
}

test('toggle changes and persists the mode', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'light', serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.route('**/*', route => route.request().url() === 'http://appearance.test/'
    ? route.fulfill({ status: 200, contentType: 'text/html', body: index })
    : route.abort())
  await page.goto('http://appearance.test/', { waitUntil: 'load' })
  await page.addStyleTag({ content: bundle.css })
  await page.addScriptTag({ content: bundle.js })
  await page.evaluate(() => window.mountAppearanceToggle())
  await page.getByRole('radio', { name: 'Dark' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'dark')
  expect(await page.evaluate(() => localStorage.getItem('ordering-appearance'))).toBe('dark')
  await page.reload({ waitUntil: 'load' })
  await expect(page.locator('html')).toHaveAttribute('data-appearance', 'dark')
  await context.close()
})
