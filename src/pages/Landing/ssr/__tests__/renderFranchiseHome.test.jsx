import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, business, franchiseStores } from '../../__tests__/landingFixtures'
import { renderLanding } from '../render'

// The server render of the home of a franchise (brand and my_store) in each design, with what the Worker seeds: the
// hero, the finder and the stores are in the HTML the visitor gets before any script runs, and what the browser's first
// render paints is the same (nothing reads `window`, the position or the remembered store while rendering).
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

const envelope = (values) => ({ version: 2, complete: false, product_type: 'marketplace_website', schema_version: '26.0', preset: null, site_theme_id: 41, updated_at: '2026-10-09 10:00:00', values })
const services = { delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } }
const dish = (id, name, price) => ({ id, name, description: `${name}, made to order`, price, image: `https://img.test/d${id}.jpg`, slug: `dish-${id}`, category_id: 1 })
const featured = [dish(11, 'Birria Tacos', 14.99), dish(12, 'Horchata', 4.5)]
const menu = [{ id: 1, name: 'Tacos', count: 2, dishes: featured }]
const reviews = { average: 4.8, count: 212, recent: [{ id: 1, author: 'Laura S.', comment: 'Handmade tortillas and great salsa.', rating: 5, createdAt: '2026-11-01 10:00:00' }] }
// the project's currency format is the render's own (a comma for decimals): 14.99 is "14,99"
const PRICE = /14,99/
const stores = (count) => Array.from({ length: count }, (_, index) => ({ ...franchiseStores[0], id: 5 + index * 10, name: `Store ${index + 1}`, slug: `store-${index + 1}`, address: `${index + 1} Main St, Houston, TX`, schedule: undefined }))

const render = (template, { home, layout, brand, count = 3, landing, ...rest } = {}) => renderLanding({
  envelope: envelope({
    site: { experience: 'full_website', mode: 'franchise', franchise_id: 7, main_store: 5, name: 'Lupita Group', ...(brand && { brand }) },
    components: { landing: { base: { template, ...(home && { franchise_home: home }) } }, ...(layout && { store_selector: { base: { layout } } }) }
  }),
  landing: landing || { business, featured, services, reviews, menu, deals: [], franchiseStores: stores(count) },
  api,
  store: 'casa-lupita',
  // the project's `order_types_allowed` (first_load's configs, as the Worker seeds them): what the finder offers
  configs: { order_types_allowed: { value: '1|2' } },
  ...rest
}).html

// the favorite dishes' band (`featured`) of a render
const showcaseOf = (html) => new DOMParser().parseFromString(html, 'text/html').querySelector('#landing-featured')
const sectionOf = (html, selector) => new DOMParser().parseFromString(html, 'text/html').querySelector(selector)
// the sections that tell a price of their own, with what each shows: the magazine's menu card and the menu design's deals
const PRICED_SECTIONS = { magazine: { selector: '#landing-menu', name: 'Tacos' }, menu: { selector: '#landing-deals', name: 'Taco Combo' } }
const ANY_PRICE = /\d,\d\d/
const withCombos = () => ({ business, featured, services, reviews, menu, deals: [{ id: 7, name: 'Meal Deals', count: 1, dishes: [dish(21, 'Taco Combo', 19.99)] }], franchiseStores: stores(3) })
const h1s = (html) => html.match(/<h1[ >]/g) ?? []
const textOf = (html) => html.replace(/<[^>]*>/g, '|').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")

