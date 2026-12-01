import { describe, expect, it } from 'vitest'
import { isCustomPage, isMarketingHome, LANDING_FOOTER_MODES, LANDING_HEADER_MODES } from '../marketingHome'

const home = { fullWebsite: true, mode: 'single_store', isKioskApp: false }

describe('isMarketingHome', () => {
  it('is the "/" of a full website whose type paints its own header', () => {
    expect(isMarketingHome('/', home)).toBe(true)
  })

  it.each([
    ['the menu at /order', '/order', home],
    ['a page of the site', '/profile', home],
    ['a site that opens on the menu', '/', { ...home, fullWebsite: false }],
    ['the kiosk, which opens on the menu', '/', { ...home, isKioskApp: true }],
    ['a type without its own header', '/', { ...home, mode: 'unknown' }]
  ])('is not %s', (_, pathname, state) => {
    expect(isMarketingHome(pathname, state)).toBe(false)
  })

  it('a franchise\'s home is the marketing home too', () => {
    expect(isMarketingHome('/', { ...home, mode: 'franchise' })).toBe(true)
  })

  it.each([['Header', LANDING_HEADER_MODES], ['Footer', LANDING_FOOTER_MODES]])('the types with their own %s are exactly the maps that bring one', async (part, modes) => {
    const { MODE_SECTIONS, TEMPLATE_SECTIONS } = await import('../../pages/Landing/templates/eager')
    // a type's map: the marketplace's own, or each design's for a one-store or franchise site (every design has the part, or the type has none)
    const maps = (mode) => (MODE_SECTIONS[mode] ? [MODE_SECTIONS[mode]] : Object.values(TEMPLATE_SECTIONS).map((design) => design[mode]))
    const withPart = ['single_store', 'franchise', 'marketplace'].filter((mode) => maps(mode).every((map) => typeof map[part] === 'function'))
    expect([...modes].sort()).toEqual(withPart.sort())
  })
})

describe('isCustomPage ', () => {
  const state = { fullWebsite: true, isKioskApp: false }

  it('is /page/:slug of a full website, whatever its type: the page brings its own header and footer', () => {
    expect(isCustomPage('/page/our-kitchen', state)).toBe(true)
    expect(isCustomPage('/page/our-kitchen/', state)).toBe(true)
  })

  it.each([
    ['the home', '/'],
    ['the CMS page of the project', '/pages/privacy'],
    ['the bare /page', '/page'],
    ['a deeper path', '/page/a/b']
  ])('is not %s', (_, pathname) => {
    expect(isCustomPage(pathname, state)).toBe(false)
  })

  it('is not on a site that is not a full website, nor on a kiosk', () => {
    expect(isCustomPage('/page/our-kitchen', { ...state, fullWebsite: false })).toBe(false)
    expect(isCustomPage('/page/our-kitchen', { ...state, isKioskApp: true })).toBe(false)
  })
})
