import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '../appTheme'
import { schemaKeys } from '../themeSchema'
import { siteTrackingCode, siteTrackingMarker, thirdPartyCode } from '../siteTracking'
import { buildLocalTheme, envelope } from './fixtures/themeFixtures'
import { spec } from './fixtures/schemaSpecs'
import {
  brandContent,
  footerHtml,
  franchiseHome,
  franchiseId,
  franchiseSlug,
  franchiseStoreChoice,
  homeHtml,
  homeTitle,
  isFranchise,
  isFullWebsite,
  isMenuFirstFranchise,
  isSingleStore,
  isTrackingOnly,
  menuPath,
  singleStoreSlug,
  siteDescription,
  siteMode,
  siteName,
  siteSetting,
  smartBanner,
  storeSelectorLayout
} from '../siteSettings'
import { brandCoupons, brandGift, brandProduct, brandPromo, brandRewards, brandTiles } from '../franchiseBrand'

// The site's settings as the app reads them: merged over the defaults
const theme = (site) => buildAppTheme(buildLocalTheme(), envelope({ site }, { complete: false }))

describe('site in product.schema.json', () => {
  it('every setting has a known type and its default', () => {
    const leaves = []
    const walk = (path) => schemaKeys(path).forEach((key) => {
      const entry = spec(`${path}.${key}`)
      if (entry) leaves.push([`${path}.${key}`.replace(/^site\./, ''), entry])
      else walk(`${path}.${key}`)
    })
    walk('site')
    expect(leaves.map(([path]) => path)).toEqual([
      'mode', 'experience', 'franchise_store_choice', 'main_store', 'brand.logo', 'brand.logo_dark', 'brand.cover', 'brand.headline', 'brand.story', 'brand.promo_text', 'brand.promo_link_label', 'brand.promo_link_url', 'brand.tile_1_title', 'brand.tile_1_text', 'brand.tile_1_url', 'brand.tile_1_image', 'brand.tile_2_title', 'brand.tile_2_text', 'brand.tile_2_url', 'brand.tile_2_image', 'brand.tile_3_title', 'brand.tile_3_text', 'brand.tile_3_url', 'brand.tile_3_image', 'brand.coupon_1_price', 'brand.coupon_1_title', 'brand.coupon_1_text', 'brand.coupon_1_url', 'brand.coupon_1_image', 'brand.coupon_2_price', 'brand.coupon_2_title', 'brand.coupon_2_text', 'brand.coupon_2_url', 'brand.coupon_2_image', 'brand.coupon_3_price', 'brand.coupon_3_title', 'brand.coupon_3_text', 'brand.coupon_3_url', 'brand.coupon_3_image', 'brand.product', 'brand.rewards_title', 'brand.rewards_text', 'brand.rewards_url', 'brand.rewards_image', 'brand.egift_title', 'brand.egift_text', 'brand.egift_url', 'brand.egift_image', 'business_slug', 'franchise_slug', 'franchise_id', 'name', 'description', 'home_title', 'home_html', 'footer_html',
      'tracking.ga4_id', 'tracking.gtm_id', 'tracking.meta_pixel_id',
      'seo.title_template', 'seo.description_template', 'third_party_code.head', 'third_party_code.body', 'tracking_only', 'smart_banner.apple_id', 'smart_banner.android_id',
      ...['m1', 'm2', 'm3'].flatMap((slot) => [
        'enabled', 'name', 'template', 'variant', 'image', 'eyebrow', 'title', 'text', 'cta_label', 'cta_target', 'cta_url', 'code',
        'trigger', 'delay_seconds', 'scroll_percent', 'page_home', 'page_store', 'page_other', 'devices', 'only_without_app', 'frequency', 'starts_on', 'ends_on'
      ].map((key) => `modals.${slot}.${key}`))
    ])
    leaves.forEach(([path, { type: kind, default: value, options }]) => {
      expect(['option', 'string', 'id', 'image', 'html', 'bool', 'number'], path).toContain(kind)
      if (kind === 'number') expect(typeof value, path).toBe('number')
      if (kind === 'option') expect(options, path).toContain(value)
      if (kind === 'bool') expect(typeof value, path).toBe('boolean')
      if (kind === 'string' || kind === 'html' || kind === 'image') expect(value, path).toBe('')
    })
  })
})

