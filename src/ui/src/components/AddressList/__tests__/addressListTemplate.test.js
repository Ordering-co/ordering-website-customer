import { describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { addressListTemplate } from '../addressListTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, address_list: { base } }
  }
})

describe('addressListTemplate', () => {
  it('a theme without the key is the refined list', () => {
    expect(addressListTemplate(withTemplate({}))).toBe('classic')
  })

  it('a value it does not know falls to the refined list', () => {
    expect(addressListTemplate(withTemplate({ template: 'grid' }))).toBe('classic')
    expect(addressListTemplate(withTemplate({ template: null }))).toBe('classic')
    expect(addressListTemplate(withTemplate({ template: 42 }))).toBe('classic')
  })

  it('reads each value the theme forces', () => {
    expect(addressListTemplate(withTemplate({ template: 'classic' }))).toBe('classic')
    expect(addressListTemplate(withTemplate({ template: 'map_list' }))).toBe('map_list')
  })

  it('does not read where the list opens (base.layout) as its design', () => {
    expect(addressListTemplate(withTemplate({ layout: 'new_page' }))).toBe('classic')
    expect(addressListTemplate(withTemplate({ layout: 'popover', template: 'map_list' }))).toBe('map_list')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('address_list.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { address_list: { base } } } })

  it('the schema default is classic, listed with map_list', () => {
    expect(schemaDefault('components.address_list.base.template')).toBe('classic')
    expect(schemaOptions('components.address_list.base.template')).toEqual(['classic', 'map_list'])
  })

  it('a theme that saved nothing is classic, and map_list reaches the helper', () => {
    expect(addressListTemplate(built({}))).toBe('classic')
    expect(addressListTemplate(built({ template: 'map_list' }))).toBe('map_list')
  })

  it('an existing theme keeps where the list opens when the template is missing', () => {
    const theme = built({ layout: 'new_page' })
    expect(theme.values.components.address_list.base.layout).toBe('new_page')
    expect(addressListTemplate(theme)).toBe('classic')
  })
})
