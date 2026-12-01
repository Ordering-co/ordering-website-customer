import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, business, franchiseStores } from '../../__tests__/landingFixtures'
import { page } from '../../../CustomPage/__tests__/pageFixtures'
import { renderCustomPage } from '../render'

// src/setupTests.js mocks the contexts and a few hooks for the component tests; the server render
// runs on the real ones (it provides them itself).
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

const envelope = (site) => ({ version: 2, complete: false, product_type: 'marketplace_website', schema_version: '26.0', preset: null, site_theme_id: 41, updated_at: '2026-10-09 10:00:00', values: { site: { experience: 'full_website', name: 'Luna', ...site } } })
const args = { envelope: envelope({ mode: 'marketplace' }), page, api }

describe('renderCustomPage (server render of /page/:slug)', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('the page as the client paints it: its name as the only h1, the breadcrumb, the visible sections in order', () => {
    const { html, appearance } = renderCustomPage(args)
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(html).toContain('Our kitchen')
    expect(html).toContain('aria-label="Breadcrumb"')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('Fresh every day.')
    expect(html).toContain('href="/order"')
    expect(html).not.toContain('Hidden')
    // the intro (order 0) comes before the call to order (order 1), whatever the order of the list
    expect(html.indexOf('Our kitchen intro')).toBeLessThan(html.indexOf('data-page-section="order_cta"'))
    expect(appearance).toBe('light')
  })

  it('a live section is painted by the server render itself (it cannot wait for the chunk the browser loads)', () => {
    const live = { ...page, sections: [{ id: 'story', type: 'timeline', order: 0, visible: true, settings: {}, text: { title: 'Since 1990', items: [{ year: '1990', title: 'First oven', body: '' }] } }] }
    const { html } = renderCustomPage({ ...args, page: live })
    expect(html).toContain('data-page-section="timeline"')
    expect(html).toContain('First oven')
  })

  it('the home page\'s chrome around it, and no head tags of its own (the Worker writes the head)', () => {
    const { html, css } = renderCustomPage({ ...args, envelope: envelope({ mode: 'single_store', business_slug: 'casa-lupita' }) })
    expect(html).toContain('data-landing-chrome="header"')
    expect(html).toContain('data-landing-chrome="footer"')
    expect(html).not.toContain('<title')
    expect(css).toContain('--ot-color-background')
  })

  it('the header and the footer are drawn with the site\'s navigation, and with the v1 chrome without it', () => {
    const navigation = { source: 'custom', header: [{ type: 'page', target: 'our-kitchen', order: 0, label: 'Kitchen' }], footer: [{ type: 'page', target: 'contact-us', order: 0, label: 'Reach us' }], faq: [] }
    const withNavigation = renderCustomPage({ ...args, navigation }).html
    expect(withNavigation).toContain('href="/page/our-kitchen"')
    expect(withNavigation).toContain('Reach us')
    const without = renderCustomPage(args).html
    expect(without).not.toContain('Reach us')
    expect(without).toContain('data-landing-chrome="header"')
  })

  it('paints the restaurant tab first and its paragraphs before any browser code runs', () => {
    const privacy = {
      ...page,
      slug: 'privacy',
      name: 'Privacy',
      sections: [
        { id: 'platform', type: 'rich_text', order: 0, text: { title: 'Platform', body: 'Platform policy.' } },
        { id: 'restaurant', type: 'rich_text', order: 1, text: { title: 'Luna Restaurant', body: 'Restaurant policy.\n\nSee https://ordering.co/privacy.' } }
      ]
    }
    const { html } = renderCustomPage({ ...args, page: privacy })
    expect(html).toContain('role="tablist"')
    expect(html).toMatch(/<button[^>]*aria-selected="true"[^>]*><span>Luna Restaurant<\/span>/)
    expect(html).toContain('role="tabpanel"')
    expect(html).toContain('Restaurant policy.</p><p')
    expect(html).toContain('href="https://ordering.co/privacy"')
    expect(html).not.toContain('Platform policy.')
  })

  it('paints video titles and posters without embedding a remote player', () => {
    const videoPage = {
      ...page,
      sections: [
        { id: 'tour', type: 'video', text: { title: 'Kitchen tour' }, settings: { url: 'https://youtu.be/M7lc1UVf-VE', poster: 'https://img.test/tour.jpg' } },
        { id: 'prep', type: 'video', text: { title: 'Prep' }, settings: { url: 'https://img.test/prep.webm', poster: 'https://img.test/prep.jpg' } }
      ]
    }
    const { html, css } = renderCustomPage({ ...args, page: videoPage })
    expect(html).toMatch(/<h2[^>]+>Kitchen tour<\/h2>/)
    expect(html).toContain('src="https://img.test/tour.jpg"')
    expect(html).not.toContain('<iframe')
    expect(html).toContain('poster="https://img.test/prep.jpg"')
    expect(html).toContain('preload="none"')
    expect(css).toMatch(/aspect-ratio:\s*16\s*\/\s*9/)
  })

  it('leaves nothing behind: two renders of different pages do not share state', () => {
    const first = renderCustomPage(args).html
    const second = renderCustomPage({ ...args, page: { ...page, name: 'Contact us', sections: [] } }).html
    expect(first).toContain('Our kitchen intro')
    expect(second).not.toContain('Our kitchen intro')
    expect(second).toContain('Contact us')
  })

  describe('the store data of a page with live sections', () => {
    const franchise = envelope({ mode: 'franchise', franchise_id: 7, main_store: 5 })
    const franchiseArgs = { ...args, envelope: franchise }
    const landing = { business, franchiseStores }

    it('seeds the stores and the main store before the render: the chrome paints them, asking for nothing', () => {
      global.fetch = vi.fn()
      const seeded = renderCustomPage({ ...franchiseArgs, landing, store: 'casa-lupita' }).html
      const unseeded = renderCustomPage(franchiseArgs).html
      expect(seeded).not.toBe(unseeded)
      expect(seeded).toMatch(/Kuykendahl|Tomball|Casa Lupita/)
      expect(unseeded).not.toMatch(/Kuykendahl/)
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it('leaves nothing behind: a render without the data after one with it paints no store', () => {
      renderCustomPage({ ...franchiseArgs, landing, store: 'casa-lupita' })
      expect(renderCustomPage(franchiseArgs).html).not.toMatch(/Kuykendahl/)
    })
  })
})
