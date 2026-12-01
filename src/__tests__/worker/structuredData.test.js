import { describe, expect, it } from 'vitest'
import {
  MENU_JSON_LD_LIMITS,
  MODE_JSON_LD,
  currencyCodeOf,
  dayRanges,
  franchiseJsonLd,
  jsonLdScriptTag,
  landingJsonLd,
  locationJsonLd,
  locationsListJsonLd,
  organizationJsonLd,
  restaurantJsonLd,
  websiteJsonLd
} from '../../../worker/structuredData.js'
import { business } from '../../pages/Landing/__tests__/landingFixtures.js'
import { dayRanges as pageDayRanges } from '../../pages/Landing/storeHours'

const ORIGIN = 'https://tacos.example.com'
const lapse = (oh, om, ch, cm) => ({ open: { hour: oh, minute: om }, close: { hour: ch, minute: cm } })

// Index 0 = Sunday. Monday has two lapses and Sunday is closed.
const schedule = [
  { enabled: false, lapses: [] },
  { enabled: true, lapses: [lapse(7, 0, 11, 30), lapse(17, 5, 22, 0)] },
  { enabled: true, lapses: [lapse(7, 0, 21, 0)] },
  ...Array.from({ length: 4 }, () => ({ enabled: true, lapses: [lapse(9, 0, 21, 0)] }))
]

const fromTag = (data) => {
  const tag = jsonLdScriptTag(data)
  const match = /^<script type="application\/ld\+json">([\s\S]*)<\/script>$/.exec(tag)
  return JSON.parse(match[1])
}

const hasEmpty = (value) => {
  if (value === null || value === '') return true
  if (Array.isArray(value)) return value.length === 0 || value.some(hasEmpty)
  if (value && typeof value === 'object') return Object.values(value).some(hasEmpty)
  return false
}

describe('restaurantJsonLd', () => {
  const data = restaurantJsonLd({ business: { ...business, schedule }, origin: `${ORIGIN}/` })

  it('describes the fixture business as a Restaurant', () => {
    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: 'Casa Lupita',
      url: `${ORIGIN}/`,
      image: 'https://img.test/header.jpg',
      logo: 'https://img.test/logo.png',
      description: 'Street tacos and bold Mexican plates, made daily',
      telephone: '(281) 555-0142',
      address: { '@type': 'PostalAddress', streetAddress: '14277 Kuykendahl Rd, Tomball, TX 77375' },
      geo: { '@type': 'GeoCoordinates', latitude: 30.09, longitude: -95.62 },
      hasMenu: `${ORIGIN}/order`
    })
  })

  it('emits one specification per range, the days that open the same hours as one, skipping the closed Sunday', () => {
    const specs = data.openingHoursSpecification
    expect(specs).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Monday', opens: '07:00', closes: '11:30' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Monday', opens: '17:05', closes: '22:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Tuesday', opens: '07:00', closes: '21:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Wednesday', 'Thursday', 'Friday', 'Saturday'].map((day) => `https://schema.org/${day}`), opens: '09:00', closes: '21:00' }
    ])
  })

  it('includes the aggregate rating, rounded, and never individual reviews', () => {
    const rated = restaurantJsonLd({ business: { ...business, reviews: { total: 4.76, reviews_count: 212, reviews: [{ comment: 'x', user: { name: 'Laura' } }] } }, origin: ORIGIN })
    expect(rated.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.8, reviewCount: 212, bestRating: 5 })
    expect(JSON.stringify(rated)).not.toMatch(/Laura|"review"/)
  })

  it('falls back to the reviews list length for the count and omits the rating without data', () => {
    const counted = restaurantJsonLd({ business: { ...business, reviews: { total: 4, reviews: [{}, {}] } }, origin: ORIGIN })
    expect(counted.aggregateRating.reviewCount).toBe(2)
    for (const reviews of [{ total: 0, reviews_count: 5 }, { total: 4.5, reviews_count: 0 }, { total: 4.5, reviews: [] }, undefined]) {
      expect(restaurantJsonLd({ business: { ...business, reviews }, origin: ORIGIN })).not.toHaveProperty('aggregateRating')
    }
  })

  it('omits every key without a value', () => {
    const sparse = restaurantJsonLd({
      business: { name: 'Bare', description: '  ', about: '', header: null, logo: '', address: '', phone: '', location: { lat: null, lng: 'x' }, schedule: [], gallery: [] },
      origin: ORIGIN
    })
    expect(sparse).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Restaurant',
      name: 'Bare',
      url: `${ORIGIN}/`,
      hasMenu: `${ORIGIN}/order`,
      potentialAction: { '@type': 'OrderAction', target: { '@type': 'EntryPoint', urlTemplate: `${ORIGIN}/order`, actionPlatform: ['https://schema.org/DesktopWebPlatform', 'https://schema.org/MobileWebPlatform'] } }
    })
    expect(hasEmpty(data)).toBe(false)
  })

  it('uses the logo as image, about as description and cellphone as telephone when the first choice is missing', () => {
    const fallback = restaurantJsonLd({ business: { ...business, header: null, description: '', phone: null, cellphone: '555-0100' }, origin: ORIGIN })
    expect(fallback).toMatchObject({ image: 'https://img.test/logo.png', telephone: '555-0100', description: 'Handmade corn tortillas and slow-cooked birria.\nCasual and welcoming.' })
  })

  it('discards images and profiles that are not absolute http(s) URLs', () => {
    const result = restaurantJsonLd({
      business: {
        ...business,
        header: '/relative/header.jpg',
        logo: 'data:image/png;base64,AAAA',
        facebook_profile: 'facebook.com/lupita',
        instagram_profile: 'https://instagram.com/lupita',
        tiktok_profile: 'javascript:alert(1)'
      },
      origin: ORIGIN
    })
    expect(result).not.toHaveProperty('image')
    expect(result).not.toHaveProperty('logo')
    expect(result.sameAs).toEqual(['https://instagram.com/lupita'])
  })

  it('honors a custom menu path and returns null without a name', () => {
    expect(restaurantJsonLd({ business, origin: ORIGIN, menuPath: '/menu' }).hasMenu).toBe(`${ORIGIN}/menu`)
    expect(restaurantJsonLd({ business: { ...business, name: '  ' }, origin: ORIGIN })).toBeNull()
    expect(restaurantJsonLd({})).toBeNull()
  })
})

