import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { sessionsTemplate } from '../sessionsTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, sessions: { base } }
  }
})

describe('sessionsTemplate', () => {
  it('a theme without the key is this device and the others', () => {
    expect(sessionsTemplate(withTemplate({}))).toBe('device')
  })

  it('a value it does not know falls to this device and the others', () => {
    expect(sessionsTemplate(withTemplate({ template: 'grid' }))).toBe('device')
    expect(sessionsTemplate(withTemplate({ template: null }))).toBe('device')
    expect(sessionsTemplate(withTemplate({ template: 42 }))).toBe('device')
  })

  it('reads each value the theme forces', () => {
    expect(sessionsTemplate(withTemplate({ template: 'list' }))).toBe('list')
    expect(sessionsTemplate(withTemplate({ template: 'device' }))).toBe('device')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('sessions.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { sessions: { base } } } })

  it('the schema default is device, listed with list', () => {
    expect(schemaDefault('components.sessions.base.template')).toBe('device')
    expect(schemaOptions('components.sessions.base.template')).toEqual(['list', 'device'])
  })

  it('a theme that saved nothing is device, and list reaches the helper', () => {
    expect(sessionsTemplate(built({}))).toBe('device')
    expect(sessionsTemplate(built({ template: 'list' }))).toBe('list')
  })
})
