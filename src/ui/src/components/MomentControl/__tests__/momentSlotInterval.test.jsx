import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent } from '@testing-library/react'
import { renderWithProviders } from '../../../../../__tests__/helpers/testUtils'
import { withUserTimezone } from '../../../../../__tests__/helpers/userTimezone'
import { MomentControl } from '../index'

// jsdom has no PointerEvent, which Base UI builds to click its hidden input
if (!window.PointerEvent) window.PointerEvent = class PointerEvent extends MouseEvent {}

// the slot interval is the project's setting for the order type
// (`delivery,15|pickup,10|...`), not a number parsed from the whole text.
const state = vi.hoisted(() => ({ type: 1, configs: {} }))

vi.mock('~components/contexts/ConfigContext', () => ({
  useConfig: () => [{ configs: state.configs }]
}))
vi.mock('~components/contexts/OrderContext', () => ({
  useOrder: () => [{ options: { type: state.type, moment: null }, carts: {}, loading: false }, { changeMoment: vi.fn() }]
}))
// ~ui/utils is the real one (getTimes)
vi.unmock('~ui/utils')
vi.mock('~ui/src/components/PreorderDateTimeSteps', () => ({
  PreorderDateTimeSteps: ({ datesList, timeList, handleChangeDate }) => (
    <div>
      {datesList.map(date => (
        <button key={date} data-testid={`date-${date}`} onClick={() => handleChangeDate(date)}>{date}</button>
      ))}
      {timeList.map(slot => (
        <span key={slot.value} data-testid='slot' data-value={slot.value} data-end={slot.endText || ''} />
      ))}
    </div>
  )
}))

const NY = 'America/New_York'
const lapse = (open, close) => ({ open: { hour: open[0], minute: open[1] }, close: { hour: close[0], minute: close[1] } })
const schedule = Array.from({ length: 7 }, () => ({ enabled: true, lapses: [lapse([9, 0], [12, 0])] }))
const business = { id: 1, slug: 'ny', timezone: NY, schedule }
// Tuesday 2026-10-20 08:00 in New York
const NOW = new Date('2026-10-20T12:00:00Z')
const REAL_FORMAT = 'delivery,15|pickup,10|eatin,15|curbside,15|driver_thru,15|seat_delivery,15|catering_delivery,15|catering_pickup,15'

// the slots of Wednesday as [start, end] pairs
const slotsFor = (type, value) => withUserTimezone(NY, () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  window.localStorage.setItem('business_schedule', JSON.stringify(schedule))
  state.type = type
  state.configs = value === undefined ? {} : { preorder_slot_interval: { value } }
  const view = renderWithProviders(<MomentControl business={business} />, { initialEntries: ['/store/ny'] })
  fireEvent.click(view.getByText('Schedule for later'))
  act(() => { fireEvent.click(view.getByTestId('date-2026-10-21')) })
  const slots = view.queryAllByTestId('slot').map(slot => [slot.dataset.value, slot.dataset.end])
  view.unmount()
  return slots
})

afterEach(() => {
  vi.useRealTimers()
  window.localStorage.removeItem('business_schedule')
})

describe('MomentControl slot interval', () => {
  it('uses the value of the current order type in the API format (pickup,10)', () => {
    const slots = slotsFor(2, REAL_FORMAT)
    expect(slots.length).toBeGreaterThan(1)
    expect(slots[0]).toEqual(['09:00', '09:10'])
    expect(slots[1]).toEqual(['09:15', '09:25'])
  })

  it('uses delivery\'s own value for delivery', () => {
    expect(slotsFor(1, 'delivery,20|pickup,10')[1]).toEqual(['09:30', '09:50'])
  })

  it('takes a plain number of an older project for every type', () => {
    expect(slotsFor(2, '20')[1]).toEqual(['09:30', '09:50'])
    expect(slotsFor(1, 20)[1]).toEqual(['09:30', '09:50'])
  })

  it.each([
    ['empty', ''],
    ['missing', undefined],
    ['without the type', 'delivery,15|eatin,15'],
    ['not a number', 'pickup,abc'],
    ['zero', 'pickup,0'],
    ['text', 'soon']
  ])('falls back to 30 minutes when the setting is %s', (_name, value) => {
    const slots = slotsFor(2, value)
    expect(slots[0]).toEqual(['09:00', '09:30'])
    expect(slots[1]).toEqual(['09:30', '10:00'])
  })
})
