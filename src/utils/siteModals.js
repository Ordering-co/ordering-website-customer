/**
 * The site's modals (`site.modals.m1..m3` of product.schema.json, implementation notes): which slot the
 * customer may see on this page and when, how often it comes back, and the events it reports.
 * The slots are fixed because the engine has no lists of objects. The layer that opens them is
 * src/components/SiteModalLayer; the window is src/ui/src/components/SiteModal.
 *
 * Dates are the visitor's local calendar day (`starts_on` and `ends_on` inclusive); the frequency
 * lives in the browser (a visitor who clears it sees the modal again).
 */
import { MOBILE_WEB_MAX_WIDTH } from './themeBreakpoint.mjs'
import { appStoreUrl, isSingleStore, menuPath, playStoreUrl, siteSetting, smartBanner } from './siteSettings'

// Slots and `hasSiteModals` live in siteModalSlots.js: App.js reads them in the first load without this module.
import { MODAL_SLOTS } from './siteModalSlots'
export { MODAL_SLOTS, hasSiteModals } from './siteModalSlots'

// Never over the checkout, the order confirmation and the payment flow (the cart page leads to it).
const EXCLUDED_PATHS = ['/checkout', '/multi-checkout', '/multi-cart', '/orders', '/multi-orders']

const DAY_MS = 24 * 60 * 60 * 1000

const inPath = (pathname, base) => pathname === base || pathname.startsWith(`${base}/`)

// react-router v5 matches without case and a repeated slash still reaches the route: so does this.
const normalize = (pathname) => {
  const path = String(pathname || '/').toLowerCase().replace(/\/{2,}/g, '/')
  return path.length > 1 ? path.replace(/\/+$/, '') || '/' : path
}

/** Whether the path is part of the checkout or the order confirmation, where a modal never opens. */
export const isExcludedPath = (pathname) => {
  const path = normalize(pathname)
  return EXCLUDED_PATHS.some((base) => inPath(path, base))
}

/**
 * The kinds of page a path is: 'home' (the home or landing), 'store' (a store and its menu) and
 * 'other'. The home of a one-store site that has no marketing home is its menu, so it is both.
 * shortcut: a store reached as `/<slug>` is 'other'; only `/store/...` and the menu path are 'store'.
 * @param {string} pathname
 * @param {{ menu?: string, singleStore?: boolean }} [site] menu: the menu's path (menuPath of siteSettings.js)
 */
export const pageKinds = (pathname, { menu = '/', singleStore = false } = {}) => {
  const path = normalize(pathname)
  if (path === '/') return singleStore && menu === '/' ? ['home', 'store'] : ['home']
  if (inPath(path, '/store') || (menu !== '/' && inPath(path, menu))) return ['store']
  return ['other']
}

/**
 * The slot's values (strings trimmed), or null when the theme has none. The website only paints the
 * store for the app template, so its `cta_target` is always `app_store` (the Builder offers no other).
 */
export const siteModal = (theme, slot) => {
  if (!theme?.values?.site?.modals?.[slot]) return null
  const modal = siteSetting(theme, `modals.${slot}`)
  return Object.fromEntries(Object.entries(modal).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]))
}

/** The ids and links of the site's app: what the app template needs. */
export const siteApp = (theme, settings) => {
  const { appleId, androidId } = smartBanner(theme, settings)
  return {
    hasApp: !!(appleId || androidId),
    appLinks: { ios: appleId ? appStoreUrl(appleId) : undefined, android: androidId ? playStoreUrl(androidId) : undefined }
  }
}

/** The visitor's calendar day as YYYY-MM-DD. */
const localDay = (now) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** Whether `now` is within the slot's dates (an empty date is no limit; `ends_on` is inclusive). */
export const inDates = (modal, now = new Date()) => {
  const day = localDay(now)
  return (!modal.starts_on || day >= modal.starts_on) && (!modal.ends_on || day <= modal.ends_on)
}

const storage = (kind) => {
  try { return window[kind] } catch { return null }
}

// A short fingerprint of what the modal says, so a new modal in the same slot comes back.
const CONTENT_FIELDS = ['template', 'variant', 'image', 'eyebrow', 'title', 'text', 'cta_label', 'cta_target', 'cta_url', 'code']
const shortHash = (text) => {
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0
  return (hash >>> 0).toString(36)
}

