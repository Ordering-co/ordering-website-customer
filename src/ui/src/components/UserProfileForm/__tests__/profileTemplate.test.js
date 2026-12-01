import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { profileTemplate } from '../profileTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, profile: { base } }
  }
})

describe('profileTemplate', () => {
  it('a theme without the key is the account sheet', () => {
    expect(profileTemplate(withTemplate({}))).toBe('record')
  })

  it('a value it does not know falls to the account sheet', () => {
    expect(profileTemplate(withTemplate({ template: 'tabs' }))).toBe('record')
    expect(profileTemplate(withTemplate({ template: null }))).toBe('record')
    expect(profileTemplate(withTemplate({ template: 42 }))).toBe('record')
  })

  it('reads each value the theme forces', () => {
    expect(profileTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(profileTemplate(withTemplate({ template: 'record' }))).toBe('record')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this profile) says
// for the key.
describe('profile.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { profile: { base } } } })

  it('the schema default is record, listed with classic', () => {
    expect(schemaDefault('components.profile.base.template')).toBe('record')
    expect(schemaOptions('components.profile.base.template')).toEqual(['classic', 'record'])
  })

  it('a theme that saved nothing is record, and classic reaches the helper', () => {
    expect(profileTemplate(built({}))).toBe('record')
    expect(profileTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
