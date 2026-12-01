import dayjs from 'dayjs'
import { businessCalendarDate, businessToday, businessWallClock } from '~/utils/businessTime'

// The hours of a store as its home page tells them: in the zone of the STORE, not the visitor's (a schedule is
// the store's wall clock; a visitor far away reads the hours the store keeps), with the stretch that goes past
// midnight as one ("12:00 – 01:45") and the days that share their hours as one row ("every day", "Mon – Fri").
// `schedule` is the API's (index 0-6, Sunday first, each `{ enabled, lapses: [{ open: { hour, minute }, close }] }`).

const DAY_MINUTES = 24 * 60
const LAST_MINUTE = DAY_MINUTES - 1
// the rows start on Monday
const FROM_MONDAY = [1, 2, 3, 4, 5, 6, 0]
const DASH = ' – '

// A time of the API (`{ hour, minute }`) as minutes of the day, or NaN when it is not one (no hour, not a number, past 23:59): such a
// lapse is dropped, never read as 00:00.
const part = (value, fallback) => (value === null || value === undefined || value === '' ? fallback : Number(value))
const minutesOf = (time) => {
  const hour = part(time?.hour, NaN)
  const minute = part(time?.minute, 0)
  return Number.isInteger(hour) && Number.isInteger(minute) && hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? hour * 60 + minute : NaN
}

// a day's lapses as minutes of the day, sorted, the ones that touch ("11:00-22:59" then "23:00-…") as one
const lapsesOf = (day) => {
  if (!day?.enabled || !Array.isArray(day.lapses)) return []
  const sorted = day.lapses
    .filter((lapse) => lapse?.open && lapse?.close)
    .map((lapse) => ({ from: minutesOf(lapse.open), to: minutesOf(lapse.close) }))
    .filter((lapse) => Number.isFinite(lapse.from) && Number.isFinite(lapse.to))
    .sort((a, b) => a.from - b.from)
  const merged = []
  sorted.forEach((lapse) => {
    const last = merged[merged.length - 1]
    if (last && last.to >= last.from && lapse.from <= last.to + 1) last.to = lapse.to < lapse.from ? lapse.to : Math.max(last.to, lapse.to)
    else merged.push({ ...lapse })
  })
  return merged
}

// a lapse that runs to the end of the day and starts after midnight (it can go on the next day)
const reachesMidnight = (lapse) => lapse.from > 0 && lapse.to >= LAST_MINUTE
// `lapse` (of a day) goes on into `next` (the first lapse of the day after) as one stretch; a next day open all day (00:00-23:59) is its own
const continuesInto = (lapse, next) => !!lapse && !!next && reachesMidnight(lapse) && next.from === 0 && next.to > 0 && next.to < LAST_MINUTE

/**
 * The ranges a day opens, as `{ from, to }` minutes of the day (`to` is the next day's when it is less than `from`).
 * A lapse that ends at 23:59 and the next day's that starts at 00:00 are one: 12:00-23:59 then 00:00-01:45 is
 * 12:00 to 01:45, and that 00:00-01:45 is not a range of the next day's own. A store open all day is not joined,
 * and a day open all day after one that ends 23:59 keeps its own 00:00-23:59.
 * @param {Array} schedule the API's schedule
 * @param {number} index the weekday, 0 Sunday to 6 Saturday
 */
export const dayRanges = (schedule, index) => {
  if (!Array.isArray(schedule)) return []
  const lapses = lapsesOf(schedule[index])
  const yesterday = lapsesOf(schedule[(index + 6) % 7])
  const carried = yesterday[yesterday.length - 1]
  const first = lapses[0]
  // the lapse that starts at midnight is the end of yesterday's last one only when that stretch took it (it shows it already)
  const own = continuesInto(carried, first) ? lapses.slice(1) : lapses
  const tomorrow = lapsesOf(schedule[(index + 1) % 7])[0]
  return own.map((lapse) => (continuesInto(lapse, tomorrow) ? { from: lapse.from, to: tomorrow.to } : lapse))
}

/**
 * The project's clock format (`timeFormat` of getDateTimeFormats, dayjs's) for hours: without seconds, which the
 * project's general date format carries ('YYYY-MM-DD HH:mm:ss') and a store's hours never have.
 */
export const hoursClockFormat = (timeFormat = 'HH:mm') => String(timeFormat).replace(/[:.]s{1,2}/g, '')

/** A time of the day (minutes) in the project's clock format (`timeFormat`, dayjs's: 'HH:mm' by default). */
export const clockText = (minutes, timeFormat = 'HH:mm') => dayjs.utc().startOf('day').add(minutes, 'minute').format(hoursClockFormat(timeFormat))

/** The text of a day's hours ("12:00 – 01:45", several ranges joined by a comma), or null when it is closed. */
export const dayHoursText = (schedule, index, timeFormat) => {
  const ranges = dayRanges(schedule, index)
  return ranges.length ? ranges.map(({ from, to }) => `${clockText(from, timeFormat)}${DASH}${clockText(to, timeFormat)}`).join(', ') : null
}

/**
 * The week as rows: the days that share their hours, in a row, are one ("Mon – Fri"; "every day" when it is the
 * whole week). The rows start on Monday and a closed day reads `closed`.
 * @param {Array} schedule the API's schedule
 * @param {object} options
 * @param {string} [options.timeFormat] dayjs format of a time
 * @param {{ full: string[], short: string[] }} options.names day names by index (Sunday first)
 * @param {string} options.closed
 * @param {string} options.everyDay
 * @returns {{ days: string, hours: string, indexes: number[] }[]} none when no day is open (a store with no schedule)
 */
