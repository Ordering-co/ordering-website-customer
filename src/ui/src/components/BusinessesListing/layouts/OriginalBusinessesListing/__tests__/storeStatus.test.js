import { describe, expect, it } from 'vitest'
import { closedStatusText, closingSoonMinutes, closingSoonText } from '../storeStatus'

const t = (key, fallback) => fallback || key
const SCHEDULE = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [{ open: { hour: 11, minute: 30 }, close: { hour: 22, minute: 0 } }] }))

describe('what a closed store says', () => {
  it('a disabled store cannot be entered: it says so and never asks for its next opening', () => {
    expect(closedStatusText({ enabled: false, schedule: SCHEDULE, timezone: 'America/New_York' }, t, { enabled: false })).toBe('Closed (Disabled)')
  })

  it('a store with no schedule is just closed', () => {
    expect(closedStatusText({}, t, { enabled: true })).toBe('Closed')
  })

  it('the next opening carries the store\'s zone when it is not the visitor\'s clock', () => {
    // a zone that is never the visitor\'s (Kiritimati, UTC+14): the abbreviation is told
    const text = closedStatusText({ schedule: SCHEDULE, timezone: 'Pacific/Kiritimati' }, t, { enabled: true, is12Hours: false })
    expect(text).toMatch(/^Opens (tomorrow )?11:30( \S+)?$/)
  })
})

describe('closing soon', () => {
  it('only an open store with minutes left, and not for a scheduled order', () => {
    expect(closingSoonMinutes({ open: true, moment: null, minutes: 12.2 })).toBe(13)
    expect(closingSoonMinutes({ open: true, moment: undefined, minutes: 1 })).toBe(1)
    expect(closingSoonMinutes({ open: false, moment: null, minutes: 12 })).toBeNull()
    expect(closingSoonMinutes({ open: true, moment: '2026-11-25 18:00:00', minutes: 12 })).toBeNull()
    expect(closingSoonMinutes({ open: true, moment: null, minutes: 0 })).toBeNull()
    expect(closingSoonMinutes({ open: true, moment: null, minutes: null })).toBeNull()
  })

  it('is the legacy card\'s words', () => {
    expect(closingSoonText(t, 13)).toBe('13 minutes to close')
  })
})
