import moment from 'moment'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildOrderView, minutesText, orderEstimate, shortTimeFormat, stepOfStatus, terminalKind } from '../orderView'

const t = (_key, fallback) => fallback

// the page says local times: the zone is fixed so "today" does not depend on the host's
const zone = { previous: undefined }
beforeAll(() => { zone.previous = process.env.TZ; process.env.TZ = 'Europe/London' })
afterAll(() => { if (zone.previous === undefined) delete process.env.TZ; else process.env.TZ = zone.previous })
const NOW = moment.utc('2026-11-23 12:50:00', 'YYYY-MM-DD HH:mm:ss')
const info = { name: 'Ana Pérez', storeName: 'Demo Kitchen' }

const order = (patch = {}) => ({
  id: 41207,
  status: 7,
  delivery_type: 2,
  created_at: '2026-11-23 12:41:00',
  delivery_datetime_utc: '2026-11-23 13:00:00',
  reporting_data: { at: { 'status:0': '2026-11-23 12:41:00', 'status:7': '2026-11-23 12:44:00' } },
  ...patch
})

const view = (patch, extra = {}) => buildOrderView({ order: order(patch), info, t, now: NOW, timeFormat: 'HH:mm:ss', ...extra })

describe('stepOfStatus', () => {
  it('puts a delivery\'s statuses in four steps', () => {
    expect([0, 13, 7, 4, 22, 9, 19, 23, 26, 11, 1].map((s) => stepOfStatus('delivery', s))).toEqual([0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3])
  })

  it('puts a pickup\'s statuses in four steps', () => {
    expect([0, 13, 7, 14, 4, 21, 15, 1].map((s) => stepOfStatus('pickup', s))).toEqual([0, 0, 1, 1, 2, 2, 3, 3])
  })

  it('a status it does not know is the first step', () => {
    expect(stepOfStatus('pickup', 999)).toBe(0)
    expect(stepOfStatus('delivery', undefined)).toBe(0)
  })
})

describe('terminalKind', () => {
  it('tells a cancelation from an order that was not completed', () => {
    expect(terminalKind(16)).toBe('canceled')
    expect([2, 5, 6, 10, 12, 17].map(terminalKind)).toEqual(Array(6).fill('not_completed'))
    expect([0, 7, 11].map(terminalKind)).toEqual([null, null, null])
  })
})

describe('shortTimeFormat', () => {
  it('drops the seconds of the site\'s format', () => {
    expect(shortTimeFormat('HH:mm:ss')).toBe('HH:mm')
    expect(shortTimeFormat('hh:mm:ss A')).toBe('hh:mm A')
    expect(shortTimeFormat('HH:mm')).toBe('HH:mm')
    expect(shortTimeFormat(undefined)).toBe('HH:mm')
  })
})

describe('buildOrderView, a pickup', () => {
  it('received: the first step now, nothing promised but the estimate', () => {
    const v = view({ status: 0, reporting_data: { at: { 'status:0': '2026-11-23 12:41:00' } } })
    expect(v.mode).toBe('pickup')
    expect(v.step).toBe(0)
    expect(v.title).toBe('Order received')
    expect(v.steps.map((s) => s.state)).toEqual(['now', 'todo', 'todo', 'todo'])
    expect(v.steps.map((s) => s.label)).toEqual(['Received', 'Preparing', 'Ready for pickup', 'Picked up'])
    expect(v.estimate).not.toBeNull()
  })

  it('preparing: the first step is done with its time, the kitchen\'s start is said', () => {
    const v = view({ status: 7 })
    expect(v.step).toBe(1)
    expect(v.title).toBe('Your order is being prepared')
    expect(v.subtitle).toMatch(/The kitchen started at \d{2}:\d{2}\./)
    expect(v.steps.map((s) => s.state)).toEqual(['done', 'now', 'todo', 'todo'])
    expect(v.steps[0].time).toMatch(/^\d{2}:\d{2}$/)
    expect(v.steps[2].time).toBe('')
    expect(v.next).toBe('Next: we let you know when it is ready.')
  })

  it('ready: it waits at the store and the customer\'s name is what to say, with no estimate to come', () => {
    const v = view({ status: 4 })
    expect(v.step).toBe(2)
    expect(v.title).toBe('Ready for pickup!')
    expect(v.subtitle).toBe('It is waiting for you at Demo Kitchen.')
    expect(v.next).toBe('Next: give your name at the counter: Ana Pérez.')
    expect(v.estimate).toBeNull()
  })

  it('ready without a name says the order number', () => {
    const v = buildOrderView({ order: order({ status: 4 }), info: { storeName: '' }, t, now: NOW, timeFormat: 'HH:mm' })
    expect(v.subtitle).toBe('It is waiting for you at the store.')
    expect(v.next).toBe('Next: give your order number at the counter: #41207.')
  })

  it('picked up: every step is done and the time it happened is said', () => {
    const v = view({ status: 15, reporting_data: { at: { 'status:0': '2026-11-23 12:41:00', 'status:7': '2026-11-23 12:44:00', 'status:4': '2026-11-23 12:58:00', 'status:15': '2026-11-23 13:04:00' } } })
    expect(v.done).toBe(true)
    expect(v.title).toBe('Picked up. Enjoy!')
    expect(v.steps.every((s) => s.state === 'done')).toBe(true)
    expect(v.steps.map((s) => s.time).every((time) => /^\d{2}:\d{2}$/.test(time))).toBe(true)
    expect(v.subtitle).toMatch(/^Picked up at \d{2}:\d{2}\.$/)
    expect(v.estimate).toBeNull()
  })
})

