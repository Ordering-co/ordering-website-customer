import { beforeEach, describe, expect, it, vi } from 'vitest'
import { seedDesignOf } from '../../../../../worker/landingData.js'
import { MENU_DISHES_PER_CATEGORY, seedMenuFor } from '../../../../../worker/landingSsr.js'
import compiled from '../../../../theme.compiled.json'
import { api, business, franchiseStores } from '../../__tests__/landingFixtures'
import { renderLanding } from '../render'

// The server render of each design of the home page (classic, menu, magazine), for one store and for a franchise, with
// what the Worker seeds: the menu (and, for `menu`, the deals) is in the HTML, not a loading state that jumps after the swap.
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
const siteOf = (mode, extra) => (mode === 'franchise'
  ? { experience: 'full_website', mode, franchise_id: 7, main_store: 5, name: 'Casa Lupita', ...extra }
  : { experience: 'full_website', mode, business_slug: 'casa-lupita', name: 'Casa Lupita', ...extra })
const themeOf = (template, mode = 'single_store', extra, { base, images } = {}) => envelope({
  site: siteOf(mode, extra), components: { landing: { base: { template, ...base } } }, images
})

const dish = (id, name, price, categoryId, image = `https://img.test/d${id}.jpg`, description = `${name}, made to order`) => ({ id, name, description, price, image, slug: `dish-${id}`, category_id: categoryId })

// Demo Kitchen's shape: six food categories, a few dishes each, eight featured dishes with photos
const menuDishes = [
  [1, 'DONBURI 丼飯', [dish(11, 'Chicken Katsu Don', 12.5, 1), dish(12, 'Unagi Don', 18, 1), dish(13, 'Beef Gyudon', 14, 1), dish(14, 'Tempura Don', 13, 1), dish(15, 'Salmon Don', 16, 1), dish(16, 'Spicy Pork Don', 13.5, 1), dish(17, 'Veggie Don', 11, 1), dish(18, 'Karaage Don', 12, 1), dish(19, 'Tuna Don', 17, 1)]],
  [2, 'BLACK CURRY 黑咖喱', [dish(21, 'Black Curry Chicken', 13, 2), dish(22, 'Black Curry Beef', 15, 2), dish(23, 'Black Curry Veg', 11, 2)]],
  [3, 'UDON & NOODLES 烏冬 & 面', [dish(31, 'Curry Udon', 12, 3), dish(32, 'Yaki Udon', 12.5, 3)]],
  [4, 'SIDE DISHES 小吃', [dish(41, 'Edamame', 5, 4), dish(42, 'Gyoza', 6.5, 4)]]
]
const menu = menuDishes.map(([id, name, dishes]) => ({ id, name, count: dishes.length, dishes }))
const deals = [{ id: 9, name: 'Popular Meal Deals', count: 2, dishes: [dish(91, 'Don and Drink Combo', 15, 9), dish(92, 'Curry Pair Deal', 24, 9)] }]
const featured = Array.from({ length: 8 }, (_, index) => dish(100 + index, `Featured Dish ${index + 1}`, 10 + index, 1))
const services = { delivery: { enabled: true, time: 30 }, pickup: { enabled: true, time: 15 }, eatin: { enabled: false } }
const reviews = { average: 4.8, count: 212, recent: [{ id: 1, author: 'Laura S.', comment: 'Handmade tortillas and great salsa.', rating: 5, createdAt: '2026-11-01 10:00:00' }] }
const stores = { business, featured, services, reviews, menu, deals }

const render = (template, { mode = 'single_store', landing = stores, extra, media, ...rest } = {}) => renderLanding({
  envelope: themeOf(template, mode, extra, media),
  landing: mode === 'franchise' ? { ...landing, franchiseStores } : landing,
  api,
  store: 'casa-lupita',
  ...rest
}).html

// a section that is still loading says so (`not-aria-busy:` is a Tailwind class of the buttons)
const LOADING = 'aria-busy="true"'
const h1s = (html) => html.match(/<h1[ >]/g) ?? []
const textOf = (html) => html.replace(/<[^>]*>/g, '|').replace(/&amp;/g, '&')

