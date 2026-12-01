import { describe, expect, it } from 'vitest'
import { HOME_STATE, homeBackTarget, keepsHome } from '../homeNavigation'
import { buildAppTheme } from '../appTheme'
import { buildLocalTheme } from './fixtures/themeFixtures'

const theme = buildAppTheme(buildLocalTheme(), null)

describe('homeNavigation', () => {
  it('only a navigation that carries home: true keeps the home', () => {
    expect(keepsHome({ state: HOME_STATE })).toBe(true)
    expect(keepsHome({ state: { home: 'yes' } })).toBe(false)
    expect(keepsHome({ state: {} })).toBe(false)
    expect(keepsHome({})).toBe(false)
    expect(keepsHome(undefined)).toBe(false)
  })

  it('the link goes to the menu home with the state, and nowhere when there is no home to return to', () => {
    expect(homeBackTarget(theme, {})).toEqual({ pathname: '/', state: { home: true } })
    expect(homeBackTarget(theme, {}, { singleStore: 'a' })).toBeNull()
    expect(homeBackTarget(theme, {}, { franchise: 'b' })).toBeNull()
    expect(homeBackTarget(theme, { use_kiosk: true })).toBeNull()
  })
})
