import { describe, expect, it } from 'vitest'
import { clockText, dayHoursText, dayRanges, hoursClockFormat, hoursRows, storeHoursToday, storeWeekday } from '../storeHours'

const names = {
  full: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  short: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
}
const rowsOf = (schedule, timeFormat) => hoursRows(schedule, { timeFormat, names, closed: 'Closed', everyDay: 'every day' })
const t = (key, fallback) => fallback

const lapse = (from, to) => ({ open: { hour: from[0], minute: from[1] }, close: { hour: to[0], minute: to[1] } })
const day = (...lapses) => ({ enabled: true, lapses })
const off = { enabled: false, lapses: [] }
const week = (...days) => days

// The week of Demo Kitchen (Manchester kitchen, data.js of the approved proposal, read from the public API): every day
// 00:00-01:45 and 12:00-23:59, the kitchen's time zone `America/New_York` as the API gives it.
const OVERNIGHT_SCHEDULE = Array.from({ length: 7 }, () => day(lapse([0, 0], [1, 45]), lapse([12, 0], [23, 59])))
const OVERNIGHT_STORE = { schedule: OVERNIGHT_SCHEDULE, timezone: 'America/New_York', open: true }

describe('hoursRows: the store\'s hours in its own clock', () => {
  it('Demo Kitchen: the stretch past midnight is one, and the whole week is one row: 12:00 – 01:45, every day', () => {
    expect(rowsOf(OVERNIGHT_SCHEDULE)).toEqual([{ days: 'every day', hours: '12:00 – 01:45', indexes: [1, 2, 3, 4, 5, 6, 0] }])
  })

  it('the same week in the project\'s 12-hour format', () => {
    expect(rowsOf(OVERNIGHT_SCHEDULE, 'hh:mm A')[0].hours).toBe('12:00 PM – 01:45 AM')
  })

  it('the raw lapses of the API that touch by a minute (11:00-22:59, 23:00-00:45) are one stretch', () => {
    const raw = Array.from({ length: 7 }, () => day(lapse([11, 0], [22, 59]), lapse([23, 0], [0, 45])))
    expect(rowsOf(raw)).toEqual([{ days: 'every day', hours: '11:00 – 00:45', indexes: [1, 2, 3, 4, 5, 6, 0] }])
  })

  it('groups consecutive days with the same hours, starting on Monday: Mon – Fri', () => {
    const weekday = day(lapse([7, 0], [21, 0]))
    expect(rowsOf(week(day(lapse([8, 0], [19, 0])), weekday, weekday, weekday, weekday, weekday, day(lapse([8, 0], [21, 0]))))).toEqual([
      { days: 'Mon – Fri', hours: '07:00 – 21:00', indexes: [1, 2, 3, 4, 5] },
      { days: 'Saturday', hours: '08:00 – 21:00', indexes: [6] },
      { days: 'Sunday', hours: '08:00 – 19:00', indexes: [0] }
    ])
  })

  it('a closed day reads Closed, several lapses are joined with a comma, and equal hours apart stay apart', () => {
    const split = day(lapse([9, 0], [14, 0]), lapse([17, 0], [22, 0]))
    expect(rowsOf(week(off, split, off, split, split, split, off))).toEqual([
      { days: 'Monday', hours: '09:00 – 14:00, 17:00 – 22:00', indexes: [1] },
      { days: 'Tuesday', hours: 'Closed', indexes: [2] },
      { days: 'Wed – Fri', hours: '09:00 – 14:00, 17:00 – 22:00', indexes: [3, 4, 5] },
      { days: 'Sat – Sun', hours: 'Closed', indexes: [6, 0] }
    ])
  })

  it('a day that crosses midnight into a day that is closed keeps its own close; the closed one starts with nothing', () => {
    const late = day(lapse([18, 0], [23, 59]))
    const rows = rowsOf(week(off, late, off, off, off, off, off))
    expect(rows[0]).toEqual({ days: 'Monday', hours: '18:00 – 23:59', indexes: [1] })
  })

  it('a lapse that is written past midnight (18:00-02:00) stays as written', () => {
    expect(dayHoursText(week(off, day(lapse([18, 0], [2, 0])), off, off, off, off, off), 1)).toBe('18:00 – 02:00')
  })

  it('a store open all day is 00:00 – 23:59 every day, not joined into nothing', () => {
    const all = Array.from({ length: 7 }, () => day(lapse([0, 0], [23, 59])))
    expect(rowsOf(all)).toEqual([{ days: 'every day', hours: '00:00 – 23:59', indexes: [1, 2, 3, 4, 5, 6, 0] }])
  })

  it('no day open (or no schedule): no rows', () => {
    expect(rowsOf(Array.from({ length: 7 }, () => off))).toEqual([])
    expect(rowsOf(undefined)).toEqual([])
    expect(rowsOf([])).toEqual([])
  })

  it('does not depend on the visitor\'s zone: the hours are the schedule\'s clock', () => {
    const before = process.env.TZ
    try {
      process.env.TZ = 'Pacific/Auckland'
      expect(rowsOf(OVERNIGHT_SCHEDULE)[0].hours).toBe('12:00 – 01:45')
    } finally {
      if (before === undefined) delete process.env.TZ
      else process.env.TZ = before
    }
  })
})

