import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, business } from '../../../__tests__/landingFixtures'
import { renderLanding } from '../../../ssr/render'

// The classic design as the Worker paints it (no window, no effects): the server render runs on the real contexts.
vi.unmock('~components/contexts/LanguageContext')
vi.unmock('~components/contexts/ConfigContext')
vi.unmock('~components/contexts/SessionContext')
vi.unmock('~components/contexts/ApiContext')
vi.unmock('~components/contexts/OrderContext')
vi.unmock('~components/contexts/UtilsContext')
vi.unmock('~components/contexts/SiteContext')
vi.unmock('~components/contexts/EventContext')
vi.unmock('~ui/hooks/useWindowSize')
vi.unmock('swiper/react')
vi.unmock('~ui/utils')
vi.unmock('react-loading-skeleton')
vi.unmock('~ui-icon')

const envelope = (site) => ({
  version: 2,
  complete: false,
  product_type: 'marketplace_website',
  schema_version: '26.0',
  preset: null,
  site_theme_id: 41,
  updated_at: '2026-10-09 10:00:00',
  values: { site: { experience: 'full_website', mode: 'single_store', business_slug: 'casa-lupita', name: 'Casa Lupita', ...site }, components: { landing: { base: { template: 'classic' } } } }
})

const dishes = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, name: `Dish ${index + 1}`, price: 5 + index, image: `https://img.test/p${index + 1}.jpg`, slug: `d${index + 1}`, category_id: 3 }))
const landing = {
  business,
  featured: dishes,
  services: { delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } },
  reviews: { average: 4.8, count: 212, recent: [{ id: 1, author: 'Laura S.', comment: 'Handmade tortillas and great salsa.', rating: 5, createdAt: '2026-11-01 10:00:00' }] }
}
const args = { envelope: envelope(), landing, api, store: 'casa-lupita' }

describe('renderLanding of the classic design', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it.each([false, true])('paints the page whole, with one h1 (mobile: %s)', (mobile) => {
    const { html } = renderLanding({ ...args, mobile })
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    for (const text of ['Casa Lupita', 'Featured dishes', 'See the full menu', 'Our story', 'What guests say', 'Visit us', 'Opening hours', 'About 30 min']) expect(html, text).toContain(text)
    for (const id of ['landing-hero', 'landing-services', 'landing-featured', 'landing-about', 'landing-reviews', 'landing-visit']) expect(html, id).toContain(`id="${id}"`)
    // the photo's block holds the image and nothing else
    expect(html).toContain('https://img.test/header.jpg')
  })

  it('the settings of the design reach the CSS the server sends', () => {
    const { css } = renderLanding(args)
    expect(css).toContain('--classic-title:clamp(')
    expect(css).toContain('--classic-space:clamp(')
  })

  it('without the store\'s data the sections paint their loading state and nothing is requested', () => {
    global.fetch = vi.fn()
    const { html } = renderLanding({ ...args, landing: null })
    expect(html).not.toContain('Dish 1')
    expect(global.fetch).not.toHaveBeenCalled()
  })
})