describe('organizationJsonLd and websiteJsonLd', () => {
  it('build their node and return null without a name', () => {
    expect(organizationJsonLd({ name: 'Acme', origin: ORIGIN, logo: 'https://img.test/l.png', description: ' About ', sameAs: ['https://x.com/acme', '/nope'] })).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'Acme',
      url: `${ORIGIN}/`,
      logo: 'https://img.test/l.png',
      description: 'About',
      sameAs: ['https://x.com/acme']
    })
    expect(websiteJsonLd({ name: 'Acme', origin: ORIGIN })).toEqual({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Acme', url: `${ORIGIN}/` })
    expect(organizationJsonLd({ origin: ORIGIN })).toBeNull()
    expect(websiteJsonLd({ name: '' })).toBeNull()
  })
})

describe('franchiseJsonLd', () => {
  const branches = [
    { id: 1, name: 'Centro', slug: 'centro', address: 'Calle 1', location: { lat: 1.5, lng: -2.5 }, phone: '111', schedule, logo: 'https://img.test/c.png', header: null },
    { id: 2, name: 'Norte', slug: null, address: '', location: null, phone: null, schedule: null },
    { id: 3, name: '', slug: 'anon' }
  ]

  it('links each branch to the organization through @id', () => {
    const data = franchiseJsonLd({ name: 'Acme Tacos', origin: ORIGIN, logo: 'https://img.test/o.png', businesses: branches })
    const [organization, centro, norte, ...rest] = data['@graph']
    expect(data['@context']).toBe('https://schema.org')
    expect(organization).toMatchObject({ '@type': 'Organization', '@id': `${ORIGIN}/#organization`, name: 'Acme Tacos', logo: 'https://img.test/o.png' })
    expect(centro).toMatchObject({
      '@type': 'Restaurant',
      name: 'Centro',
      url: `${ORIGIN}/centro`,
      image: 'https://img.test/c.png',
      telephone: '111',
      geo: { latitude: 1.5, longitude: -2.5 },
      parentOrganization: { '@id': `${ORIGIN}/#organization` }
    })
    expect(centro.openingHoursSpecification).toHaveLength(4)
    expect(norte).toEqual({ '@type': 'Restaurant', name: 'Norte', parentOrganization: { '@id': `${ORIGIN}/#organization` } })
    expect(rest).toEqual([])
    expect(hasEmpty(data)).toBe(false)
  })

  it('keeps only the organization without named branches and caps branches at 50', () => {
    expect(franchiseJsonLd({ name: 'Acme', origin: ORIGIN, businesses: [] })['@graph']).toHaveLength(1)
    expect(franchiseJsonLd({ name: 'Acme', origin: ORIGIN })['@graph']).toHaveLength(1)
    const many = Array.from({ length: 60 }, (_, i) => ({ name: `B${i}`, slug: `b${i}` }))
    expect(franchiseJsonLd({ name: 'Acme', origin: ORIGIN, businesses: many })['@graph']).toHaveLength(51)
    expect(franchiseJsonLd({ origin: ORIGIN, businesses: many })).toBeNull()
  })
})

