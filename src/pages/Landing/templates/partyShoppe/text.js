import { areaOf, areasOf } from '../../../Locations/counties'
import { cityOf } from '../../sections/FranchiseHome/geo'

// What the "Party Shoppe" home reads from the main store's data . Pure: no React, no window.

/** A dish with a price that can be charged: not missing, not zero (a null or empty price is not $0). */
export const hasPrice = (dish) => dish?.price != null && dish.price !== '' && Number(dish.price) > 0

// ---- the trio ----------------------------------------------------------------------

/** How many dishes the trio shows. */
export const TRIO = 3

/**
 * The dishes of the trio: the first of the store's featured dishes that have a photo, each with the name of its category
 * as the kicker ('' when the menu does not say it).
 * @param {Array} featured `useStoreLanding(...).featured.data`
 * @param {Array} menu `useStoreLanding(...).menu.data`
 */
export const trioOf = (featured, menu) => (featured || [])
  .filter((dish) => dish?.image)
  .slice(0, TRIO)
  .map((dish) => ({ ...dish, kicker: (menu || []).find((category) => (category.dishes || []).some((item) => item.id === dish.id))?.name || '' }))

// ---- the party planner ---------------------------------------------------------------

/** Tray pieces a guest eats: a tray of 24 pieces feeds 12 people. */
export const PIECES_PER_PERSON = 2
export const MIN_PEOPLE = 4
export const MAX_PEOPLE = 60
export const PEOPLE_STEP = 2
export const DEFAULT_PEOPLE = 12

const PIECES = /(\d+)\s*(?:pcs?|pieces?|pak)\b/i
const TRAY = /\b(?:tray|platter)\b/i
// a category of the menu that reads as food for a group: party packs, trays, platters, family meals
const GROUP = /party|catering|tray|platter|family|group/i
// the words that size a tray or say what it is for, left out to know what is on it ("24 Pc Party Tray Pizza" and "12 Piece Family Tray Pizza": pizza)
const NOISE = /\b(?:\d+|pcs?|pieces?|pak|tray|platter|party|family|small|medium|large|half|order|single)\b/gi

const kindOf = (name) => String(name || '').replace(NOISE, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLocaleLowerCase()

/**
 * The trays of the menu, by what is on them, and the ready-made packs: `trays` are the dishes whose name says "tray" or
 * "platter" and how many pieces (`pieces`), grouped by `kind` ("pizza", "cheese stix"), the smallest first, one per size
 * (the one with a photo, else the first); `packs` are the dishes of a category for a group that are not trays ("Family Meal
 * Deal"), with or without a photo.
 * @param {Array} menu `useStoreLanding(...).menu.data`
 * @returns {{ trays: Array<{ kind: string, items: object[] }>, packs: object[] }}
 */
export const traysOf = (menu) => {
  const kinds = new Map()
  const packs = []
  for (const category of menu || []) {
    for (const dish of category.dishes || []) {
      const pieces = Number(PIECES.exec(dish.name || '')?.[1])
      if (TRAY.test(dish.name || '') && pieces > 0 && hasPrice(dish)) {
        const kind = kindOf(dish.name)
        const sizes = kinds.get(kind) || new Map()
        const same = sizes.get(pieces)
        if (!same || (!same.image && dish.image)) sizes.set(pieces, { ...dish, pieces })
        kinds.set(kind, sizes)
      } else if (GROUP.test(category.name || '') && hasPrice(dish)) packs.push(dish)
    }
  }
  const trays = [...kinds.entries()].map(([kind, sizes]) => ({ kind, items: [...sizes.values()].sort((a, b) => a.pieces - b.pieces) }))
  return { trays, packs }
}

/**
 * The trays for `people` of one kind: enough pieces for all (`PIECES_PER_PERSON` each) with the least left over, and with the
 * same left over the fewest trays. `items` are that kind's sizes (`traysOf`). [{ dish, qty }].
 */
export const trayCombo = (people, items) => {
  const need = Math.max(1, Math.ceil(people)) * PIECES_PER_PERSON
  const biggest = Math.max(...items.map((item) => item.pieces))
  const limit = need + biggest
  // fewest trays that add up to exactly `sum` pieces (null when no combination does)
  const fewest = Array(limit + 1).fill(null)
  fewest[0] = []
  for (let sum = 1; sum <= limit; sum += 1) {
    for (const item of items) {
      const rest = fewest[sum - item.pieces]
      if (item.pieces <= sum && rest && (!fewest[sum] || rest.length + 1 < fewest[sum].length)) fewest[sum] = [...rest, item]
    }
  }
  for (let sum = need; sum <= limit; sum += 1) {
    if (fewest[sum]) {
      const count = new Map()
      fewest[sum].forEach((item) => count.set(item, (count.get(item) || 0) + 1))
      return [...count.entries()].map(([dish, qty]) => ({ dish, qty })).sort((a, b) => b.dish.pieces - a.dish.pieces)
    }
  }
  return []
}

/** The whole plan for `people`: the combo of each kind of tray, in the menu's order of kinds. */
export const planFor = (people, trays) => trays.flatMap(({ items }) => trayCombo(people, items))

/** What a plan costs. */
export const planTotal = (plan) => plan.reduce((sum, { dish, qty }) => sum + Number(dish.price) * qty, 0)

// ---- the stores by county ----------------------------------------------------------------

/**
 * The stores grouped by area (a county, then "elsewhere"): `[{ key, stores }]` in the order `areasOf` gives, each group's
 * stores by name. With no county to group by (`areasOf` is []) one group `all` holds every store.
 */
export const groupsOf = (stores) => {
  const areas = areasOf(stores)
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''))
  if (!areas.length) return stores?.length ? [{ key: 'all', stores: [...stores].sort(byName) }] : []
  return areas.map(({ key }) => ({ key, stores: stores.filter((store) => areaOf(store) === key).sort(byName) }))
}

// ---- the headline ---------------------------------------------------------------------------

/** The headline cut before its last word, which the hero paints in the accent: `[start, last]` (`last` '' for a one-word headline). */
export const splitHeadline = (headline) => {
  const text = String(headline || '').trim()
  const cut = text.lastIndexOf(' ')
  return cut > 0 ? [text.slice(0, cut + 1), text.slice(cut + 1)] : [text, '']
}

// ---- the stores' names --------------------------------------------------------------------

/** What a store is called in a tight place (the header, a chip): its city when the address says it, else its name. */
export const shopLabel = (store) => cityOf(store?.address) || String(store?.name || '').trim()

/** A shop on a line of a list: "Troy · Rochester Rd" (its city, and the street of its address without the number); its name when the address does not say. */
export const shopLine = (store) => {
  const city = cityOf(store?.address)
  const street = String(store?.address || '').split(',')[0].replace(/^\s*\d+[\w-]*\s+/, '').trim()
  return city && street ? `${city} · ${street}` : (city || String(store?.name || '').trim())
}
