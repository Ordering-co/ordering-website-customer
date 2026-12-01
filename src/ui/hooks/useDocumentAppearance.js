import { useSyncExternalStore } from 'react'
import { getAppearancePreference } from '~/utils/appearance'

const ATTRIBUTE = 'data-appearance'

const subscribe = (onChange) => {
  const observer = new window.MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUTE] })
  return () => observer.disconnect()
}

const read = () => document.documentElement.getAttribute(ATTRIBUTE)

/**
 * The `data-appearance` of `<html>` (`'dark'`, `'light'` or null), kept up to
 * date. It only reads it: who sets it chooses the mode. The server renders
 * with null.
 */
export const useDocumentAppearance = () => useSyncExternalStore(subscribe, read, () => null)

/**
 * The visitor's saved choice (`'system'`, `'light'` or `'dark'`), kept up to
 * date; null in a server render, which cannot know it. The boot script writes
 * `data-appearance` on every choice, also when the mode stays the same (from
 * `system` to the mode it already shows), and each write is a mutation.
 */
export const useAppearancePreference = () => useSyncExternalStore(subscribe, getAppearancePreference, () => null)
