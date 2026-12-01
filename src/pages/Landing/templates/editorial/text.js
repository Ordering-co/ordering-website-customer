import { orderMenuCategories, pickLeadDish } from '../../landingReads'
import { cityOf } from '../../sections/FranchiseHome/geo'

// What the "Editorial" home reads from the main store's data. Pure: no React, no window.

/** The most tiles the menu's grid has: the rest of the menu is one tap away behind "See all N items". */
export const MAX_TILES = 11
/** The most trays the catering band shows. */
export const MAX_TRAYS = 3

/** The photo of a list of dishes: the lead dish's among those that have one; null when none has. */
export const photoOf = (dishes) => pickLeadDish((dishes || []).filter((dish) => dish?.image))?.image || null

/** How many items the menu has (the sum of its categories' counts). */
export const menuTotal = (categories) => (categories || []).reduce((sum, category) => sum + (Number(category.count) || 0), 0)

/**
 * The tiles of the menu's grid: the categories in the home page's order (the main dishes first) that have a photo (the
 * one of their lead dish); a category without one does not enter.
 * @param {Array<{ id, name, count, dishes }>} categories `useStoreLanding(...).menu.data`
 */
export const menuTiles = (categories) => orderMenuCategories(categories || [])
  .map((category) => ({ id: category.id, name: category.name, image: photoOf(category.dishes) }))
  .filter((tile) => tile.image)
  .slice(0, MAX_TILES)

// what the tiles beside the big one hold (a block of two columns by two rows), by how many tiles are left
const BESIDE = { 1: ['big'], 2: ['wide', 'wide'], 3: ['normal', 'normal', 'wide'] }
// the last, short row of four columns, by how many tiles it holds
const LAST_ROW = { 1: ['full'], 2: ['wide', 'wide'], 3: ['wide', 'normal', 'normal'] }

/**
 * The shape of each tile of a grid of four columns (two on a phone) that never has a hole: one `big` (two by two), the
 * rest `normal` (one cell), `wide` (two columns) or `full` (all of them). Seven tiles are the big one, four normal and two wide.
 * @param {number} count how many tiles
 * @returns {Array<'big'|'normal'|'wide'|'full'>}
 */
export const tilePlan = (count) => {
  if (count < 1) return []
  if (count === 1) return ['full']
  const rest = count - 1
  const beside = rest >= 4 ? ['normal', 'normal', 'normal', 'normal'] : BESIDE[rest]
  const after = rest - beside.length
  const left = after % 4
  return ['big', ...beside, ...Array(after - left).fill('normal'), ...(LAST_ROW[left] || [])]
}

/**
 * The dishes of the catering band: the meal deals with a photo, up to three; when there is room and a deal has none, the
 * first of those closes the row as the accent card, with no photo.
 * @param {Array<{ dishes: object[] }>} categories `useStoreLanding(...).deals.data`
 */
export const trays = (categories) => {
  const dishes = (categories || []).flatMap((category) => category.dishes || [])
  const picked = dishes.filter((dish) => dish.image).slice(0, MAX_TRAYS)
  const plain = dishes.find((dish) => !dish.image)
  return picked.length < MAX_TRAYS && plain ? [...picked, plain] : picked
}

/**
 * A link the brand wrote, only if it can be followed: an http(s) address, a path of this site, `mailto:` or `tel:`, with no
 * space, control character or backslash (a browser reads `/\evil.test` as `//evil.test`); '' otherwise (never `javascript:`).
 */
const FOLLOWABLE = /^(https?:\/\/[^\s\\\p{Cc}]+|\/(?![/\\])[^\s\\\p{Cc}]*|mailto:[^\s\p{Cc}]+|tel:[^\s\p{Cc}]+)$/iu
export const safeHref = (value) => {
  const url = String(value ?? '').trim()
  return FOLLOWABLE.test(url) ? url : ''
}

/** The paragraphs of a text (one per line). */
export const paragraphs = (text) => String(text || '').split(/\n+/).map((line) => line.trim()).filter(Boolean)

// a category of the menu that reads as food for a group: party packs, trays, platters, family meals
const GROUP = /party|catering|tray|platter|family|group/i

/**
 * What the catering band shows and what is left for the menu's grid. The band's dishes are the meal deals and the menu's
 * categories that read as for a group (a store whose party packs are an ordinary category has no "deals"); a category whose
 * dishes the band shows leaves the grid, so nothing is told twice.
 * @param {Array} menu `useStoreLanding(...).menu.data`
 * @param {Array} deals `useStoreLanding(...).deals.data`
 * @returns {{ trays: object[], grid: Array }} the band's dishes and the menu's categories for the grid
 */
export const cateringOf = (menu, deals) => {
  const all = menu || []
  const shown = trays([...(deals || []), ...all.filter((category) => GROUP.test(category.name || ''))])
  const used = new Set(shown.map((dish) => dish.id))
  return { trays: shown, grid: all.filter((category) => !(GROUP.test(category.name || '') && (category.dishes || []).some((dish) => used.has(dish.id)))) }
}

// a dish whose own name says it feeds a group by its size: 12 pieces or more, the 24" sub, a large salad
const GROUP_SIZE = /\b(1[2-9]|[2-9]\d)\s*-?\s*(pc|pcs|pieces?)\b|\b24\s*(["”″]|-?\s*inch)|\blarge\b.*\bsalad\b/i
/** The most dishes a category that is not for a group brings to the catering page, so a long list (six large salads) does not take it over. */
export const MAX_PER_CATEGORY = 3

/**
 * What the catering page sells , the same packs as the home's band (`cateringOf`) and more: every dish of the
 * deals and of a category for a group (`GROUP`), plus the other categories' dishes whose name says they are for one
 * (`GROUP` or `GROUP_SIZE`), at most `MAX_PER_CATEGORY` of each of those. A dish with no photo enters only from a deal or
 * a group category, after its category's ones with a photo. In the menu's order, each once.
 * shortcut: the menu is the one `fetchMenu` reads (the first order type with dishes), not the order's type or moment; a
 * franchise whose trays change by type or live only in a catering menu needs the read to take them.
 * @param {Array} menu `useStoreLanding(...).menu.data`
 * @param {Array} deals `useStoreLanding(...).deals.data`
 */
export const cateringDishes = (menu, deals) => {
  const seen = new Set()
  return [
    ...(menu || []).map((category) => ({ category, whole: GROUP.test(category.name || '') })),
    ...(deals || []).map((category) => ({ category, whole: true }))
  ].flatMap(({ category, whole }) => (category.dishes || [])
    .filter((dish) => !seen.has(dish.id) && (whole || (dish.image && (GROUP.test(dish.name || '') || GROUP_SIZE.test(dish.name || '')))))
    .sort((a, b) => Number(!a.image) - Number(!b.image))
    .slice(0, whole ? undefined : MAX_PER_CATEGORY)
    .map((dish) => { seen.add(dish.id); return dish }))
}

/** Up to `max` cities of the stores' addresses, each once, in order; [] when the addresses do not tell a city (never the stores' names). */
export const citiesOf = (stores, max = 6) => {
  const seen = new Set()
  const cities = []
  for (const store of stores || []) {
    const city = cityOf(store.address)
    const key = city.toLocaleLowerCase()
    if (!city || seen.has(key)) continue
    seen.add(key)
    cities.push(city)
    if (cities.length === max) break
  }
  return cities
}
