// The county of a store for the editorial Locations page . The API gives none, so it is told by the city of the
// address, and only for an address in Michigan ("…, Troy, MI 48083, USA"): another state's "Troy" is not Oakland. Pure.
import { cityOf } from '../Landing/sections/FranchiseHome/geo'

// shortcut: the cities of the one franchise that has Michigan stores; a city not listed counts as "Elsewhere". Add a city (or
// another state's table) when a franchise opens in it.
const MICHIGAN = {
  Macomb: ['Center Line', 'Chesterfield', 'Clinton Township', 'Fraser', 'Harrison Township', 'Macomb', 'New Baltimore', 'Richmond', 'Romeo', 'Shelby Township', 'St. Clair Shores', 'Sterling Heights', 'Utica', 'Warren', 'Washington'],
  Oakland: ['Auburn Hills', 'Clarkston', 'Hazel Park', 'Holly', 'Keego Harbor', 'Rochester', 'Rochester Hills', 'Troy', 'Waterford'],
  Wayne: ['Canton', 'Grosse Pointe Park', 'Livonia', 'Romulus']
}

const BY_CITY = new Map(Object.entries(MICHIGAN).flatMap(([county, cities]) => cities.map((city) => [city.toLowerCase(), county])))
// the state of an address: "MI" or "MI 48083", the part before the country (or the last)
const IN_MICHIGAN = /,\s*MI(\s+\d{5}(-\d{4})?)?\s*(,\s*(USA|US|United States))?\s*$/i

/** The Michigan county of an address ('Macomb', 'Oakland', 'Wayne'), or null when it is not one of them. */
export const countyOf = (address) => {
  if (!IN_MICHIGAN.test(String(address || ''))) return null
  return BY_CITY.get(cityOf(address).toLowerCase()) || null
}

/** The key of the stores with no county among the areas. */
export const ELSEWHERE = 'elsewhere'

/** The key of the area a store is in. */
export const areaOf = (store) => countyOf(store?.address) || ELSEWHERE

/**
 * The areas the stores fall into: `[{ key, count, cities }]`, the counties by name and "elsewhere" last, `cities` those of its
 * stores, each once and sorted. [] when no store has a county: there is nothing to filter by.
 */
export const areasOf = (stores) => {
  const areas = new Map()
  for (const store of stores || []) {
    const key = areaOf(store)
    const area = areas.get(key) || { key, count: 0, cities: new Set() }
    area.count += 1
    const city = cityOf(store.address)
    if (city) area.cities.add(city)
    areas.set(key, area)
  }
  if (!areas.size || (areas.size === 1 && areas.has(ELSEWHERE))) return []
  return [...areas.values()]
    .sort((a, b) => Number(a.key === ELSEWHERE) - Number(b.key === ELSEWHERE) || a.key.localeCompare(b.key))
    .map((area) => ({ ...area, cities: [...area.cities].sort((a, b) => a.localeCompare(b)) }))
}
