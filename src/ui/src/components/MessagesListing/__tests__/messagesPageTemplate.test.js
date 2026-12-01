import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { messagesPageTemplate } from '../messagesPageTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, messages_page: { base } }
  }
})

describe('messagesPageTemplate', () => {
  it('a theme without the key is the page with the order in view', () => {
    expect(messagesPageTemplate(withTemplate({}))).toBe('context')
  })

  it('a value it does not know falls to the default', () => {
    expect(messagesPageTemplate(withTemplate({ template: 'grid' }))).toBe('context')
    expect(messagesPageTemplate(withTemplate({ template: null }))).toBe('context')
    expect(messagesPageTemplate(withTemplate({ template: 42 }))).toBe('context')
  })

  it('reads each value the theme forces', () => {
    expect(messagesPageTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(messagesPageTemplate(withTemplate({ template: 'context' }))).toBe('context')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('messages_page.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { messages_page: { base } } } })

  it('the schema default is context, listed with classic', () => {
    expect(schemaDefault('components.messages_page.base.template')).toBe('context')
    expect(schemaOptions('components.messages_page.base.template')).toEqual(['classic', 'context'])
  })

  it('a theme that saved nothing is context, and classic reaches the helper', () => {
    expect(messagesPageTemplate(built({}))).toBe('context')
    expect(messagesPageTemplate(built({ template: 'classic' }))).toBe('classic')
  })
})
