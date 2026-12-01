import { useEffect, useSyncExternalStore } from 'react'
import { useApi } from '~components/contexts/ApiContext'

// Tiny reactive store for the enabled-languages list, shared across the app so
// every consumer (the header selector, the SidebarMenu, the profile page) reads
// the same value and one request (`inFlight`) serves them all. The selectors'
// controller is given this list so it never asks for it again.
//
// `list === null` means "not known yet". Because it's an external store, the
// answer re-renders every consumer at once — so the language menu/page know the
// count without a load-then-hide flash. A failed or timed-out request is not "no
// languages": the list stays unknown (`failed`, so nothing waits on it forever) and
// the next consumer that mounts asks again; `[]` is only what the API answered.
let state = { list: null, failed: false }
let inFlight = null
const listeners = new Set()

const emit = () => { listeners.forEach((listener) => listener()) }
const subscribe = (listener) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const getSnapshot = () => state

// Sets the list as if the API had answered it (a screen mounted without the app, such as a fixture, says which languages it has)
export const primeEnabledLanguages = (list) => {
  state = { list, failed: false }
  inFlight = null
  emit()
}

export const useEnabledLanguages = () => {
  const [ordering] = useApi()
  const { list, failed } = useSyncExternalStore(subscribe, getSnapshot)

  useEffect(() => {
    // (no API to ask yet: a screen drawn without one, as in a test, waits instead of failing)
    if (state.list !== null || inFlight || typeof ordering?.languages !== 'function') return
    inFlight = ordering
      .languages()
      .where([{ attribute: 'enabled', value: true }])
      .get()
      .then(({ content: { error, result } }) => {
        state = error ? { list: null, failed: true } : { list: result || [], failed: false }
        inFlight = null
        emit()
      })
      .catch(() => {
        state = { list: null, failed: true }
        inFlight = null
        emit()
      })
  }, [])

  return {
    loading: list === null && !failed,
    languages: list || [],
    hasMultiple: (list?.length ?? 0) > 1
  }
}
