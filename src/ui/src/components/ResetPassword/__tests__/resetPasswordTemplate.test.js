import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { resetPasswordTemplate } from '../resetPasswordTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, reset_password: { base } }
  }
})

describe('resetPasswordTemplate', () => {
  it('a theme without the key is the link check design, the schema default', () => {
    expect(resetPasswordTemplate(withTemplate({}))).toBe('link_check')
  })

  it('a value it does not know falls to the link check design', () => {
    expect(resetPasswordTemplate(withTemplate({ template: 'wizard' }))).toBe('link_check')
    expect(resetPasswordTemplate(withTemplate({ template: null }))).toBe('link_check')
    expect(resetPasswordTemplate(withTemplate({ template: 42 }))).toBe('link_check')
  })

  it('reads each value the theme forces', () => {
    expect(resetPasswordTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(resetPasswordTemplate(withTemplate({ template: 'link_check' }))).toBe('link_check')
  })

  it('does not read the hero (background, color, text) as its design', () => {
    expect(resetPasswordTemplate(withTemplate({ background: '#123456', color: '#ABCDEF' }))).toBe('link_check')
    expect(resetPasswordTemplate(withTemplate({ background: '#123456', template: 'classic' }))).toBe('classic')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('reset_password.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { reset_password: { base } } } })

  it('the schema default is link_check, listed with classic', () => {
    expect(schemaDefault('components.reset_password.base.template')).toBe('link_check')
    expect(schemaOptions('components.reset_password.base.template')).toEqual(['classic', 'link_check'])
  })

  it('a theme that saved nothing is link_check, and classic reaches the helper', () => {
    expect(resetPasswordTemplate(built({}))).toBe('link_check')
    expect(resetPasswordTemplate(built({ template: 'classic' }))).toBe('classic')
  })

  it('an existing theme with its hero keeps it saved and sees the default design', () => {
    const theme = built({ background: '#123456', color: '#ABCDEF' })
    expect(theme.values.components.reset_password.base.background).toBe('#123456')
    expect(resetPasswordTemplate(theme)).toBe('link_check')
  })
})
