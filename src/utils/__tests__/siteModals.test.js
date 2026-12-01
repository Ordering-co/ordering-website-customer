import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOBILE_WEB_MAX_WIDTH } from '../themeBreakpoint.mjs'
import {
  firstEligibleModal,
  hasSiteModals,
  inDates,
  isMobileViewport,
  isEligible,
  isExcludedPath,
  markSeen,
  pageKinds,
  seenKey,
  siteApp,
  siteModal,
  trackModalEvent,
  wasSeen
} from '../siteModals'

// implementation notes
const BASE = {
  enabled: true,
  name: '',
  template: 'announcement',
  variant: 'a',
  image: '',
  eyebrow: '',
  title: 'Catering',
  text: 'Mon · 9-5',
  cta_label: 'Order',
  cta_target: 'url',
  cta_url: '/promotions',
  code: '',
  trigger: 'on_enter',
  delay_seconds: 5,
  scroll_percent: 50,
  page_home: true,
  page_store: true,
  page_other: false,
  devices: 'all',
  only_without_app: false,
  frequency: 'visitor',
  starts_on: '',
  ends_on: ''
}
const OFF = { ...BASE, enabled: false, template: 'none' }
const theme = (modals = {}, site = {}) => ({
  values: { site: { mode: 'marketplace', experience: 'ordering_only', tracking_only: false, smart_banner: { apple_id: '', android_id: '' }, ...site, modals: { m1: OFF, m2: OFF, m3: OFF, ...modals } } }
})
const ctx = (over = {}) => ({ slot: 'm1', pathname: '/', kinds: ['home'], hasApp: false, mobile: false, standalone: false, now: new Date(2026, 5, 15, 12), ...over })

beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
afterEach(() => { delete window.dataLayer; delete window.gtag; delete window.fbq })

describe('isExcludedPath', () => {
  it('excludes the checkout, the order confirmation and the payment flow, with or without a tail', () => {
    ;['/checkout', '/checkout/abc', '/multi-checkout/x', '/multi-cart', '/orders/12', '/multi-orders/3', '/checkout/'].forEach((p) => expect(isExcludedPath(p)).toBe(true))
  })

  it('does not tell case or repeated slashes, as the router does not', () => {
    ;['/Checkout', '/MULTI-CART', '/ORDERS/5', '/checkout//x', '//checkout', '/Multi-Checkout/'].forEach((p) => expect(isExcludedPath(p)).toBe(true))
  })

  it('keeps the order list and look-alike paths open', () => {
    ;['/', '/store/a', '/profile/orders', '/checkouts', '/orders-info'].forEach((p) => expect(isExcludedPath(p)).toBe(false))
  })
})

describe('pageKinds', () => {
  it('tells the home, a store and the rest', () => {
    expect(pageKinds('/')).toEqual(['home'])
    expect(pageKinds('/store/sixty')).toEqual(['store'])
    expect(pageKinds('/store')).toEqual(['store'])
    expect(pageKinds('/promotions')).toEqual(['other'])
    expect(pageKinds('/Store//Sixty')).toEqual(['store'])
  })

  it('takes the menu path of a full website as the store, and the home of a one-store site as both', () => {
    expect(pageKinds('/order', { menu: '/order' })).toEqual(['store'])
    expect(pageKinds('/order/x', { menu: '/order' })).toEqual(['store'])
    expect(pageKinds('/', { menu: '/order' })).toEqual(['home'])
    expect(pageKinds('/', { menu: '/', singleStore: true })).toEqual(['home', 'store'])
  })
})

describe('isMobileViewport', () => {
  it('cuts at the web\'s own mobile width', () => {
    const width = window.innerWidth
    window.innerWidth = MOBILE_WEB_MAX_WIDTH - 1
    expect(isMobileViewport()).toBe(true)
    window.innerWidth = MOBILE_WEB_MAX_WIDTH
    expect(isMobileViewport()).toBe(false)
    window.innerWidth = width
  })
})

