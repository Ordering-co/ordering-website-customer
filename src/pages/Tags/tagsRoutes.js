// `/tags/<slug>`: one page per category of the main store's menu on a Full Website. Pure (no React, no window): the
// browser's page (src/pages/Tags) and the Cloudflare Worker (worker/tagsSsr.js) share it, so the slugs, the title and the
// description are the same on both sides.
import { cityOf, fillTemplate } from '../Landing/landingSeo.js'
import { capitalizeFirst, inLine, joinList, sentenceCase } from '../Landing/templates/menu/text.js'

import { TAGS_PATH } from './tagsRoute.js'

export { TAGS_MODES, TAGS_PATH, tagsRoute } from './tagsRoute.js'

/** The path of a category's page. */
export const tagPath = (slug) => `${TAGS_PATH}/${encodeURIComponent(slug)}`

const clean = (value) => String(value ?? '').trim()

/**
 * A readable slug of a category's name: "UDON & NOODLES 麵" is "udon-noodles" (the suffix in another script, as `inLine` drops it
 * for running text), "Café Crème" is "cafe-creme"; a name with only letters of another script keeps them. Empty for a name with
 * no letter or number.
 */
export const tagSlug = (name) => (inLine(name) || clean(name))
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .normalize('NFC')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, '-')
  .replace(/^-+|-+$/g, '')

/**
 * The pages of a menu (`landingData.menu`: the categories with their dishes): `[{ category, slug }]` in the menu's order. A category with
 * no dish has none. A slug already taken (two categories with the same name) or empty takes the category's id after it.
 * shortcut: the later of two categories with one name changes its slug if the earlier one leaves the menu; give them a stored slug
 * (api-core) when a store needs that to stay still.
 */
export const tagCategories = (menu) => {
  const taken = new Set()
  return (Array.isArray(menu) ? menu : [])
    .filter((category) => category && category.id != null && Array.isArray(category.dishes) && category.dishes.length > 0)
    .map((category) => {
      const own = tagSlug(category.name)
      const slug = own && !taken.has(own) ? own : own ? `${own}-${category.id}` : `category-${category.id}`
      taken.add(slug)
      return { category, slug }
    })
}

// an owner's template that names the category (`{cuisine}`) says something different on each page; one that does not would give
// every category the same title, so the default stands in for it
const namesCuisine = (template) => /\{cuisine\}|_cuisine_/.test(clean(template)) ? template : ''

/**
 * The title and the description of a category's page, with the templates of the home page (`landingSeo`): the owner's
 * `site.seo` template when it names `{cuisine}` (here the category), else the translated defaults ("Best _cuisine_ in _city_ | _name_").
 * One that names something unknown (a city a franchise of several stores has not) is not used; the title is then "<category> · <site>" and
 * the description "<category> · <site>. A, B and C." with its first three dishes.
 * @param {object} args
 * @param {{ name: string, dishes: object[] }} args.category
 * @param {string} [args.name] the site's name (else the store's)
 * @param {object} [args.business] the store (the main one of a franchise)
 * @param {boolean} args.oneStore a single store, or a franchise of one: only then the site has a city
 * @param {{ title?: string, description?: string }} [args.templates] the owner's (`site.seo`)
 * @param {Function} args.t the translator
 * @param {string} [args.language]
 * @returns {{ title: string, description: string }}
 */
export const tagSeo = ({ category, name, business, oneStore, templates, t, language }) => {
  const label = capitalizeFirst(inLine(category.name) || clean(category.name), language)
  const site = clean(name) || clean(business?.name)
  const values = { name: site, cuisine: label, city: oneStore ? cityOf(business) : '' }
  const plain = [label, site].filter(Boolean).join(' · ')
  const dishes = joinList(category.dishes.map((dish) => clean(dish?.name)).filter(Boolean).slice(0, 3), language)
  return {
    title: fillTemplate(namesCuisine(templates?.title), values) || fillTemplate(t('LANDING_SEO_TITLE', 'Best _cuisine_ in _city_ | _name_'), values) || plain,
    description: fillTemplate(namesCuisine(templates?.description), values) ||
      fillTemplate(t('LANDING_SEO_DESCRIPTION', 'Order _cuisine_ online from _name_ in _city_. See the menu, opening hours and how to get your order.'), values) ||
      `${plain}${dishes ? `. ${dishes}.` : ''}`
  }
}

/** The category's name as its page's heading. */
export const tagHeading = (category) => sentenceCase(category.name)