describe('dayRanges and clockText', () => {
  it('Monday of Demo Kitchen is one range of 12:00 to 01:45 (minutes of the day, to is the next day\'s)', () => {
    expect(dayRanges(OVERNIGHT_SCHEDULE, 1)).toEqual([{ from: 720, to: 105 }])
  })

  it('a Saturday open all day after a Friday that ends 23:59 keeps its own 00:00-23:59 (and Friday its 11:00-23:59)', () => {
    const schedule = week(off, off, off, off, off, day(lapse([11, 0], [23, 59])), day(lapse([0, 0], [23, 59])))
    expect(dayRanges(schedule, 5)).toEqual([{ from: 660, to: 1439 }])
    expect(dayRanges(schedule, 6)).toEqual([{ from: 0, to: 1439 }])
    expect(rowsOf(schedule).map(({ days, hours }) => [days, hours])).toContainEqual(['Saturday', '00:00 – 23:59'])
    // a Saturday that starts at 00:00 but ends before the day does is still the end of Friday's stretch
    const night = week(off, off, off, off, off, day(lapse([18, 0], [23, 59])), day(lapse([0, 0], [2, 0])))
    expect(dayRanges(night, 5)).toEqual([{ from: 1080, to: 120 }])
    expect(dayRanges(night, 6)).toEqual([])
  })

  it('clockText follows the project\'s time format', () => {
    expect(clockText(0)).toBe('00:00')
    expect(clockText(105, 'hh:mm A')).toBe('01:45 AM')
    expect(clockText(1439)).toBe('23:59')
  })

  it('hours have no seconds, whatever the project\'s general date format says', () => {
    expect(hoursClockFormat('HH:mm:ss')).toBe('HH:mm')
    expect(hoursClockFormat('hh:mm:ss A')).toBe('hh:mm A')
    expect(hoursClockFormat('HH:mm')).toBe('HH:mm')
    expect(clockText(105, 'HH:mm:ss')).toBe('01:45')
    expect(rowsOf(OVERNIGHT_SCHEDULE, 'HH:mm:ss')[0].hours).toBe('12:00 \u2013 01:45')
  })
})

describe('storeHoursToday: today and the status in the store\'s zone', () => {
  // 2026-11-23 is a Monday; New York is UTC-5 then
  it('is Monday in New York while it is already Tuesday in UTC', () => {
    expect(storeWeekday('America/New_York', new Date('2026-11-24T03:00:00Z'))).toBe(1)
    expect(storeWeekday('Asia/Tokyo', new Date('2026-11-24T03:00:00Z'))).toBe(2)
  })

  it('open: today\'s hours and when it closes', () => {
    const now = new Date('2026-11-23T20:00:00Z') // 15:00 in New York
    expect(storeHoursToday(OVERNIGHT_STORE, { now, t })).toEqual({
      index: 1,
      text: '12:00 – 01:45',
      status: { open: true, text: 'Open now', detail: 'until 01:45' }
    })
  })

  it('open after midnight with yesterday\'s stretch: the close is 01:45', () => {
    const now = new Date('2026-11-24T05:30:00Z') // 00:30 Tuesday in New York
    expect(storeHoursToday(OVERNIGHT_STORE, { now, t }).status).toEqual({ open: true, text: 'Open now', detail: 'until 01:45' })
  })

  it('closed: when it opens today', () => {
    const now = new Date('2026-11-23T12:00:00Z') // 07:00 in New York
    expect(storeHoursToday(OVERNIGHT_STORE, { now, t }).status).toEqual({ open: false, text: 'Closed', detail: 'opens 12:00', opensAt: '12:00' })
  })

  it('closed by its schedule, with the API\'s open: false too (what it says of any closed store, paused or not; the two cannot be told apart): when the schedule opens', () => {
    const now = new Date('2026-11-25T13:17:00Z') // 08:17 in New York
    expect(storeHoursToday({ ...OVERNIGHT_STORE, open: false }, { now, t }).status).toEqual({ open: false, text: 'Closed', detail: 'opens 12:00', opensAt: '12:00' })
  })

  it('a paused store is closed with nothing to say about opening', () => {
    const now = new Date('2026-11-23T20:00:00Z')
    expect(storeHoursToday({ ...OVERNIGHT_STORE, open: false }, { now, t }).status).toEqual({ open: false, text: 'Closed', detail: '' })
  })

  it('a store without a schedule has no status and no hours for today', () => {
    expect(storeHoursToday({ timezone: 'America/New_York', open: true }, { now: new Date('2026-11-23T20:00:00Z'), t })).toEqual({ index: 1, text: null, status: null })
  })
})