describe('inDates', () => {
  const now = new Date(2026, 5, 15, 23, 59)
  it('treats an empty date as no limit', () => expect(inDates(BASE, now)).toBe(true))
  it('is closed before it starts', () => expect(inDates({ ...BASE, starts_on: '2026-06-16' }, now)).toBe(false))
  it('is open on its first and its last day (inclusive)', () => {
    expect(inDates({ ...BASE, starts_on: '2026-06-15', ends_on: '2026-06-15' }, now)).toBe(true)
  })
  it('is closed after it ends', () => expect(inDates({ ...BASE, ends_on: '2026-06-14' }, now)).toBe(false))
})

describe('frequency', () => {
  it('a visitor sees it once, in localStorage', () => {
    expect(wasSeen('m1', BASE)).toBe(false)
    markSeen('m1', BASE)
    expect(wasSeen('m1', BASE)).toBe(true)
    expect(localStorage.length).toBe(1)
    expect(sessionStorage.length).toBe(0)
  })

  it('a session sees it once, in sessionStorage', () => {
    const modal = { ...BASE, frequency: 'session' }
    markSeen('m1', modal)
    expect(wasSeen('m1', modal)).toBe(true)
    expect(sessionStorage.length).toBe(1)
    expect(localStorage.length).toBe(0)
  })

  it('days_7 comes back after seven days', () => {
    const modal = { ...BASE, frequency: 'days_7' }
    const day = 24 * 60 * 60 * 1000
    const start = new Date(2026, 5, 1, 12)
    markSeen('m1', modal, start)
    expect(wasSeen('m1', modal, new Date(start.getTime() + 6 * day))).toBe(true)
    expect(wasSeen('m1', modal, new Date(start.getTime() + 7 * day))).toBe(false)
  })

  it('a new modal in the same slot (other content or template) comes back', () => {
    markSeen('m1', BASE)
    expect(wasSeen('m1', { ...BASE, title: 'Other' })).toBe(false)
    expect(wasSeen('m1', { ...BASE, template: 'offer' })).toBe(false)
    expect(wasSeen('m2', BASE)).toBe(false)
    expect(seenKey('m1', BASE)).toMatch(/^site_modal:m1:announcement:[0-9a-z]+$/)
  })

  it('does not break when the storage refuses', () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    expect(() => markSeen('m1', BASE)).not.toThrow()
    spy.mockRestore()
  })
})

describe('isEligible', () => {
  it('needs it enabled and a template', () => {
    expect(isEligible(BASE, ctx())).toBe(true)
    expect(isEligible({ ...BASE, enabled: false }, ctx())).toBe(false)
    expect(isEligible({ ...BASE, template: 'none' }, ctx())).toBe(false)
  })

  it('never opens in the checkout, whatever the page toggles say', () => {
    const all = { ...BASE, page_other: true }
    expect(isEligible(all, ctx({ pathname: '/checkout', kinds: ['other'] }))).toBe(false)
    expect(isEligible(all, ctx({ pathname: '/multi-orders/2', kinds: ['other'] }))).toBe(false)
  })

  it('follows the page toggles', () => {
    expect(isEligible(BASE, ctx({ kinds: ['other'] }))).toBe(false)
    expect(isEligible({ ...BASE, page_other: true }, ctx({ kinds: ['other'] }))).toBe(true)
    expect(isEligible({ ...BASE, page_store: false }, ctx({ kinds: ['store'] }))).toBe(false)
  })

  it('follows the device', () => {
    expect(isEligible({ ...BASE, devices: 'mobile' }, ctx({ mobile: false }))).toBe(false)
    expect(isEligible({ ...BASE, devices: 'mobile' }, ctx({ mobile: true }))).toBe(true)
    expect(isEligible({ ...BASE, devices: 'desktop' }, ctx({ mobile: true }))).toBe(false)
  })

  it('follows the dates', () => {
    expect(isEligible({ ...BASE, ends_on: '2026-06-01' }, ctx())).toBe(false)
  })

  it('does not come back once seen', () => {
    markSeen('m1', BASE)
    expect(isEligible(BASE, ctx())).toBe(false)
  })

  it('the app template needs an app id, and skips an installed app when asked', () => {
    const app = { ...BASE, template: 'app' }
    expect(isEligible(app, ctx({ hasApp: false }))).toBe(false)
    expect(isEligible(app, ctx({ hasApp: true }))).toBe(true)
    expect(isEligible({ ...app, only_without_app: true }, ctx({ hasApp: true, standalone: true }))).toBe(false)
    expect(isEligible({ ...BASE, only_without_app: true }, ctx({ standalone: true }))).toBe(true)
  })
})

