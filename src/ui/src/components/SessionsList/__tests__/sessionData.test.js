import { describe, expect, it } from 'vitest'
import { buildSessions, deviceName, deviceOf, groupOf, parseSessionDate, relativeText, startedText } from '../sessionData'

const t = (_key, fallback) => fallback
// 25 Nov 2026, 15:00 in the machine's own zone: days are counted in it, as the page does
const NOW = new Date(2026, 10, 25, 15, 0, 0)
const localUtc = (date) => date.toISOString().slice(0, 19).replace('T', ' ')
const hoursFromNow = (hours) => new Date(NOW.getTime() + hours * 3600 * 1000)

describe('deviceOf', () => {
  it('reads the object api-core saves, or its JSON text', () => {
    const device = { type: 'mobile', os: 'iOS', browser: 'Safari' }
    expect(deviceOf({ device })).toEqual(device)
    expect(deviceOf({ device: JSON.stringify(device) })).toEqual(device)
  })

  it('is tolerant with the names of the fields', () => {
    expect(deviceOf({ device: { device_type: 'Desktop', system: 'Windows', app: 'Ordering' } })).toEqual({ type: 'desktop', os: 'Windows', browser: 'Ordering' })
  })

  it.each([undefined, null, '', 'not json', '[]', 7, {}, { type: '', os: ' ' }])('says nothing for %j (no device, no error)', (device) => {
    expect(deviceOf({ device })).toBeNull()
  })

  it('a kind it does not know is "other"', () => {
    expect(deviceOf({ device: { type: 'watch', os: 'watchOS' } }).type).toBe('other')
  })
})

describe('deviceName', () => {
  it.each([
    [{ type: 'mobile', os: 'iOS', browser: 'Safari' }, 'iPhone · Safari'],
    [{ type: 'tablet', os: 'iOS', browser: 'Safari' }, 'iPad · Safari'],
    [{ type: 'desktop', os: 'macOS', browser: 'Chrome' }, 'Mac · Chrome'],
    [{ type: 'desktop', os: 'Mac', browser: 'Safari' }, 'Mac · Safari'],
    [{ type: 'desktop', os: 'Windows', browser: 'Edge' }, 'Windows · Edge'],
    [{ type: 'mobile', os: 'Android', browser: null }, 'Android'],
    [{ type: 'mobile', os: null, browser: 'Chrome' }, 'Phone · Chrome'],
    [{ type: 'tablet', os: null, browser: null }, 'Tablet'],
    [{ type: 'desktop', os: null, browser: 'Firefox' }, 'Computer · Firefox'],
    [{ type: 'other', os: null, browser: 'curl' }, 'Device · curl']
  ])('%j is %s', (device, name) => {
    expect(deviceName(device, t)).toBe(name)
  })
})

