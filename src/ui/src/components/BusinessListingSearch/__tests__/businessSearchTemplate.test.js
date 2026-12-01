import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { businessSearchTemplate } from '../businessSearchTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, business_search: { base } }
  }
})

describe('businessSearchTemplate', () => {
  it('a theme without the key is dishes and stores', () => {
    expect(businessSearchTemplate(withTemplate({}))).toBe('dishes')
  })

  it('a value it does not know falls to dishes and stores', () => {
    expect(businessSearchTemplate(withTemplate({ template: 'grid' }))).toBe('dishes')
    expect(businessSearchTemplate(withTemplate({ template: null }))).toBe('dishes')
    expect(businessSearchTemplate(withTemplate({ template: 42 }))).toBe('dishes')
  })

  it('reads each value the theme forces', () => {
    expect(businessSearchTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(businessSearchTemplate(withTemplate({ template: 'dishes' }))).toBe('dishes')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('business_search.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { business_search: { base } } } })

  it('the schema default is dishes, listed with classic', () => {
    expect(schemaDefault('components.business_search.base.template')).toBe('dishes')
    expect(schemaOptions('components.business_search.base.template')).toEqual(['classic', 'dishes'])
  })

  it('a theme that saved nothing is dishes, and classic reaches the helper', () => {
    expect(businessSearchTemplate(built({}))).toBe('dishes')
    expect(businessSearchTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
