import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how a content page of the CMS (terms, privacy, FAQ...) is drawn.
export const CMS_PAGE = 'cms_page'

// `reading`: the page as it is, clean: its title, its date and a column that reads well. `document`: the same with a
// breadcrumb, an index of its sections (from three), the minutes to read and a way out to the help and the other pages
// (the default).
export const CMS_PAGE_TEMPLATE_READING = 'reading'
export const CMS_PAGE_TEMPLATE_DOCUMENT = 'document'

const TEMPLATES = [CMS_PAGE_TEMPLATE_READING, CMS_PAGE_TEMPLATE_DOCUMENT]

// The design of a content page, by `components.cms_page.base.template`. A theme without it, or with a value this code
// does not know, is `document`, the schema's default.
export const cmsPageTemplate = (theme) => {
  // Development only: `?cms_page_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('cms_page_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : themeValue(theme, CMS_PAGE, 'base.template')
  return TEMPLATES.includes(template) ? template : CMS_PAGE_TEMPLATE_DOCUMENT
}
