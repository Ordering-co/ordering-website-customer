import { describe, expect, it, vi } from 'vitest'
import { defaultTheme, themeWithValues } from '../../ui/src/styles/__tests__/themeTestUtils'
import {
  DARK_MAP_STYLES,
  applyOrderMapStyles,
  orderMapStyle,
  orderMapStyles,
  orderStaticMapStyle,
  staticMapStyleParams
} from '../mapStyle'

const withMapStyle = (style) => themeWithValues((values) => {
  values.components.order_details.base.map_style = style
  return values
})

describe('order map style (order_details.base.map_style)', () => {
  it.each([
    ['auto', 'light', false],
    ['auto', 'dark', true],
    ['auto', null, false],
    ['light', 'light', false],
    ['light', 'dark', false],
    ['dark', 'light', true],
    ['dark', null, true],
    ['sepia', 'dark', true]
  ])('map style %s with appearance %s', (style, appearance, dark) => {
    const theme = withMapStyle(style)
    expect(orderMapStyle(theme, appearance)).toBe(dark ? 'dark' : null)
    expect(orderMapStyles(theme, appearance)).toBe(dark ? DARK_MAP_STYLES : null)
    expect(orderStaticMapStyle(theme, appearance)).toBe(dark ? staticMapStyleParams(DARK_MAP_STYLES) : '')
  })

  it('uses automatic styling when the site has no saved theme', () => {
    expect(orderMapStyles(defaultTheme, 'dark')).toBe(DARK_MAP_STYLES)
    expect(orderMapStyles(defaultTheme, 'light')).toBeNull()
  })

  it('static maps: one style= parameter per rule, colors as 0xRRGGBB', () => {
    const params = staticMapStyleParams([
      { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
      { featureType: 'road.highway', elementType: 'labels.text.fill', stylers: [{ color: '#f3d19c' }, { visibility: 'on' }] }
    ])
    expect(params).toBe('style=element:geometry%7Ccolor:0x242f3e&style=feature:road.highway%7Celement:labels.text.fill%7Ccolor:0xf3d19c%7Cvisibility:on')
    expect(staticMapStyleParams(null)).toBe('')
    expect(orderStaticMapStyle(withMapStyle('dark')).split('&')).toHaveLength(DARK_MAP_STYLES.length)
  })

  it('getGoogleMapImage appends the style before the key, and nothing without it', async () => {
    // ~ui/utils is mocked by the test setup
    const { getGoogleMapImage } = await vi.importActual('~ui/utils')
    const location = { lat: 1, lng: 2 }
    const dark = getGoogleMapImage(location, 'KEY', { zoom: 15, style: orderStaticMapStyle(withMapStyle('dark')) })
    expect(dark).toContain('&style=element:geometry%7Ccolor:0x242f3e&')
    expect(dark.endsWith('&key=KEY')).toBe(true)
    const light = getGoogleMapImage(location, 'KEY', { zoom: 15, style: '' })
    expect(light).not.toContain('style=')
    expect(getGoogleMapImage(location, 'KEY', { zoom: 15 })).toBe(light)
  })

  it('applies and clears live map styles through the markers during a mode change', () => {
    const setOptions = vi.fn()
    const markers = { centerMarker: { getMap: () => ({ setOptions }) } }
    applyOrderMapStyles(defaultTheme, markers, 'dark')
    expect(setOptions).toHaveBeenLastCalledWith({ styles: DARK_MAP_STYLES })
    applyOrderMapStyles(defaultTheme, markers, 'light')
    expect(setOptions).toHaveBeenLastCalledWith({ styles: [] })
    expect(() => applyOrderMapStyles(defaultTheme, null, 'dark')).not.toThrow()
  })
})
