import { readFileSync } from 'node:fs'

export const ASSETS = 'https://assets.fixture.test'
export const API = 'https://api.fixture.test'
export const image = (name) => `${ASSETS}/${name}.svg`
export const video = `${ASSETS}/hero.webm`
const clip = readFileSync(new URL('./fixtures/landing-hero.webm', import.meta.url))
const config = {
  app_id: 'web-hero-fixture',
  app_internal_name: 'website',
  project: 'fixture',
  api: { url: API, language: 'en', version: 'v400' },
  socket: { url: '' },
  useOptimizeLoad: true,
  use_project_subdomain: false,
  use_project_domain: false,
  use_marketplace: false,
  use_kiosk: false,
  cookie_consent_enabled: false
}
const weekday = { enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }
const business = {
  id: 5,
  slug: 'fixture-store',
  name: 'Fixture Kitchen',
  header: image('header'),
  logo: image('store-logo'),
  description: 'Fresh from the kitchen.',
  open: true,
  timezone: 'America/Chicago',
  schedule: Array.from({ length: 7 }, () => weekday)
}
const site = { id: 6, name: business.name, code: config.app_id, business: { slug: business.slug } }
const landingData = {
  mode: 'single_store',
  business,
  featured: [],
  menu: [],
  deals: [],
  services: { delivery: { enabled: false }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } },
  reviews: { average: 0, count: 0, recent: [] }
}
const language = { code: 'en', id: 1, rtl: false }

export const landingHeroFixture = (params) => {
  const dark = params.get('theme') === 'grill'
  const logo = params.get('logo')
  const lightLogo = logo === 'both' || logo === 'normal'
  const darkLogo = logo === 'both' || logo === 'inverse' || logo === 'name'
  const colors = dark ? { primary: '#D37345' } : logo === 'name' ? { inverse_surface: '#EEEEEE' } : null
  const theme = {
    version: 2,
    complete: false,
    values: {
      components: {
        landing: {
          base: {
            template: params.get('template') || 'classic',
            hero_style: params.get('style') || 'image',
            hero_video_url: video,
            menu_hero_media: 'header_photo'
          }
        },
        theme: { base: { appearance: dark ? 'dark' : 'light' } }
      },
      ...(colors && { tokens: { color: colors } }),
      images: {
        landing_hero_slide_1: image('slide-1'),
        landing_hero_slide_2: image('slide-2'),
        landing_hero_video_poster: image('poster'),
        ...(lightLogo && { logotype: image('normal-logo') }),
        ...(darkLogo && { logotype_inverse: image('inverse-logo') })
      },
      site: { name: site.name, mode: 'single_store', experience: 'full_website', business_slug: business.slug }
    }
  }
  const firstLoad = { site, theme, configs: {}, features: {}, validation_fields: {} }
  const i18n = {
    project: config.project,
    language: language.code,
    translations: { error: false, result: {} },
    languages_default: { error: false, result: [language] }
  }
  const globals = { CONFIG: config, FIRST_LOAD: firstLoad, EDGE_XHR: i18n, GEO: { country_code: 'US' } }
  return { globals, landingData, theme, config, site, firstLoad, bootI18n: i18n }
}

export const withHeroFixture = (html, { globals, landingData }, ssr) => {
  const boot = { ...globals, ...(!ssr && { LANDING: landingData }) }
  const scripts = Object.entries(boot).map(([key, value]) => `<script>window.__${key}__ = ${JSON.stringify(value)};</script>`).join('')
  return html.replace(/<meta charset[^>]*>/i, (tag) => tag + scripts)
    .replace('<div id="root">', () => `${ssr || ''}<div id="root">`)
}

export const routeHeroFixtures = async (page, origin) => {
  await page.routeWebSocket('**/*', (route) => route.close())
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.origin === ASSETS) {
      if (url.href === video) return route.fulfill({ contentType: 'video/webm', body: clip })
      if (url.pathname.endsWith('-logo.svg')) {
        const ink = url.href === image('inverse-logo') ? '#FFFFFF' : '#161616'
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 48"><path fill="${ink}" d="M8 8h28v32H8zm40 0h104v8H48zm0 16h80v8H48z"/></svg>`
        })
      }
      const fill = url.href === image('slide-2') ? '#C27043' : '#456658'
      const body = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><path fill="${fill}" d="M0 0h800v600H0z"/></svg>`
      return route.fulfill({ contentType: 'image/svg+xml', body })
    }
    if (url.origin === API && route.request().method() === 'GET') {
      const reads = {
        'business/fixture-store': business,
        languages: [language],
        translations: {},
        menus: [{ id: 1, pickup: true, enabled: true }]
      }
      const endpoint = url.pathname.split('/').slice(4).join('/')
      return route.fulfill({
        json: { error: false, result: reads[endpoint] ?? [] },
        headers: { 'access-control-allow-origin': '*' }
      })
    }
    return route.fulfill({ status: 204 })
  })
}
