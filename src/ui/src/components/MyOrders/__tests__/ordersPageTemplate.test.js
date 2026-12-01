import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { ordersPageTemplate } from '../ordersPageTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, orders_page: { ...defaultTheme.values.components.orders_page, base } }
  }
})

describe('ordersPageTemplate', () => {
  it('a theme without the key is Now and history', () => {
    expect(ordersPageTemplate(withTemplate({}))).toBe('timeline')
  })

  it('a value it does not know falls to Now and history', () => {
    expect(ordersPageTemplate(withTemplate({ template: 'grid' }))).toBe('timeline')
    expect(ordersPageTemplate(withTemplate({ template: null }))).toBe('timeline')
    expect(ordersPageTemplate(withTemplate({ template: 42 }))).toBe('timeline')
  })

  it('reads each value the theme forces', () => {
    expect(ordersPageTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(ordersPageTemplate(withTemplate({ template: 'timeline' }))).toBe('timeline')
  })

  it('does not read the divider as its design', () => {
    expect(ordersPageTemplate(withTemplate({ divider: 'none' }))).toBe('timeline')
    expect(ordersPageTemplate(withTemplate({ divider: 'none', template: 'classic' }))).toBe('classic')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('orders_page.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { orders_page: { base } } } })

  it('the schema default is timeline, listed with classic', () => {
    expect(schemaDefault('components.orders_page.base.template')).toBe('timeline')
    expect(schemaOptions('components.orders_page.base.template')).toEqual(['classic', 'timeline'])
  })

  it('a theme that saved nothing is timeline, and classic reaches the helper', () => {
    expect(ordersPageTemplate(built({}))).toBe('timeline')
    expect(ordersPageTemplate(built({ template: 'classic' }))).toBe('classic')
  })

  it('an existing theme keeps its divider when the template is missing', () => {
    const theme = built({ divider: 'none' })
    expect(theme.values.components.orders_page.base.divider).toBe('none')
    expect(ordersPageTemplate(theme)).toBe('timeline')
  })
})
