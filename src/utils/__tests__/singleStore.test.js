import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ENTRY_WRITE_TIMEOUT_MS,
  bootLoadingHolds,
  bootPickupRelease,
  isSingleStoreBusiness,
  isSingleStoreOwnPage,
  isSingleStorePathname,
  shortStorePath,
  showsCustomerAddress,
  singleBusinessHomePath,
  singleStoreCarts,
  singleStoreFavorites,
  singleStorePath,
  singleStoreSlug,
  storeEntryOrderType,
  storePickupApplies,
  unaddressedTypesFor
} from '../singleStore'
import { themeWithValues } from '../../ui/src/styles/__tests__/themeTestUtils'

const siteTheme = (site) => themeWithValues((values) => { values.site = { ...values.site, ...site } })
const singleStoreTheme = (slug = 'demo-store') => siteTheme({ mode: 'single_store', business_slug: slug })

// isEntryStore and takeStorePickupStart read module-level state captured at
// import (ENTRY_PATHNAME, the pickup-start latch): each gets a fresh module
// instance, with the pathname set first.
const freshSingleStore = async (pathname) => {
  window.history.pushState({}, '', pathname)
  vi.resetModules()
  return import('../singleStore')
}

describe('singleStoreSlug', () => {
  it('the slug of a single_store site, or the config businessSlug; null when the site lists businesses', () => {
    expect(singleStoreSlug(singleStoreTheme(), {})).toBe('demo-store')
    expect(singleStoreSlug(siteTheme({}), { businessSlug: 'salami' })).toBe('salami')
    expect(singleStoreSlug(singleStoreTheme(), { businessSlug: 'salami' })).toBe('demo-store')
    // another site mode or a single store without a slug
    expect(singleStoreSlug(siteTheme({ mode: 'franchise', business_slug: 'x' }), {})).toBeNull()
    expect(singleStoreSlug(singleStoreTheme(''), {})).toBeNull()
    expect(singleStoreSlug(siteTheme({}), undefined)).toBeNull()
  })

  it('the v1 path of the site type is not read any more', () => {
    const v1 = themeWithValues((values) => ({ ...values, my_products: { components: { website_theme: { components: { type: 'single_store', business_slug: 'demo-store' } } } } }))
    expect(singleStoreSlug(v1, {})).toBeNull()
  })
})

