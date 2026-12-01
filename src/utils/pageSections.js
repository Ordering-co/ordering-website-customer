export const LEGAL_SLUGS = ['privacy', 'terms', 'accessibility']

/** The section types that read the project's live data (stores, hours, menu) on every visit (api-core docs/full-website-content.md). */
export const LIVE_SECTION_TYPES = ['store_finder', 'store_card', 'catering_menu', 'call_store', 'brand_numbers']

/** Whether a page's visible sections read live data: the Worker then reads the home's data to paint them on the server. */
export const pageHasLiveSections = (sections) => sectionsToPaint(sections).some(({ type }) => LIVE_SECTION_TYPES.includes(type))

/**
 * The sections to paint, in order: the visible ones (`visible: false` is out; the API already leaves them out of
 * the public page) by `order`, a tie in the order of the list.
 */
export const sectionsToPaint = (sections) => (Array.isArray(sections) ? sections : [])
  .map((section, index) => ({ section, index }))
  .filter(({ section }) => section && typeof section === 'object' && section.visible !== false)
  .sort((a, b) => ((Number(a.section.order) || 0) - (Number(b.section.order) || 0)) || a.index - b.index)
  .map(({ section }) => section)
