import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { savedCardsTemplate } from '../savedCardsTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, saved_cards: { base } }
  }
})

describe('savedCardsTemplate', () => {
  it('a theme without the key is the clear list', () => {
    expect(savedCardsTemplate(withTemplate({}))).toBe('list')
  })

  it('a value it does not know falls to the clear list', () => {
    expect(savedCardsTemplate(withTemplate({ template: 'grid' }))).toBe('list')
    expect(savedCardsTemplate(withTemplate({ template: null }))).toBe('list')
    expect(savedCardsTemplate(withTemplate({ template: 42 }))).toBe('list')
  })

  it('reads each value the theme forces', () => {
    expect(savedCardsTemplate(withTemplate({ template: 'list' }))).toBe('list')
    expect(savedCardsTemplate(withTemplate({ template: 'wallet' }))).toBe('wallet')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('saved_cards.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { saved_cards: { base } } } })

  it('the schema default is list, listed with wallet', () => {
    expect(schemaDefault('components.saved_cards.base.template')).toBe('list')
    expect(schemaOptions('components.saved_cards.base.template')).toEqual(['list', 'wallet'])
  })

  it('a theme that saved nothing is list, and wallet reaches the helper', () => {
    expect(savedCardsTemplate(built({}))).toBe('list')
    expect(savedCardsTemplate(built({ template: 'wallet' }))).toBe('wallet')
  })
})