describe('singleStorePath / isSingleStorePathname', () => {
  it('the store in the site business template (the default /store/:business_slug)', () => {
    expect(singleStorePath(undefined, 'demo-store')).toBe('/store/demo-store')
    expect(singleStorePath({ business_url_template: '/:business_slug' }, 'demo-store')).toBe('/demo-store')
    expect(singleStorePath({ business_url_template: 'store/:business_slug' }, 'demo-store')).toBe('/store/demo-store')
    expect(singleStorePath({ business_url_template: '/store?store=:business_slug' }, 'demo-store')).toBe('/store?store=demo-store')
  })

  it('full website: a store that would take the menu\'s address (/order, or /home that goes to it) goes to /store/<slug>', () => {
    const short = { business_url_template: '/:business_slug' }
    const fullWebsite = true
    expect(singleStorePath(short, 'order', { fullWebsite })).toBe('/store/order')
    expect(singleStorePath(short, 'home', { fullWebsite })).toBe('/store/home')
    expect(singleStorePath({ business_url_template: ':business_slug' }, 'order', { fullWebsite })).toBe('/store/order')
    expect(shortStorePath('order', { fullWebsite })).toBe('/store/order')
    // anything else keeps its address, and without a full website nothing changes
    expect(singleStorePath(short, 'orders', { fullWebsite })).toBe('/orders')
    expect(singleStorePath(undefined, 'order', { fullWebsite })).toBe('/store/order')
    expect(singleStorePath({ business_url_template: '/store?store=:business_slug' }, 'order', { fullWebsite })).toBe('/store?store=order')
    expect(singleStorePath(short, 'order')).toBe('/order')
    expect(singleStorePath(short, 'order', { fullWebsite: false })).toBe('/order')
    expect(shortStorePath('order')).toBe('/order')
  })

  // a franchise's `/locations` list is routed before the store's `/:business_slug`
  it('a store with the slug locations always has the long address, so it never lands on the list of locations', () => {
    const short = { business_url_template: '/:business_slug' }
    for (const fullWebsite of [true, false, undefined]) {
      expect(singleStorePath(short, 'locations', { fullWebsite })).toBe('/store/locations')
      expect(shortStorePath('locations', { fullWebsite })).toBe('/store/locations')
      expect(isSingleStorePathname('/store/locations', short, 'locations', { fullWebsite })).toBe(true)
      expect(isSingleStorePathname('/locations', short, 'locations', { fullWebsite })).toBe(false)
    }
    expect(singleBusinessHomePath({ slug: 'locations', businessSlug: 'locations', direct: true, site: short })).toBe('/store/locations')
    expect(singleStorePath(undefined, 'locations')).toBe('/store/locations')
    // other slugs, and a template with a query, keep their address
    expect(singleStorePath(short, 'locations-2')).toBe('/locations-2')
    expect(singleStorePath({ business_url_template: '/store?store=:business_slug' }, 'locations')).toBe('/store?store=locations')
  })

  it('where a single business site goes home: the template\'s address, the short one when it has a query, the kiosk or the marketplace', () => {
    const base = { slug: 'order', businessSlug: 'order', direct: true }
    const short = { business_url_template: '/:business_slug' }
    expect(singleBusinessHomePath({ ...base, site: short, fullWebsite: true })).toBe('/store/order')
    expect(singleBusinessHomePath({ ...base, site: { business_url_template: '/store?store=:business_slug' }, fullWebsite: true })).toBe('/store/order')
    expect(singleBusinessHomePath({ ...base, site: short, direct: false, fullWebsite: true })).toBe('/store/order')
    expect(singleBusinessHomePath({ ...base, site: short, fullWebsite: false })).toBe('/order')
    expect(singleBusinessHomePath({ ...base, slug: 'my-store', businessSlug: 'my-store', site: undefined, fullWebsite: true })).toBe('/store/my-store')
    expect(singleBusinessHomePath({ site: undefined, slug: null, businessSlug: 'marketplace', direct: false, fullWebsite: true })).toBe('/marketplace')
  })

  it('the store page at its template path or at the short /<slug>', () => {
    expect(isSingleStorePathname('/store/demo-store', undefined, 'demo-store')).toBe(true)
    expect(isSingleStorePathname('/demo-store', undefined, 'demo-store')).toBe(true)
    expect(isSingleStorePathname('/store', { business_url_template: '/store?store=:business_slug' }, 'demo-store')).toBe(true)
    expect(isSingleStorePathname('/search', undefined, 'demo-store')).toBe(false)
    expect(isSingleStorePathname('/store/salami', undefined, 'demo-store')).toBe(false)
    expect(isSingleStorePathname('/store/demo-store', undefined, null)).toBe(false)
  })
})

describe('isSingleStoreOwnPage ', () => {
  it('the store\'s own page (its template root or the short /<slug>)', () => {
    expect(isSingleStoreOwnPage('/store/demo-store', undefined, 'demo-store')).toBe(true)
    expect(isSingleStoreOwnPage('/demo-store', undefined, 'demo-store')).toBe(true)
  })

  it('a deep link under it — category or product, templated or short (/store/:slug/:category/:product, /:slug/:category/:product, /:slug/:category)', () => {
    expect(isSingleStoreOwnPage('/store/demo-store/burgers/cheeseburger', undefined, 'demo-store')).toBe(true)
    expect(isSingleStoreOwnPage('/store/demo-store/burgers', undefined, 'demo-store')).toBe(true)
    expect(isSingleStoreOwnPage('/demo-store/burgers/cheeseburger', undefined, 'demo-store')).toBe(true)
    expect(isSingleStoreOwnPage('/demo-store/burgers', undefined, 'demo-store')).toBe(true)
  })

  it('another store\'s page, templated or short, is never this one\'s own', () => {
    expect(isSingleStoreOwnPage('/store/salami', undefined, 'demo-store')).toBe(false)
    expect(isSingleStoreOwnPage('/store/salami/burgers', undefined, 'demo-store')).toBe(false)
    expect(isSingleStoreOwnPage('/salami/burgers', undefined, 'demo-store')).toBe(false)
  })

  it('non-store pages (home, checkout, orders, profile, search…) are never the store\'s own', () => {
    ;['/', '/checkout/abc', '/orders/1', '/profile', '/search'].forEach(pathname => {
      expect(isSingleStoreOwnPage(pathname, undefined, 'demo-store')).toBe(false)
    })
  })

  it('without a slug or a pathname, false', () => {
    expect(isSingleStoreOwnPage('/store/demo-store', undefined, null)).toBe(false)
    expect(isSingleStoreOwnPage('', undefined, 'demo-store')).toBe(false)
  })

  it('a template with the slug in its query has no path to match under (same guard isEntryStore relies on)', () => {
    expect(isSingleStoreOwnPage('/store/salami', { business_url_template: '/store?store=:business_slug' }, 'demo-store')).toBe(false)
  })
})