describe('landingJsonLd', () => {
  const site = { name: 'Casa Lupita', description: 'Tacos', logo: 'https://img.test/logo.png', origin: ORIGIN }

  it('dispatches single_store to the restaurant', () => {
    expect(landingJsonLd({ ...site, mode: 'single_store', business })).toEqual(restaurantJsonLd({ business, origin: ORIGIN }))
    expect(landingJsonLd({ ...site, mode: 'single_store' })).toBeNull()
  })

  it('dispatches franchise to an organization graph with the site name and logo', () => {
    const data = landingJsonLd({ ...site, mode: 'franchise', franchiseBusinesses: [{ name: 'Centro', slug: 'centro' }] })
    expect(data['@graph'].map((node) => node['@type'])).toEqual(['Organization', 'Restaurant'])
    expect(data['@graph'][0]).toMatchObject({ name: 'Casa Lupita', logo: 'https://img.test/logo.png' })
  })

  it('a branch that works by phone only (`online_ordering: false`) has no OrderAction; the others keep theirs', () => {
    const data = landingJsonLd({
      ...site,
      mode: 'franchise',
      franchiseBusinesses: [{ name: 'Centro', slug: 'centro', online_ordering: false }, { name: 'Norte', slug: 'norte', online_ordering: true }, { name: 'Sur', slug: 'sur' }]
    })
    const [, centro, norte, sur] = data['@graph']
    expect(centro).not.toHaveProperty('potentialAction')
    expect(norte.potentialAction['@type']).toBe('OrderAction')
    expect(sur.potentialAction['@type']).toBe('OrderAction')
  })

  it('dispatches marketplace to a WebSite and an Organization', () => {
    const data = landingJsonLd({ ...site, mode: 'marketplace' })
    expect(data['@context']).toBe('https://schema.org')
    expect(data['@graph'].map((node) => node['@type'])).toEqual(['WebSite', 'Organization'])
    expect(data['@graph'].every((node) => !('@context' in node))).toBe(true)
    expect(landingJsonLd({ mode: 'marketplace', origin: ORIGIN })).toBeNull()
  })

  it('returns null for an unknown or inherited mode and exposes the extension point', () => {
    expect(landingJsonLd({ ...site, mode: 'kiosk', business })).toBeNull()
    expect(landingJsonLd({ ...site, mode: 'toString' })).toBeNull()
    expect(landingJsonLd()).toBeNull()
    expect(Object.keys(MODE_JSON_LD)).toEqual(['single_store', 'franchise', 'marketplace'])
  })
})

describe('jsonLdScriptTag', () => {
  it('returns an empty string without data', () => {
    expect(jsonLdScriptTag(null)).toBe('')
  })

  it('round-trips every builder as valid JSON', () => {
    const site = { name: 'Casa Lupita', origin: ORIGIN }
    for (const data of [
      restaurantJsonLd({ business: { ...business, schedule }, origin: ORIGIN }),
      organizationJsonLd(site),
      websiteJsonLd(site),
      franchiseJsonLd({ ...site, businesses: [{ name: 'Centro', slug: 'centro' }] }),
      landingJsonLd({ ...site, mode: 'marketplace' })
    ]) {
      expect(fromTag(data)).toEqual(data)
    }
  })

  it('cannot be broken out of with </script>, & or the U+2028/2029 separators', () => {
    const data = restaurantJsonLd({ business: { ...business, name: 'A</script><script>alert(1)</script> & B\u2028C\u2029D' }, origin: ORIGIN })
    const tag = jsonLdScriptTag(data)
    const inner = tag.slice('<script type="application/ld+json">'.length, -'</script>'.length)
    expect(inner).not.toMatch(/[<>&\u2028\u2029]/)
    expect(tag.match(/<\/script>/g)).toHaveLength(1)
    expect(fromTag(data).name).toBe('A</script><script>alert(1)</script> & B\u2028C\u2029D')
  })
})

