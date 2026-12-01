// The description of `/` of a Full Website when the owner set none (the SEO API's «Online Ordering» is api-core's
// default, not a text of theirs). Pure; the Worker only uses it with the store's data confirmed public (index.js).
import { homeMenu } from '../src/pages/Landing/landingReads.js'
import { capitalizeFirst, inLine, joinList } from '../src/pages/Landing/templates/menu/text.js'

const GENERIC_DESCRIPTIONS = new Set(['online ordering'])
const MAX_SECTIONS = 6

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

/** `description` unless it is empty or the SEO API's default text: the owner's own description, or null. */
export const ownedDescription = (description) => {
  const text = clean(description)
  return text && !GENERIC_DESCRIPTIONS.has(text.toLowerCase()) ? text : null
}

/** The description of the store of a one-store home (single store, or a franchise of one), else null: several stores have no single text. */
export const storeDescription = ({ mode, business, franchiseBusinesses }) => {
  const oneStore = mode === 'single_store' || (mode === 'franchise' && franchiseBusinesses?.length === 1)
  return oneStore ? clean(business?.description) || clean(business?.about) || null : null
}

/** "<Name>. The menu includes A, B and C." from the menu's sections (the FAQ's «What does X serve?» answer), else null. */
export const menuDescription = ({ name, menu, language, t }) => {
  const sections = homeMenu(Array.isArray(menu) ? menu : [], 0).map((category) => capitalizeFirst(inLine(category.name), language)).filter(Boolean)
  const title = clean(name)
  if (!title || !sections.length) return null
  const list = joinList(sections.slice(0, MAX_SECTIONS), language)
  const answer = sections.length > MAX_SECTIONS
    ? t('LANDING_FAQ_SERVE_ANSWER_MORE', 'The menu includes _list_, among other sections.')
    : t('LANDING_FAQ_SERVE_ANSWER', 'The menu includes _list_.')
  return `${title}. ${answer.replace('_list_', () => list)}`
}