describe('singleStoreCarts', () => {
  const carts = [
    { uuid: 'a', business: { slug: 'demo-store' } },
    { uuid: 'b', business: { slug: 'salami' } },
    { uuid: 'c', business_id: 41 }
  ]
  it('only the store\'s carts (by slug, or by the id a config may give); all without a single store', () => {
    expect(singleStoreCarts(carts, 'demo-store').map(c => c.uuid)).toEqual(['a'])
    expect(singleStoreCarts(carts, 41).map(c => c.uuid)).toEqual(['c'])
    expect(singleStoreCarts(carts, null)).toBe(carts)
    expect(singleStoreCarts(null, 'demo-store')).toBeNull()
  })
})

describe('singleStoreFavorites', () => {
  it('the store, its products (with only its offer) and its orders', () => {
    const businesses = [{ id: 41, slug: 'demo-store' }, { id: 37, slug: 'salami' }]
    expect(singleStoreFavorites(businesses, 'business', 'demo-store')).toEqual([businesses[0]])

    const products = [
      { id: 1, businesses: [{ id: 41, slug: 'demo-store' }, { id: 37, slug: 'salami' }] },
      { id: 2, businesses: [{ id: 37, slug: 'salami' }] },
      { id: 3 }
    ]
    expect(singleStoreFavorites(products, 'product', 'demo-store')).toEqual([
      { id: 1, businesses: [{ id: 41, slug: 'demo-store' }] }
    ])

    const orders = [{ id: 10, business: { id: 80, slug: 'pizzahut_local' } }, { id: 11, business: { id: 41, slug: 'demo-store' } }]
    expect(singleStoreFavorites(orders, 'order', 'demo-store').map(o => o.id)).toEqual([11])
  })

  it('without a single store, or for professionals, the list as it is', () => {
    const list = [{ id: 1 }]
    expect(singleStoreFavorites(list, 'business', null)).toBe(list)
    expect(singleStoreFavorites(list, 'professional', 'demo-store')).toBe(list)
    expect(singleStoreFavorites(undefined, 'business', 'demo-store')).toBeUndefined()
  })

  it('isSingleStoreBusiness matches by slug or id', () => {
    expect(isSingleStoreBusiness({ id: 41, slug: 'demo-store' }, 'demo-store')).toBe(true)
    expect(isSingleStoreBusiness({ id: 41 }, '41')).toBe(true)
    expect(isSingleStoreBusiness({ id: 37, slug: 'salami' }, 'demo-store')).toBe(false)
    expect(isSingleStoreBusiness(null, 'demo-store')).toBe(false)
  })
})

describe('full website: the store at /store/order when the menu owns /order', () => {
  const short = { business_url_template: '/:business_slug' }

  it('isSingleStorePathname / isSingleStoreOwnPage use the same resolution as singleStorePath', () => {
    const fullWebsite = true
    expect(isSingleStorePathname('/store/order', short, 'order', { fullWebsite })).toBe(true)
    expect(isSingleStorePathname('/order', short, 'order', { fullWebsite })).toBe(false)
    expect(isSingleStoreOwnPage('/store/order', short, 'order', { fullWebsite })).toBe(true)
    expect(isSingleStoreOwnPage('/store/order/burgers', short, 'order', { fullWebsite })).toBe(true)
    expect(isSingleStoreOwnPage('/order', short, 'order', { fullWebsite })).toBe(false)
    expect(isSingleStoreOwnPage('/order/burgers', short, 'order', { fullWebsite })).toBe(false)
  })

  it('ordering_only keeps /order as the store', () => {
    expect(isSingleStorePathname('/order', short, 'order')).toBe(true)
    expect(isSingleStorePathname('/store/order', short, 'order')).toBe(false)
    expect(isSingleStoreOwnPage('/order/burgers', short, 'order', { fullWebsite: false })).toBe(true)
  })

  it('isEntryStore follows it', async () => {
    const { isEntryStore } = await freshSingleStore('/store/order')
    expect(isEntryStore(short, 'order', { fullWebsite: true })).toBe(true)
    const menu = await freshSingleStore('/order')
    expect(menu.isEntryStore(short, 'order', { fullWebsite: true })).toBe(false)
    expect(menu.isEntryStore(short, 'order')).toBe(true)
  })
})

