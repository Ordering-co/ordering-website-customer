import { describe, expect, it } from 'vitest'
import { isPreviewOrigin, previewOrigins, previewPageOf, referrerOrigin } from '../previewPage'
import { isPagePreviewPath } from '../previewRoute'

// The Builder's page (`sites/{site_id}/pages`): the texts and the name live in the translations
const builderPage = {
  id: 7,
  site_id: 3,
  slug: 'contact',
  name: 'Contact',
  sections: [
    { id: 'intro', type: 'rich_text', order: 1, visible: true, settings: {} },
    { id: 'order', type: 'order_cta', order: 0, visible: false, settings: {} }
  ],
  translations: {
    en: { name: 'Contact us', section_texts: { intro: { title: 'Hello', body: 'Call us.' }, order: { label: 'Order now' } } },
    es: { name: 'Contáctanos', section_texts: { intro: { title: 'Hola' } } }
  }
}

describe('previewPageOf', () => {
  it('turns the Builder\'s page into the public one in the current language', () => {
    const page = previewPageOf(builderPage, ['es', 'en'])
    expect(page.slug).toBe('contact')
    expect(page.name).toBe('Contáctanos')
    expect(page.sections.map((section) => [section.id, section.text])).toEqual([['intro', { title: 'Hola' }], ['order', { label: 'Order now' }]])
    // what the Builder says of the section stays (its order and visibility are the draft's)
    expect(page.sections[1]).toMatchObject({ type: 'order_cta', order: 0, visible: false })
  })

  it('falls back to the default language, then to the first language the page has', () => {
    expect(previewPageOf(builderPage, ['fr', 'en']).name).toBe('Contact us')
    expect(previewPageOf(builderPage, ['fr', 'de']).sections[0].text).toEqual({ title: 'Hello', body: 'Call us.' })
    expect(previewPageOf({ ...builderPage, translations: { de: { name: 'Kontakt', section_texts: { intro: { title: 'Hallo' } } } } }, ['fr', 'en']).name).toBe('Kontakt')
  })

  it('has the name of the page and no text when the translations say nothing', () => {
    const page = previewPageOf({ slug: 'contact', name: 'Contact', sections: [{ id: 'intro', type: 'rich_text' }] }, ['en'])
    expect(page).toEqual({ slug: 'contact', name: 'Contact', sections: [{ id: 'intro', type: 'rich_text', text: {} }] })
  })

  it('keeps the text a section already carries (the public shape) when the translations have none', () => {
    const page = previewPageOf({ slug: 'a', name: 'A', sections: [{ id: 'x', type: 'rich_text', text: { title: 'Public' } }] }, ['en'])
    expect(page.sections[0].text).toEqual({ title: 'Public' })
  })

  it('has no sections for a page without them', () => {
    expect(previewPageOf({ slug: 'a', name: 'A' }, ['en']).sections).toEqual([])
  })

  it.each([null, undefined, 'page', [], { sections: 'x' }])('throws for something that is not a page (%j)', (payload) => {
    expect(() => previewPageOf(payload, ['en'])).toThrow()
  })
})

describe('previewOrigins', () => {
  it('joins the known Dashboards with the configured list, as origins, once each', () => {
    const origins = previewOrigins({ page_preview_origins: ['https://builder.example.com/some/path', 'https://dashboard.ordering.co', 'nonsense'] }, ['https://dashboard.ordering.co/', undefined])
    expect(origins).toEqual(['https://dashboard.ordering.co', 'https://builder.example.com'])
  })

  it('drops the opaque origin \'null\' (data:, file:) from the list', () => {
    expect(previewOrigins({ page_preview_origins: ['data:text/html,x', 'file:///a', 'https://a.example.com'] }, ['null'])).toEqual(['https://a.example.com'])
    expect(referrerOrigin('data:text/html,x', ['null'])).toBeNull()
  })

  it('takes a comma-separated list too, and nothing when there is none', () => {
    expect(previewOrigins({ page_preview_origins: 'https://a.example.com, https://b.example.com' })).toEqual(['https://a.example.com', 'https://b.example.com'])
    expect(previewOrigins({})).toEqual([])
    expect(previewOrigins(undefined, ['https://dashboard.ordering.co'])).toEqual(['https://dashboard.ordering.co'])
  })
})

describe('isPreviewOrigin', () => {
  const allowed = ['https://dashboard.ordering.co']

  it('takes the allowed origins only', () => {
    expect(isPreviewOrigin('https://dashboard.ordering.co', allowed)).toBe(true)
    expect(isPreviewOrigin('https://evil.example.com', allowed)).toBe(false)
    expect(isPreviewOrigin('https://dashboard.ordering.co.evil.com', allowed)).toBe(false)
    expect(isPreviewOrigin('http://dashboard.ordering.co', allowed)).toBe(false)
    expect(isPreviewOrigin('null', allowed)).toBe(false)
    expect(isPreviewOrigin(undefined, allowed)).toBe(false)
  })

  it('takes localhost in development only', () => {
    expect(isPreviewOrigin('http://localhost:5173', allowed, true)).toBe(true)
    expect(isPreviewOrigin('http://localhost', allowed, true)).toBe(true)
    expect(isPreviewOrigin('http://localhost:5173', allowed, false)).toBe(false)
    expect(isPreviewOrigin('https://localhost:5173', allowed, true)).toBe(false)
    expect(isPreviewOrigin('http://localhost.evil.com', allowed, true)).toBe(false)
  })
})

describe('isPagePreviewPath', () => {
  it('is the preview\'s address with or without a trailing slash, and nothing else', () => {
    expect(['/__preview/page', '/__preview/page/', '/__preview/page//'].map(isPagePreviewPath)).toEqual([true, true, true])
    expect(['/__preview/pages', '/__preview', '/page', '/', '', null, undefined].map(isPagePreviewPath)).toEqual([false, false, false, false, false, false, false])
  })
})

describe('referrerOrigin', () => {
  it('is the origin of the referrer when it is allowed, else null', () => {
    const allowed = ['https://dashboard.ordering.co']
    expect(referrerOrigin('https://dashboard.ordering.co/sites/3/pages', allowed)).toBe('https://dashboard.ordering.co')
    expect(referrerOrigin('https://evil.example.com/x', allowed)).toBeNull()
    expect(referrerOrigin('', allowed)).toBeNull()
  })
})
