import { describe, expect, it } from 'vitest'
import { applyDevThemeOverride } from '../devThemeOverride'
import { buildAppTheme } from '../appTheme'
import { franchiseHome, isFullWebsite, siteSetting } from '../siteSettings'

describe('applyDevThemeOverride', () => {
  it('sets dotted paths on a copy and leaves the rest', () => {
    const values = { site: { mode: 'franchise' }, components: { landing: { base: { template: 'classic' } } } }
    const result = applyDevThemeOverride(values, {
      'components.landing.base.franchise_home': 'editorial',
      'site.experience': 'full_website'
    })
    expect(result).toEqual({
      site: { mode: 'franchise', experience: 'full_website' },
      components: { landing: { base: { template: 'classic', franchise_home: 'editorial' } } }
    })
    expect(values.site).toEqual({ mode: 'franchise' })
  })

  it('builds the branches of a theme with no values', () => {
    expect(applyDevThemeOverride(undefined, { 'site.experience': 'full_website' })).toEqual({ site: { experience: 'full_website' } })
  })

  it('lets ?dev_franchise_home win over the .env.local override', () => {
    window.__DEV_THEME_OVERRIDE__ = { 'components.landing.base.franchise_home': 'editorial', 'site.experience': 'full_website' }
    window.history.replaceState(null, '', '/?dev_franchise_home=deals')
    try {
      expect(applyDevThemeOverride({})).toEqual({ site: { experience: 'full_website' }, components: { landing: { base: { franchise_home: 'deals' } } } })
    } finally {
      delete window.__DEV_THEME_OVERRIDE__
      window.history.replaceState(null, '', '/')
    }
  })

  it('does nothing without an override', () => {
    const values = { site: {} }
    expect(applyDevThemeOverride(values, undefined)).toBe(values)
    expect(applyDevThemeOverride(values, {})).toBe(values)
  })

  it('reaches the app theme through window.__DEV_THEME_OVERRIDE__, also for a theme requested again', () => {
    window.__DEV_THEME_OVERRIDE__ = { 'components.landing.base.franchise_home': 'editorial', 'site.experience': 'full_website' }
    try {
      const first = buildAppTheme(undefined, { version: 2, values: { site: { mode: 'franchise' } } })
      const again = buildAppTheme(undefined, { version: 2, values: { site: { mode: 'franchise' } } })
      const none = buildAppTheme(undefined, null)
      ;[first, again, none].forEach((theme) => {
        expect(franchiseHome(theme)).toBe('editorial')
        expect(isFullWebsite(theme)).toBe(true)
      })
    } finally {
      delete window.__DEV_THEME_OVERRIDE__
    }
  })

  it('reaches a site modal slot  and keeps the slot\'s other values', () => {
    window.__DEV_THEME_OVERRIDE__ = { 'site.modals.m1.enabled': true, 'site.modals.m1.template': 'offer' }
    try {
      const theme = buildAppTheme(undefined, { version: 2, values: { site: { mode: 'marketplace' } } })
      expect(siteSetting(theme, 'modals.m1')).toMatchObject({ enabled: true, template: 'offer', trigger: 'on_enter', frequency: 'visitor' })
      expect(siteSetting(theme, 'modals.m2.enabled')).toBe(false)
    } finally {
      delete window.__DEV_THEME_OVERRIDE__
    }
  })
})