describe('isEntryStore ', () => {
  afterEach(() => { window.history.pushState({}, '', '/') })

  it('the entry pathname is the store\'s own page', async () => {
    const { isEntryStore } = await freshSingleStore('/store/demo-store')
    expect(isEntryStore(undefined, 'demo-store')).toBe(true)
    expect(isEntryStore(undefined, 'salami')).toBe(false)
  })

  it('a page under the store (a product URL) is still its entry', async () => {
    const { isEntryStore } = await freshSingleStore('/store/demo-store/burgers/cheeseburger')
    expect(isEntryStore(undefined, 'demo-store')).toBe(true)
  })

  it('the short /<slug> entry, and its pages under it', async () => {
    const { isEntryStore } = await freshSingleStore('/demo-store/burgers')
    expect(isEntryStore({ business_url_template: '/:business_slug' }, 'demo-store')).toBe(true)
  })

  it('the marketplace home entry is not any store\'s', async () => {
    const { isEntryStore } = await freshSingleStore('/')
    expect(isEntryStore(undefined, 'demo-store')).toBe(false)
  })

  it('a template with the slug in its query does not match other stores\' pages by prefix', async () => {
    const { isEntryStore } = await freshSingleStore('/store/salami')
    expect(isEntryStore({ business_url_template: '/store?store=:business_slug' }, 'demo-store')).toBe(false)
  })

  it('without a slug, never an entry', async () => {
    const { isEntryStore } = await freshSingleStore('/store/demo-store')
    expect(isEntryStore(undefined, null)).toBe(false)
  })
})

describe('entryStoreSlug ', () => {
  afterEach(() => { window.history.pushState({}, '', '/') })

  it('the business URL template path itself', async () => {
    const { entryStoreSlug } = await freshSingleStore('/store/demo-store')
    expect(entryStoreSlug(undefined)).toBe('demo-store')
  })

  it('a page under it (a product URL) still reads the store slug', async () => {
    const { entryStoreSlug } = await freshSingleStore('/store/demo-store/burgers/cheeseburger')
    expect(entryStoreSlug(undefined)).toBe('demo-store')
  })

  it('another store\'s entry page reads its own slug', async () => {
    const { entryStoreSlug } = await freshSingleStore('/store/salami')
    expect(entryStoreSlug(undefined)).toBe('salami')
  })

  it('a template that carries the slug in its query: null, no path position to read it from', async () => {
    const { entryStoreSlug } = await freshSingleStore('/store/salami')
    expect(entryStoreSlug({ business_url_template: '/store?store=:business_slug' })).toBeNull()
  })

  it('the marketplace home is not any store\'s entry', async () => {
    const { entryStoreSlug } = await freshSingleStore('/')
    expect(entryStoreSlug(undefined)).toBeNull()
  })

  it('a bare /:business_slug template never guesses (ambiguous with every other one-segment route)', async () => {
    const { entryStoreSlug } = await freshSingleStore('/demo-store')
    expect(entryStoreSlug({ business_url_template: '/:business_slug' })).toBeNull()
  })
})

describe('takeStorePickupStart / storePickupStartTaken', () => {
  it('true the first time on the page load, false every time after', async () => {
    const { takeStorePickupStart } = await freshSingleStore('/')
    expect(takeStorePickupStart()).toBe(true)
    expect(takeStorePickupStart()).toBe(false)
    expect(takeStorePickupStart()).toBe(false)
  })

  it('storePickupStartTaken reads the latch without consuming it', async () => {
    const { takeStorePickupStart, storePickupStartTaken } = await freshSingleStore('/')
    expect(storePickupStartTaken()).toBe(false)
    expect(storePickupStartTaken()).toBe(false)
    takeStorePickupStart()
    expect(storePickupStartTaken()).toBe(true)
    expect(storePickupStartTaken()).toBe(true)
  })
})

