import { useCallback, useRef, useSyncExternalStore } from 'react'
import { readChosenStore } from '~/utils/franchiseStore'
import { orderTypeName } from '~/utils/orderTypes'

const subscribe = (onChange) => {
  window.addEventListener('franchise-store-change', onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener('franchise-store-change', onChange)
    window.removeEventListener('storage', onChange)
  }
}
const serverSnapshot = () => null

/**
 * The store the visitor of a franchise's site chose (franchiseStore), kept fresh: it changes when the store
 * selector or a store's page saves one (`franchise-store-change`, same tab) or another tab does (`storage`).
 * null on the server and in the client's hydrating render (the Worker paints pages without it), so a page the
 * server painted hydrates without a mismatch and shows the store right after.
 */
export const useChosenStore = (franchise) => {
  // the same object while the stored value is the same: useSyncExternalStore compares snapshots by identity
  const last = useRef({ raw: undefined, store: null })
  const snapshot = useCallback(() => {
    const store = readChosenStore(franchise)
    const raw = store ? JSON.stringify(store) : null
    if (raw !== last.current.raw) last.current = { raw, store }
    return last.current.store
  }, [franchise])
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot)
}

/** The chip's text in a franchise: "Pickup · Warren – Hoover Rd" (the store's name alone for a type the platform does not know). */
export const franchiseChipLabel = (t, store, type) => {
  const name = orderTypeName(t, type ?? store.type)
  return name && store.name ? `${name} · ${store.name}` : store.name || name
}
