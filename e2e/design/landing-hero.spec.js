import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'
import { contrast } from '@orderingco/ordering-theme-engine/colors'
import { image, landingHeroFixture, routeHeroFixtures, video, withHeroFixture } from './landing-hero.fixture.js'

const PRODUCTION_FIXTURE = process.env.LANDING_HERO_FIXTURE_ORIGIN
const HOST = '127.0.0.1'
const STYLES = ['image', 'carousel', 'video']
const CASES = [
  { width: 390, theme: 'defaults', template: 'classic' },
  { width: 1440, theme: 'defaults', template: 'menu' },
  { width: 390, theme: 'grill', template: 'magazine' },
  { width: 1440, theme: 'grill', template: 'classic' }
]
const PHOTOS = { image: 'header', carousel: 'slide-1', video: 'poster' }

let origin = PRODUCTION_FIXTURE
let server
const nodeEnv = process.env.NODE_ENV
test.beforeAll(async () => {
  if (origin) return
  server = await createServer({ logLevel: 'error', server: { host: HOST, port: 3183, strictPort: true, open: false } })
  await server.listen()
  origin = `http://${HOST}:${server.httpServer.address().port}`
})
test.afterAll(async () => {
  await server?.close()
  if (nodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = nodeEnv
})

const stylesOf = (locator) => locator.evaluate((element) => {
  const { x, y, width, height } = element.getBoundingClientRect()
  const { backgroundColor, borderRadius } = getComputedStyle(element)
  return { x, y, width, height, backgroundColor, borderRadius }
})

const openHero = async (page, { width, theme, template, style, logo, reducedMotion = 'reduce' }) => {
  const params = new URLSearchParams({ width, theme, template, style, ...(logo && { logo }) })
  const errors = []
  const requested = new Set()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => requested.add(request.url()))
  await page.setViewportSize({ width, height: 900 })
  await page.emulateMedia({ reducedMotion })
  await routeHeroFixtures(page, origin)

  if (!PRODUCTION_FIXTURE) {
    await page.route((url) => url.origin === origin && url.pathname === '/', async (route) => {
      const html = await server.transformIndexHtml('/', readFileSync('index.html', 'utf8'))
      await route.fulfill({ contentType: 'text/html', body: withHeroFixture(html, landingHeroFixture(params)) })
    })
  }

  let resume
  if (PRODUCTION_FIXTURE) {
    const pause = new Promise((resolve) => { resume = resolve })
    await page.route('**/assets/index-*.js', async (route) => {
      await pause
      await route.continue()
    })
  }
  const media = page.locator(`#root [data-hero-style="${style}"]`)
  let before
  await page.goto(`${origin}/?${params}`, { waitUntil: PRODUCTION_FIXTURE ? 'commit' : 'domcontentloaded' })
  if (PRODUCTION_FIXTURE) {
    try {
      const still = page.locator(`#landing-ssr [data-hero-style="${style}"]`)
      await expect(still).toBeVisible()
      await expect(still.locator('img')).toHaveAttribute('src', image(PHOTOS[style]))
      await expect(still.locator('video, button')).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready)
      before = await stylesOf(still)
    } finally {
      resume()
    }
  }
  await expect(media).toBeVisible()
  await expect(page.locator('#landing-ssr')).toHaveCount(0)
  if (before) {
    const after = await stylesOf(media)
    expect(after.backgroundColor).toBe(before.backgroundColor)
    expect(after.borderRadius).toBe(before.borderRadius)
    for (const edge of ['x', 'y', 'width', 'height']) expect(Math.abs(after[edge] - before[edge])).toBeLessThan(3)
  }
  expect((await stylesOf(media)).height).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  return { media, errors, requested }
}

for (const config of CASES) {
  for (const style of STYLES) {
    test(`${style}, ${config.template} / ${config.theme} at ${config.width}`, async ({ page }) => {
      const { media, errors, requested } = await openHero(page, { ...config, style })
      await expect(media.locator('img').first()).toHaveAttribute('src', image(PHOTOS[style]))
      await expect(page.locator('#root [data-landing-section="hero"] a[href="/order"]').first()).toBeVisible()
      if (style === 'carousel') {
        const controls = media.getByRole('group', { name: 'Hero photos' })
        await expect(controls.getByText('1 / 2')).toBeVisible()
        await expect(controls.getByRole('button', { name: /Play|Pause/ })).toHaveCount(0)
        const next = controls.getByRole('button', { name: 'Next photo' })
        await next.focus()
        await next.press('ArrowRight')
        await expect(controls.getByText('2 / 2')).toBeVisible()
        await expect(media.locator('img').last()).toHaveAttribute('src', image('slide-2'))
        await next.press('ArrowLeft')
        await expect(controls.getByText('1 / 2')).toBeVisible()
      } else {
        await expect(media.locator('video')).toHaveCount(0)
        expect(requested.has(video)).toBe(false)
      }
      expect(errors).toEqual([])
    })
  }
}