describe('setStorePickupForcedFrom / takeStorePickupForcedFrom / storePickupForcedFromRecorded', () => {
  it('records the type, the store and the forced target once; null every other time', async () => {
    const { setStorePickupForcedFrom, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(takeStorePickupForcedFrom()).toBeNull()
    setStorePickupForcedFrom(1, 'demo-store', 2)
    expect(takeStorePickupForcedFrom()).toEqual({ type: 1, slug: 'demo-store', target: 2 })
    expect(takeStorePickupForcedFrom()).toBeNull()
  })

  it('storePickupForcedFromRecorded reads it without consuming it', async () => {
    const { setStorePickupForcedFrom, takeStorePickupForcedFrom, storePickupForcedFromRecorded } = await freshSingleStore('/')
    expect(storePickupForcedFromRecorded()).toBe(false)
    setStorePickupForcedFrom(1, 'demo-store', 2)
    expect(storePickupForcedFromRecorded()).toBe(true)
    expect(storePickupForcedFromRecorded()).toBe(true)
    takeStorePickupForcedFrom()
    expect(storePickupForcedFromRecorded()).toBe(false)
  })
})

describe('storeEntryLanding ', () => {
  it('true only while a forced-from record is waiting and the type has not reached its target', async () => {
    const { setStorePickupForcedFrom, storeEntryLanding } = await freshSingleStore('/')
    expect(storeEntryLanding(1)).toBe(false) // nothing recorded: never hangs a caller with no force in flight
    setStorePickupForcedFrom(1, 'demo-store', 2)
    expect(storeEntryLanding(1)).toBe(true) // recorded, type still the old one: keep waiting
    expect(storeEntryLanding(2)).toBe(false) // recorded, but the target already landed: stop waiting
  })

  it('compares with the recorded target, not with pickup', async () => {
    const { setStorePickupForcedFrom, storeEntryLanding } = await freshSingleStore('/')
    setStorePickupForcedFrom(2, 'demo-store', 1)
    expect(storeEntryLanding(2)).toBe(true) // still the old type (pickup): the delivery target has not landed
    expect(storeEntryLanding(1)).toBe(false)
    expect(storeEntryLanding(3)).toBe(true)
  })

  it('also false once the record is taken away (e.g. given up on rejection)', async () => {
    const { setStorePickupForcedFrom, takeStorePickupForcedFrom, storeEntryLanding } = await freshSingleStore('/')
    setStorePickupForcedFrom(1, 'demo-store', 2)
    takeStorePickupForcedFrom()
    expect(storeEntryLanding(1)).toBe(false)
  })
})

describe('bootPickupRelease ', () => {
  it('not landing: releases, nothing to give up on', () => {
    expect(bootPickupRelease({ landing: false, settled: false, timedOut: false })).toEqual({ release: true, giveUp: false })
  })

  it('landing, neither settled nor timed out: keeps waiting', () => {
    expect(bootPickupRelease({ landing: true, settled: false, timedOut: false })).toEqual({ release: false, giveUp: false })
  })

  it('landing but settled without the type ever arriving: releases and gives up', () => {
    expect(bootPickupRelease({ landing: true, settled: true, timedOut: false })).toEqual({ release: true, giveUp: true })
  })

  it('landing but timed out: releases and gives up even if it never settled', () => {
    expect(bootPickupRelease({ landing: true, settled: false, timedOut: true })).toEqual({ release: true, giveUp: true })
  })
})

describe('storeEntryOrderType ', () => {
  const configTypes = [1, 2, 3]
  const setting = (value) => ({ store_entry_order_type: { key: 'store_entry_order_type', value } })
  const one = { singleStore: true, entry: false }
  const entry = { singleStore: false, entry: true }

  it('the home and the normal navigation (neither One store nor an entry store) have none: they start in default_order_type', () => {
    expect(storeEntryOrderType({ singleStore: false, entry: false, configs: setting('delivery'), configTypes, business: {} })).toBeNull()
    expect(storeEntryOrderType({ configs: undefined, configTypes })).toBeNull()
  })

  it.each([
    ['One store', one],
    ['a store opened directly', entry]
  ])('%s: pickup when the project has no setting yet (a project not migrated)', (label, where) => {
    expect(storeEntryOrderType({ ...where, configs: {}, configTypes, business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...where, configs: undefined, configTypes })).toBe(2)
    expect(storeEntryOrderType({ ...where, configs: setting(''), configTypes })).toBe(2)
  })

  it.each([
    ['One store', one],
    ['a store opened directly', entry]
  ])('%s: the setting rules when the project and the store allow it', (label, where) => {
    expect(storeEntryOrderType({ ...where, configs: setting('delivery'), configTypes, business: {} })).toBe(1)
    expect(storeEntryOrderType({ ...where, configs: setting('pickup'), configTypes, business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...where, configs: setting('eatin'), configTypes, business: {} })).toBe(3)
  })

  it('every name of the setting the web supports is its order type id', () => {
    const all = [1, 2, 3, 4, 5, 7, 8]
    const ids = ['delivery', 'pickup', 'eatin', 'curbside', 'drivethru', 'catering_delivery', 'catering_pickup']
      .map(name => storeEntryOrderType({ ...one, configs: setting(name), configTypes: all }))
    expect(ids).toEqual(all)
  })

  // seat delivery is not offered by the web (SEAT_DELIVERY_OFFERED), so
  // the entry never starts in it even when the project allows it and names it
  it('seatdelivery is never the entry type while the web does not offer it, the next allowed one is', () => {
    expect(storeEntryOrderType({ ...entry, configs: setting('seatdelivery'), configTypes: [6, 2], business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...one, configs: setting('seatdelivery'), configTypes: [6, 2], business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...one, configs: {}, configTypes: [6], business: {} })).toBeNull()
    expect(storeEntryOrderType({ ...one, configs: setting('delivery'), configTypes: [6, 1], business: {} })).toBe(1)
  })

  it('pickup the business does not offer (pickup === false): the next allowed type, in the order of the project', () => {
    expect(storeEntryOrderType({ ...one, configs: setting('pickup'), configTypes, business: { pickup: false } })).toBe(1)
    expect(storeEntryOrderType({ ...one, configs: {}, configTypes: [3, 2, 1], business: { pickup: false } })).toBe(3)
    // only pickup can be switched off on the business: delivery stays
    expect(storeEntryOrderType({ ...one, configs: setting('delivery'), configTypes, business: { pickup: false } })).toBe(1)
  })

  it('a type the project does not allow: the next allowed one, never the disallowed', () => {
    expect(storeEntryOrderType({ ...entry, configs: setting('delivery'), configTypes: [2, 3], business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...entry, configs: setting('curbside'), configTypes: [3, 1], business: {} })).toBe(3)
    expect(storeEntryOrderType({ ...entry, configs: {}, configTypes: [1, 3], business: {} })).toBe(1) // no pickup allowed
  })

  it('a name nobody knows is no entry type: the next allowed one', () => {
    expect(storeEntryOrderType({ ...one, configs: setting('whatever'), configTypes, business: {} })).toBe(1)
  })

  // implementation notes (review, Baja 1): the setting offers reservation
  it('reservation, named by the setting and allowed by the project, is the entry type', () => {
    expect(storeEntryOrderType({ ...entry, configs: setting('reservation'), configTypes: [9, 2], business: {} })).toBe(9)
    expect(storeEntryOrderType({ ...one, configs: setting('reservation'), configTypes: [2, 9], business: {} })).toBe(9)
  })

  it('reservation the project does not allow: the next entry type, and reservation is never the fallback', () => {
    expect(storeEntryOrderType({ ...one, configs: setting('reservation'), configTypes: [1, 2], business: {} })).toBe(1)
    expect(storeEntryOrderType({ ...one, configs: setting('delivery'), configTypes: [9, 2], business: {} })).toBe(2)
    expect(storeEntryOrderType({ ...one, configs: setting('delivery'), configTypes: [9], business: {} })).toBeNull()
  })

  it('none left: null', () => {
    expect(storeEntryOrderType({ ...one, configs: {}, configTypes: [], business: {} })).toBeNull()
    expect(storeEntryOrderType({ ...one, configs: {}, configTypes: undefined })).toBeNull()
    expect(storeEntryOrderType({ ...one, configs: {}, configTypes: [2], business: { pickup: false } })).toBeNull()
  })
})

describe('bootStoreEntryStart ', () => {
  const configTypes = [1, 2, 3]
  const delivery = { store_entry_order_type: { value: 'delivery' } }

  it('skips when it does not apply (not single/entry store, or the project allows none of its types)', async () => {
    const { bootStoreEntryStart } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: false, entry: false, configTypes, options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'skip' })
    const other = await freshSingleStore('/')
    expect(other.bootStoreEntryStart({ singleStore: true, entry: false, configTypes: [], options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'skip' })
  })

  it('the home never forces anything, whatever the setting: no latch taken', async () => {
    const { bootStoreEntryStart, storePickupStartTaken, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: false, entry: false, configs: delivery, configTypes, options: { type: 2 }, slug: undefined })).toEqual({ action: 'skip' })
    expect(storePickupStartTaken()).toBe(false)
    expect(takeStorePickupForcedFrom()).toBeNull()
  })

  it('already the entry type: takes the latch, nothing to force', async () => {
    const { bootStoreEntryStart, storePickupStartTaken } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, options: { type: 2 }, slug: 'demo-store' })).toEqual({ action: 'already' })
    expect(storePickupStartTaken()).toBe(true)
    const other = await freshSingleStore('/')
    expect(other.bootStoreEntryStart({ singleStore: true, entry: false, configs: delivery, configTypes, options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'already' })
  })

  it('already the entry type without the business: records type == target so the business can undo it', async () => {
    const { bootStoreEntryStart, takeStorePickupForcedFrom, storeEntryLanding } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, options: { type: 2 }, slug: 'demo-store' })).toEqual({ action: 'already' })
    // never landing: nothing waits on it, whatever type the order has afterwards
    expect(storeEntryLanding(2)).toBe(false)
    expect(storeEntryLanding(1)).toBe(false)
    expect(takeStorePickupForcedFrom()).toEqual({ type: 2, slug: 'demo-store', target: 2 })
    expect(takeStorePickupForcedFrom()).toBeNull()
  })

  it('already the entry type with the business loaded: no record', async () => {
    const { bootStoreEntryStart, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, business: {}, options: { type: 2 }, slug: 'demo-store' })).toEqual({ action: 'already' })
    expect(takeStorePickupForcedFrom()).toBeNull()
  })

  // order_types_allowed=6|2 with store_entry_order_type=seatdelivery, opened by link in a clean session
  it('seat delivery named by the setting and allowed by the project: the store starts in 2, never in 6', async () => {
    const { orderTypesAllowedFromConfigs } = await import('../orderTypes')
    const configs = { order_types_allowed: { value: '6|2' }, store_entry_order_type: { value: 'seatdelivery' } }
    const { bootStoreEntryStart, takeStorePickupForcedFrom } = await freshSingleStore('/store/demo-store')
    expect(bootStoreEntryStart({
      singleStore: false,
      entry: true,
      configs,
      configTypes: orderTypesAllowedFromConfigs(configs),
      options: { type: 1 },
      carts: {},
      slug: 'demo-store'
    })).toEqual({ action: 'force', from: 1, type: 2 })
    expect(takeStorePickupForcedFrom()).toEqual({ type: 1, slug: 'demo-store', target: 2 })
    // the raw list of the config reaches the same answer: the decision filters it itself
    const raw = await freshSingleStore('/store/demo-store')
    expect(raw.bootStoreEntryStart({ entry: true, configs, configTypes: [6, 2], options: { type: 2 }, slug: 'demo-store' })).toEqual({ action: 'already' })
  })

  it('without the setting: pickup, the type to restore, the store and the target recorded', async () => {
    const { bootStoreEntryStart, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'force', from: 1, type: 2 })
    expect(takeStorePickupForcedFrom()).toEqual({ type: 1, slug: 'demo-store', target: 2 })
  })

  it('the setting in delivery: delivery, on a project that starts in pickup', async () => {
    const { bootStoreEntryStart, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: false, entry: true, configs: delivery, configTypes, options: { type: 2 }, slug: 'demo-store' })).toEqual({ action: 'force', from: 2, type: 1 })
    expect(takeStorePickupForcedFrom()).toEqual({ type: 2, slug: 'demo-store', target: 1 })
  })

  it('the entry type is the next allowed one when the store does not offer the setting\'s', async () => {
    const { bootStoreEntryStart } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, business: { pickup: false }, options: { type: 3 }, slug: 'demo-store' })).toEqual({ action: 'force', from: 3, type: 1 })
    const other = await freshSingleStore('/')
    expect(other.bootStoreEntryStart({ singleStore: true, entry: false, configs: delivery, configTypes: [2, 3], options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'force', from: 1, type: 2 })
  })

  it('with the business loaded there is nothing to restore later: no record', async () => {
    const { bootStoreEntryStart, takeStorePickupForcedFrom } = await freshSingleStore('/')
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, business: {}, options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'force', from: 1, type: 2 })
    expect(takeStorePickupForcedFrom()).toBeNull()
  })

  it('the latch already taken (by another caller this page load): skips, never redecides', async () => {
    const { bootStoreEntryStart, takeStorePickupStart } = await freshSingleStore('/')
    takeStorePickupStart()
    expect(bootStoreEntryStart({ singleStore: true, entry: false, configTypes, options: { type: 1 }, slug: 'demo-store' })).toEqual({ action: 'skip' })
  })

  it.each([
    ['saved address ID', { address_id: 42 }, {}],
    ['guest address', { address: { location: { lat: 43, lng: -79 } } }, {}],
    ['populated cart', {}, { 'businessId:1': { products: [{ quantity: 1 }] } }],
    ['cart with a reservation', {}, { 'businessId:1': { reservation: { id: 5 } } }]
  ])('keeps the restored order type with a %s and consumes the latch, whatever the setting', async (label, options, carts) => {
    for (const configs of [undefined, delivery]) {
      const { bootStoreEntryStart, storePickupStartTaken, takeStorePickupForcedFrom } = await freshSingleStore('/')
      expect(bootStoreEntryStart({
        singleStore: true,
        configs,
        configTypes,
        options: { type: 3, ...options },
        carts,
        slug: 'demo-store'
      })).toEqual({ action: 'skip' })
      expect(storePickupStartTaken()).toBe(true)
      expect(takeStorePickupForcedFrom()).toBeNull()
    }
  })
})