describe.each([['single_store'], ['franchise']])('renderLanding of the three designs, %s, with the menu seeded', (mode) => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('classic: the h1, the eight featured dishes and the real count of the menu, nothing loading', () => {
    const html = render('classic', { mode })
    expect(h1s(html)).toHaveLength(1)
    featured.forEach((item) => expect(html).toContain(item.name))
    // "See all N dishes": every dish of the seeded menu
    expect(html).toContain('See all 16 dishes')
    expect(html).not.toContain(LOADING)
  })

  it('menu: the h1, the menu by category in tabs (the dishes and the counts) and the band of meal deals, nothing loading', () => {
    const html = render('menu', { mode })
    expect(h1s(html)).toHaveLength(1)
    expect(html).toContain('role="tablist"')
    // the main categories first (the most dishes), each with its count; the first one's dishes are the open panel
    // (its name, the name in the other script under it, its count)
    const tabs = [...html.matchAll(/role="tab"[^>]*>(.*?)<\/button>/g)].map((match) => match[1].replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/\|+/g, '|').replace(/^\||\|$/g, ''))
    expect(tabs).toEqual(['Donburi|丼飯|9', 'Black curry|黑咖喱|3', 'Udon & noodles|烏冬 & 面|2', 'Side dishes|小吃|2'])
    expect(html).toContain('Chicken Katsu Don')
    expect(html).toContain('Meal Deals')
    expect(html).toContain('Don and Drink Combo')
    expect(html).not.toContain(LOADING)
  })

  it('magazine: the h1 and the menu as a printed card (each section with its count and lowest price), nothing loading', () => {
    const html = render('magazine', { mode })
    expect(h1s(html)).toHaveLength(1)
    expect(html).toContain('id="landing-menu"')
    const text = textOf(html)
    ;['Donburi', 'Black Curry', 'Udon & Noodles', 'Side Dishes'].forEach((name) => expect(text).toContain(`|${name}|`))
    expect(html).toContain('9 dishes, including Chicken Katsu Don')
    expect(html).not.toContain(LOADING)
  })

  it.each(['classic', 'menu', 'magazine'])('%s: nothing is requested while rendering', (template) => {
    global.fetch = vi.fn()
    render(template, { mode })
    expect(global.fetch).not.toHaveBeenCalled()
  })

  it('without the menu in the seed the design paints its loading state, not a menu that is not there (the case the seed removes)', () => {
    const { menu: _menu, deals: _deals, ...bare } = stores
    expect(render('menu', { mode, landing: bare })).toContain(LOADING)
    expect(render('magazine', { mode, landing: bare })).toContain(LOADING)
    expect(render('menu', { mode, landing: bare })).not.toContain('Chicken Katsu Don')
  })

  it('a store without dishes: [] is a menu with nothing in it, not a skeleton', () => {
    const empty = { ...stores, menu: [], deals: [] }
    for (const template of ['menu', 'magazine']) {
      const html = render(template, { mode, landing: empty })
      expect(html).not.toContain(LOADING)
      expect(h1s(html)).toHaveLength(1)
    }
  })
})

describe.each(['classic', 'menu', 'magazine'])('%s hero SSR', (template) => {
  const first = 'https://img.test/first.webp'
  const next = 'https://img.test/next.webp'
  const video = 'https://img.test/hero.mp4'

  it.each([
    ['image', business.header],
    ['carousel', first],
    ['video', first]
  ])('paints %s as a still frame, using %s', (style, source) => {
    const html = render(template, {
      media: {
        base: { hero_style: style, hero_video_url: video, menu_hero_media: 'header_photo' },
        images: { landing_hero_slide_1: first, landing_hero_slide_2: next, landing_hero_video_poster: first }
      }
    })
    const hero = html.slice(html.indexOf('data-hero-style=')).split('</section>')[0]
    expect(hero).toContain(`data-hero-style="${style}"`)
    expect(hero).toContain(`src="${source}"`)
    expect(hero).not.toContain(next)
    expect(hero).not.toContain(video)
    expect(hero).not.toContain('<video')
    expect(hero).not.toContain('Hero photos')
  })
})