describe('firstEligibleModal', () => {
  const env = { mobile: false, standalone: false, now: new Date(2026, 5, 15, 12) }

  it('picks the first eligible slot: m1 over m2', () => {
    const t = theme({ m1: BASE, m2: { ...BASE, title: 'Two' } })
    expect(firstEligibleModal(t, '/', {}, env).slot).toBe('m1')
  })

  it('moves to the next slot when the first is not for this page, or was seen', () => {
    const t = theme({ m1: { ...BASE, page_home: false }, m2: { ...BASE, title: 'Two' } })
    expect(firstEligibleModal(t, '/', {}, env).slot).toBe('m2')
    markSeen('m2', siteModal(t, 'm2'))
    expect(firstEligibleModal(t, '/', {}, env)).toBe(null)
  })

  it('does not offer the app template to a site without app ids, nor in the checkout', () => {
    const app = { ...BASE, template: 'app' }
    expect(firstEligibleModal(theme({ m1: app }), '/', {}, env)).toBe(null)
    const withApp = theme({ m1: app }, { smart_banner: { apple_id: '123456789', android_id: '' } })
    expect(firstEligibleModal(withApp, '/', {}, env).slot).toBe('m1')
    expect(firstEligibleModal(withApp, '/checkout', {}, env)).toBe(null)
  })

  it('uses the menu path of a full website for the store pages', () => {
    const full = theme({ m1: { ...BASE, page_home: false } }, { experience: 'full_website' })
    expect(firstEligibleModal(full, '/order', {}, env).slot).toBe('m1')
    expect(firstEligibleModal(full, '/', {}, env)).toBe(null)
  })

  it('returns null for a theme without modals', () => {
    expect(firstEligibleModal({ values: { site: { mode: 'marketplace' } } }, '/', {}, env)).toBe(null)
  })
})

describe('hasSiteModals', () => {
  it('is true only with a slot on and a template', () => {
    expect(hasSiteModals(theme())).toBe(false)
    expect(hasSiteModals(theme({ m2: { ...BASE, template: 'none' } }))).toBe(false)
    expect(hasSiteModals(theme({ m3: BASE }))).toBe(true)
    expect(hasSiteModals({ values: { site: {} } })).toBe(false)
  })
})

describe('siteApp', () => {
  it('builds the store links from the site ids', () => {
    const t = theme({}, { smart_banner: { apple_id: '123456789', android_id: 'com.example.app' } })
    expect(siteApp(t, {})).toEqual({
      hasApp: true,
      appLinks: { ios: 'https://apps.apple.com/app/id123456789', android: 'https://play.google.com/store/apps/details?id=com.example.app' }
    })
    expect(siteApp(theme(), {})).toEqual({ hasApp: false, appLinks: { ios: undefined, android: undefined } })
  })
})

describe('trackModalEvent', () => {
  it('reports to dataLayer, gtag and fbq when they exist', () => {
    window.dataLayer = []
    window.gtag = vi.fn()
    window.fbq = vi.fn()
    trackModalEvent('modal_click', 'm2', BASE, { modal_action: 'cta' })
    const payload = { modal_id: 'm2', modal_template: 'announcement', modal_variant: 'a', modal_action: 'cta' }
    expect(window.dataLayer).toEqual([{ event: 'modal_click', ...payload }])
    expect(window.gtag).toHaveBeenCalledWith('event', 'modal_click', payload)
    expect(window.fbq).toHaveBeenCalledWith('trackCustom', 'modal_click', payload)
  })

  it('does nothing, and does not throw, with no tracking loaded', () => {
    expect(() => trackModalEvent('modal_view', 'm1', BASE)).not.toThrow()
    window.gtag = () => { throw new Error('blocked') }
    expect(() => trackModalEvent('modal_view', 'm1', BASE)).not.toThrow()
  })
})
