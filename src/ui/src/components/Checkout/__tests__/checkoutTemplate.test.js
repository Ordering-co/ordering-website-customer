import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { checkoutTemplate } from '../checkoutTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, checkout: { base } }
  }
})

describe('checkoutTemplate', () => {
  it('a theme without the key is the two steps design', () => {
    expect(checkoutTemplate(withTemplate({}))).toBe('classic')
  })

  it('a value it does not know falls to the two steps design', () => {
    expect(checkoutTemplate(withTemplate({ template: 'tabs' }))).toBe('classic')
    expect(checkoutTemplate(withTemplate({ template: null }))).toBe('classic')
    expect(checkoutTemplate(withTemplate({ template: 42 }))).toBe('classic')
  })

  it('reads each value the theme forces', () => {
    expect(checkoutTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(checkoutTemplate(withTemplate({ template: 'single_page' }))).toBe('single_page')
    expect(checkoutTemplate(withTemplate({ template: 'steps' }))).toBe('steps')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('checkout.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { checkout: { base } } } })

  it('the schema default is classic, listed with single_page and steps', () => {
    expect(schemaDefault('components.checkout.base.template')).toBe('classic')
    expect(schemaOptions('components.checkout.base.template')).toEqual(['classic', 'single_page', 'steps'])
  })

  it('a theme that saved nothing is classic, and single_page and steps reach the helper', () => {
    expect(checkoutTemplate(built({}))).toBe('classic')
    expect(checkoutTemplate(built({ template: 'single_page' }))).toBe('single_page')
    expect(checkoutTemplate(built({ template: 'steps' }))).toBe('steps')
  })

  it('an existing theme keeps its other checkout values when the template is missing', () => {
    const theme = built({ main_width: 60 })
    expect(theme.values.components.checkout.base.main_width).toBe(60)
    expect(checkoutTemplate(theme)).toBe('classic')
  })
})
