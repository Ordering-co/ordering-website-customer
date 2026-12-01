import { useCallback, useEffect, useReducer, useState } from 'react'
import { lazyRetry } from '~/components/LazyRetry'
import { sectionsToPaint } from '~/utils/pageSections'
import { TAKEOVER_SECTION_TYPES } from '../CustomPage/pageTakesRoute'
import { pageSectionComponent } from '~ui/src/components/PageSections/registry'

// The types src/pages/PageSections/index.js registers. The home does not paint any of them, so its chunk never carries that module
// (`pnpm size:entry`): a page that has one asks for it here, and paints once it has arrived. The Worker's server render imports
// the module itself (src/pages/Landing/ssr/render.jsx), so there it is already registered and the first render paints them.
const OWN_TYPES = TAKEOVER_SECTION_TYPES

const registered = () => OWN_TYPES.every((type) => pageSectionComponent(type))

/**
 * Loads the live sections' module when `sections` (a page's) has one of them.
 * @returns {{ ready: boolean, failed: boolean, retry: Function }} `ready`: the page can paint its sections now (it has none of
 * them, or they are registered); `failed`: the module did not load (`retry()` asks again).
 */
export const useLiveSections = (sections) => {
  const needs = sectionsToPaint(sections).some(({ type }) => OWN_TYPES.includes(type))
  const ready = !needs || registered()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [, arrived] = useReducer((count) => count + 1, 0)

  useEffect(() => {
    if (ready) return undefined
    let live = true
    setFailed(false)
    lazyRetry(() => import('./index')).then(() => live && arrived(), () => live && setFailed(true))
    return () => { live = false }
  }, [ready, attempt])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])
  return { ready, failed, retry }
}
