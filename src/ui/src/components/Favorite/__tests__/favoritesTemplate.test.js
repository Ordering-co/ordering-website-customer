import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { favoritesTemplate } from '../favoritesTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, favorites: { base } }
  }
})

describe('favoritesTemplate', () => {
  it('a theme without the key is the page with sections', () => {
    expect(favoritesTemplate(withTemplate({}))).toBe('sections')
  })

  it('a value it does not know falls to the page with sections', () => {
    expect(favoritesTemplate(withTemplate({ template: 'grid' }))).toBe('sections')
    expect(favoritesTemplate(withTemplate({ template: null }))).toBe('sections')
    expect(favoritesTemplate(withTemplate({ template: 42 }))).toBe('sections')
  })

  it('reads each value the theme forces', () => {
    expect(favoritesTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(favoritesTemplate(withTemplate({ template: 'sections' }))).toBe('sections')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('favorites.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { favorites: { base } } } })

  it('the schema default is sections, listed with classic', () => {
    expect(schemaDefault('components.favorites.base.template')).toBe('sections')
    expect(schemaOptions('components.favorites.base.template')).toEqual(['classic', 'sections'])
  })

  it('a theme that saved nothing is sections, and classic reaches the helper', () => {
    expect(favoritesTemplate(built({}))).toBe('sections')
    expect(favoritesTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
