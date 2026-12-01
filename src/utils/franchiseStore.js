// The store a visitor of a franchise's site chose , remembered in this browser only: the header's chip
// shows it and the store selector marks it. Nothing is sent to the API.
import { menuPath } from './siteSettings'

const key = (franchise) => `franchise_store:${franchise}`

const storage = () => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null
  } catch {
    return null
  }
}

/** The remembered store of a franchise, `{ id, slug, name, type }`, or null (none, or unreadable). */
export const readChosenStore = (franchise) => {
  if (!franchise) return null
  try {
    const value = JSON.parse(storage()?.getItem(key(franchise)) || 'null')
    return value && value.id != null && typeof value.slug === 'string' && value.slug ? value : null
  } catch {
    return null
  }
}

/** Remembers `store` (`{ id, slug, name }`) and the order type it was chosen with; a store without id or slug is ignored. */
export const saveChosenStore = (franchise, store, type, transfer) => {
  if (!franchise || store?.id == null || !store?.slug) return
  try {
    storage()?.setItem(key(franchise), JSON.stringify({ id: store.id, slug: store.slug, name: store.name || '', type: type ?? null, ...(transfer && { transfer }) }))
    window.dispatchEvent(new Event('franchise-store-change'))
  } catch {}
}

export const clearChosenStore = (franchise) => {
  try {
    storage()?.removeItem(key(franchise))
    window.dispatchEvent(new Event('franchise-store-change'))
  } catch {}
}

// The query that opens the selector as "Change store": it never skips itself to the remembered or the only delivering store
export const CHANGE_STORE_PARAM = 'change_store'

export const isFranchiseStoreSelectorRequest = (search) => new URLSearchParams(search).get(CHANGE_STORE_PARAM) === '1'

/** Where "Change store" goes: the selector on the menu's path (`/order` on a Full Website, `/` else). */
export const storeSelectorPath = (theme, settings) => `${menuPath(theme, settings)}?${CHANGE_STORE_PARAM}=1`
