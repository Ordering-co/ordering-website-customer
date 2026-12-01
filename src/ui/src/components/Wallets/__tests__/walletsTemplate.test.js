import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { walletsTemplate } from '../walletsTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, wallets: { base } }
  }
})

describe('walletsTemplate', () => {
  it('a theme without the key is the page in one', () => {
    expect(walletsTemplate(withTemplate({}))).toBe('single_page')
  })

  it('a value it does not know falls to the page in one', () => {
    expect(walletsTemplate(withTemplate({ template: 'grid' }))).toBe('single_page')
    expect(walletsTemplate(withTemplate({ template: null }))).toBe('single_page')
    expect(walletsTemplate(withTemplate({ template: 42 }))).toBe('single_page')
  })

  it('reads each value the theme forces', () => {
    expect(walletsTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(walletsTemplate(withTemplate({ template: 'single_page' }))).toBe('single_page')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('wallets.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { wallets: { base } } } })

  it('the schema default is single_page, listed with classic', () => {
    expect(schemaDefault('components.wallets.base.template')).toBe('single_page')
    expect(schemaOptions('components.wallets.base.template')).toEqual(['classic', 'single_page'])
  })

  it('a theme that saved nothing is single_page, and classic reaches the helper', () => {
    expect(walletsTemplate(built({}))).toBe('single_page')
    expect(walletsTemplate(built({ template: 'classic' }))).toBe('classic')
  })

  it('a value the schema does not list is the default', () => {
    expect(walletsTemplate(built({ template: 'tabs' }))).toBe('single_page')
  })
})
