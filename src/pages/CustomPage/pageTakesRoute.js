import { LIVE_SECTION_TYPES, sectionsToPaint } from '../../utils/pageSections.js'

// Apart from utils/pageSections.js (which App's entry carries) so that the entry does not: only the chunks of CustomPage and of the five
// fixed pages and the Worker take it (`pnpm size:entry`, the CI limit is tight).

/** The new section types: a Pages page with one of them takes over `/locations`, `/catering`, `/contact`, `/our-story` or `/franchising`. */
export const TAKEOVER_SECTION_TYPES = [...LIVE_SECTION_TYPES, 'timeline', 'steps']

/**
 * Whether a Pages page replaces the fixed page of its address (`/locations`, `/catering`, `/contact`, `/our-story`, `/franchising`): only when it
 * has a visible section of a new type. Without one the fixed page stays and the page's sections go under it, as before . The client
 * (PageOrFixed, CustomPage's canonical) and the Worker (customPageSsr) all ask this, so the server's markup and the client agree.
 */
export const pageTakesRoute = (page) => sectionsToPaint(page?.sections).some(({ type }) => TAKEOVER_SECTION_TYPES.includes(type))
