import { useEffect, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { useSession } from '~components/contexts/SessionContext'
import { normalizeCheckoutField } from '~ui/src/utils/checkoutFields'

// One request per `root|token`, shared by every instance of the hook (the cart
// of the popover, of the store page, of the checkout…): the request in flight
// is shared and its answer is reused for a short while. A failure is kept for
// a few seconds only, so a remount retries without every instance asking again.
const FRESH_MS = 30000
const FRESH_ERROR_MS = 5000
const MAX_ENTRIES = 5
const cache = new Map()

const isFresh = (entry) => !!entry?.result && Date.now() - entry.at < (entry.result.error ? FRESH_ERROR_MS : FRESH_MS)

/** Forgets what the hook cached (tests). */
export const resetOrderTypeCheckoutFieldsCache = () => cache.clear()

const request = async (root, token) => {
  try {
    const response = await fetch(`${root}/validation_field_order_types`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    })
    const content = await response.json()
    if (content?.error) return { fields: null, error: content?.result ?? true }
    // An order type's field left unset takes the project's (as checkout)
    return { fields: (content?.result ?? []).map(normalizeCheckoutField), error: null }
  } catch (err) {
    return { fields: null, error: err?.message ?? true }
  }
}

// Starts the request unless one is in flight or its answer is still fresh;
// resolves once the cache holds an answer.
const load = (key, root, token) => {
  const entry = cache.get(key)
  if (entry?.promise) return entry.promise
  if (isFresh(entry)) return Promise.resolve()
  const promise = request(root, token).then((result) => {
    cache.set(key, { promise: null, result, at: Date.now() })
  })
  // a stale answer keeps showing while the new one comes
  cache.set(key, { ...entry, promise })
  while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value)
  return promise
}

/**
 * The checkout fields of the order types (`GET /validation_field_order_types`)
 * with the session's token, a guest's too, for the screens that do not receive
 * them from the checkout controllers (the cart outside the checkout).
 *
 * - `fields`: every order type's fields, normalized (filter by `order_type_id`
 *   with `findCheckoutField`; a type change needs no new request). `null`
 *   while loading, without a token, or when the request failed: then the
 *   caller keeps what it did before (the site's fields).
 * - `loading`: the first answer for this session is still coming.
 * - `error`: the request failed.
 *
 * `skip` leaves the hook idle (the checkout hands its own fields down).
 */
export const useOrderTypeCheckoutFields = ({ skip = false } = {}) => {
  const [ordering] = useApi()
  const [session] = useSession()
  const root = ordering?.root
  const token = session?.token
  const key = !skip && root && token ? `${root}|${token}` : null
  const [, setVersion] = useState(0)

  useEffect(() => {
    if (!key || isFresh(cache.get(key))) return undefined
    let active = true
    load(key, root, token).then(() => { if (active) setVersion((version) => version + 1) })
    return () => { active = false }
  }, [key])

  if (!key) return { fields: null, loading: false, error: null }
  const result = cache.get(key)?.result
  if (!result) return { fields: null, loading: true, error: null }
  return { fields: result.fields, loading: false, error: result.error }
}