export const hoursRows = (schedule, { timeFormat, names, closed, everyDay }) => {
  if (!FROM_MONDAY.some((index) => dayRanges(schedule, index).length)) return []
  const rows = []
  FROM_MONDAY.forEach((index) => {
    const hours = dayHoursText(schedule, index, timeFormat) ?? closed
    const last = rows[rows.length - 1]
    if (last && last.hours === hours) last.indexes.push(index)
    else rows.push({ hours, indexes: [index] })
  })
  return rows.map(({ hours, indexes }) => ({
    hours,
    indexes,
    days: indexes.length === FROM_MONDAY.length
      ? everyDay
      : indexes.length === 1 ? names.full[indexes[0]] : `${names.short[indexes[0]]}${DASH}${names.short[indexes[indexes.length - 1]]}`
  }))
}

/** The weekday (0 Sunday to 6 Saturday) it is now in the store's own zone. */
export const storeWeekday = (timezone, now) => businessCalendarDate(businessToday(timezone, now), timezone).day()

const MINUTE_MS = 60 * 1000
const WINDOW_DAYS = 8

// The ranges of yesterday through the coming week as instants of the store's zone, sorted: `{ from, to, day }` (`from`
// and `to` dayjs; `day` the offset from today). A close at 23:59 is the end of that minute, so it chains with the next day.
const instantRanges = (schedule, timezone, now) => {
  const today = businessToday(timezone, now)
  const ranges = []
  for (let offset = -1; offset < WINDOW_DAYS; offset++) {
    const date = dayjs.utc(today).add(offset, 'day').format('YYYY-MM-DD')
    const index = businessCalendarDate(date, timezone).day()
    dayRanges(schedule, index).forEach((range) => {
      const clock = (minutes) => ({ hour: Math.floor(minutes / 60), minute: minutes % 60 })
      const endDate = range.to <= range.from ? dayjs.utc(date).add(1, 'day').format('YYYY-MM-DD') : date
      ranges.push({ from: businessWallClock(date, clock(range.from), timezone), to: businessWallClock(endDate, clock(range.to), timezone), day: offset, endOfMinute: range.to === LAST_MINUTE })
    })
  }
  return ranges.sort((a, b) => a.from.valueOf() - b.from.valueOf())
}

const endMs = (range) => range.to.valueOf() + (range.endOfMinute ? MINUTE_MS : 0)

// the next range that starts after now, today or later
const nextRange = (ranges, nowMs) => ranges.find((range) => range.from.valueOf() > nowMs && range.day >= 0)

// open now or not, from the store's schedule in its own zone: `{ open: true, closes: dayjs | null }` (null: it does not
// close in the coming week) or `{ open: false, opens: { instant, dayOffset } | null }`; null for no schedule and no pause.
// The API's `open: false` is also what it says of a store closed by its schedule: then it opens at the schedule's next
// range. Against an open schedule it is a paused store, which never says when it opens.
const scheduleStatus = (store, now) => {
  const { schedule, timezone } = store || {}
  const paused = store?.open === false
  if (!Array.isArray(schedule) || !schedule.length) return paused ? { open: false, opens: null } : null
  const nowMs = now === undefined ? Date.now() : dayjs(now).valueOf()
  const ranges = instantRanges(schedule, timezone, nowMs)
  const current = ranges.find((range) => nowMs >= range.from.valueOf() && nowMs < endMs(range))
  if (!current || paused) {
    const next = current ? null : nextRange(ranges, nowMs)
    return { open: false, opens: next ? { instant: next.from, dayOffset: next.day } : null }
  }
  let closes = endMs(current)
  let last = current
  for (let more = ranges.find((range) => range !== last && range.from.valueOf() <= closes && endMs(range) > closes); more; more = ranges.find((range) => range !== last && range.from.valueOf() <= closes && endMs(range) > closes)) {
    closes = endMs(more)
    last = more
  }
  // it is still open at the end of what was read: it does not close in the coming week
  return { open: true, closes: last === ranges[ranges.length - 1] ? null : last.to }
}

/**
 * Today's hours text and the status of the store, both in the store's zone: `{ index, text, status }`. `status` is
 * `{ open: true, text: 'Open now', detail: 'until 01:45' }` or `{ open: false, text: 'Closed', detail: 'opens 12:00' }`
 * (a day shown when it is not today), or null when the store has no schedule and is not paused.
 * @param {object} store `{ schedule, timezone, open }` as the API gives it
 * @param {{ now?: number|Date, timeFormat?: string, t: Function }} options
 */
export const storeHoursToday = (store, { now, timeFormat = 'HH:mm', t }) => {
  const index = storeWeekday(store?.timezone, now)
  const text = dayHoursText(store?.schedule, index, timeFormat)
  const status = scheduleStatus(store, now)
  if (!status) return { index, text, status: null }
  if (status.open) {
    return { index, text, status: { open: true, text: t('OPEN_NOW', 'Open now'), detail: status.closes ? t('LANDING_UNTIL_TIME', 'until _time_').replace('_time_', status.closes.format(hoursClockFormat(timeFormat))) : '' } }
  }
  const closed = t('CLOSED', 'Closed')
  if (!status.opens) return { index, text, status: { open: false, text: closed, detail: '' } }
  const { instant, dayOffset } = status.opens
  const day = instant.day()
  const detail = dayOffset === 0
    ? t('LANDING_OPENS_TIME', 'opens _time_')
    : t('LANDING_OPENS_DAY_TIME', 'opens _day_ _time_').replace('_day_', t(`DAYSHORT${day || 7}`, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][day]))
  return { index, text, status: { open: false, text: closed, detail: detail.replace('_time_', instant.format(hoursClockFormat(timeFormat))), opensAt: instant.format(hoursClockFormat(timeFormat)) } }
}
