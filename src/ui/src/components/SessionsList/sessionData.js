// What a session says about itself, in words. A session comes from the API as { id, current, created_at, valid_thru,
// device }: the dates are UTC ("2026-08-01 07:00:00") and `device` is what api-core saved from the User-Agent
// ({ type: mobile | tablet | desktop | other, os, browser }), absent until api-core stores it.

const pick = (object, keys) => keys.map((key) => object?.[key]).find((value) => typeof value === 'string' && value.trim())

const KINDS = ['mobile', 'tablet', 'desktop']

/** The device of a session as an object (the API sends an object, or its JSON text), or null when it says nothing. */
export const deviceOf = (session) => {
  let device = session?.device
  if (typeof device === 'string') {
    try {
      device = JSON.parse(device)
    } catch (error) {
      return null
    }
  }
  if (!device || typeof device !== 'object') return null
  const type = (pick(device, ['type', 'device_type', 'kind']) || '').toLowerCase()
  const os = pick(device, ['os', 'system', 'os_name', 'platform'])?.trim() || null
  const browser = pick(device, ['browser', 'app', 'client', 'browser_name'])?.trim() || null
  if (!type && !os && !browser) return null
  return { type: KINDS.includes(type) ? type : 'other', os, browser }
}

/** The name of a device a person recognizes: "iPhone · Safari", "Mac · Chrome", "Windows · Edge". */
export const deviceName = (device, t) => {
  const os = (device.os || '').toLowerCase()
  let name
  if (/^(ios|iphone os)$/.test(os)) name = device.type === 'tablet' ? 'iPad' : 'iPhone'
  else if (/^(mac|macos|mac os x?|os x)$/.test(os)) name = 'Mac'
  else if (device.os) name = device.os
  else if (device.type === 'mobile') name = t('SESSION_DEVICE_PHONE', 'Phone')
  else if (device.type === 'tablet') name = t('SESSION_DEVICE_TABLET', 'Tablet')
  else if (device.type === 'desktop') name = t('SESSION_DEVICE_COMPUTER', 'Computer')
  else name = t('SESSION_DEVICE_OTHER', 'Device')
  return [name, device.browser].filter(Boolean).join(' · ')
}

/** The icon of the registry for a kind of device. */
export const deviceIcon = (device) => ({ mobile: 'cellphone', tablet: 'tablet', desktop: 'monitor' }[device?.type] || 'globe')

// The API's dates have no zone and are UTC; a text with its own zone is read as it says
const PLAIN_DATE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/
export const parseSessionDate = (value) => {
  if (!value) return null
  const text = String(value).trim()
  const date = new Date(PLAIN_DATE.test(text) ? `${text.replace(' ', 'T')}${text.length === 16 ? ':00' : ''}Z` : text)
  return Number.isNaN(date.getTime()) ? null : date
}

const safeLocale = (locale) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(locale).length ? locale : 'en'
  } catch (error) {
    return 'en'
  }
}

const DAY = 24 * 60 * 60 * 1000
const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** How many calendar days `date` is from `now` (0 today, -1 yesterday, 1 tomorrow). */
export const dayDistance = (date, now) => Math.round((startOfDay(date) - startOfDay(now)) / DAY)

/**
 * The words of a moment: "in 27 days", "in 5 hours", "in 12 minutes" (or "ago") from the language's own relative format.
 */
export const relativeText = (date, now, locale) => {
  const formatter = new Intl.RelativeTimeFormat(safeLocale(locale), { numeric: 'auto' })
  const seconds = (date.getTime() - now.getTime()) / 1000
  const span = Math.abs(seconds)
  if (span < 3600) return formatter.format(Math.round(seconds / 60), 'minute')
  if (span < DAY / 1000) return formatter.format(Math.round(seconds / 3600), 'hour')
  return formatter.format(Math.round(seconds / (DAY / 1000)), 'day')
}

/**
 * "today, 08:12", "yesterday, 19:30", "3 days ago, 10:05", then the date ("21 Nov") for what is older than a week. The
 * separator between the day and the time is the language's own (`SESSION_WHEN_AT`); the time never breaks inside.
 */
export const startedText = (date, now, locale, t = (_key, fallback) => fallback) => {
  const lang = safeLocale(locale)
  const days = dayDistance(date, now)
  const time = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(date)
  if (days < -7 || days > 0) return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' }).format(date)
  const day = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(days, 'day')
  return fill(t('SESSION_WHEN_AT', '_DAY_, _TIME_'), { DAY: day, TIME: time.replace(/\s/g, '\u00A0') })
}

/** "21 Nov": the day of a session, short, in the language. */
export const shortDate = (date, locale) => new Intl.DateTimeFormat(safeLocale(locale), { day: 'numeric', month: 'short' }).format(date)

/** When a session started, for the groups of the list: `today`, `week`, `month` or `earlier`. */
export const groupOf = (date, now) => {
  if (!date) return 'earlier'
  const days = -dayDistance(date, now)
  if (days <= 0) return 'today'
  if (days <= 7) return 'week'
  if (days <= 30) return 'month'
  return 'earlier'
}

const fill = (text, values) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, () => value), text)

/**
 * The sessions as the page draws them: this device first, then the newest. Each one is
 * `{ id, raw, current, device, name (null without a device), label (its name, or "Session from 21 Nov"), dateText,
 * started, expires, group }`; `started` is null without a device (the label already says the day).
 */
export const buildSessions = (sessions, { t, locale, now = new Date() }) => (
  (Array.isArray(sessions) ? sessions : [])
    .filter(Boolean)
    .map((session) => {
      const device = deviceOf(session)
      const created = parseSessionDate(session.created_at)
      const validThru = parseSessionDate(session.valid_thru)
      const name = device ? deviceName(device, t) : null
      const dateText = created ? shortDate(created, locale) : ''
      const label = name || (dateText ? fill(t('SESSION_FROM_DATE', 'Session from _DATE_'), { DATE: dateText }) : t('SESSION', 'Session'))
      return {
        id: session.id,
        raw: session,
        current: !!session.current,
        device,
        name,
        label,
        dateText,
        created,
        started: device && created ? fill(t('SESSION_STARTED', 'Signed in _WHEN_'), { WHEN: startedText(created, now, locale, t) }) : null,
        expires: validThru ? fill(t('SESSION_EXPIRES', 'Expires _WHEN_'), { WHEN: relativeText(validThru, now, locale) }) : null,
        group: groupOf(created, now)
      }
    })
    .sort((a, b) => (Number(b.current) - Number(a.current)) || ((b.created?.getTime() || 0) - (a.created?.getTime() || 0)))
)

/** The text of an API error (a text, or a list of them, or { message }). */
export const failureText = (error) => {
  const first = Array.isArray(error) ? error[0] : error
  const text = typeof first === 'string' ? first : first?.message
  return typeof text === 'string' ? text : ''
}