describe('opening hours past midnight (the store\'s own clock)', () => {
  const week = (day) => Array.from({ length: 7 }, (_, index) => (typeof day === 'function' ? day(index) : day))
  const open = (...lapses) => ({ enabled: true, lapses })
  const specsOf = (schedule) => restaurantJsonLd({ business: { name: 'Night', schedule }, origin: ORIGIN }).openingHoursSpecification
  const days = (...names) => names.map((day) => `https://schema.org/${day}`)

  it('12:00-23:59 followed by 00:00-01:45 is one stretch, "12:00" to "01:45", and the early lapse is not a range of its own', () => {
    // Demo Kitchen's schedule: every day two lapses
    expect(specsOf(week(open(lapse(0, 0, 1, 45), lapse(12, 0, 23, 59))))).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: days('Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'), opens: '12:00', closes: '01:45' }
    ])
  })

  it('only the day that follows an open one gives its early lapse away: Friday and Saturday open until 02:00 the next day', () => {
    // Friday and Saturday: 00:00-02:00 and 18:00-23:59. Thursday is closed, so Friday's early lapse is its own; Saturday's is
    // the end of Friday's evening (18:00 to 02:00); Sunday is closed, so Saturday's evening ends at 23:59
    const schedule = week((index) => ([5, 6].includes(index) ? open(lapse(0, 0, 2, 0), lapse(18, 0, 23, 59)) : { enabled: false, lapses: [] }))
    expect(specsOf(schedule)).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Friday', opens: '00:00', closes: '02:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Friday', opens: '18:00', closes: '02:00' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Saturday', opens: '18:00', closes: '23:59' }
    ])
  })

  it('a lapse that the owner set past midnight (close before open) is kept as it is', () => {
    expect(specsOf(week((index) => (index === 3 ? open(lapse(18, 0, 2, 30)) : { enabled: false, lapses: [] })))).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Wednesday', opens: '18:00', closes: '02:30' }
    ])
  })

  it('a store open all day is not joined to the next day, and an all-day lapse stays 00:00-23:59', () => {
    expect(specsOf(week(open(lapse(0, 0, 23, 59))))).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: days('Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'), opens: '00:00', closes: '23:59' }
    ])
  })

  it('a lapse with a time that is not one is dropped, never read as 00:00 (and the page drops it too)', () => {
    const at = (hour, minute = 0) => ({ hour, minute })
    const broken = [
      { open: at(undefined), close: at(17) },
      { open: at(9), close: at('late') },
      { open: at(null), close: at(17) },
      { open: at(NaN), close: at(17) },
      { open: at(Infinity), close: at(17) },
      { open: at(9, 75), close: at(17) },
      { open: at(25), close: at(17) },
      { open: at(9.5), close: at(17) }
    ]
    expect(specsOf(week(open(...broken)))).toBeUndefined()
    // the good lapse beside a broken one stays as it is
    expect(specsOf(week(open(...broken, lapse(9, 0, 17, 30))))).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: days('Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'), opens: '09:00', closes: '17:30' }
    ])
    for (let index = 0; index < 7; index++) {
      expect(dayRanges(week(open(...broken, lapse(9, 0, 17, 30))), index)).toEqual(pageDayRanges(week(open(...broken, lapse(9, 0, 17, 30))), index))
      expect(dayRanges(week(open(...broken)), index)).toEqual(pageDayRanges(week(open(...broken)), index))
    }
    // a minute that is not given is the hour's own: "9" opens at 09:00
    expect(specsOf(week(open({ open: { hour: 9 }, close: { hour: '17', minute: '30' } })))[0]).toMatchObject({ opens: '09:00', closes: '17:30' })
  })

  it('has the same ranges as the page\'s (storeHours dayRanges) for every day of a set of schedules', () => {
    const lapses = [lapse(0, 0, 1, 45), lapse(12, 0, 23, 59), lapse(7, 0, 11, 30), lapse(17, 5, 22, 0), lapse(0, 0, 23, 59), lapse(18, 0, 2, 30), lapse(11, 0, 22, 59), lapse(23, 0, 3, 0), lapse(6, 0, 6, 0)]
    let seed = 7
    const next = (max) => { seed = (seed * 48271) % 2147483647; return seed % max }
    const schedules = Array.from({ length: 300 }, () => week(() => (next(5) === 0 ? { enabled: false, lapses: [] } : { enabled: next(9) !== 0, lapses: Array.from({ length: next(3) + 1 }, () => lapses[next(lapses.length)]) })))
    schedules.push(null, [], week(open()))
    // every schedule, also a day open all day after one that ends 23:59 (both keep that day's own 00:00-23:59)
    for (const schedule of schedules) {
      for (let index = 0; index < 7; index++) expect(dayRanges(schedule, index)).toEqual(pageDayRanges(schedule, index))
    }
  })

  it('a day open all day keeps its own hours after a day that ends 23:59: Friday 11:00-23:59 and Saturday 00:00-23:59 are two specifications', () => {
    const schedule = week((index) => (index === 5 ? open(lapse(11, 0, 23, 59)) : index === 6 ? open(lapse(0, 0, 23, 59)) : { enabled: false, lapses: [] }))
    expect(specsOf(schedule)).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Friday', opens: '11:00', closes: '23:59' },
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Saturday', opens: '00:00', closes: '23:59' }
    ])
    expect([dayRanges(schedule, 5), dayRanges(schedule, 6)]).toEqual([[{ from: 11 * 60, to: 23 * 60 + 59 }], [{ from: 0, to: 23 * 60 + 59 }]])
    // a Saturday that does start at 00:00 but ends before the day does is still the end of Friday's stretch
    const night = week((index) => (index === 5 ? open(lapse(18, 0, 23, 59)) : index === 6 ? open(lapse(0, 0, 2, 0)) : { enabled: false, lapses: [] }))
    expect(specsOf(night)).toEqual([{ '@type': 'OpeningHoursSpecification', dayOfWeek: 'https://schema.org/Friday', opens: '18:00', closes: '02:00' }])
  })
})

