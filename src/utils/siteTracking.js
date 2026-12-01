import { siteHtml, validId } from './siteSettings.js'
import { planSiteTracking } from './trackingDedup.js'

const SITE_TRACKING_MARKER = 'site-tracking-rendered'

// Keep these patterns in sync with site.tracking in product.schema.json.
const GA4_ID = /^G-[A-Za-z0-9]+$/
const GTM_ID = /^GTM-[A-Za-z0-9]+$/
const META_PIXEL_ID = /^[1-9][0-9]*$/

const trackingIds = (site) => ({
  ga4: validId(site?.tracking?.ga4_id, GA4_ID),
  gtm: validId(site?.tracking?.gtm_id, GTM_ID),
  meta: validId(site?.tracking?.meta_pixel_id, META_PIXEL_ID)
})

const hasTracking = ({ ga4, gtm, meta }) => !!(ga4 || gtm || meta)

const trackingMarkup = (ids, { fromCustom, metaSdk }) => {
  const [ga4, gtm, meta] = ['ga4', 'gtm', 'meta'].map(provider => fromCustom.has(provider) ? '' : ids[provider])
  if (!ga4 && !gtm && !meta) return null

  const google = ga4
    ? `<script>window.dataLayer=window.dataLayer||[];window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};window.gtag('js',new Date());window.gtag('config','${ga4}');</script><script async data-site-tracking="ga4" src="https://www.googletagmanager.com/gtag/js?id=${ga4}"></script>`
    : ''
  const tagManager = gtm
    ? `<script>window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});</script><script async data-site-tracking="gtm" src="https://www.googletagmanager.com/gtm.js?id=${gtm}"></script>`
    : ''
  const pixel = meta
    ? `<script data-site-tracking="meta">
if(!window.fbq){
  var fbq=window.fbq=window._fbq=function(){fbq.callMethod?fbq.callMethod.apply(fbq,arguments):fbq.queue.push(arguments)};
  fbq.push=fbq;fbq.loaded=true;fbq.version='2.0';fbq.queue=[];
  ${metaSdk ? '' : "var sdk=document.createElement('script');sdk.async=true;sdk.src='https://connect.facebook.net/en_US/fbevents.js';document.head.appendChild(sdk);"}
}
window.fbq('init','${meta}');window.fbq('track','PageView');
</script>`
    : ''
  const gtmFallback = gtm
    ? `<noscript><iframe hidden title="Google Tag Manager" src="https://www.googletagmanager.com/ns.html?id=${gtm}"></iframe></noscript>`
    : ''
  return { head: google + tagManager + pixel, body: gtmFallback }
}

/** Safe server markup contains only generated tags for validated IDs. */
export const siteTrackingCode = (site, { standalone = false } = {}) => {
  const ids = trackingIds(site)
  if (!hasTracking(ids)) return null
  const custom = standalone ? null : site?.third_party_code
  return trackingMarkup(ids, planSiteTracking(custom, ids))
}

export const siteTrackingMarker = `<meta id="${SITE_TRACKING_MARKER}" name="site-tracking" content="server">`

/** Custom HTML always goes through the existing client-side rendering path. */
export const thirdPartyCode = (theme) => {
  const custom = {
    head: siteHtml(theme, 'third_party_code.head'),
    body: siteHtml(theme, 'third_party_code.body')
  }
  const ids = trackingIds(theme.values.site)
  if (!hasTracking(ids)) return custom
  const plan = planSiteTracking(custom, ids)
  const serverRendered = typeof document !== 'undefined' && document.getElementById(SITE_TRACKING_MARKER)
  const dedicated = serverRendered ? null : trackingMarkup(ids, plan)
  return {
    head: (dedicated?.head || '') + plan.head,
    body: (dedicated?.body || '') + plan.body
  }
}
