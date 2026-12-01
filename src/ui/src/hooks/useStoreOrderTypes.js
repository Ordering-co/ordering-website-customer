import { useSyncExternalStore } from 'react'

// the order types the chosen store offers (`storeOrderTypesFromMenus`), for the order type selectors of
// the header, which live outside the store page. The store page sets them with its store's id; nothing set (the
// listing, the home) is null: the selectors then show the site's types.
let current = { storeId: null, types: null }
const listeners = new Set()

/** Sets the types of the store `storeId` (null types: the store does not say, or no store). */
export const setStoreOrderTypes = (types, storeId = null) => {
  if (current.types === types && current.storeId === storeId) return
  current = { storeId, types }
  listeners.forEach((listener) => listener())
}

/** The store the current types belong to. */
export const storeOrderTypesOwner = () => current.storeId

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The chosen store's order types, or null. */
export const useStoreOrderTypes = () => useSyncExternalStore(subscribe, () => current.types, () => null)