describe.each(['classic', 'menu', 'magazine'])('renderLanding of a franchise, %s', (template) => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => vi.restoreAllMocks())

  describe('brand', () => {
    it.each([1, 4, 12])('with %i stores: the hero of the brand with its finder and the cards, nothing loading, nothing asked of the network', (count) => {
      global.fetch = vi.fn()
      const html = render(template, { count })
      expect(html).toContain('data-franchise-home="brand"')
      expect(html).toContain('data-franchise-finder')
      expect(h1s(html)).toHaveLength(1)
      expect(html).not.toContain('aria-busy="true"')
      const text = textOf(html)
      expect(text).toContain('|Lupita Group|') // the h1
      expect(text).toContain('|Find your Lupita Group|')
      expect(text).toContain('|Delivery|')
      expect(text).toContain('|Pickup|')
      expect(text).toContain('|Use my location|')
      expect(text).toContain('|Pick your Lupita Group|')
      expect(text).toContain(count === 1 ? '|1 location|' : `|${count} locations|`)
      expect(html.match(/id="landing-locations"/g)).toHaveLength(1)
      // a card per store
      expect(html.match(/Order here/g)).toHaveLength(count)
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it('the finder offers only the order types the project allows: with one the group is not painted', () => {
      // only the finder's own box: other parts of a design (the magazine's chrome) name the order types too
      const finder = (types) => new DOMParser().parseFromString(render(template, { configs: { order_types_allowed: { value: types } } }), 'text/html').querySelector('[data-franchise-finder]')
      expect(finder('1|2').querySelectorAll('[role=radio]')).toHaveLength(2)
      expect(finder('2|3').querySelector('[role=radiogroup]')).toBeNull()
      expect(finder('2|3').textContent).toContain('Use my location')
    })

    it('the main store\'s photo and line are the brand\'s when the site wrote none, and its own content when it did', () => {
      const plain = render(template)
      expect(plain).toContain('https://img.test/header.jpg')
      expect(textOf(plain)).toContain('|Street tacos and bold Mexican plates, made daily|')
      const own = render(template, { brand: { logo: '', cover: 'https://img.test/brand-cover.jpg', headline: 'Taco Nation', story: 'Born in a truck.' } })
      expect(own).toContain('https://img.test/brand-cover.jpg')
      expect(own).not.toContain('https://img.test/header.jpg')
      expect(textOf(own)).toContain('|Taco Nation|')
      expect(textOf(own)).toContain('Born in a truck.')
      expect(h1s(own)).toHaveLength(1)
    })

    it('the favorite dishes have no price (the dish\'s page does)', () => {
      const showcase = showcaseOf(render(template))
      expect(showcase.textContent).toContain('Birria Tacos')
      expect(showcase.textContent).not.toMatch(PRICE)
    })

    it.runIf(template in PRICED_SECTIONS)('its menu card or meal deals have no price either', () => {
      const { selector, name } = PRICED_SECTIONS[template]
      const section = sectionOf(render(template, { landing: withCombos() }), selector)
      expect(section.textContent).toContain(name)
      expect(section.textContent).not.toMatch(ANY_PRICE)
    })

    it.each(['nearest', 'steps', 'list_map'])('%s: the strip under the hero, the design\'s own locations in their place, one section of locations', (layout) => {
      const html = render(template, { layout, count: 6 })
      expect(html).toContain('data-franchise-strip')
      const text = textOf(html)
      expect(text).toContain('|6 locations|')
      expect(text).toContain('|See all locations|')
      expect(text).not.toContain('|Pick your Lupita Group|')
      expect(html.match(/id="landing-locations"/g)).toHaveLength(1)
      expect(html.indexOf('data-franchise-strip')).toBeGreaterThan(html.indexOf('data-franchise-finder'))
    })

    it('one store with a strip layout has its strip: "1 location" and the way to the selector', () => {
      const html = render(template, { layout: 'nearest', count: 1 })
      expect(html).toContain('data-franchise-strip')
      expect(textOf(html)).toContain('|1 location|')
      expect(textOf(html)).toContain('|See all locations|')
    })

    it('a main store that could not be read keeps the brand and paints the stores; the hero waits for the main store\'s data, as the designs\' heroes do', () => {
      const html = render(template, { landing: { business: null, featured: null, services: null, reviews: null, franchiseStores: stores(3) } })
      expect(html).toContain('data-franchise-home="brand"')
      expect(textOf(html)).toContain('|Pick your Lupita Group|')
      expect(h1s(html)).toHaveLength(1)
    })
  })

  describe('my_store', () => {
    it('the hero asks for the location: the first render is the idle one, the same the browser paints (no remembered store, no position)', () => {
      global.fetch = vi.fn()
      const html = render(template, { home: 'my_store' })
      expect(html).toContain('data-franchise-home="my_store"')
      expect(html).not.toContain('data-franchise-finder')
      expect(h1s(html)).toHaveLength(1)
      expect(html).not.toContain('aria-busy="true"')
      const text = textOf(html)
      expect(text).toContain('|Find your Lupita Group|')
      expect(text).toContain("|Share your location and we'll show the 3 nearest.|")
      expect(text).toContain('|Use my location|')
      expect(text).toContain('|Enter an address or ZIP|')
      // no nearest cards before the button is pressed, and the design's own locations stay where they are
      expect(html).toMatch(/data-franchise-nearest=""[^>]*><\/div>/)
      expect(text).toContain('|Our locations|')
      expect(global.fetch).not.toHaveBeenCalled()
    })

    it('the favorite dishes keep their price', () => {
      expect(showcaseOf(render(template, { home: 'my_store' })).textContent).toMatch(PRICE)
    })

    it.runIf(template in PRICED_SECTIONS)('its menu card or meal deals keep their price', () => {
      const { selector } = PRICED_SECTIONS[template]
      expect(sectionOf(render(template, { home: 'my_store', landing: withCombos() }), selector).textContent).toMatch(ANY_PRICE)
    })

    it.each([1, 12])('%i stores: one h1 and the same idle hero', (count) => {
      const html = render(template, { home: 'my_store', count })
      expect(h1s(html)).toHaveLength(1)
      expect(textOf(html)).toContain('|Use my location|')
    })
  })
})

// No home paints a map: a static map costs a request on every visit, and `/locations` has the map. Whatever the home, the design and
// the store selector's layout (`list_map` included), the HTML has no map image, no drawn map and no URL of a map service.
describe.each(['brand', 'my_store', 'editorial', 'party_shoppe', 'deals', 'hospitality', 'mosaic', 'neighborhood', 'daypart'])('renderLanding of the %s home paints no map', (home) => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => vi.restoreAllMocks())

  it.each(['classic', 'menu', 'magazine'].flatMap((template) => ['cards', 'list_map'].map((layout) => [template, layout])))('%s design, %s layout', (template, layout) => {
    const html = render(template, { home, layout, count: 6, configs: { order_types_allowed: { value: '1|2' }, google_maps_api_key: { value: 'g-key' }, map_box_token: { value: 'pk.test' } } })
    // (the deals home has no locations section: its footer lists the cities)
    if (home !== 'deals') expect(html).toContain('id="landing-locations"')
    expect(html).not.toMatch(/data-(mosaic|party)-map|maps\.googleapis\.com|api\.mapbox\.com|staticmap|Map of our locations/i)
  })
})