// A franchise whose home is `editorial`  paints its own map whatever the design, and the Worker seeds it in the `menu` form
describe('renderLanding of the editorial home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const editorial = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'editorial' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'editorial' } })

  it('paints the h1, the menu\'s tiles and the catering band from the seed, nothing loading, whatever the design', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = editorial({ ...stores, ...seedMenuFor(seedDesignOf(theme), { menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('The menu')
      expect(html).toContain('Explore')
      expect(html).toContain('Feeding a group?')
      expect(html).toContain('Don and Drink Combo')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(editorial({ ...stores, ...seedMenuFor(seedDesignOf(theme), { menu, deals }) })).toBe(editorial(stores))
  })
})

// A franchise whose home is `party_shoppe`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Party Shoppe home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const trays = { id: 7, name: 'Party Packs', count: 3, dishes: [dish(71, '24 Pc Party Tray Pizza', 34.99, 7), dish(72, '12 Pc Family Tray Pizza', 20.99, 7), dish(73, 'Family Meal Deal', 30.99, 7, null)] }
  const withTrays = { ...stores, menu: [...menu, trays] }
  const party = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'party_shoppe' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'party_shoppe' } })

  it('paints the h1, the order panel, the featured dishes, the planner with the real trays and the deals from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = party({ ...withTrays, ...seedMenuFor(seedDesignOf(theme), { menu: withTrays.menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('Start your order')
      expect(html).toContain('What everyone orders')
      expect(html).toContain('Featured Dish 1')
      expect(html).toContain('Feeding a crowd?')
      expect(html).toContain('24 Pc Party Tray Pizza')
      expect(html).toContain('Family Meal Deal')
      expect(html).toContain('Meal deals')
      expect(html).toContain('Don and Drink Combo')
      expect(html).not.toMatch(/data-party-map|maps\.googleapis\.com|api\.mapbox\.com/)
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(party({ ...withTrays, ...seedMenuFor(seedDesignOf(theme), { menu: withTrays.menu, deals }) })).toBe(party(withTrays))
  })

  it('a franchise with no trays and no offers paints neither band', () => {
    const html = party({ ...stores, menu: menu.slice(0, 2), deals: [] })
    expect(html).not.toContain('Feeding a crowd?')
    expect(html).not.toContain('Meal deals')
  })
})

// A franchise whose home is `deals`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Deals home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const packs = { id: 7, name: 'Party Packs', count: 2, dishes: [dish(72, '12 Pc Family Tray Pizza', 20.99, 7), dish(73, 'Family Meal Deal', 30.99, 7, null)] }
  const withPacks = { ...stores, menu: [...menu, packs] }
  const deal = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'deals' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'deals' } })

  it('paints the h1, the order box, the deals and the menu list from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = deal({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('Start your order')
      expect(html).toContain('Order online')
      expect(html).toContain('Browse the menu')
      expect(html).toContain('Family Meal Deal')
      expect(html).toContain('Stores near me')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(deal({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) })).toBe(deal(withPacks))
  })
})

// A franchise whose home is `hospitality`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Hospitality home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const packs = { id: 7, name: 'Party Packs', count: 2, dishes: [dish(72, '12 Pc Family Tray Pizza', 20.99, 7), dish(73, 'Family Meal Deal', 30.99, 7, null)] }
  const withPacks = { ...stores, menu: [...menu, packs] }
  const home = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'hospitality' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'hospitality' } })

  it('paints the h1, the three buttons, the menu links, the catering trays and the stores from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('Explore the full menu')
      expect(html).toContain('Party trays and family meals')
      expect(html).toContain('Curry Pair Deal')
      expect(html).toContain('Find a location')
      expect(html).not.toContain('Example')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) })).toBe(home(withPacks))
  })

  it('a franchise with no trays paints no catering band', () => {
    expect(home({ ...stores, menu: menu.slice(0, 2), deals: [] })).not.toContain('Party trays and family meals')
  })
})

// A franchise whose home is `mosaic`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Mosaic home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const packs = { id: 7, name: 'Party Packs', count: 2, dishes: [dish(72, '12 Pc Family Tray Pizza', 20.99, 7), dish(73, 'Family Meal Deal', 30.99, 7, null)] }
  const withPacks = { ...stores, menu: [...menu, packs] }
  const home = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'mosaic' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'mosaic' } })

  it('paints the h1, the menu squares, the catering and the stores (no map) from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('Explore our menu')
      expect(html).toContain('Catering for your crowd')
      expect(html).toContain('Curry Pair Deal')
      expect(html).toContain('Find a location')
      expect(html).toContain('See all locations')
      expect(html).not.toMatch(/data-mosaic-map|class="dot"|maps\.googleapis\.com|api\.mapbox\.com/)
      expect(html).not.toContain('Example')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) })).toBe(home(withPacks))
  })

  it('a franchise with no trays paints no catering block', () => {
    expect(home({ ...stores, menu: menu.slice(0, 2), deals: [] })).not.toContain('Catering for your crowd')
  })
})

// A franchise whose home is `neighborhood`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Neighborhood home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const packs = { id: 7, name: 'Party Packs', count: 2, dishes: [dish(72, '12 Pc Family Tray Pizza', 20.99, 7), dish(73, 'Family Meal Deal', 30.99, 7, null)] }
  const withPacks = { ...stores, menu: [...menu, packs] }
  const home = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'neighborhood' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'neighborhood' } })

  it('paints the h1, the trending dishes, the featured cards, the catering and the shops with their cities from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      expect(html).toContain('Trending now')
      expect(html).toContain('Featured Dish 1')
      expect(html).toContain('Featured')
      expect(html).toContain('Catering, neighborhood style')
      expect(html).toContain('Curry Pair Deal')
      expect(html).toContain('Find your shop')
      // one shop in each city: the cities sort nothing, so there are no tabs of them
      expect(html).not.toContain('aria-label="Choose a city"')
      franchiseStores.forEach((store) => expect(html).toContain(store.address.split(',')[1].trim()))
      expect(html).not.toContain('Example')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(home({ ...withPacks, ...seedMenuFor(seedDesignOf(theme), { menu: withPacks.menu, deals }) })).toBe(home(withPacks))
  })

  it('a franchise with no trays paints no catering block', () => {
    expect(home({ ...stores, menu: menu.slice(0, 2), deals: [] })).not.toContain('Catering, neighborhood style')
  })
})

