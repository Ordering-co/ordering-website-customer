import { describe, expect, it } from 'vitest'
import { themeWithValues } from '../../ui/src/styles/__tests__/themeTestUtils'
import { buildAppTheme } from '../appTheme'
import { schemaDefault, schemaOptions } from '../themeSchema'
import { landingOrderBar, landingTemplate } from '../siteSettings'

const withLanding = (base) => themeWithValues((values) => {
  Object.assign(values.components.landing.base, base)
  return values
})

describe('components.landing in product.schema.json', () => {
  it('has the three designs, the menu first by default, and the phone order bar on', () => {
    expect(schemaOptions('components.landing.base.template')).toEqual(['classic', 'menu', 'magazine'])
    expect(schemaDefault('components.landing.base.template')).toBe('menu')
    expect(schemaDefault('components.landing.base.order_bar')).toBe(true)
  })

  it('has each design\'s own settings with their defaults, and the phone values on mobile_web', () => {
    const defaults = {
      classic_title_size: 64,
      classic_section_space: 104,
      menu_title_size: 64,
      menu_hero_media: 'menu_board',
      menu_dishes_per_category: 6,
      magazine_display_size: 180,
      magazine_letter_spacing: 3,
      magazine_dish_ticker: true
    }
    Object.entries(defaults).forEach(([key, value]) => expect(schemaDefault(`components.landing.base.${key}`)).toBe(value))
    const phone = buildAppTheme(undefined, null).values.platforms.mobile_web.components.landing.base
    expect(phone).toEqual({ classic_title_size: 44, classic_section_space: 64, menu_title_size: 40 })
  })
})

describe('landingTemplate', () => {
  it('a site that never chose one reads the menu', () => {
    expect(landingTemplate(buildAppTheme(undefined, null))).toBe('menu')
  })

  it.each(['classic', 'menu', 'magazine'])('the chosen design, %s', (template) => {
    expect(landingTemplate(withLanding({ template }))).toBe(template)
  })

  it('a value that is not a design (the engine completes it to the default) reads the menu', () => {
    expect(landingTemplate(withLanding({ template: 'showcase' }))).toBe('menu')
  })

  it('a theme without the component, or without a value, reads the menu', () => {
    expect(landingTemplate({ values: { components: {} } })).toBe('menu')
    expect(landingTemplate({ values: { components: { landing: { base: { template: null } } } } })).toBe('menu')
    expect(landingTemplate(undefined)).toBe('menu')
  })
})

describe('landingOrderBar', () => {
  it('is on by default and only an explicit false turns it off', () => {
    expect(landingOrderBar(buildAppTheme(undefined, null))).toBe(true)
    expect(landingOrderBar(withLanding({ order_bar: false }))).toBe(false)
    expect(landingOrderBar({ values: { components: {} } })).toBe(true)
  })
})
