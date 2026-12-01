import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { userVerificationTemplate } from '../userVerificationTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, user_verification: { base } }
  }
})

describe('userVerificationTemplate', () => {
  it('a theme without the key is the checklist', () => {
    expect(userVerificationTemplate(withTemplate({}))).toBe('checklist')
  })

  it('a value it does not know falls to the checklist', () => {
    expect(userVerificationTemplate(withTemplate({ template: 'wizard' }))).toBe('checklist')
    expect(userVerificationTemplate(withTemplate({ template: null }))).toBe('checklist')
    expect(userVerificationTemplate(withTemplate({ template: 42 }))).toBe('checklist')
  })

  it('reads each value the theme forces', () => {
    expect(userVerificationTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(userVerificationTemplate(withTemplate({ template: 'checklist' }))).toBe('checklist')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('user_verification.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { user_verification: { base } } } })

  it('the schema default is checklist, listed with classic', () => {
    expect(schemaDefault('components.user_verification.base.template')).toBe('checklist')
    expect(schemaOptions('components.user_verification.base.template')).toEqual(['classic', 'checklist'])
  })

  it('a theme that saved nothing is the checklist, and classic reaches the helper', () => {
    expect(userVerificationTemplate(built({}))).toBe('checklist')
    expect(userVerificationTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
