import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../Landing/__tests__/landingFixtures'
import { renderLocations } from '../../Landing/ssr/render'

// src/setupTests.js mocks the contexts and a few hooks for the component tests; the server render runs on the real ones (it provides them itself).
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

const envelope = (site) => ({ version: 2, complete: false, product_type: 'marketplace_website', schema_version: '26.0', preset: null, site_theme_id: 41, updated_at: '2026-10-09 10:00:00', values: { site: { experience: 'full_website', name: 'Luna', mode: 'franchise', franchise_id: 7, ...site } } })
const allDay = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 0, minute: 0 }, close: { hour: 23, minute: 59 } }] }))
const stores = [
  { id: 1, name: 'Warren – Hoover Rd', slug: 'warren', address: '1 Hoover Rd, Warren', phone: '(555) 010-0001', location: { lat: 42.5, lng: -83 }, timezone: 'UTC', schedule: allDay, open: true, online_ordering: true },
  { id: 2, name: 'Troy', slug: 'troy', address: '2 Big Beaver, Troy', phone: '555 010 0002', location: { lat: 42.6, lng: -83.1 }, timezone: 'UTC', schedule: allDay, open: true, online_ordering: false }
]
const args = { envelope: envelope({}), stores, api, now: Date.UTC(2026, 10, 26, 15, 0) }

// the real render, through the entry the Worker's bundle exports (render.jsx re-exports it)
describe('renderLocations (server render of /locations)', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('the list as the client paints it: one h1, a card per store with its name as a link to its page, the address and the actions', () => {
    const { html, css, appearance } = renderLocations(args)
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(html).toContain('Our locations')
    expect(html).toContain('href="/locations/warren"')
    expect(html).toContain('href="/locations/troy"')
    expect(html).toContain('Warren – Hoover Rd')
    expect(html).toContain('1 Hoover Rd, Warren')
    expect(html).toContain('href="tel:5550100001"')
    expect(html).toContain('Phone orders only')
    // the phone-only store has no way to order; the other has
    expect(html.match(/data-doc-control="store-selector-order"/g)).toHaveLength(1)
    expect(html).toContain('data-landing-chrome="header"')
    expect(css).toContain('--ot-color-background')
    expect(appearance).toBe('light')
  })

  it('a store\'s page: its name as the only h1, hours, directions and the way back; no head tags (the Worker writes the head)', () => {
    const { html } = renderLocations({ ...args, slug: 'troy' })
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(html).toContain('every day')
    expect(html).toContain('data-doc-control="location-directions"')
    expect(html).toContain('data-doc-control="location-call"')
    expect(html).not.toContain('data-doc-control="location-order"')
    expect(html).toContain('href="/locations"')
    expect(html).not.toContain('<title')
  })

  it('the hours are told in the visitor\'s zone when the Worker knows it, else in the store\'s', () => {
    // 15:00 UTC: 10:00 in New York, 16:00 in Paris; a store open until 17:00 in its own zone (Pacific, 08:00 now) is told in the visitor's
    const day = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 17, minute: 0 } }] }))
    const sample = stores.map((store) => ({ ...store, timezone: 'America/Los_Angeles', schedule: day, today: undefined, open: undefined }))
    const hoursIn = (visitorZone) => renderLocations({ ...args, stores: sample, visitorZone }).html.replace(/<!-- -->/g, '')
    const paris = hoursIn('Europe/Paris')
    const own = hoursIn(undefined)
    expect(paris).not.toBe(own)
    expect(hoursIn('Europe/Paris')).toBe(paris)
  })

  it('the editorial home : the server paints its header, the list with every store linked, and one h1', () => {
    const editorial = envelope({})
    editorial.values.components = { landing: { base: { franchise_home: 'editorial' } } }
    const { html } = renderLocations({ ...args, envelope: editorial })
    expect(html).toContain('data-layout="editorial"')
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
    expect(html).toContain('href="/locations/warren"')
    expect(html).toContain('href="/locations/troy"')
    expect(html).toContain('data-landing-chrome="header"')
    const store = renderLocations({ ...args, envelope: editorial, slug: 'troy' }).html
    expect(store.match(/<h1[ >]/g)).toHaveLength(1)
    expect(store).toContain('data-location-week')
    expect(store).toContain('data-doc-control="location-directions"')
    expect(store).not.toContain('data-doc-control="location-order"')
  })

  it('without the full website\'s chrome the page is its content alone', () => {
    const { html } = renderLocations({ ...args, envelope: envelope({ experience: 'ordering_only' }) })
    expect(html).not.toContain('data-landing-chrome')
    expect(html).toContain('href="/locations/warren"')
  })
})