describe('storePickupApplies', () => {
  const configTypes = [1, 2, 3]

  it('needs (singleStore or entry) and the project allowing pickup (2)', () => {
    expect(storePickupApplies({ singleStore: true, entry: false, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: false, entry: true, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: false, entry: false, configTypes, business: {} })).toBe(false)
    expect(storePickupApplies({ singleStore: true, entry: false, configTypes: [1, 3], business: {} })).toBe(false)
  })

  it('an explicit business.pickup === false disables it; anything else does not', () => {
    expect(storePickupApplies({ singleStore: true, entry: false, configTypes, business: { pickup: false } })).toBe(false)
    expect(storePickupApplies({ singleStore: true, entry: false, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: true, entry: false, configTypes, business: undefined })).toBe(true)
  })

  it('does not depend on the entry type: a store entered in delivery that gives pickup asks for no address in pickup', () => {
    const delivery = { store_entry_order_type: { value: 'delivery' } }
    expect(storePickupApplies({ singleStore: true, entry: false, configs: delivery, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: false, entry: true, configs: delivery, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: true, entry: false, configs: { store_entry_order_type: { value: 'pickup' } }, configTypes, business: {} })).toBe(true)
    expect(storePickupApplies({ singleStore: true, entry: false, configs: delivery, configTypes, business: { pickup: false } })).toBe(false)
    expect(storePickupApplies({ singleStore: true, entry: false, configs: delivery, configTypes: [1, 3], business: {} })).toBe(false)
  })
})

