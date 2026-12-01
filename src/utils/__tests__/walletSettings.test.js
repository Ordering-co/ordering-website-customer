import { describe, expect, it } from 'vitest'
import { walletSettings } from '../walletSettings'

const configs = (values) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))
const ON = { wallet_enabled: '1', wallet_cash_enabled: '1', wallet_credit_point_enabled: '1' }

describe('walletSettings', () => {
  it('all on: cash, points and gift cards', () => {
    expect(walletSettings(configs(ON))).toEqual({ cash: true, points: true, giftCards: true, any: true })
  })

  it('each wallet follows its own setting', () => {
    expect(walletSettings(configs({ ...ON, wallet_credit_point_enabled: '0' }))).toEqual({ cash: true, points: false, giftCards: true, any: true })
    expect(walletSettings(configs({ ...ON, wallet_cash_enabled: '0' }))).toEqual({ cash: false, points: true, giftCards: true, any: true })
  })

  it('wallet_enabled is the master switch, as in api-core', () => {
    const off = { cash: false, points: false, giftCards: false, any: false }
    expect(walletSettings(configs({ ...ON, wallet_enabled: '0' }))).toEqual(off)
    expect(walletSettings(configs({ wallet_cash_enabled: '1', wallet_credit_point_enabled: '1' }))).toEqual(off)
  })

  it('neither wallet: no gift cards either', () => {
    expect(walletSettings(configs({ ...ON, wallet_cash_enabled: '0', wallet_credit_point_enabled: '0' }))).toEqual({ cash: false, points: false, giftCards: false, any: false })
  })

  it('gift cards: only an explicit platform_store_giftcard_enabled off hides them', () => {
    expect(walletSettings(configs({ ...ON, platform_store_giftcard_enabled: '0' })).giftCards).toBe(false)
    expect(walletSettings(configs({ ...ON, platform_store_giftcard_enabled: false })).giftCards).toBe(false)
    expect(walletSettings(configs({ ...ON, platform_store_giftcard_enabled: '1' })).giftCards).toBe(true)
    expect(walletSettings(configs(ON)).giftCards).toBe(true)
  })

  it('no configs: everything off', () => {
    expect(walletSettings()).toEqual({ cash: false, points: false, giftCards: false, any: false })
    expect(walletSettings({})).toEqual({ cash: false, points: false, giftCards: false, any: false })
  })
})