// A franchise whose home is `daypart`  paints its own map whatever the design, seeded in the `menu` form too
describe('renderLanding of the Daypart home of a franchise, with the menu seeded', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  const home = (landing, template = 'classic') => render(template, { mode: 'franchise', landing, media: { base: { franchise_home: 'daypart' } } })
  const theme = themeOf('classic', 'franchise', undefined, { base: { franchise_home: 'daypart' } })

  it('paints the h1, a greeting that does not read the clock, the menu\'s round photos, the deals and the three closest shops from the seed, nothing loading', () => {
    expect(seedDesignOf(theme)).toBe('menu')
    for (const template of ['classic', 'magazine', 'menu']) {
      const html = home({ ...stores, ...seedMenuFor(seedDesignOf(theme), { menu, deals }) }, template)
      expect(h1s(html)).toHaveLength(1)
      // the clock is read once the page is mounted: the server says a plain welcome
      expect(html).toMatch(/Welcome,/)
      expect(html).not.toMatch(/Good (morning|afternoon|evening)/)
      expect(html).toContain('What are you craving?')
      expect(html).toContain('aria-label="Closest locations"')
      // no order type is known on the server: the hero still has the way to order
      expect(html).toContain('Order now')
      expect(html).not.toContain('Example')
      expect(html).not.toContain(LOADING)
    }
  })

  it('what the seed keeps paints what the whole menu paints', () => {
    expect(home({ ...stores, ...seedMenuFor(seedDesignOf(theme), { menu, deals }) })).toBe(home({ ...stores, menu, deals }))
  })
})

describe('the seed\'s menu paints what the whole menu paints (seedMenuFor)', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  // a design that starts reading a field the seed leaves out (or more dishes than it keeps) fails here
  it.each([['classic'], ['menu'], ['magazine']])('%s, for a store and a franchise', (template) => {
    for (const mode of ['single_store', 'franchise']) {
      const slim = { ...stores, ...seedMenuFor(template, { menu, deals }) }
      expect(render(template, { mode, landing: slim })).toBe(render(template, { mode }))
    }
  })

  // the most dishes per category the setting allows: the seed keeps that many, whatever the design lists
  const SCHEMA_MAX = compiled.values.components.landing.base.menu_dishes_per_category.$rule[1]

  it('keeps as many dishes per category as the setting allows at most (the schema\'s own maximum)', () => {
    expect(MENU_DISHES_PER_CATEGORY).toBe(SCHEMA_MAX)
  })

  // a menu the size of a big restaurant: more dishes in a category than the setting's maximum, and the setting at it
  describe.each([['single_store'], ['franchise']])('the same with a big menu and the setting at its maximum, %s', (mode) => {
    const many = Array.from({ length: 14 }, (_, c) => {
      const dishes = Array.from({ length: SCHEMA_MAX + 8 }, (__, n) => dish(1000 + c * 100 + n, `Dish ${c}-${n}`, 5 + n, 500 + c))
      return { id: 500 + c, name: `Category ${c}`, count: dishes.length, dishes }
    })
    const big = { ...stores, menu: many, ...(mode === 'franchise' && { franchiseStores }) }
    const maxed = (template) => ({ components: { landing: { base: { template, menu_dishes_per_category: SCHEMA_MAX } } } })
    const draw = (template, landing, mobile) => renderLanding({ envelope: envelope({ site: siteOf(mode), ...maxed(template) }), landing, api, store: 'casa-lupita', mobile }).html

    it.each([['classic', false], ['menu', false], ['magazine', false], ['classic', true], ['menu', true], ['magazine', true]])('%s, mobile %s', (template, mobile) => {
      const full = draw(template, big, mobile)
      const slim = draw(template, { ...big, ...seedMenuFor(template, { menu: many, deals }) }, mobile)
      expect(slim).toBe(full)
      // the menu design lists the setting's maximum of each category: the seed holds that many (the full menu has more)
      if (template === 'menu') expect(many[0].dishes.length).toBeGreaterThan(seedMenuFor(template, { menu: many, deals }).menu[0].dishes.length)
    })
  })
})
