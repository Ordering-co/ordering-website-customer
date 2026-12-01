import { afterEach, describe, expect, it } from 'vitest'
import { buildAppTheme } from '~/utils/appTheme'
import { schemaDefault, schemaOptions } from '~/utils/themeSchema'
import { defaultTheme } from '../../../styles/__tests__/themeTestUtils'
import { cmsPageTemplate } from '../cmsPageTemplate'

const withTemplate = (base) => ({
  ...defaultTheme,
  values: {
    ...defaultTheme.values,
    components: { ...defaultTheme.values.components, cms_page: { base } }
  }
})

describe('cmsPageTemplate', () => {
  afterEach(() => window.history.replaceState(null, '', '/'))

  it('a theme without the key is the document with an index', () => {
    expect(cmsPageTemplate(withTemplate({}))).toBe('document')
  })

  it('a value it does not know falls to the document with an index', () => {
    expect(cmsPageTemplate(withTemplate({ template: 'grid' }))).toBe('document')
    expect(cmsPageTemplate(withTemplate({ template: null }))).toBe('document')
    expect(cmsPageTemplate(withTemplate({ template: 42 }))).toBe('document')
  })

  it('reads each value the theme forces', () => {
    expect(cmsPageTemplate(withTemplate({ template: 'reading' }))).toBe('reading')
    expect(cmsPageTemplate(withTemplate({ template: 'document' }))).toBe('document')
  })

  it('in development, ?cms_page_template= forces a design over the theme\'s; a value it does not know is ignored', () => {
    window.history.replaceState(null, '', '/pages/terms?cms_page_template=reading')
    expect(cmsPageTemplate(withTemplate({ template: 'document' }))).toBe('reading')
    window.history.replaceState(null, '', '/pages/terms?cms_page_template=grid')
    expect(cmsPageTemplate(withTemplate({ template: 'reading' }))).toBe('reading')
  })
})

// What the app's own theme (the engine's buildAppTheme, with the schema and the compiled theme of this checkout) says
// for the key.
describe('cms_page.base.template, read from the engine\'s theme', () => {
  const built = (base) => buildAppTheme(null, { version: 2, values: { components: { cms_page: { base } } } })

  it('the schema default is document, listed with reading', () => {
    expect(schemaDefault('components.cms_page.base.template')).toBe('document')
    expect(schemaOptions('components.cms_page.base.template')).toEqual(['reading', 'document'])
  })

  it('a theme that saved nothing is document, and reading reaches the helper', () => {
    expect(cmsPageTemplate(built({}))).toBe('document')
    expect(cmsPageTemplate(built({ template: 'reading' }))).toBe('reading')
  })
})
