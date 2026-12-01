// The contract of the page preview (`/__preview/page`) with the Dashboard that frames it. Pure: no React, no window.
//
//   Dashboard -> site  { type: 'ordering:page-preview', page: { slug, name, sections, translations } }   (every edit; the last one wins)
//   site -> Dashboard  { type: 'ordering:page-preview-ready' }                                         (once, when the page listens)
//   site -> Dashboard  { type: 'ordering:page-preview-error', message }                                (the page could not be read or drawn)
//
// `page` is the Builder's own shape (`sites/{site_id}/pages`): the texts of a section are in `translations[language].section_texts[id]`
// and the name in `translations[language].name`.

export const PREVIEW_MESSAGE = 'ordering:page-preview'
export const PREVIEW_READY = 'ordering:page-preview-ready'
export const PREVIEW_ERROR = 'ordering:page-preview-error'

const isObject = (value) => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * The page the site draws from what the Dashboard sent: `{ slug, name, sections: [{ ...section, text }] }`, as `GET site_content/pages/{slug}`
 * answers it. Each text, and the name, comes from the first of `languages` (the current one, then the default; then the first the page has)
 * that has it. Throws when `payload` is not a page.
 * @param {object} payload the Builder's page
 * @param {Array<string|undefined>} languages the codes to read in, in order of preference
 */
export const previewPageOf = (payload, languages = []) => {
  if (!isObject(payload) || (payload.sections !== undefined && !Array.isArray(payload.sections))) throw new Error('The page to preview is not valid')
  const translations = isObject(payload.translations) ? payload.translations : {}
  const order = [...languages.filter(Boolean), ...Object.keys(translations)].map((code) => translations[code]).filter(isObject)
  const name = order.map((translation) => translation.name).find((value) => typeof value === 'string' && value.trim())
  return {
    slug: typeof payload.slug === 'string' ? payload.slug : '',
    name: name ?? (typeof payload.name === 'string' ? payload.name : ''),
    sections: (payload.sections ?? [])
      .filter((section) => isObject(section) && section.id !== undefined)
      .map((section) => {
        const text = order.map((translation) => translation.section_texts?.[section.id]).find(isObject)
        return { ...section, text: text ?? (isObject(section.text) ? section.text : {}) }
      })
  }
}

const originOf = (value) => {
  try {
    const { origin } = new URL(String(value).trim())
    // an opaque origin (data:, file:, a sandboxed frame) is serialized 'null': never a Dashboard
    return origin === 'null' ? null : origin
  } catch {
    return null
  }
}

/**
 * The origins whose messages the preview takes: the Dashboards it knows (`defaults`), the ones of `settings.page_preview_origins`
 * (a list, or a comma-separated string) and, in development only, any `http://localhost:<port>`. Entries that are not URLs are dropped.
 */
export const previewOrigins = (settings, defaults = []) => {
  const configured = settings?.page_preview_origins
  const list = Array.isArray(configured) ? configured : typeof configured === 'string' ? configured.split(',') : []
  return [...new Set([...defaults, ...list].map(originOf).filter(Boolean))]
}

/** Whether a message from `origin` is taken: an allowed origin, or (`dev`) a localhost one. */
export const isPreviewOrigin = (origin, allowed, dev = false) => (
  allowed.includes(origin) || (dev && /^http:\/\/localhost(:\d+)?$/.test(String(origin)))
)

/** The allowed origin of the page that framed this one (`document.referrer`), or null: where the ready message goes. */
export const referrerOrigin = (referrer, allowed, dev = false) => {
  const origin = originOf(referrer)
  return origin && isPreviewOrigin(origin, allowed, dev) ? origin : null
}