describe('dates', () => {
  it('the API\'s dates are UTC; a date with its own zone is read as it says', () => {
    expect(parseSessionDate('2026-08-01 07:00:00').toISOString()).toBe('2026-08-01T07:00:00.000Z')
    expect(parseSessionDate('2026-08-01T07:00:00+02:00').toISOString()).toBe('2026-08-01T05:00:00.000Z')
    expect(parseSessionDate('2026-08-01 07:00').toISOString()).toBe('2026-08-01T07:00:00.000Z')
    expect(parseSessionDate('')).toBeNull()
    expect(parseSessionDate('nonsense')).toBeNull()
    expect(parseSessionDate(null)).toBeNull()
  })

  it('says when it expires in the words of the language: minutes, hours, days', () => {
    expect(relativeText(hoursFromNow(27 * 24), NOW, 'en')).toBe('in 27 days')
    expect(relativeText(hoursFromNow(5), NOW, 'en')).toBe('in 5 hours')
    expect(relativeText(hoursFromNow(0.2), NOW, 'en')).toBe('in 12 minutes')
    expect(relativeText(hoursFromNow(27 * 24), NOW, 'es')).toBe('dentro de 27 días')
    expect(relativeText(hoursFromNow(5), NOW, 'es')).toBe('dentro de 5 horas')
  })

  it('a language the browser does not know falls to English instead of failing', () => {
    expect(relativeText(hoursFromNow(48), NOW, 'xx-not-a-locale')).toBe('in 2 days')
    expect(relativeText(hoursFromNow(48), NOW, undefined)).toBe('in 2 days')
  })

  it('says when it started: today and yesterday with the time, then days, then the date', () => {
    expect(startedText(new Date(2026, 10, 25, 8, 12), NOW, 'en')).toMatch(/^today, 8:12\sAM$/)
    expect(startedText(new Date(2026, 10, 24, 19, 30), NOW, 'en')).toMatch(/^yesterday, 7:30\sPM$/)
    expect(startedText(new Date(2026, 10, 22, 10, 5), NOW, 'en')).toMatch(/^3 days ago, /)
    expect(startedText(new Date(2026, 10, 10, 10, 5), NOW, 'en')).toBe('Nov 10')
    expect(startedText(new Date(2026, 10, 25, 8, 12), NOW, 'es')).toMatch(/^hoy, /)
    // the separator is the language's own (a key), and the time does not break inside
    const arabic = (key, fallback) => (key === 'SESSION_WHEN_AT' ? '_DAY_؛ _TIME_' : fallback)
    expect(startedText(new Date(2026, 10, 25, 8, 12), NOW, 'en', arabic)).toMatch(/^today؛ 8:12\sAM$/)
    expect(startedText(new Date(2026, 10, 22, 11, 0), NOW, 'en')).not.toMatch(/11:00 AM/)
    expect(startedText(new Date(2026, 10, 22, 11, 0), NOW, 'en')).toMatch(/11:00\u00A0AM$/)
  })

  it('groups by when it started: today, this week, this month, earlier', () => {
    expect(groupOf(new Date(2026, 10, 25, 1, 0), NOW)).toBe('today')
    expect(groupOf(new Date(2026, 10, 24, 23, 0), NOW)).toBe('week')
    expect(groupOf(new Date(2026, 10, 18, 9, 0), NOW)).toBe('week')
    expect(groupOf(new Date(2026, 10, 17, 9, 0), NOW)).toBe('month')
    expect(groupOf(new Date(2026, 9, 26, 9, 0), NOW)).toBe('month')
    expect(groupOf(new Date(2026, 9, 1, 9, 0), NOW)).toBe('earlier')
    expect(groupOf(null, NOW)).toBe('earlier')
  })
})

describe('buildSessions', () => {
  const sessions = [
    { id: 1, created_at: localUtc(new Date(2026, 10, 20, 9, 0)), valid_thru: localUtc(hoursFromNow(24 * 20)) },
    { id: 2, created_at: localUtc(new Date(2026, 10, 25, 12, 0)), valid_thru: localUtc(hoursFromNow(24 * 27)), current: true, device: { type: 'desktop', os: 'macOS', browser: 'Chrome' } },
    { id: 3, created_at: localUtc(new Date(2026, 10, 24, 9, 0)), valid_thru: localUtc(hoursFromNow(24 * 26)), device: '{"type":"mobile","os":"iOS","browser":"Safari"}' }
  ]

  it('puts this device first, then the newest, and names each', () => {
    const views = buildSessions(sessions, { t, locale: 'en', now: NOW })
    expect(views.map((view) => view.id)).toEqual([2, 3, 1])
    expect(views.map((view) => view.label)).toEqual(['Mac · Chrome', 'iPhone · Safari', 'Session from Nov 20'])
    expect(views[0]).toMatchObject({ current: true, expires: 'Expires in 27 days', group: 'today' })
    expect(views[0].started).toMatch(/^Signed in today, /)
  })

  it('without a device it says only the day (and no "signed in" line): the dates the API gives today', () => {
    const [, , bare] = buildSessions(sessions, { t, locale: 'en', now: NOW })
    expect(bare).toMatchObject({ name: null, device: null, started: null, dateText: 'Nov 20', expires: 'Expires in 20 days', group: 'week' })
  })

  it('skips what is not a session (null, undefined) instead of failing', () => {
    expect(buildSessions([null, sessions[1], undefined], { t, locale: 'en', now: NOW }).map((view) => view.id)).toEqual([2])
  })

  it('a session with no dates still draws, with no error', () => {
    const [view] = buildSessions([{ id: 9 }], { t, locale: 'en', now: NOW })
    expect(view).toMatchObject({ label: 'Session', started: null, expires: null, group: 'earlier' })
    expect(buildSessions(undefined, { t, locale: 'en', now: NOW })).toEqual([])
  })
})
