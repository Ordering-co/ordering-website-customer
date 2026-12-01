import { useCallback, useRef, useState } from 'react'
import { RECENTS_MAX, normalize } from './searchModel'

// The last searches, only in this browser (no account needed, nothing sent): the five latest, newest first
export const RECENT_SEARCHES_KEY = 'ordering_recent_searches'

const storage = () => {
  try {
    return window.localStorage || null
  } catch (error) {
    // a blocked storage (a sandboxed frame, private mode): the searches are kept for the visit only
    return null
  }
}

// one list per search (`scope`: the store search keeps the original key, the other searches their own)
const keyOf = (scope) => scope ? `${RECENT_SEARCHES_KEY}:${scope}` : RECENT_SEARCHES_KEY

export const readRecents = (scope) => {
  try {
    const list = JSON.parse(storage()?.getItem(keyOf(scope)) || '[]')
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string' && item.trim()).slice(0, RECENTS_MAX) : []
  } catch (error) {
    return []
  }
}

const writeRecents = (list, scope) => {
  try {
    storage()?.setItem(keyOf(scope), JSON.stringify(list))
  } catch (error) {
    // not saved: the visit still has them
  }
}

/** `[ recents, { add, remove, clear, reload } ]`: a search typed again goes to the top instead of twice. */
export const useRecentSearches = (scope) => {
  const [recents, setRecents] = useState(() => readRecents(scope))
  const current = useRef(recents)
  // written at once, not in a state updater: a search screen saves its search and closes in the same tap, and an
  // updater of an unmounted component never runs
  const update = useCallback((change) => {
    const next = change(current.current)
    current.current = next
    writeRecents(next, scope)
    setRecents(next)
  }, [scope])
  const add = useCallback((term) => {
    const value = String(term || '').trim()
    if (!value) return
    update((previous) => [value, ...previous.filter((item) => normalize(item) !== normalize(value))].slice(0, RECENTS_MAX))
  }, [update])
  const remove = useCallback((term) => update((previous) => previous.filter((item) => item !== term)), [update])
  const clear = useCallback(() => update(() => []), [update])
  // the search screen keeps its own list in the same key: read it again when it closes
  const reload = useCallback(() => {
    current.current = readRecents(scope)
    setRecents(current.current)
  }, [scope])
  return [recents, { add, remove, clear, reload }]
}