describe('siteSetting', () => {
  it('the theme\'s value, else the schema default', () => {
    expect(siteSetting(theme({ name: 'Mc' }), 'name')).toBe('Mc')
    expect(siteSetting(theme({}), 'mode')).toBe('marketplace')
    expect(siteSetting(theme({ third_party_code: { head: '<x>' } }), 'third_party_code.body')).toBe('')
    expect(siteSetting(theme({ franchise_id: null }), 'franchise_id')).toBeNull()
  })

  it('never reads the v1 tree nor legacy', () => {
    const v1 = buildAppTheme(buildLocalTheme(), envelope({
      my_products: { components: { website_settings: { components: { values: { name: 'Old' } } } } },
      third_party_code: { head: '<old>' },
      tracking_settings: { tracking_only: true },
      legacy: { third_party_code: { head: '<old>' } }
    }, { complete: false }))
    expect(siteName(v1)).toBe('')
    expect(thirdPartyCode(v1)).toEqual({ head: '', body: '' })
    expect(isTrackingOnly(v1)).toBe(false)
  })
})

describe('site mode', () => {
  it('siteMode: one of the schema options, else marketplace', () => {
    expect(siteMode(theme({ mode: 'single_store' }))).toBe('single_store')
    expect(siteMode(theme({ mode: 'franchise' }))).toBe('franchise')
    expect(siteMode(theme({ mode: 'kiosk' }))).toBe('marketplace')
    expect(siteMode(theme({}))).toBe('marketplace')
  })

  it('singleStoreSlug / isSingleStore: the single store\'s slug or the config\'s', () => {
    expect(singleStoreSlug(theme({ mode: 'single_store', business_slug: ' mc ' }), {})).toBe('mc')
    expect(singleStoreSlug(theme({ mode: 'marketplace', business_slug: 'mc' }), {})).toBeNull()
    expect(singleStoreSlug(theme({}), { businessSlug: 'salami' })).toBe('salami')
    expect(isSingleStore(theme({ mode: 'single_store', business_slug: '' }), {})).toBe(false)
    expect(isSingleStore(theme({ mode: 'single_store', business_slug: 'mc' }))).toBe(true)
  })

  it('franchiseSlug / isFranchise: the franchise\'s id, else its slug, its business_slug, or the config\'s', () => {
    expect(franchiseSlug(theme({ mode: 'franchise', franchise_slug: 'pizzeria', franchise_id: 100 }), { franchiseSlug: 100 })).toBe(100)
    expect(franchiseSlug(theme({ mode: 'franchise', franchise_slug: 'pizzeria', franchise_id: 100 }), {})).toBe(100)
    expect(franchiseSlug(theme({ mode: 'marketplace', franchise_slug: 'pizzeria', franchise_id: 100 }), {})).toBeNull()
    expect(franchiseSlug(theme({ mode: 'franchise', franchise_slug: 'burgers' }), {})).toBe('burgers')
    expect(franchiseSlug(theme({ mode: 'franchise', franchise_slug: 12 }), {})).toBe(12)
    expect(franchiseSlug(theme({ mode: 'franchise', franchise_slug: '', business_slug: 'b' }), {})).toBe('b')
    expect(franchiseSlug(theme({ mode: 'marketplace', franchise_slug: 'burgers' }), {})).toBeNull()
    expect(franchiseSlug(theme({ mode: 'franchise' }), { franchiseSlug: 7 })).toBe(7)
    expect(isFranchise(theme({}), {})).toBe(false)
    expect(isFranchise(theme({ mode: 'franchise', franchise_slug: 'x' }))).toBe(true)
  })

  it('franchiseId: the id of the franchise, or null', () => {
    expect(franchiseId(theme({ franchise_id: 5 }))).toBe(5)
    expect(franchiseId(theme({ franchise_id: '5' }))).toBe('5')
    expect(franchiseId(theme({ franchise_id: '' }))).toBeNull()
    expect(franchiseId(theme({}))).toBeNull()
  })
})

