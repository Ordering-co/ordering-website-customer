import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { promotionsTemplate } from '../promotionsTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, promotions: { base } }
  }
})

describe('promotionsTemplate', () => {
  it('a theme without the key is the coupon design', () => {
    expect(promotionsTemplate(withTemplate({}))).toBe('coupon')
  })

  it('a value it does not know falls to the coupon design', () => {
    expect(promotionsTemplate(withTemplate({ template: 'grid' }))).toBe('coupon')
    expect(promotionsTemplate(withTemplate({ template: null }))).toBe('coupon')
    expect(promotionsTemplate(withTemplate({ template: 42 }))).toBe('coupon')
  })

  it('reads each value the theme forces', () => {
    expect(promotionsTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(promotionsTemplate(withTemplate({ template: 'coupon' }))).toBe('coupon')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('promotions.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { promotions: { base } } } })

  it('the schema default is coupon, listed with classic', () => {
    expect(schemaDefault('components.promotions.base.template')).toBe('coupon')
    expect(schemaOptions('components.promotions.base.template')).toEqual(['classic', 'coupon'])
  })

  it('a theme that saved nothing is coupon, and classic reaches the helper', () => {
    expect(promotionsTemplate(built({}))).toBe('coupon')
    expect(promotionsTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
