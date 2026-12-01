import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { orderDetailsTemplate } from '../orderDetailsTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, order_details: { base } }
  }
})

describe('orderDetailsTemplate', () => {
  it('a theme without the key is the status and receipt design', () => {
    expect(orderDetailsTemplate(withTemplate({}))).toBe('receipt')
  })

  it('a value it does not know falls to the status and receipt design', () => {
    expect(orderDetailsTemplate(withTemplate({ template: 'tabs' }))).toBe('receipt')
    expect(orderDetailsTemplate(withTemplate({ template: null }))).toBe('receipt')
    expect(orderDetailsTemplate(withTemplate({ template: 42 }))).toBe('receipt')
  })

  it('reads each value the theme forces', () => {
    expect(orderDetailsTemplate(withTemplate({ template: 'receipt' }))).toBe('receipt')
    expect(orderDetailsTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(orderDetailsTemplate(withTemplate({ template: 'live' }))).toBe('live')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('order_details.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { order_details: { base } } } })

  it('the schema default is receipt, listed with classic and live', () => {
    expect(schemaDefault('components.order_details.base.template')).toBe('receipt')
    expect(schemaOptions('components.order_details.base.template')).toEqual(['receipt', 'classic', 'live'])
  })

  it('a theme that saved nothing is receipt, and classic and live reach the helper', () => {
    expect(orderDetailsTemplate(built({}))).toBe('receipt')
    expect(orderDetailsTemplate(built({ template: 'classic' }))).toBe('classic')
    expect(orderDetailsTemplate(built({ template: 'live' }))).toBe('live')
  })

  it('an existing theme keeps its other order_details values when the template is missing', () => {
    const theme = built({ progress_size: 'sm' })
    expect(theme.values.components.order_details.base.progress_size).toBe('sm')
    expect(orderDetailsTemplate(theme)).toBe('receipt')
  })
})