describe('texts and code of the site', () => {
  it('siteName / siteDescription: trimmed, \'\' when blank', () => {
    expect(siteName(theme({ name: '  Mc  ' }))).toBe('Mc')
    expect(siteDescription(theme({ description: 'Burgers' }))).toBe('Burgers')
    expect(siteName(theme({ name: 3 }))).toBe('')
    expect(siteDescription(theme({}))).toBe('')
  })

  it('homeTitle: the optional heading of the home content, trimmed, \'\' (none) by default', () => {
    expect(homeTitle(theme({}))).toBe('')
    expect(homeTitle(theme({ home_title: '  About us ' }))).toBe('About us')
  })

  it('homeHtml / footerHtml: the HTML as it is, \'\' when blank', () => {
    expect(homeHtml(theme({ home_html: ' <p>Hi</p>\n' }))).toBe(' <p>Hi</p>\n')
    expect(footerHtml(theme({ footer_html: '   ' }))).toBe('')
    expect(footerHtml(theme({}))).toBe('')
  })

  it('thirdPartyCode: head and body', () => {
    expect(thirdPartyCode(theme({ third_party_code: { head: '<script>a</script>', body: '<noscript>b</noscript>' } })))
      .toEqual({ head: '<script>a</script>', body: '<noscript>b</noscript>' })
    expect(thirdPartyCode(theme({ third_party_code: { body: '<b>' } }))).toEqual({ head: '', body: '<b>' })
  })

  it('keeps unmatched custom HTML, replaces matching trackers, and rejects unsafe IDs', () => {
    const site = {
      tracking: { ga4_id: 'G-THEME1', gtm_id: '"><script>alert(1)</script>', meta_pixel_id: '0' },
      third_party_code: {
        head: '<script>gtag("config", "G-THEME1")</script><script>gtag("config", "G-THEME12")</script>',
        body: '<p>Keep G-THEME1</p><!-- <script>only an example of G-THEME1</script> -->'
      }
    }
    const code = thirdPartyCode(theme(site))
    expect(code.head).toContain('data-site-tracking="ga4"')
    expect(code.head).not.toContain('gtag("config", "G-THEME1")')
    expect(code.head).toContain('gtag("config", "G-THEME12")')
    expect(code.head).not.toMatch(/alert|data-site-tracking="(?:meta|gtm)"/)
    expect(code.body).toBe(site.third_party_code.body)
    expect(siteTrackingCode(site).body).toBe('')
  })

  it('keeps unrelated numbers and shares the Meta SDK with custom snippets', () => {
    const site = {
      tracking: { meta_pixel_id: '123456789' },
      third_party_code: {
        head: '<script src="https://connect.facebook.net/en_US/fbevents.js"></script><script>fbq("init", "123456789")</script>',
        body: '<script>window.receiptId = 123456789</script><script>fbq("init", "1234567890")</script>'
      }
    }
    const code = thirdPartyCode(theme(site))
    expect(code.head.match(/fbevents\.js/g)).toHaveLength(1)
    expect(siteTrackingCode(site).head).not.toContain('fbevents.js')
    expect(code.head).not.toContain('fbq("init", "123456789")')
    expect(code.body).toBe(site.third_party_code.body)
  })

  it('mounts only the remaining custom code when the Worker has served the dedicated tags', () => {
    document.head.insertAdjacentHTML('beforeend', siteTrackingMarker)
    try {
      expect(thirdPartyCode(theme({ tracking: { ga4_id: 'G-EXAMPLE' }, third_party_code: { head: '<script>kept()</script>' } })))
        .toEqual({ head: '<script>kept()</script>', body: '' })
    } finally {
      document.getElementById('site-tracking-rendered').remove()
    }
  })

  it('only opts a menu-first franchise storefront into the order context behavior', () => {
    const franchise = { mode: 'franchise', franchise_id: 37, franchise_store_choice: 'menu_first' }
    expect(isMenuFirstFranchise(theme(franchise))).toBe(true)
    for (const overrides of [
      { mode: 'marketplace' }, { mode: 'single_store' }, { tracking_only: true }, { franchise_store_choice: 'store_first' }
    ]) {
      expect(isMenuFirstFranchise(theme({ ...franchise, ...overrides }))).toBe(false)
    }
  })

  it('isTrackingOnly: true, false by default', () => {
    expect(isTrackingOnly(theme({ tracking_only: true }))).toBe(true)
    ;[false, 1, '1', 'true', 0, '', 'yes'].forEach((value) => expect(isTrackingOnly(theme({ tracking_only: value }))).toBe(false))
    expect(isTrackingOnly(theme({}))).toBe(false)
  })

  it('isFullWebsite: only full_website, never with tracking_only; ordering_only by default', () => {
    expect(isFullWebsite(theme({ experience: 'full_website' }))).toBe(true)
    expect(isFullWebsite(theme({ experience: 'ordering_only' }))).toBe(false)
    expect(isFullWebsite(theme({ experience: 'full_website', tracking_only: true }))).toBe(false)
    expect(isFullWebsite(theme({ experience: 'landing' }))).toBe(false)
    const unsaved = theme({})
    expect(siteSetting(unsaved, 'experience')).toBe('ordering_only')
    expect(isFullWebsite(unsaved)).toBe(false)
    expect(siteSetting(unsaved, 'main_store')).toBeNull()
  })

  it('menuPath: \'/order\' with a full website, else \'/\' (also with tracking_only)', () => {
    expect(menuPath(theme({ experience: 'ordering_only' }), {})).toBe('/')
    expect(menuPath(theme({}), {})).toBe('/')
    expect(menuPath(theme({ experience: 'full_website' }), {})).toBe('/order')
    expect(menuPath(theme({ experience: 'full_website', tracking_only: true }), {})).toBe('/')
  })

  it('smartBanner: a valid store id, the site\'s else the config\'s; \'\' otherwise', () => {
    // the site's overrides the config's, even when both are valid
    expect(smartBanner(theme({ smart_banner: { apple_id: '123456', android_id: 'com.mc' } }), { store_apple_id: '123459', store_android_id: 'com.other' }))
      .toEqual({ appleId: '123456', androidId: 'com.mc' })
    // no site id: falls back to a valid config id
    expect(smartBanner(theme({ smart_banner: { apple_id: '' } }), { store_apple_id: '123459', store_android_id: 'com.x' }))
      .toEqual({ appleId: '123459', androidId: 'com.x' })
    // config.json's "0" placeholder is never valid
    expect(smartBanner(theme({}), { store_apple_id: '0', store_android_id: '0' })).toEqual({ appleId: '', androidId: '' })
    // blank
    expect(smartBanner(theme({}), {})).toEqual({ appleId: '', androidId: '' })
    expect(smartBanner(theme({}), { store_apple_id: '  ', store_android_id: '  ' })).toEqual({ appleId: '', androidId: '' })
    // invalid shape, site or config: too short / no package-style dot
    expect(smartBanner(theme({ smart_banner: { apple_id: '12' } }), {})).toEqual({ appleId: '', androidId: '' })
    expect(smartBanner(theme({}), { store_apple_id: '12', store_android_id: 'nodotid' })).toEqual({ appleId: '', androidId: '' })
  })
})

