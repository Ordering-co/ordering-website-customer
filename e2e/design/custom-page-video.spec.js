import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { createServer } from 'vite'
import { API, image, landingHeroFixture, routeHeroFixtures, video, withHeroFixture } from './landing-hero.fixture.js'
import { videoPage, VIDEO_PAGE_PATH, VIMEO_EMBED, YOUTUBE_EMBED } from './custom-page-video.fixture.js'

const PRODUCTION_FIXTURE = process.env.CUSTOM_PAGE_VIDEO_FIXTURE_ORIGIN
let origin = PRODUCTION_FIXTURE
let server
const nodeEnv = process.env.NODE_ENV
test.beforeAll(async () => {
  if (origin) return
  server = await createServer({ logLevel: 'error', server: { host: '127.0.0.1', port: 3184, strictPort: true, open: false } })
  await server.listen()
  origin = `http://127.0.0.1:${server.httpServer.address().port}`
})
test.afterAll(async () => {
  await server?.close()
  if (nodeEnv === undefined) delete process.env.NODE_ENV
  else process.env.NODE_ENV = nodeEnv
})

const media = (page, id) => page.locator(`#root #page-section-${id} [data-page-video-frame]`)

const dimensions = (locator) => locator.evaluate((element) => {
  const { width, height } = element.getBoundingClientRect()
  const { aspectRatio, backgroundColor, borderRadius } = getComputedStyle(element)
  return { width, height, aspectRatio, backgroundColor, borderRadius }
})

const openVideoPage = async (page, { width, theme, observer = true }) => {
  const params = new URLSearchParams({ width, theme })
  const embeds = []
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width, height: 850 })
  if (!observer) {
    await page.addInitScript(() => {
      window.IntersectionObserver = class extends window.IntersectionObserver {
        observe (element) {
          if (!element.hasAttribute('data-page-video-frame')) super.observe(element)
        }
      }
    })
  }
  await routeHeroFixtures(page, origin)
  await page.route((url) => url.origin === API && url.pathname.endsWith(`/site_content/pages/${videoPage.slug}`), (route) => route.fulfill({
    json: { error: false, result: videoPage },
    headers: { 'access-control-allow-origin': '*' }
  }))
  await page.route((url) => url.href === YOUTUBE_EMBED || url.href === VIMEO_EMBED, (route) => {
    embeds.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: '<title>Fixture player</title><button>Play</button>' })
  })

  if (!PRODUCTION_FIXTURE) {
    await page.route((url) => url.origin === origin && url.pathname === VIDEO_PAGE_PATH, async (route) => {
      const html = await server.transformIndexHtml(VIDEO_PAGE_PATH, readFileSync('index.html', 'utf8'))
      const fixture = landingHeroFixture(params)
      fixture.globals.CUSTOM_PAGE = { ...videoPage, language: 'en' }
      await route.fulfill({ contentType: 'text/html', body: withHeroFixture(html, fixture) })
    })
  }

  const response = await page.goto(`${origin}${VIDEO_PAGE_PATH}?${params}`, { waitUntil: 'domcontentloaded' })
  expect(response.status()).toBe(200)
  if (PRODUCTION_FIXTURE) {
    const html = await response.text()
    const serverMarkup = html.split('id="landing-ssr"')[1].split('window.__CUSTOM_PAGE__')[0]
    expect(serverMarkup).toContain('Kitchen tour')
    expect(serverMarkup).toContain(image('youtube-poster'))
    expect(serverMarkup).not.toContain('<iframe')
  }
  await expect(page.locator('#root main h1')).toHaveText('Kitchen videos')
  await expect(page.locator('#landing-ssr')).toHaveCount(0)
  await expect(media(page, 'youtube').locator('img')).toHaveAttribute('src', image('youtube-poster'))
  await expect(page.locator('#root iframe')).toHaveCount(0)
  expect(embeds).toEqual([])
  return { embeds, errors }
}

for (const theme of ['defaults', 'grill']) {
  for (const width of [390, 1440]) {
    test(`lazy providers keep the poster dimensions in ${theme} at ${width}`, async ({ page }) => {
      const { embeds, errors } = await openVideoPage(page, { width, theme })
      const youtube = media(page, 'youtube')
      const before = await dimensions(youtube)
      expect(before.aspectRatio).toBe('16 / 9')
      expect(before.width / before.height).toBeCloseTo(16 / 9, 2)
      expect(before.backgroundColor).not.toBe('rgba(0, 0, 0, 0)')
      await youtube.scrollIntoViewIfNeeded()
      const player = youtube.locator('iframe')
      await expect(player).toHaveAttribute('title', 'Kitchen tour')
      await expect(player).toHaveAttribute('src', YOUTUBE_EMBED)
      await expect(youtube.locator('img')).toHaveCount(0)
      expect(await dimensions(youtube)).toEqual(before)
      expect(embeds).toContain(YOUTUBE_EMBED)

      const file = media(page, 'file').locator('video')
      await expect(file).toHaveAttribute('src', video)
      await expect(file).toHaveAttribute('poster', image('file-poster'))
      await expect(file).toHaveAttribute('preload', 'none')
      await expect(file).toHaveJSProperty('controls', true)
      await expect(file).toHaveJSProperty('playsInline', true)
      await expect(page.locator('#page-section-invalid')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      expect(errors).toEqual([])
    })
  }
}

test('a poster click or keyboard activation opens the player without automatic observation', async ({ page }) => {
  await openVideoPage(page, { width: 390, theme: 'defaults', observer: false })
  const youtube = media(page, 'youtube')
  await youtube.scrollIntoViewIfNeeded()
  await youtube.click({ position: { x: 24, y: 24 } })
  await expect(youtube.locator('iframe')).toHaveAttribute('src', YOUTUBE_EMBED)

  const vimeo = media(page, 'vimeo')
  const button = vimeo.getByRole('button', { name: 'Load video' })
  await button.focus()
  await button.press('Enter')
  const player = vimeo.locator('iframe')
  await expect(player).toHaveAttribute('src', VIMEO_EMBED)
  await expect(player).toBeFocused()
})
