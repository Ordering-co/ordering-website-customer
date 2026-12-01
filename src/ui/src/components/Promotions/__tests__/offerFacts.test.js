import { describe, expect, it } from 'vitest'
import {
  conditionLines,
  endsIn,
  endsText,
  filterByKind,
  filterOffers,
  kindCounts,
  offerCode,
  offerValue,
  parseOfferDate,
  storesText,
  validityText
} from '../offerFacts'
import { FIVE_OFF, FREE_DELIVERY, NOW, OFFERS, SUMMER, at } from './helpers/promotionsFixtures'

const t = (_key, fallback) => fallback
const parsePrice = (value) => `$${Number(value).toFixed(2)}`
const parseDate = (value) => `<${value}>`
const ctx = { t, parsePrice, parseDate }

describe('offerValue: the value first', () => {
  it('a percentage, a fixed amount and free delivery', () => {
    expect(offerValue(SUMMER, ctx)).toEqual({ text: '30%', note: 'off your order', free: false })
    expect(offerValue(FIVE_OFF, ctx)).toEqual({ text: '$5.00', note: 'off your order', free: false })
    expect(offerValue(FREE_DELIVERY, ctx)).toEqual({ text: 'Free delivery', note: '', free: true })
  })

  it('a part of the delivery fee or of the service fee says what it comes off of', () => {
    expect(offerValue({ target: 2, rate_type: 1, rate: 50 }, ctx)).toMatchObject({ text: '50%', note: 'off delivery', free: false })
    expect(offerValue({ target: 3, rate_type: 2, rate: 2 }, ctx)).toMatchObject({ text: '$2.00', note: 'off the service fee' })
  })
})

describe('endsIn / endsText: counted in calendar days', () => {
  const ends = (end) => endsIn(end, NOW)

  it('today, tomorrow, in N days up to 14 and a date beyond that', () => {
    expect(ends(at(0, 20)).kind).toBe('today')
    expect(ends(at(1)).kind).toBe('tomorrow')
    expect(ends(SUMMER.end)).toMatchObject({ kind: 'days', days: 3 })
    expect(ends(at(14))).toMatchObject({ kind: 'days', days: 14 })
    expect(ends(at(15)).kind).toBe('date')
    expect(ends(at(-1)).kind).toBe('ended')
  })

  it('an offer with no end, or one that is not a date, has none', () => {
    expect(ends(null)).toBeNull()
    expect(ends('not a date')).toBeNull()
    expect(parseOfferDate('')).toBeNull()
  })

  it('says it in words, never "or while stocks last"', () => {
    const say = (end) => endsText(ends(end), { ...ctx, end })
    expect(say(SUMMER.end)).toBe('Ends in 3 days')
    expect(say(at(1))).toBe('Ends tomorrow')
    expect(say(at(0, 20))).toBe('Ends today')
    expect(say(FREE_DELIVERY.end)).toBe(`Until <${FREE_DELIVERY.end}>`)
    expect(say(FREE_DELIVERY.end)).not.toMatch(/stock/i)
    expect(endsText(null, ctx)).toBe('')
  })
})

describe('conditionLines: only what is true of the offer', () => {
  it('the target, the minimum, the cap and the limit per customer', () => {
    expect(conditionLines(SUMMER, ctx).map((line) => line.text)).toEqual([
      'Applies to: Subtotal',
      'Minimum order: $20.00',
      'Max discount allowed: $10.00',
      '1 use per customer'
    ])
  })

  it('an offer without a minimum, a cap or a limit writes none of them', () => {
    expect(conditionLines(FIVE_OFF, ctx).map((line) => line.text)).toEqual(['Applies to: Subtotal'])
    expect(conditionLines(FREE_DELIVERY, ctx).map((line) => line.text)).toEqual(['Applies to: Delivery fee'])
  })

  it('several uses per customer', () => {
    expect(conditionLines({ ...FIVE_OFF, limit_per_user: 3 }, ctx).map((line) => line.text)).toContain('3 uses per customer')
  })

  it('the validity: until the end, or from the start when it has not started', () => {
    expect(validityText(SUMMER, { ...ctx, now: NOW })).toBe(`Valid until <${SUMMER.end}>`)
    expect(validityText({ ...SUMMER, start: at(6) }, { ...ctx, now: NOW })).toBe(`Valid from <${at(6)}> until <${SUMMER.end}>`)
    expect(validityText(FIVE_OFF, { ...ctx, now: NOW })).toBe('')
  })
})

describe('storesText: where it works, in one line', () => {
  it('one store, two, and many', () => {
    expect(storesText({ businesses: [{ name: 'A' }] }, ctx)).toBe('Only at A')
    expect(storesText({ businesses: [{ name: 'A' }, { name: 'B' }] }, ctx)).toBe('A and B')
    expect(storesText(FIVE_OFF, ctx)).toBe('Pizza Hut and 2 more stores')
    expect(storesText({ businesses: [] }, ctx)).toBe('')
  })
})

describe('filterOffers: by the offer\'s name and by its stores\' names', () => {
  it('finds an offer by a store, with no accents or capitals', () => {
    expect(filterOffers(OFFERS, 'burger').map((offer) => offer.id)).toEqual([3])
    expect(filterOffers(OFFERS, 'CAFÉ').map((offer) => offer.id)).toEqual([1, 2])
    expect(filterOffers(OFFERS, 'free').map((offer) => offer.id)).toEqual([2])
  })

  it('an empty search keeps them all; on a page of one store only the name counts', () => {
    expect(filterOffers(OFFERS, '  ')).toBe(OFFERS)
    expect(filterOffers(OFFERS, 'burger', { withStores: false })).toEqual([])
  })
})

describe('kinds: with a code, or applied by itself', () => {
  it('a code is only a coupon offer that has one', () => {
    expect(offerCode(SUMMER)).toBe('SUMMER')
    expect(offerCode(FREE_DELIVERY)).toBe('')
    expect(offerCode({ type: 2, coupon: '' })).toBe('')
    expect(offerCode({ type: 1, coupon: 'IGNORED' })).toBe('')
  })

  it('counts and filters them', () => {
    expect(kindCounts(OFFERS)).toEqual({ all: 3, auto: 1, code: 2 })
    expect(filterByKind(OFFERS, 'auto').map((offer) => offer.id)).toEqual([2])
    expect(filterByKind(OFFERS, 'code').map((offer) => offer.id)).toEqual([1, 3])
    expect(filterByKind(OFFERS, 'all')).toBe(OFFERS)
  })
})