describe('franchise settings and designs', () => {
  it('completes a theme saved before the franchise keys were added', () => {
    const older = buildAppTheme(buildLocalTheme(), {
      ...envelope({ site: { mode: 'franchise', main_store: 42 }, components: { landing: { base: { template: 'classic' } } } }),
      schema_version: '1.25.0'
    })
    expect(older.values.site).toMatchObject({
      main_store: 42,
      franchise_store_choice: 'store_first',
      brand: { logo: '', logo_dark: '', cover: '', headline: '', story: '' }
    })
    expect(older.values.components.landing.base).toMatchObject({ template: 'classic', franchise_home: 'brand' })
    expect(older.values.components.store_selector.base.layout).toBe('cards')
    expect(franchiseStoreChoice(older)).toBe('store_first')
    expect(brandContent(older)).toEqual({ logo: '', logo_dark: '', cover: '', headline: '', story: '' })
    expect(franchiseHome(older)).toBe('brand')
    expect(storeSelectorLayout(older)).toBe('cards')
  })

  it('reads the ordering choice and each brand field independently', () => {
    expect(franchiseStoreChoice(theme({ franchise_store_choice: 'menu_first' }))).toBe('menu_first')
    expect(franchiseStoreChoice(theme({ franchise_store_choice: 'unknown' }))).toBe('store_first')
    expect(brandContent(theme({
      brand: {
        logo: 'https://example.com/logo.png',
        logo_dark: 'https://example.com/logo-dark.png',
        cover: 'https://example.com/cover.jpg',
        headline: '  Our restaurants  ',
        story: '  Locally owned.  '
      }
    }))).toEqual({
      logo: 'https://example.com/logo.png',
      logo_dark: 'https://example.com/logo-dark.png',
      cover: 'https://example.com/cover.jpg',
      headline: 'Our restaurants',
      story: 'Locally owned.'
    })
    expect(brandContent(theme({ brand: { headline: '   ', story: 'A'.repeat(400) } })))
      .toEqual({ logo: '', logo_dark: '', cover: '', headline: '', story: 'A'.repeat(400) })
    expect(brandContent(theme({ brand: { headline: 'First\nsecond', story: 'A'.repeat(401) } })))
      .toEqual({ logo: '', logo_dark: '', cover: '', headline: '', story: '' })
  })

  it('reads the rewards and the eGift card blocks only when they have a title ', () => {
    expect(brandRewards(theme({}))).toBeNull()
    expect(brandGift(theme({ brand: { egift_text: 'No title', egift_url: '/gift' } }))).toBeNull()
    expect(brandRewards(theme({ brand: { rewards_title: ' Rewards ', rewards_text: 'Points', rewards_url: '/join', rewards_image: 'r.jpg' } })))
      .toEqual({ title: 'Rewards', text: 'Points', url: '/join', image: 'r.jpg' })
    expect(brandGift(theme({ brand: { egift_title: 'eGift' } }))).toEqual({ title: 'eGift', text: '', url: '', image: '' })
  })

  it.each(['brand', 'my_store', 'editorial', 'party_shoppe', 'deals', 'hospitality', 'mosaic', 'neighborhood', 'daypart'])('reads the franchise home design %s', (design) => {
    expect(franchiseHome({ values: { components: { landing: { base: { franchise_home: design } } } } })).toBe(design)
  })

  it('reads the product word of the "near me" band, trimmed, and nothing when it is empty ', () => {
    expect(brandProduct(theme({}))).toBe('')
    expect(brandProduct(theme({ brand: { product: '  Pizza ' } }))).toBe('Pizza')
  })

  it('reads the promo band only when it has text', () => {
    expect(brandPromo(theme({}))).toBeNull()
    expect(brandPromo(theme({ brand: { promo_link_label: 'Shop', promo_link_url: 'https://example.com' } }))).toBeNull()
    expect(brandPromo(theme({ brand: { promo_text: '  Free fries  ', promo_link_label: ' Shop ', promo_link_url: '/order' } })))
      .toEqual({ text: 'Free fries', label: 'Shop', url: '/order' })
  })

  it('reads the coupons that have a price and a title, in order ', () => {
    expect(brandCoupons(theme({}))).toEqual([])
    expect(brandCoupons(theme({
      brand: {
        coupon_1_price: ' $12 ',
        coupon_1_title: 'Round Pizza',
        coupon_1_text: 'Cheese and pepperoni',
        coupon_1_url: '/order',
        coupon_2_title: 'No price, no coupon',
        coupon_3_price: '$30.99',
        coupon_3_title: 'Family Meal Deal'
      }
    }))).toEqual([
      { price: '$12', title: 'Round Pizza', text: 'Cheese and pepperoni', url: '/order', image: '' },
      { price: '$30.99', title: 'Family Meal Deal', text: '', url: '', image: '' }
    ])
  })

  it('reads the tiles that have a title, in order', () => {
    expect(brandTiles(theme({}))).toEqual([])
    expect(brandTiles(theme({
      brand: {
        tile_1_title: 'Gift cards',
        tile_1_text: ' Give a meal ',
        tile_1_url: 'https://example.com/gift',
        tile_1_image: 'https://example.com/gift.jpg',
        tile_2_text: 'No title, no tile',
        tile_3_title: 'Merch'
      }
    }))).toEqual([
      { title: 'Gift cards', text: 'Give a meal', url: 'https://example.com/gift', image: 'https://example.com/gift.jpg' },
      { title: 'Merch', text: '', url: '', image: '' }
    ])
  })

  it.each(['cards', 'nearest', 'steps', 'list_map'])('reads the store selector layout %s', (layout) => {
    expect(storeSelectorLayout({ values: { components: { store_selector: { base: { layout } } } } })).toBe(layout)
  })

  it('uses the schema defaults for missing or unknown design values', () => {
    expect(franchiseHome()).toBe('brand')
    expect(franchiseHome({ values: { components: { landing: { base: { franchise_home: 'unknown' } } } } })).toBe('brand')
    expect(storeSelectorLayout()).toBe('cards')
    expect(storeSelectorLayout({ values: { components: { store_selector: { base: { layout: 'unknown' } } } } })).toBe('cards')
  })
})
