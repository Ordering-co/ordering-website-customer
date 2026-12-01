// The title and description of the home page of a Full Website (docs/SEO_METADATA.md), shared by the Worker (the initial
// HTML) and the app (LandingHead), so both say the same. Pure: no React, no window.
import { homeMenu } from './landingReads.js'
import { capitalizeFirst, inLine } from './templates/menu/text.js'

const clean = (value) => String(value ?? '').trim()
// the owner writes `{name}`; the translated defaults carry the catalog's `_name_`
const PLACEHOLDER = /\{(cuisine|city|name)\}|_(cuisine|city|name)_/g

/** `template` with its placeholders filled; null when it is empty or names something the page does not know. */
export const fillTemplate = (template, values) => {
  let missing = false
  const text = clean(template).replace(PLACEHOLDER, (_match, braced, underscored) => {
    const value = clean(values[braced || underscored])
    if (!value) missing = true
    return value
  })
  return text && !missing ? text : null
}

// a menu section that does not name a kind of food
const NOT_A_CUISINE = /\b(menu|special|specials|lunch|dinner|breakfast|brunch|new|popular|featured|best|other|others|food|kids)\b/i

/** The kind of food: the store's own business type or tag, else its menu's first section of food that names one. */
export const cuisineOf = (business, menu, language) => {
  const own = [business?.types, business?.tags]
    .flatMap((list) => (Array.isArray(list) ? list : []))
    .map((item) => clean(typeof item === 'string' ? item : item?.name))
    .find(Boolean)
  if (own) return own
  const section = homeMenu(Array.isArray(menu) ? menu : [], 0).map((category) => inLine(category.name)).find((name) => name && !NOT_A_CUISINE.test(name))
  return section ? capitalizeFirst(section, language) : ''
}

/** The store's city: the address's own, else the delivery city it is in (not a project's placeholder, "Default city"). */
export const cityOf = (business) => [business?.locality, business?.city_name, business?.city?.name]
  .map(clean)
  .find((name) => name && !/\bdefault\b/i.test(name)) || ''

/**
 * @param {object} args
 * @param {'single_store'|'franchise'|'marketplace'} args.mode
 * @param {string} args.name the site's name (else the store's)
 * @param {object} [args.business] the store (the main one of a franchise), as fetchBusiness reads it
 * @param {object[]} [args.menu] its menu by categories
 * @param {object[]} [args.stores] the franchise's stores: with more than one there is no single city
 * @param {{ title?: string, description?: string }} [args.templates] the owner's (`site.seo`)
 * @param {string} [args.siteDescription] the description the site already has (the owner's text)
 * @param {Function} args.t the translator
 * @param {string} [args.language]
 * @returns {{ title: string|null, description: string|null }} the title: the owner's template, else the default one; the
 *   description: the owner's template, else the site's own description, else the default one. A template that names
 *   something the page does not know is not used. null: the page keeps what it has.
 */
export const landingSeo = ({ mode, name, business, menu, stores, templates, siteDescription, t, language }) => {
  const oneStore = mode === 'single_store' || (mode === 'franchise' && stores?.length === 1)
  const values = {
    name: clean(name) || clean(business?.name),
    cuisine: mode === 'marketplace' ? '' : cuisineOf(business, menu, language),
    city: oneStore ? cityOf(business) : ''
  }
  return {
    title: fillTemplate(templates?.title, values) || fillTemplate(t('LANDING_SEO_TITLE', 'Best _cuisine_ in _city_ | _name_'), values),
    description: fillTemplate(templates?.description, values) || clean(siteDescription) ||
      fillTemplate(t('LANDING_SEO_DESCRIPTION', 'Order _cuisine_ online from _name_ in _city_. See the menu, opening hours and how to get your order.'), values)
  }
}