describe('geo and the pages of /locations', () => {
  const geoOf = (location) => restaurantJsonLd({ business: { name: 'Geo', location }, origin: ORIGIN }).geo
  const store = (extra) => ({ id: 1, name: 'Troy', slug: 'troy', address: '2 Big Beaver', ...extra })

  it('a point is a valid latitude (-90 to 90) and longitude (-180 to 180); anything else, none', () => {
    expect(geoOf({ lat: 90, lng: -180 })).toEqual({ '@type': 'GeoCoordinates', latitude: 90, longitude: -180 })
    expect(geoOf({ lat: '-33.4', lng: '180' })).toMatchObject({ latitude: -33.4, longitude: 180 })
    for (const location of [{ lat: 91, lng: 0.5 }, { lat: -90.1, lng: 10 }, { lat: 10, lng: 181 }, { lat: 10, lng: -180.5 }, { lat: 1e6, lng: 1e6 }, { lat: 'x', lng: 5 }, { lat: Infinity, lng: 5 }, { lat: 0, lng: 0 }]) {
      expect(geoOf(location)).toBeUndefined()
    }
  })

  it('a store without an address has no Restaurant (null), with one it does', () => {
    expect(locationJsonLd({ store: store({ address: '' }), origin: ORIGIN })).toBeNull()
    expect(locationJsonLd({ store: store({ address: '   ' }), origin: ORIGIN })).toBeNull()
    expect(locationJsonLd({ store: store(), origin: ORIGIN })).toMatchObject({ '@type': 'Restaurant', url: `${ORIGIN}/locations/troy`, address: { streetAddress: '2 Big Beaver' } })
  })

  it('the ItemList has a Restaurant for a store with an address and a ListItem with url and name for one without', () => {
    const list = locationsListJsonLd({ stores: [store(), store({ id: 2, name: 'Novi', slug: 'novi', address: null }), store({ id: 3, name: '', slug: 'x', address: '' }), store({ id: 4, name: 'No page', slug: null, address: '' })], origin: ORIGIN })
    expect(list.itemListElement).toEqual([
      expect.objectContaining({ position: 1, item: expect.objectContaining({ '@type': 'Restaurant', name: 'Troy' }) }),
      { '@type': 'ListItem', position: 2, url: `${ORIGIN}/locations/novi`, name: 'Novi' }
    ])
    expect(locationsListJsonLd({ stores: [store({ address: '' })].map((entry) => ({ ...entry, slug: null })), origin: ORIGIN })).toBeNull()
  })
})

