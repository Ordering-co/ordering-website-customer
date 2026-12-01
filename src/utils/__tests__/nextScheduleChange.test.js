import { describe, expect, it } from 'vitest'
import { nextScheduleChange } from '../businessTime'

const CHICAGO = 'America/Chicago'
const week = (open, close) => Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open, close }] }))
const store = (overrides) => ({
  id: 1,
  timezone: CHICAGO,
  schedule: week({ hour: 9, minute: 0 }, { hour: 21, minute: 0 }),
  today: { enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 21, minute: 0 } }] },
  ...overrides
})
// Monday 10 August 2026 at noon in Chicago (CDT, UTC-5)
const NOON = Date.parse('2026-08-10T12:00:00-05:00')

// implementation notes
describe('nextScheduleChange', () => {
  it('an open store changes when the lapse running now closes, in its own zone', () => {
    expect(nextScheduleChange(store({ open: true }), NOON)).toBe(Date.parse('2026-08-10T21:00:00-05:00'))
  })

  it('a closed store changes at its next opening (tomorrow when today is over)', () => {
    const night = Date.parse('2026-08-10T22:00:00-05:00')
    expect(nextScheduleChange(store({ open: false }), night)).toBe(Date.parse('2026-08-11T09:00:00-05:00'))
  })

  it('a store between two lapses changes at the second one', () => {
    const split = store({ open: false, schedule: Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 9, minute: 0 }, close: { hour: 11, minute: 0 } }, { open: { hour: 17, minute: 0 }, close: { hour: 22, minute: 0 } }] })) })
    expect(nextScheduleChange(split, NOON)).toBe(Date.parse('2026-08-10T17:00:00-05:00'))
  })

  it('cannot tell without a schedule, or open with no lapse running, or without a store', () => {
    expect(nextScheduleChange(store({ open: false, schedule: undefined }), NOON)).toBeNull()
    expect(nextScheduleChange(store({ open: true, today: { enabled: false, lapses: [] } }), NOON)).toBeNull()
    expect(nextScheduleChange(null, NOON)).toBeNull()
  })
})
