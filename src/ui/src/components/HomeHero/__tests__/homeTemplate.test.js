import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { homeTemplate } from '../homeTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, home_hero: { base } }
  }
})

describe('homeTemplate', () => {
  it('a theme without the key is the banner design', () => {
    expect(homeTemplate(withTemplate({}))).toBe('hero')
  })

  it('a value it does not know falls to the banner design', () => {
    expect(homeTemplate(withTemplate({ template: 'tabs' }))).toBe('hero')
    expect(homeTemplate(withTemplate({ template: null }))).toBe('hero')
    expect(homeTemplate(withTemplate({ template: 42 }))).toBe('hero')
  })

  it('reads each value the theme forces', () => {
    expect(homeTemplate(withTemplate({ template: 'hero' }))).toBe('hero')
    expect(homeTemplate(withTemplate({ template: 'nearby' }))).toBe('nearby')
    expect(homeTemplate(withTemplate({ template: 'explore' }))).toBe('explore')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this repo) says
// for the key.
describe('home_hero.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { home_hero: { base } } } })

  it('the schema default is hero, listed with nearby and explore', () => {
    expect(schemaDefault('components.home_hero.base.template')).toBe('hero')
    expect(schemaOptions('components.home_hero.base.template')).toEqual(['hero', 'nearby', 'explore'])
  })

  it('a theme that saved nothing is hero, and nearby and explore reach the helper', () => {
    expect(homeTemplate(built({}))).toBe('hero')
    expect(homeTemplate(built({ template: 'nearby' }))).toBe('nearby')
    expect(homeTemplate(built({ template: 'explore' }))).toBe('explore')
  })

  it('an existing theme keeps its other banner values when the template is missing', () => {
    const theme = built({ logo_height: 80 })
    expect(theme.values.components.home_hero.base.logo_height).toBe(80)
    expect(homeTemplate(theme)).toBe('hero')
  })
})
