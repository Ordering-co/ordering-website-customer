import { useMemo } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { cmsOutline, cmsReadingMinutes, demoteCmsH1, stripCmsTitle, wrapCmsTables } from './cmsHtml'

export const CMS_LOADING = 'loading'
export const CMS_MISSING = 'missing'
export const CMS_READY = 'ready'

/**
 * What the controller's `cmsState` says: the page does not exist (`error`), is still arriving, or is there. A page
 * has arrived when the controller set its body or its name (it sets both, null when the page has none).
 */
export const cmsViewState = (cmsState) => {
  if (cmsState.error) return CMS_MISSING
  if (cmsState.loading || (cmsState.body == null && cmsState.name === undefined)) return CMS_LOADING
  return CMS_READY
}

// "Updated on …": the API's `updated_at` ("2024-05-20 21:35:49", UTC) in the language of the site, null if it has none. The
// SDK's `Page` model turns it into a Date (read in the browser's time zone; the epoch when the page has none), so a Date is used as it
// comes; a string is read as UTC.
const formatUpdated = (value, code) => {
  if (!value) return null
  const text = String(value)
  const date = value instanceof Date ? value : new Date(/[zZ]$|[+-]\d\d:?\d\d$/.test(text) ? text : `${text.replace(' ', 'T')}Z`)
  // (`new Date(null)` is the SDK's date for a page that has none: the epoch, not a date it was updated)
  if (Number.isNaN(date.getTime()) || date.getTime() <= 0) return null
  try {
    return new Intl.DateTimeFormat(code, { dateStyle: 'long' }).format(date)
  } catch (e) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'long' }).format(date)
  }
}

/**
 * The page of the controller's `cmsState`, ready to draw in either design: its `title` (the page's name; the SEO
 * title the page gave, else "Pages", when the API sends none), its HTML clean of the owner's styles (with no first
 * heading that only repeats the title, no h1 but the title's, an id on each section and each table in a box that
 * scrolls), the `headings` of its sections for an index, the `minutes` it takes to read and the `updated` date
 * (null without one).
 */
export const useCmsPage = (cmsState, pageTitle) => {
  const [languageState, t] = useLanguage()
  const code = languageState?.language?.code
  const title = cmsState.name || pageTitle || t('PAGES', 'Pages')
  const tableLabel = t('CMS_PAGE_TABLE', 'Table')
  const { body, updated_at: updatedAt } = cmsState

  return useMemo(() => {
    // each step cleans its input: the page's HTML is safe whichever of them runs on it
    const { html, headings } = cmsOutline(demoteCmsH1(stripCmsTitle(body, title)))
    return {
      title,
      html: wrapCmsTables(html, tableLabel),
      headings,
      minutes: cmsReadingMinutes(html),
      updated: formatUpdated(updatedAt, code)
    }
  }, [body, title, tableLabel, updatedAt, code])
}
