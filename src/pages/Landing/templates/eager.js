import marketplace from '../sections/marketplace'
import classic from './classic'
import daypart from './daypart'
import deals from './deals'
import editorial from './editorial'
import hospitality from './hospitality'
import magazine from './magazine'
import menu from './menu'
import mosaic from './mosaic'
import neighborhood from './neighborhood'
import partyShoppe from './partyShoppe'
import { registerSections } from './index'

/**
 * Every design, imported statically and registered: for what cannot wait for a chunk. The Worker's server render
 * (src/pages/Landing/ssr/render.jsx, one bundle for workerd) and the tests that paint a real design import it; the browser's
 * home never does, or the whole set would travel with the page again (`pnpm size:entry` measures it).
 */
export const TEMPLATE_SECTIONS = { classic, menu, magazine }

/** The site types that have one map whatever the design: the marketplace's. */
export const MODE_SECTIONS = { marketplace }

// The homes of a franchise (`components.landing.base.franchise_home`): a map of their own, whatever the design says.
export const EDITORIAL_SECTIONS = editorial
export const PARTY_SHOPPE_SECTIONS = partyShoppe
export const DEALS_SECTIONS = deals
export const HOSPITALITY_SECTIONS = hospitality
export const MOSAIC_SECTIONS = mosaic
export const NEIGHBORHOOD_SECTIONS = neighborhood
export const DAYPART_SECTIONS = daypart

Object.entries({ ...TEMPLATE_SECTIONS, marketplace, editorial, party_shoppe: partyShoppe, deals, hospitality, mosaic, neighborhood, daypart })
  .forEach(([key, map]) => registerSections(key, map))
