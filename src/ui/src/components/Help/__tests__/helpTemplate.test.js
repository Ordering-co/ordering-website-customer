import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { helpTemplate } from '../helpTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, help: { base } }
  }
})

describe('helpTemplate', () => {
  it('a theme without the key is the help center', () => {
    expect(helpTemplate(withTemplate({}))).toBe('center')
  })

  it('a value it does not know falls to the help center', () => {
    expect(helpTemplate(withTemplate({ template: 'accordion' }))).toBe('center')
    expect(helpTemplate(withTemplate({ template: null }))).toBe('center')
    expect(helpTemplate(withTemplate({ template: 42 }))).toBe('center')
  })

  it('reads each value the theme forces', () => {
    expect(helpTemplate(withTemplate({ template: 'topics' }))).toBe('topics')
    expect(helpTemplate(withTemplate({ template: 'center' }))).toBe('center')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says for the
// key and for the contact.
describe('help.base, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { help: { base } } } })

  it('the schema default is the center, listed with topics', () => {
    expect(schemaDefault('components.help.base.template')).toBe('center')
    expect(schemaOptions('components.help.base.template')).toEqual(['topics', 'center'])
  })

  it('a theme that saved nothing is the center, and topics reaches the helper', () => {
    expect(helpTemplate(built({}))).toBe('center')
    expect(helpTemplate(built({ template: 'topics' }))).toBe('topics')
  })

  it('the contact is empty by default and the theme\'s text reaches the page', () => {
    expect(['contact_phone', 'contact_email', 'contact_hours'].map((key) => schemaDefault(`components.help.base.${key}`))).toEqual(['', '', ''])
    expect(built({ contact_phone: '555 0100' }).values.components.help.base.contact_phone).toBe('555 0100')
  })

  it('the page\'s sections are the topics, the last order and the contact', () => {
    expect(defaultTheme.values.pages.help.sections.map((section) => section.key)).toEqual(['help_topics', 'last_order', 'contact'])
  })
})
