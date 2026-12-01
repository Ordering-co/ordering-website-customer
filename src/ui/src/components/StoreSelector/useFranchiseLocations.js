import { useState } from 'react'
import { useTheme } from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import settings from '~/config'
import { franchiseSlug } from '~/utils/siteSettings'
import { franchiseOf } from '~/pages/Landing/useFranchiseStores'
import { readPage, seedResource, useResource } from '~/pages/Landing/useStoreLanding'
import { LOCATION_PARAMS } from './locationParams'

/**
 * Every store of the site's franchise with what the store selector and `/locations` show:
 * `{ id, name, slug, address, location, schedule, timezone, logo, open, today, phone, online_ordering, city }`
 * (api-core `FranchiseController@businesses`, anonymous; it already leaves out the stores that are disabled or have no
 * menu). `online_ordering` comes with implementation notes and `city` is not always there: a store without them takes orders
 * online and has no city.
 *
 * `useFranchiseLocations() → { data, loading, error, retry, franchiseId }` as `useFranchiseStores`: `data` is null until the
 * stores arrive, then a list (each store once); idle (nothing is asked, `data` null) when the site has no franchise.
 * One cache with the landing's reads, under its own key (these fields differ from `STORE_PARAMS`).
 *
 * `franchises/<id>/businesses` only takes the INTEGER id (a slug answers 404), so a site configured only by the franchise's
 * slug (`site.franchise_slug: "burgers"`, no `franchise_id`) first asks the project's list of franchises for it
 * (`franchises?where=[{slug}]`, anonymous: `GET franchises/<slug>` is a 404 too). A slug the project does not know is an error
 * (the selector says it could not load, with "Retry"), never an empty franchise. `franchiseId` is the id once known, the one
 * the selector asks who delivers with (`BusinessList` reads `franchises/<id>`).
 */
export { LOCATION_PARAMS }

const PAGE_SIZE = 100 // the API's maximum
// shortcut: 10 pages = 1000 stores; a franchise with more shows the first 1000, raise it when one does
const MAX_PAGES = 10

const fetchLocations = async (ordering, franchise) => {
  const stores = []
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { result, pagination } = await readPage(ordering, `franchises/${encodeURIComponent(franchise)}/businesses?params=${LOCATION_PARAMS}&page=${page}&page_size=${PAGE_SIZE}`)
    const list = Array.isArray(result) ? result : []
    stores.push(...list.filter((store) => !stores.some((seen) => seen.id === store.id)))
    const more = Number.isFinite(pagination?.total_pages) ? page < pagination.total_pages : list.length >= PAGE_SIZE
    if (!list.length || !more) break
  }
  return stores
}

const fetchFranchiseId = async (ordering, slug) => {
  const where = encodeURIComponent(JSON.stringify([{ attribute: 'slug', value: slug }]))
  const { result } = await readPage(ordering, `franchises?params=id,slug&where=${where}`)
  const found = (Array.isArray(result) ? result : []).find((franchise) => String(franchise?.slug) === String(slug))
  if (found?.id == null) throw new Error(`franchise not found: ${slug}`)
  return String(found.id)
}

// the cache key of the stores of a franchise, shared by the hook and the seeds (what the Worker painted: worker/locationsSsr.js)
const locationsKey = (root, franchise) => `${root}|${franchise}|franchise-locations`

/** Puts the stores the Worker read under the hook's key, so the first render paints them at once (the hook refreshes them quietly). */
export const seedFranchiseLocations = (root, theme, stores) => {
  const franchise = franchiseOf(theme)
  if (franchise && Array.isArray(stores)) seedResource(locationsKey(root, franchise), stores)
}

export const useFranchiseLocations = (enabled = true, appTheme) => {
  const [ordering] = useApi()
  const contextTheme = useTheme()
  const theme = appTheme ?? contextTheme
  const known = enabled ? franchiseOf(theme) : null
  const slug = enabled && !known ? String(franchiseSlug(theme, settings) ?? '').trim() || null : null
  const [slugAttempt, setSlugAttempt] = useState(0)
  const slugKey = slug ? `${ordering?.root}|${slug}|franchise-id${slugAttempt ? `|retry-${slugAttempt}` : ''}` : null
  const resolved = useResource(slugKey, () => fetchFranchiseId(ordering, slug))
  const franchise = known || resolved.data || null
  // The landing's cache hands a read still pending to whoever asks again, so a read that hung would hang every "Retry": each
  // retry reads under a new key (the first keeps the plain one, which the Worker's seed and the landing's reads share)
  const [attempt, setAttempt] = useState(0)
  const key = franchise ? `${locationsKey(ordering?.root, franchise)}${attempt ? `|retry-${attempt}` : ''}` : null
  const resource = useResource(key, () => fetchLocations(ordering, franchise))
  return {
    ...resource,
    loading: resolved.loading || resource.loading,
    error: resolved.error || resource.error,
    // (a number, as the site's `franchise_id` is: what the delivery question's filter has always carried)
    franchiseId: franchise && /^\d+$/.test(franchise) ? Number(franchise) : franchise,
    retry: () => {
      if (resolved.loading) setSlugAttempt((count) => count + 1)
      else if (resolved.error) resolved.retry()
      else setAttempt((count) => count + 1)
    }
  }
}
