import { registerPageSection } from '~ui/src/components/PageSections/registry'
import { BrandNumbers } from './BrandNumbers'
import { CateringMenu } from './CateringMenu'
import { StepsSection, Timeline } from './ListSections'
import { StoreFinder } from './StoreFinder'
import { CallStore, StoreCardSection } from './StoreSections'

/**
 * The seven live sections of a page (api-core docs/full-website-content.md): they read the project's stores, hours and menu
 * through the home's cached hooks, so they work on any page (`/page/:slug` and the pages of `/locations`, `/contact`…) and
 * with any home. Importing this module registers them: the browser's pages load it when one of them has a live section (useLiveSections.js),
 * the server render imports it (src/pages/Landing/ssr/render.jsx), and nothing the home loads imports it.
 */
export const LIVE_SECTIONS = {
  store_finder: StoreFinder,
  store_card: StoreCardSection,
  catering_menu: CateringMenu,
  call_store: CallStore,
  brand_numbers: BrandNumbers,
  timeline: Timeline,
  steps: StepsSection
}

Object.entries(LIVE_SECTIONS).forEach(([type, Component]) => registerPageSection(type, Component))
