import { Faq } from './Faq'
import { Form } from './Form'
import { AppCta } from './AppCta'
import { Gallery } from './Gallery'
import { Html } from './Html'
import { OrderCta } from './OrderCta'
import { RichText } from './RichText'
import { Video } from './Video.jsx'

export { sectionsToPaint } from '~/utils/pageSections'

/**
 * The sections a custom page (`/page/:slug`, docs/FULL_WEBSITE.md) is made of: a map of the section's `type` (the API's
 * catalog) to a component that takes `{ section }` (`{ id, type, order, visible, settings, text }`).
 *
 * `reviews`, `visit` and `locations` reuse the home
 * page's sections, and `store_finder`, `store_card`, `catering_menu`, `call_store`, `brand_numbers`, `timeline` and `steps` read
 * the project's data (src/pages/PageSections, which registers them when it is imported).
 */
const components = new Map(Object.entries({
  rich_text: RichText,
  gallery: Gallery,
  order_cta: OrderCta,
  app_cta: AppCta,
  html: Html
}))

/** Plugs `Component` in as the painter of the sections of `type` (a later call replaces the earlier one). */
export const registerPageSection = (type, Component) => {
  components.set(type, Component)
}

registerPageSection('faq', Faq)
registerPageSection('form', Form)
registerPageSection('video', Video)

/** The component that paints `type`, or null for a type the page does not know (it paints nothing). */
export const pageSectionComponent = (type) => components.get(type) || null