describe('showsCustomerAddress ', () => {
  it('only delivery (1) and catering delivery (7) show the customer address', () => {
    expect(showsCustomerAddress(1)).toBe(true)
    expect(showsCustomerAddress(7)).toBe(true)
    expect(showsCustomerAddress(2)).toBe(false)
    expect(showsCustomerAddress(3)).toBe(false)
    expect(showsCustomerAddress(8)).toBe(false)
  })

  it('an unknown or undefined type keeps showing it', () => {
    expect(showsCustomerAddress(undefined)).toBe(true)
    expect(showsCustomerAddress(null)).toBe(true)
  })
})

describe('unaddressedTypesFor ', () => {
  it('every order type that never needs the customer address, regardless of orderState', () => {
    const types = unaddressedTypesFor({}, {})
    expect(types).toEqual(expect.arrayContaining([2, 3, 4, 5, 6, 8]))
    expect(types).not.toContain(1)
    expect(types).not.toContain(7)
  })

  it('plus the project\'s configured unaddressed types', () => {
    expect(unaddressedTypesFor({ unaddressed_order_types_allowed: { value: '1|3' } }, {})).toEqual(
      expect.arrayContaining([1, 2, 3, 4, 5, 6, 8])
    )
  })

  it('does not duplicate a type already in both sets', () => {
    const types = unaddressedTypesFor({ unaddressed_order_types_allowed: { value: '1|2' } }, {})
    expect(types.filter(type => type === 2)).toEqual([2])
  })
})

describe('bootLoadingHolds ', () => {
  it('the order\'s initial load holds the gate, with or without a timeout', () => {
    expect(bootLoadingHolds({ loading: true, forced: false, timedOut: false })).toBe(true)
    expect(bootLoadingHolds({ loading: true, forced: false, timedOut: true })).toBe(true)
  })

  it('the write the entry fired holds it until its timeout, then no more', () => {
    expect(bootLoadingHolds({ loading: true, forced: true, timedOut: false })).toBe(true)
    expect(bootLoadingHolds({ loading: true, forced: true, timedOut: true })).toBe(false)
  })

  it('nothing loading never holds', () => {
    expect(bootLoadingHolds({ loading: false, forced: true, timedOut: false })).toBe(false)
    expect(bootLoadingHolds({ loading: undefined, forced: false, timedOut: false })).toBe(false)
  })

  it('the timeout is the 4 s the gates and the provider share', () => {
    expect(ENTRY_WRITE_TIMEOUT_MS).toBe(4000)
  })
})
