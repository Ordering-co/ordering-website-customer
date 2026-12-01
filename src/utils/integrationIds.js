/**
 * Third-party tracking ids (Google Analytics, Facebook Pixel, Segment,
 * OneSignal): sites that never set one up keep the config's filler text
 * ("Add your Google Analytics ID"…) or '0', and mounting the tracker on
 * that produces an avoidable console error on every load. These helpers
 * tell a real id from a blank/placeholder one before it's used.
 */

/** Blank (null/undefined/''/whitespace/'0'/0) or a config's filler text ("Add your…"). */
export const isPlaceholderId = (value) => {
  if (value == null || value === 0) return true
  const text = String(value).trim()
  if (!text || text === '0') return true
  return /^add your/i.test(text)
}

/** The trimmed id if it looks like a GA4 (`G-XXXX`) or UA (`UA-123-1`) id; else null. */
export const validGoogleAnalyticsId = (value) => {
  if (isPlaceholderId(value)) return null
  const text = String(value).trim()
  if (/^G-[A-Za-z0-9]+$/.test(text) || /^UA-\d+-\d+$/.test(text)) return text
  return null
}

/** The trimmed id if it's digits only (a Facebook Pixel id); else null. */
export const validFacebookPixelId = (value) => {
  if (isPlaceholderId(value)) return null
  const text = String(value).trim()
  return /^\d+$/.test(text) ? text : null
}

/** Facebook App ID uses the same `facebook_id` config field and is also digits-only. */
export const validFacebookAppId = validFacebookPixelId

/** The trimmed id if it's a UUID (8-4-4-4-12 hex, a OneSignal app id); else null. */
export const validOneSignalAppId = (value) => {
  if (isPlaceholderId(value)) return null
  const text = String(value).trim()
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text) ? text : null
}

const validSegmentKey = (value) => (isPlaceholderId(value) ? null : String(value).trim())

/**
 * The tracking ids App.js mounts the Analytics/FacebookPixel/Segment
 * trackers with. The project's own id (`track_id_google_analytics`,
 * `facebook_id`, `segment_track_id`) wins on every site type. When the
 * project has no valid one and `singleBusiness` is active (One store, kiosk or
 * `use_marketplace`), the store id of config.json (`store_google_analytics_id`,
 * `store_facebook_pixel_id`, `store_segment_id`) is the fallback. When
 * neither is a real id (blank or a placeholder), null: never mount.
 */
export const integrationIds = ({ configs, settings, singleBusiness } = {}) => {
  const fallback = (key) => (singleBusiness ? settings?.[key] : null)

  return {
    gaId: validGoogleAnalyticsId(configs?.track_id_google_analytics?.value) ?? validGoogleAnalyticsId(fallback('store_google_analytics_id')),
    pixelId: validFacebookPixelId(configs?.facebook_id?.value) ?? validFacebookPixelId(fallback('store_facebook_pixel_id')),
    segmentKey: validSegmentKey(configs?.segment_track_id?.value) ?? validSegmentKey(fallback('store_segment_id'))
  }
}
