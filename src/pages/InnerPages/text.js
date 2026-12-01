// What the inner pages read from the sections of their custom page and from the menu. Pure: no React, no window.

/** The page's sections as `{ forms, rest }`: the forms go beside the page's own words, the others under them. */
export const splitForms = (sections) => ({
  forms: sections.filter((section) => section.type === 'form'),
  rest: sections.filter((section) => section.type !== 'form')
})

const DASH = /\s+[-–—]\s+/

/**
 * The stores as options of a list, sorted by label. Stores named "Brand - Place" are listed by their place when two or
 * more share that brand (a list of 49 full names is wider than a phone); any other is its name, with the city of its
 * address (`cityOf`) when the name does not say it.
 * @returns {{ value: string, content: string }[]}
 */
export const storeOptions = (stores, cityOf) => {
  const brandOf = (name) => (DASH.test(name) ? name.split(DASH)[0] : null)
  const brands = (stores || []).map((store) => brandOf(String(store.name))).filter(Boolean)
  const shared = new Set(brands.filter((brand, at) => brands.indexOf(brand) !== at))
  return (stores || []).map((store) => {
    const name = String(store.name)
    const brand = brandOf(name)
    const city = cityOf(store.address)
    let content = name
    if (shared.has(brand)) content = name.slice(brand.length).replace(DASH, '')
    // the one named after the brand alone is told apart by its city
    else if (shared.has(name) && city) content = city
    else if (city && !name.includes(city)) content = `${name} · ${city}`
    return { value: String(store.id), content }
  }).sort((a, b) => a.content.localeCompare(b.content))
}

// A year the story gives as its start, only in these tight shapes (a wrong year would be published as fact): right after
// "since", "est.", "founded"… ("since 1955", "Est. 1987"), or "began in 1955" / "began in Detroit in 1955" (a place of up to
// three capitalized words). "1950s" is a decade, not a year. shortcut: English and Spanish; any other wording gives no year.
const YEAR = '(1[89]\\d{2}|20\\d{2})(?![\\p{L}\\d])'
const SINCE = new RegExp(`(?<!\\p{L})(?:since|est\\.|established|founded|fundad[oa]|desde)(?:\\s+(?:in|en))?\\s+${YEAR}`, 'iu')
// no `i` flag here: it would make a lowercase word pass for a place
const BEGAN = new RegExp(`(?<!\\p{L})(?:[Bb]egan|[Ff]ounded|[Ee]stablished|[Ss]tarted|[Ff]undad[oa]|[Nn]ació|[Cc]omenzó)(?:\\s+(?:in|en)(?:\\s+\\p{Lu}[\\p{L}'’.-]*,?){1,3})?\\s+(?:in|en)\\s+${YEAR}`, 'u')

/** The year the brand's story says it started, or null: no other year of the story is taken for it. */
export const foundedYear = (story) => {
  const text = String(story || '')
  return (text.match(BEGAN) || text.match(SINCE))?.[1] || null
}

// a rich text titled "1962 · The first delivery" is a milestone of that year (docs/website-configuration.md); a range
// ("1990-1995") or a date ("2021-05-01") is not one
const DATED = /^\s*((?:18|19|20)\d{2})\s*[-–—:·|]\s*(?!\d{4}|\d+\s*[-/.])(\S.*)$/

/**
 * The page's sections as `{ milestones, rest }`: each rich text titled "<year> · <what>" is a milestone
 * `{ id, year, title, text }`, sorted by year; a milestone the page does not date does not exist.
 */
export const splitMilestones = (sections) => {
  const milestones = []
  const rest = []
  for (const section of sections) {
    const match = section.type === 'rich_text' ? String(section.text?.title || '').match(DATED) : null
    if (match) milestones.push({ id: section.id, year: match[1], title: match[2].trim(), text: String(section.text?.body || '').trim() })
    else rest.push(section)
  }
  return { milestones: milestones.sort((a, b) => Number(a.year) - Number(b.year)), rest }
}

// a rich text titled "1. Send your inquiry" (or "2) …") is a step of a process (docs/website-configuration.md)
const STEP = /^\s*(\d{1,2})\s*[.)]\s+(\S.*)$/

/**
 * The page's sections as `{ before, steps, after }`: each rich text titled "<number>. <what>" is a step
 * `{ id, number, title, text }`, sorted by its number; `before` and `after` are the other sections around the place of
 * the page's first step, so the process stays where the page puts it.
 */
export const splitSteps = (sections) => {
  const steps = []
  const before = []
  const after = []
  for (const section of sections) {
    const match = section.type === 'rich_text' ? String(section.text?.title || '').match(STEP) : null
    if (match) steps.push({ id: section.id, number: Number(match[1]), title: match[2].trim(), text: String(section.text?.body || '').trim() })
    else (steps.length ? after : before).push(section)
  }
  return { before, steps: steps.sort((a, b) => a.number - b.number), after }
}

/** The lowest price of a list of dishes (a number over zero), or null when none has one. */
export const lowestPrice = (dishes) => {
  const prices = (dishes || []).map((dish) => Number(dish?.price)).filter((price) => Number.isFinite(price) && price > 0)
  return prices.length ? Math.min(...prices) : null
}