describe('buildOrderView, a delivery', () => {
  const at = { 'status:0': '2026-11-23 12:41:00', 'status:7': '2026-11-23 12:44:00', 'status:9': '2026-11-23 13:06:00' }

  it('names its own steps', () => {
    const v = view({ delivery_type: 1, status: 7 })
    expect(v.mode).toBe('delivery')
    expect(v.steps.map((s) => s.label)).toEqual(['Received', 'Preparing', 'On the way', 'Delivered'])
    expect(v.next).toBe('Next: a driver picks it up and brings it to you.')
    expect(v.estimateLabel).toBe('Estimated arrival')
  })

  it('on the way keeps the estimate', () => {
    const v = view({ delivery_type: 1, status: 9, reporting_data: { at } })
    expect(v.step).toBe(2)
    expect(v.title).toBe('Your order is on the way')
    expect(v.estimate).not.toBeNull()
  })

  it('the driver at the door is its own moment', () => {
    const v = view({ delivery_type: 1, status: 26, reporting_data: { at } })
    expect(v.arrived).toBe(true)
    expect(v.title).toBe('Your driver has arrived')
  })

  it('catering delivery is a delivery too', () => {
    expect(view({ delivery_type: 7, status: 9 }).mode).toBe('delivery')
  })

  it('delivered', () => {
    const v = view({ delivery_type: 1, status: 11 })
    expect(v.title).toBe('Delivered. Enjoy!')
    expect(v.done).toBe(true)
  })
})

describe('buildOrderView, when the order did not go through', () => {
  it('a canceled order has no steps, no estimate and no next', () => {
    const v = view({ status: 16 }, { statusText: 'Order cancelled by customer' })
    expect(v.terminal).toBe('canceled')
    expect(v.title).toBe('Order canceled')
    expect(v.subtitle).toBe('Order cancelled by customer')
    expect(v.steps).toEqual([])
    expect(v.estimate).toBeNull()
    expect(v.next).toBe('')
    expect(v.done).toBe(false)
  })

  it('a rejected order is not completed', () => {
    expect(view({ status: 5 }, { statusText: 'Rejected by business' }).title).toBe('Order not completed')
  })
})

describe('buildOrderView, a scheduled order', () => {
  it('says when it is for', () => {
    const v = view({ status: 13, delivery_datetime_utc: '2026-11-24 19:30:00' })
    expect(v.scheduled).toBe(true)
    expect(v.title).toBe('Order scheduled')
    expect(v.subtitle).toMatch(/^Scheduled for .*\d{2}:\d{2}\.$/)
    expect(v.estimate.scheduled).toBe(true)
  })
})

describe('orderEstimate and minutesText', () => {
  it('is the delivery time plus what the API adds, in minutes from now', () => {
    const estimate = orderEstimate({ order: order({ prepared_in: 10 }), now: NOW, timeFormat: 'HH:mm:ss' })
    // 13:00 + 10 min = 13:10 UTC; 12:50 UTC now
    expect(estimate.minutes).toBe(20)
    expect(estimate.isToday).toBe(true)
    expect(estimate.time).toMatch(/^\d{2}:\d{2}$/)
    expect(minutesText(estimate, t)).toBe('in 20 min')
  })

  it('has none without a UTC delivery time', () => {
    expect(orderEstimate({ order: order({ delivery_datetime_utc: null }), now: NOW })).toBeNull()
    expect(view({ delivery_datetime_utc: null }).estimate).toBeNull()
  })

  it('an estimate that already passed says any moment now', () => {
    const estimate = orderEstimate({ order: order(), now: moment.utc('2026-11-23 13:30:00', 'YYYY-MM-DD HH:mm:ss') })
    expect(minutesText(estimate, t)).toBe('any moment now')
  })

  it('says no minutes for a scheduled order or one that is not for today', () => {
    expect(minutesText({ scheduled: true, isToday: true, minutes: 30 }, t)).toBe('')
    expect(minutesText({ scheduled: false, isToday: false, minutes: 30 }, t)).toBe('')
    expect(minutesText({ scheduled: false, isToday: true, minutes: 500 }, t)).toBe('')
    expect(minutesText(null, t)).toBe('')
  })
})
