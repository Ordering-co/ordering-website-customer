import { describe, expect, it } from 'vitest'
import { themeWithValues } from '../../../ui/src/styles/__tests__/themeTestUtils'
import { INNER_PATHS, innerPageOf } from '../routes'

const HOMES = ['brand', 'my_store', 'editorial', 'party_shoppe', 'deals', 'hospitality', 'mosaic', 'neighborhood', 'daypart']
const site = (extra = {}, home = 'editorial') => themeWithValues((values) => {
  values.site = { ...values.site, mode: 'franchise', experience: 'full_website', franchise_id: 7, franchise_slug: '7', ...extra }
  values.components.landing.base.franchise_home = home
  return values
})

describe('innerPageOf', () => {
  it.each(HOMES)('a franchise full website with the %s home has every inner page', (home) => {
    INNER_PATHS.forEach((path) => {
      expect(innerPageOf(path, site({}, home), {})).toBe(path)
      expect(innerPageOf(`${path}/`, site({}, home), {})).toBe(path)
    })
  })

  it('is not an inner page below the path or elsewhere in the app', () => {
    expect(innerPageOf('/our-story/more', site({}, 'mosaic'), {})).toBeNull()
    expect(innerPageOf('/store/contact', site({}, 'mosaic'), {})).toBeNull()
    expect(innerPageOf('/locations', site({}, 'mosaic'), {})).toBeNull()
  })

  it.each(HOMES)('the addresses stay a store\'s without Full Website or without a franchise (%s home)', (home) => {
    INNER_PATHS.forEach((path) => {
      expect(innerPageOf(path, site({ experience: 'ordering_only' }, home), {})).toBeNull()
      expect(innerPageOf(path, site({ mode: 'single_store', franchise_id: undefined, franchise_slug: undefined }, home), {})).toBeNull()
    })
  })
})
