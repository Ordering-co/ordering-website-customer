import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(resolve(process.cwd(), path), 'utf8')
const source = read('src/ui/src/components/InviteAndEarn/index.js')
const catalog = JSON.parse(read('i18n/translations.json'))
const KEYS = ['REFERRAL_ORDER_DISCOUNT_HOW', 'REFERRAL_DISCOUNT_APPLY_IN_OFFERS']

describe('inviter referral discount help', () => {
  it('points to Offers and coupons instead of a checkout box', () => {
    KEYS.forEach((key) => expect(source).toContain(key))
    expect(source).not.toContain('REFERRAL_ORDER_DISCOUNT_HELP')
    expect(source).not.toContain('REFERRAL_DISCOUNT_REDEEM_BOX')
    expect(source).not.toMatch(/check the box|Check 'Use my referral discount/i)
  })

  it('ships the new copy in every locale', () => {
    KEYS.forEach((key) => {
      expect(Object.keys(catalog[key])).toHaveLength(12)
      expect(catalog[key].en).toMatch(/Offers and coupons/)
      expect(catalog[key].en).not.toMatch(/check the box/i)
    })
  })
})
