import { afterEach, describe, expect, it } from 'vitest'
import { screenLayout, searchLayout } from '../searchLayout'
import { defaultTheme, themeWithValues } from '../../../styles/__tests__/themeTestUtils'
import { themeForPlatform } from '../../../../../utils/themeVisibility'

// one choice for every search field, by platform: computers A, B or dropdown; a phone only A or B.
const withLayouts = ({ desktop, phone } = {}) => themeWithValues((values) => {
  if (desktop) values.components.search_bar.base.layout = desktop
  if (phone) values.platforms.mobile_web.components.search_bar.base.layout = phone
  return values
})
const onPhone = (theme) => themeForPlatform(theme, 'mobile_web')

// a theme as api-core could serve it before the web completes it: the phone's node is not trusted
const raw = (desktop, phone, platform) => ({ platform, values: { components: { search_bar: { base: { layout: desktop } } }, platforms: { mobile_web: { components: { search_bar: { base: { layout: phone } } } } } } })

describe('searchLayout', () => {
  it('is the dropdown by default on computers and the grouped screen, B, on a phone', () => {
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    expect(searchLayout(onPhone(defaultTheme))).toBe('grouped')
  })

  it('computers choose among grouped, list and dropdown', () => {
    expect(searchLayout(withLayouts({ desktop: 'list' }))).toBe('list')
    expect(searchLayout(withLayouts({ desktop: 'dropdown' }))).toBe('dropdown')
    expect(searchLayout(withLayouts({ desktop: 'grouped' }))).toBe('grouped')
  })

  it('a phone reads its own value, never the computers’', () => {
    const theme = withLayouts({ desktop: 'dropdown', phone: 'list' })
    expect(searchLayout(theme)).toBe('dropdown')
    expect(searchLayout(onPhone(theme))).toBe('list')
    expect(searchLayout(onPhone(withLayouts({ desktop: 'list' })))).toBe('grouped')
  })

  it('the dropdown on a phone is grouped; a missing or unknown value is the platform\'s default (dropdown on computers, grouped on a phone)', () => {
    expect(searchLayout(onPhone(withLayouts({ desktop: 'dropdown', phone: 'dropdown' })))).toBe('grouped')
    expect(searchLayout(raw('dropdown', 'dropdown', 'mobile_web'))).toBe('grouped')
    expect(searchLayout(raw('dropdown', 'dropdown', null))).toBe('dropdown')
    expect(searchLayout(raw('modal', 'list', null))).toBe('dropdown')
    expect(searchLayout(raw(undefined, 'list', null))).toBe('dropdown')
    expect(searchLayout(raw('list', undefined, 'mobile_web'))).toBe('grouped')
    expect(searchLayout(raw('list', 'modal', 'mobile_web'))).toBe('grouped')
  })
})

// Development only: what the URL forces lasts through the SPA's navigation (sessionStorage) and each platform can be forced
describe('searchLayout forced from the URL (development)', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    window.sessionStorage.clear()
  })
  const at = (search) => window.history.replaceState(null, '', `/${search}`)

  it('?search_layout_phone and ?search_layout_desktop force each platform on its own', () => {
    at('?search_layout_phone=list&search_layout_desktop=dropdown')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    expect(searchLayout(onPhone(defaultTheme))).toBe('list')
  })

  it('?search_layout forces both, the platform ones win over it, and the phone refuses the dropdown', () => {
    at('?search_layout=list')
    expect(searchLayout(defaultTheme)).toBe('list')
    expect(searchLayout(onPhone(defaultTheme))).toBe('list')
    at('?search_layout=dropdown&search_layout_phone=list')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    expect(searchLayout(onPhone(defaultTheme))).toBe('list')
    at('?search_layout_phone=dropdown')
    expect(searchLayout(onPhone(defaultTheme))).toBe('grouped')
  })

  it('what the URL said is kept after the visitor navigates, and an empty value takes it away', () => {
    at('?search_layout_desktop=dropdown')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    at('')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    at('?search_layout_desktop=')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
    at('')
    expect(searchLayout(defaultTheme)).toBe('dropdown')
  })
})

describe('screenLayout', () => {
  it('a screen with no field to hang a menu from takes the list for the dropdown', () => {
    expect(['grouped', 'list', 'dropdown'].map(screenLayout)).toEqual(['grouped', 'list', 'list'])
  })
})