/** The storage key that remembers the slot's modal was seen: slot, template and a hash of its content. */
export const seenKey = (slot, modal) =>
  `site_modal:${slot}:${modal.template}:${shortHash(CONTENT_FIELDS.map((field) => modal[field] ?? '').join('\u0001'))}`

/** Whether the visitor already saw this modal, by its `frequency` (visitor, session or days_7). */
export const wasSeen = (slot, modal, now = new Date()) => {
  const key = seenKey(slot, modal)
  try {
    if (modal.frequency === 'session') return storage('sessionStorage')?.getItem(key) != null
    const stored = storage('localStorage')?.getItem(key)
    if (stored == null) return false
    return modal.frequency !== 'days_7' || now.getTime() - Number(stored) < 7 * DAY_MS
  } catch {
    return false
  }
}

/** Remember that the visitor saw this modal (it closed, or its button was pressed). */
export const markSeen = (slot, modal, now = new Date()) => {
  try { storage(modal.frequency === 'session' ? 'sessionStorage' : 'localStorage')?.setItem(seenKey(slot, modal), String(now.getTime())) } catch {}
}

/** A phone, where the modal is a bottom sheet (SiteModal) and `devices: 'mobile'` applies: the web's own cut (themeBreakpoint.mjs). */
export const isMobileViewport = () => typeof window !== 'undefined' && window.innerWidth < MOBILE_WEB_MAX_WIDTH

/** Whether the website runs as an installed app (the `only_without_app` check; approximate). */
export const isStandalone = () =>
  typeof window !== 'undefined' && (!!window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator?.standalone === true)

/**
 * Whether the slot may open on this page now. Not the trigger: when it opens is the layer's.
 * @param {object} modal the slot's values (siteModal)
 * @param {object} ctx slot, pathname, kinds (pageKinds), hasApp, mobile, standalone, now
 */
export const isEligible = (modal, { slot, pathname, kinds, hasApp, mobile, standalone, now = new Date() }) => {
  if (!modal?.enabled || modal.template === 'none') return false
  if (isExcludedPath(pathname)) return false
  if (modal.template === 'app' && !hasApp) return false
  if (modal.template === 'app' && modal.only_without_app && standalone) return false
  if (!inDates(modal, now)) return false
  if ((modal.devices === 'mobile' && !mobile) || (modal.devices === 'desktop' && mobile)) return false
  if (!kinds.some((kind) => modal[`page_${kind}`])) return false
  return !wasSeen(slot, modal, now)
}

/**
 * The first slot (m1 > m2 > m3) the customer may see on this page, as `{ slot, modal }`, or null.
 * @param {object} theme app theme
 * @param {string} pathname
 * @param {object} settings src/config.js
 * @param {object} [env] mobile, standalone, now (the browser's, when not given)
 */
export const firstEligibleModal = (theme, pathname, settings, env = {}) => {
  const { hasApp } = siteApp(theme, settings)
  const kinds = pageKinds(pathname, { menu: menuPath(theme, settings), singleStore: isSingleStore(theme, settings) })
  const ctx = { pathname, kinds, hasApp, mobile: env.mobile ?? isMobileViewport(), standalone: env.standalone ?? isStandalone(), now: env.now }
  for (const slot of MODAL_SLOTS) {
    const modal = siteModal(theme, slot)
    if (modal && isEligible(modal, { ...ctx, slot })) return { slot, modal }
  }
  return null
}

/**
 * Report a modal event to the tracking the site already loads (GA4, GTM, Meta Pixel); each one is
 * optional. There is no endpoint for the figures: the Builder shows them as pending.
 * @param {'modal_view'|'modal_click'|'modal_close'} name
 * @param {string} slot m1, m2 or m3 (the event's `modal_id`)
 * @param {object} modal the slot's values
 * @param {object} [extra] more fields of the event (`modal_action`, `modal_reason`)
 */
export const trackModalEvent = (name, slot, modal, extra = {}) => {
  if (typeof window === 'undefined') return
  const payload = { modal_id: slot, modal_template: modal.template, modal_variant: modal.variant, ...extra }
  try { window.dataLayer?.push({ event: name, ...payload }) } catch {}
  try { window.gtag?.('event', name, payload) } catch {}
  try { window.fbq?.('trackCustom', name, payload) } catch {}
}