test('a carousel can pause and resume automatic rotation', async ({ page }) => {
  await page.clock.install()
  const { media } = await openHero(page, { ...CASES[0], style: 'carousel', reducedMotion: 'no-preference' })
  const controls = media.getByRole('group', { name: 'Hero photos' })
  const pause = controls.getByRole('button', { name: 'Pause' })
  await pause.click()
  await page.mouse.move(0, 0)
  await page.clock.fastForward(5100)
  await expect(controls.getByText('1 / 2')).toBeVisible()
  await controls.getByRole('button', { name: 'Play' }).click()
  await page.mouse.move(0, 0)
  await page.clock.fastForward(5100)
  await expect(controls.getByText('2 / 2')).toBeVisible()
})

test('video plays muted and inline, and can be paused', async ({ page }) => {
  const { media, errors } = await openHero(page, { ...CASES[1], style: 'video', reducedMotion: 'no-preference' })
  const frame = media.locator('video')
  const pause = media.getByRole('button', { name: 'Pause' })
  await expect(pause).toBeVisible()
  await expect(frame).toHaveJSProperty('autoplay', true)
  await expect(frame).toHaveJSProperty('muted', true)
  await expect(frame).toHaveJSProperty('loop', true)
  await expect(frame).toHaveJSProperty('playsInline', true)
  await expect(frame).toHaveJSProperty('paused', false)
  await pause.click()
  await expect(frame).toHaveJSProperty('paused', true)
  expect(errors).toEqual([])
})

test('save-data keeps the poster and never asks for the video', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
  })
  const { media, requested } = await openHero(page, { ...CASES[0], style: 'video', reducedMotion: 'no-preference' })
  const image = media.locator('img')
  await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0)
  await expect(media.locator('video')).toHaveCount(0)
  expect(requested.has(video)).toBe(false)
})

const chrome = (page, side) => page.locator(`#root [data-landing-chrome="${side}"]`)
const fill = (locator) => locator.evaluate((element) => getComputedStyle(element).backgroundColor)

for (const width of [390, 1440]) {
  for (const theme of ['defaults', 'grill']) {
    test(`the only logo is readable on both bars in ${theme} at ${width}`, async ({ page }) => {
      const dark = theme === 'grill'
      const logo = dark ? 'normal' : 'inverse'
      await openHero(page, { width, theme, template: 'classic', style: 'image', logo })
      const header = chrome(page, 'header')
      const footer = chrome(page, 'footer')
      const plate = header.locator('[data-logo-plate="surface"]')
      await expect(plate.locator('img')).toHaveAttribute('src', image(`${logo}-logo`))
      await expect(plate).toBeVisible()
      expect(contrast(await fill(plate), await fill(header))).toBeGreaterThanOrEqual(3)
      expect(contrast(await fill(plate), dark ? '#161616' : '#FFFFFF')).toBeGreaterThanOrEqual(3)
      await expect(footer.locator('img')).toHaveAttribute('src', image(`${logo}-logo`))
      // the footer's band is the page's own darker surface in a dark theme (the elevated ink, not the light inverse), so the one logo
      // (made for a light ground) is read on a plate of its own there, as in the header; on a light theme the band is black and the
      // inverse logo needs none
      const footerPlate = footer.locator('[data-logo-plate="surface"]')
      if (dark) {
        await expect(footerPlate).toHaveCount(1)
        expect(contrast(await fill(footerPlate), await fill(footer))).toBeGreaterThanOrEqual(3)
      } else {
        await expect(footerPlate).toHaveCount(0)
      }
    })
  }
}

test('the two logo slots follow opposite bar colors within one appearance', async ({ page }) => {
  await openHero(page, { ...CASES[0], style: 'image', logo: 'both' })
  await expect(chrome(page, 'header').locator('img')).toHaveAttribute('src', image('normal-logo'))
  await expect(chrome(page, 'footer').locator('img')).toHaveAttribute('src', image('inverse-logo'))
  await expect(page.locator('#root [data-logo-plate="surface"]')).toHaveCount(0)
})

test('the site name replaces a logo when the theme has no dark plate', async ({ page }) => {
  await openHero(page, { ...CASES[0], style: 'image', logo: 'name' })
  const header = chrome(page, 'header')
  await expect(header.getByRole('link', { name: 'Fixture Kitchen' })).toBeVisible()
  await expect(header.locator('img')).toHaveCount(0)
})
