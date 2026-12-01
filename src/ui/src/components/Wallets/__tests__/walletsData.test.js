import { describe, expect, it } from 'vitest'
import { formatPoints, groupByMonth, pointsValue, selectedWallet, walletParam } from '../walletsData'

describe('walletParam and selectedWallet', () => {
  it('reads only the values the page knows', () => {
    expect(walletParam('?wallet=cash')).toBe('cash')
    expect(walletParam('?wallet=credit_point&x=1')).toBe('credit_point')
    expect(walletParam('?wallet=gift_card')).toBe('gift_card')
    expect(walletParam('?wallet=bitcoin')).toBeNull()
    expect(walletParam('')).toBeNull()
  })

  it('the URL\'s wallet if the project has it, else the first one it has', () => {
    expect(selectedWallet('credit_point', ['cash', 'credit_point'])).toBe('credit_point')
    expect(selectedWallet('credit_point', ['cash'])).toBe('cash')
    expect(selectedWallet('gift_card', ['credit_point'])).toBe('credit_point')
    expect(selectedWallet(null, [])).toBeNull()
  })
})

describe('pointsValue', () => {
  it('what the points are worth, only if the plan says how many points make one unit', () => {
    expect(pointsValue({ balance: 1250, redemption_rate: 100 })).toBe(12.5)
    expect(pointsValue({ balance: '50', redemption_rate: '10' })).toBe(5)
  })

  it('no rate, a zero rate or no points is no value', () => {
    expect(pointsValue({ balance: 100 })).toBeNull()
    expect(pointsValue({ balance: 100, redemption_rate: 0 })).toBeNull()
    expect(pointsValue({ balance: 0, redemption_rate: 10 })).toBeNull()
    expect(pointsValue(null)).toBeNull()
  })
})

describe('formatPoints', () => {
  it('the separators of the language, and a number for anything that is not one', () => {
    expect(formatPoints(1250, 'en')).toBe('1,250')
    expect(formatPoints(1250, 'es')).toMatch(/^1\D?250$/)
    expect(formatPoints(undefined, 'en')).toBe('0')
    expect(formatPoints(5, 'not a language')).toBe('5')
  })
})

describe('groupByMonth', () => {
  const movements = [
    { created_at: '2026-11-21' }, { created_at: '2026-11-02' }, { created_at: '2026-10-30' }, { created_at: '2026-10-01' }, { created_at: '2026-09-15' }
  ]
  const monthOf = (date) => date.slice(0, 7)
  const labelOf = (date) => `month ${date.slice(0, 7)}`

  it('keeps the order and starts a group each time the month changes, each movement with its position', () => {
    const groups = groupByMonth(movements, monthOf, labelOf)
    expect(groups.map((group) => [group.key, group.label, group.items.map((item) => item.index)])).toEqual([
      ['2026-11', 'month 2026-11', [0, 1]],
      ['2026-10', 'month 2026-10', [2, 3]],
      ['2026-09', 'month 2026-09', [4]]
    ])
    expect(groups[0].items[1].movement).toBe(movements[1])
  })

  it('no movements, no groups', () => {
    expect(groupByMonth([], monthOf, labelOf)).toEqual([])
  })
})