describe('the menu in the JSON-LD (hasMenu) and the lead dish image', () => {
  const dish = (id, name, price, description = null) => ({ id, name, price, description })
  const menu = [
    { id: 1, name: 'DONBURI 丼飯', count: 2, dishes: [dish(1, 'Chicken Katsu Don', 12.5, 'Crispy chicken, egg and rice'), dish(2, 'Unagi Don', 18)] },
    { id: 2, name: 'SIDE DISHES 小吃', count: 1, dishes: [dish(3, 'Edamame', 5)] },
    { id: 3, name: 'UDON & NOODLES 烏冬 & 面', count: 1, dishes: [dish(4, 'Curry Udon', 0)] }
  ]
  const render = (extra) => restaurantJsonLd({ business, origin: ORIGIN, menu, currency: 'USD', ...extra })

  it('hasMenu is a Menu with the order URL, its sections and dishes, each dish with its price when the currency is known', () => {
    expect(render().hasMenu).toEqual({
      '@type': 'Menu',
      url: `${ORIGIN}/order`,
      hasMenuSection: [
        {
          '@type': 'MenuSection',
          name: 'DONBURI 丼飯',
          hasMenuItem: [
            { '@type': 'MenuItem', name: 'Chicken Katsu Don', description: 'Crispy chicken, egg and rice', offers: { '@type': 'Offer', price: '12.50', priceCurrency: 'USD' } },
            { '@type': 'MenuItem', name: 'Unagi Don', offers: { '@type': 'Offer', price: '18.00', priceCurrency: 'USD' } }
          ]
        },
        { '@type': 'MenuSection', name: 'SIDE DISHES 小吃', hasMenuItem: [{ '@type': 'MenuItem', name: 'Edamame', offers: { '@type': 'Offer', price: '5.00', priceCurrency: 'USD' } }] },
        // a dish with no price (0) carries no offer
        { '@type': 'MenuSection', name: 'UDON & NOODLES 烏冬 & 面', hasMenuItem: [{ '@type': 'MenuItem', name: 'Curry Udon' }] }
      ]
    })
  })

  it('there is no servesCuisine: a category\'s name is a section of the menu, not a cuisine', () => {
    expect(render()).not.toHaveProperty('servesCuisine')
    expect(JSON.stringify(render())).not.toMatch(/servesCuisine/)
  })

  it('without a currency the dishes carry no offer (never a price with a guessed currency)', () => {
    expect(JSON.stringify(render({ currency: null }).hasMenu)).not.toMatch(/Offer|price/)
  })

  it('without a menu (or an empty one) hasMenu stays the URL of the menu, as before', () => {
    expect(render({ menu: null }).hasMenu).toBe(`${ORIGIN}/order`)
    expect(render({ menu: [] }).hasMenu).toBe(`${ORIGIN}/order`)
    expect(render({ menu: [] })).not.toHaveProperty('servesCuisine')
  })

  it('is bounded: sections, dishes per section, a total, and long descriptions are cut', () => {
    const { sections, items, perSection, description } = MENU_JSON_LD_LIMITS
    const big = Array.from({ length: sections + 8 }, (_, id) => ({ id, name: `Section ${id}`, count: 99, dishes: Array.from({ length: 99 }, (__, n) => dish(n, `Dish ${n}`, 10, 'x'.repeat(500))) }))
    const out = render({ menu: big }).hasMenu.hasMenuSection
    expect(out).toHaveLength(sections)
    const counts = out.map((section) => section.hasMenuItem.length)
    expect(Math.max(...counts)).toBeLessThanOrEqual(perSection)
    expect(counts.reduce((sum, n) => sum + n, 0)).toBeLessThanOrEqual(Math.max(items, sections * 3))
    expect(out[0].hasMenuItem[0].description.length).toBeLessThanOrEqual(description)
    expect(JSON.stringify(render({ menu: big })).length).toBeLessThan(25000)
  })

  it('a price that is not a finite, reasonable number carries no offer (Infinity, 1e21, NaN, a string, negative)', () => {
    const priced = (price) => render({ menu: [{ id: 1, name: 'Tacos', count: 1, dishes: [dish(1, 'Taco', price)] }] }).hasMenu.hasMenuSection[0].hasMenuItem[0]
    for (const price of [Infinity, -Infinity, 1e21, NaN, 'abc', -5, 0, undefined, null, MENU_JSON_LD_LIMITS.price + 1]) expect(priced(price)).not.toHaveProperty('offers')
    expect(priced(MENU_JSON_LD_LIMITS.price).offers).toEqual({ '@type': 'Offer', price: '100000.00', priceCurrency: 'USD' })
    expect(priced('12.5').offers.price).toBe('12.50')
  })

  it('currencyCodeOf: an ISO code, or a symbol of one currency; "$" and the rest are not guessed', () => {
    expect(currencyCodeOf({ format_number_currency: { value: 'GBP' } })).toBe('GBP')
    expect(currencyCodeOf({ format_number_currency: { value: '€' } })).toBe('EUR')
    expect(currencyCodeOf({ format_number_currency: { value: '£' } })).toBe('GBP')
    expect(currencyCodeOf({ format_number_currency: { value: '$' } })).toBeNull()
    expect(currencyCodeOf({ format_number_currency: { value: 'usd' } })).toBeNull()
    expect(currencyCodeOf({})).toBeNull()
    expect(currencyCodeOf(null)).toBeNull()
  })

  it('the image is the header, else the lead dish\'s photo, else the logo', () => {
    const featured = [{ id: 1, name: 'Side', price: 3, image: 'https://img.test/side.jpg' }, { id: 2, name: 'Main', price: 15, image: 'https://img.test/main.jpg' }, { id: 3, name: 'No photo', price: 30, image: null }]
    expect(render({ featured }).image).toBe('https://img.test/header.jpg')
    expect(render({ featured, business: { ...business, header: null } }).image).toBe('https://img.test/main.jpg')
    expect(render({ business: { ...business, header: null } }).image).toBe('https://img.test/logo.png')
  })

  it('a franchise: the main branch has the store\'s own read (menu, rating, hours), the others what the list gives', () => {
    const list = [
      { id: 2, name: 'Downtown', slug: 'downtown', address: '1 Main St', header: null },
      { id: 5, name: 'Tomball', slug: 'casa-lupita', address: 'Tomball', header: 'https://img.test/header.jpg' }
    ]
    const data = franchiseJsonLd({ name: 'Lupita Group', origin: ORIGIN, businesses: list, main: { business: { ...business, header: null, schedule }, menu, currency: 'USD', featured: null } })
    const [, downtown, tomball] = data['@graph']
    expect(downtown).not.toHaveProperty('hasMenu')
    expect(tomball).toMatchObject({ name: 'Casa Lupita', url: `${ORIGIN}/casa-lupita`, image: 'https://img.test/header.jpg', aggregateRating: { reviewCount: 212 } })
    expect(tomball).not.toHaveProperty('servesCuisine')
    expect(tomball.hasMenu).toMatchObject({ '@type': 'Menu', url: `${ORIGIN}/order` })
    expect(tomball.openingHoursSpecification).toHaveLength(4)
    // without a main store read, as before
    const plain = franchiseJsonLd({ name: 'Lupita Group', origin: ORIGIN, businesses: list, main: { business: null, menu } })
    expect(plain['@graph'][2]).not.toHaveProperty('hasMenu')
  })

  it('landingJsonLd gives the three modes\' builders what they need, and the script tag round-trips', () => {
    const args = { name: 'Casa Lupita', origin: ORIGIN, business, menu, currency: 'USD', featured: null }
    expect(landingJsonLd({ ...args, mode: 'single_store' })).toEqual(restaurantJsonLd(args))
    const franchise = landingJsonLd({ ...args, mode: 'franchise', franchiseBusinesses: [{ id: 5, name: 'Tomball', slug: 'casa-lupita' }] })
    expect(franchise['@graph'][1].hasMenu['@type']).toBe('Menu')
    for (const data of [landingJsonLd({ ...args, mode: 'single_store' }), franchise]) expect(fromTag(data)).toEqual(data)
  })
})
