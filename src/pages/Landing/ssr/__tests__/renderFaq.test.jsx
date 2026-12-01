import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, business } from '../../__tests__/landingFixtures'
import { renderLanding } from '../render'

// the server render runs on the real contexts (see render.test.jsx)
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

const envelope = (site, template) => ({ version: 2, complete: false, product_type: 'marketplace_website', schema_version: '26.0', preset: null, site_theme_id: 41, updated_at: '2026-10-09 10:00:00', values: { site: { experience: 'full_website', business_slug: 'casa-lupita', name: 'Casa Lupita', ...site }, ...(template && { components: { landing: { base: { template } } } }) } })
const landing = {
  business,
  featured: [{ id: 1, name: 'Birria Tacos', price: 14.99, image: null }],
  services: { delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } },
  menu: [{ id: 3, name: 'Tacos', count: 1, dishes: [] }]
}
const paint = (values, seed = landing, template, navigation) => {
  const { html } = renderLanding({ envelope: envelope(values, template), landing: seed, api, store: 'casa-lupita', navigation })
  const page = new DOMParser().parseFromString(html, 'text/html')
  const section = page.querySelector('#landing-faq')
  const jsonLd = [...page.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent))
  return { section, jsonLd, shown: [...(section?.querySelectorAll('details') || [])].map((item) => [item.querySelector('summary h3').textContent, item.querySelector('div > p').textContent]) }
}
const asked = (jsonLd) => jsonLd[0].mainEntity.map((entry) => [entry.name, entry.acceptedAnswer.text])

describe('renderLanding: the FAQ', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it.each(['classic', 'menu', 'magazine'])('%s: the questions and answers are in the HTML, closed but there without JavaScript, and FAQPage says the same', (template) => {
    const { shown, jsonLd, section } = paint({ mode: 'single_store' }, landing, template)
    expect(shown.length).toBeGreaterThanOrEqual(5)
    expect(jsonLd).toHaveLength(1)
    expect(jsonLd[0]['@type']).toBe('FAQPage')
    expect(asked(jsonLd)).toEqual(shown)
    expect(section.querySelector('a[href="/order"]')).not.toBeNull()
    expect(section.querySelector('details[open]')).toBeNull()
  })

  it('the owner\'s questions, from the seeded navigation, with the paths of their text as links', () => {
    const navigation = { source: 'custom', header: [], footer: [], faq: [{ order: 0, question: 'Do you cater?', answer: 'Yes. See /order for the menu. </script><script>alert(1)</script>' }] }
    const { shown, jsonLd, section } = paint({ mode: 'single_store' }, landing, 'menu', navigation)
    expect(shown.map(([question]) => question)).toEqual(['Do you cater?'])
    expect(asked(jsonLd)[0][1]).toBe(navigation.faq[0].answer)
    expect(section.querySelectorAll('script')).toHaveLength(1)
    expect(section.querySelector('a[href="/order"]')).not.toBeNull()

    // SSR shares a module across requests. The same API root can serve another site.
    const malformed = { ...navigation, faq: { question: 'should not be used' } }
    expect(paint({ mode: 'single_store' }, landing, 'menu', malformed).shown).toEqual(paint({ mode: 'single_store' }).shown)
    expect(paint({ mode: 'single_store' }).shown.map(([question]) => question)).not.toContain('Do you cater?')
  })

  it('a marketplace paints its own, with no store to read', () => {
    const { shown, jsonLd } = paint({ mode: 'marketplace', business_slug: '', description: 'Food near you.' }, null)
    expect(shown[0]).toEqual(['What is Casa Lupita?', 'Food near you.'])
    expect(asked(jsonLd)).toEqual(shown)
  })

  it('hidden by the theme, or with nothing to say: no section and no FAQPage', () => {
    const hidden = renderLanding({ envelope: { ...envelope({ mode: 'single_store' }), values: { ...envelope({ mode: 'single_store' }).values, pages: { landing: { footer: null, sections: [{ key: 'faq', visible: false }] } } } }, landing, api, store: 'casa-lupita' }).html
    expect(hidden).not.toContain('FAQPage')
    expect(hidden).not.toContain('landing-faq')
    expect(paint({ mode: 'single_store' }, null).jsonLd).toEqual([])
  })
})
