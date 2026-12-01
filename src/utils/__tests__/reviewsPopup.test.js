import { describe, expect, it } from 'vitest'
import { isReviewsPopupEntryPage } from '../reviewsPopup'
import { isSingleStorePathname } from '../singleStore'

const MID_ORDER = ['/checkout', '/multi-checkout/abc', '/profile/orders', '/store/my-store/burgers/big', '/cart']

describe('isReviewsPopupEntryPage', () => {
  it('marketplace: its home, /search', () => {
    const site = {}
    expect(isReviewsPopupEntryPage('/search', site)).toBe(true)
    expect(isReviewsPopupEntryPage('/', site)).toBe(false)
    expect(isReviewsPopupEntryPage('/store/some-store', site)).toBe(false)
    expect(isReviewsPopupEntryPage('/order', site)).toBe(false)
    MID_ORDER.forEach((path) => expect(isReviewsPopupEntryPage(path, site)).toBe(false))
  })

  it('One store: the store page, not /search (it redirects there)', () => {
    const entry = { singleBusinessActive: true, isSingleBusinessPage: true }
    const elsewhere = { singleBusinessActive: true, isSingleBusinessPage: false }
    expect(isReviewsPopupEntryPage('/store/my-store', entry)).toBe(true)
    expect(isReviewsPopupEntryPage('/search', elsewhere)).toBe(false)
    MID_ORDER.forEach((path) => expect(isReviewsPopupEntryPage(path, elsewhere)).toBe(false))
  })

  it('One store: App.js decides the store page with the site\'s business URL template', () => {
    const entry = (pathname, site = {}) => isReviewsPopupEntryPage(pathname, {
      singleBusinessActive: true,
      isSingleBusinessPage: isSingleStorePathname(pathname, site, 'my-store')
    })
    expect(entry('/store/my-store')).toBe(true)
    expect(entry('/my-store')).toBe(true)
    expect(entry('/my-store', { business_url_template: '/:business_slug' })).toBe(true)
    expect(entry('/store/my-store/burgers/big')).toBe(false)
    expect(entry('/checkout')).toBe(false)
    expect(entry('/search')).toBe(false)
  })

  it('full website: /order and, on a marketplace, /search too', () => {
    expect(isReviewsPopupEntryPage('/order', { fullWebsite: true })).toBe(true)
    expect(isReviewsPopupEntryPage('/order', { fullWebsite: true, singleBusinessActive: true, isSingleBusinessPage: false })).toBe(true)
    expect(isReviewsPopupEntryPage('/search', { fullWebsite: true })).toBe(true)
    expect(isReviewsPopupEntryPage('/', { fullWebsite: true })).toBe(false)
    expect(isReviewsPopupEntryPage('/checkout', { fullWebsite: true })).toBe(false)
  })

  it('kiosk: never', () => {
    expect(isReviewsPopupEntryPage('/search', { isKioskApp: true })).toBe(false)
    expect(isReviewsPopupEntryPage('/order', { isKioskApp: true, fullWebsite: true })).toBe(false)
    expect(isReviewsPopupEntryPage('/my-store', { isKioskApp: true, singleBusinessActive: true, isSingleBusinessPage: true })).toBe(false)
  })
})
