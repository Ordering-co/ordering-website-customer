import { useEffect, useRef, useState } from 'react'
import { INITIAL_LIST_STATE, activeFilterCount, hasActiveListState } from './listModel'

/**
 * The order, shortcuts and type the visitor chose in a design's controls, which each design keeps in its own state. It
 * tells the page (`onActiveChange(boolean)`) whether any of them is active, so the page does not hide the controls of a
 * list that shrinks to three stores while someone is using them, and tells it they are gone when the design leaves.
 */
export const useListState = ({ delivery, onActiveChange }) => {
  const [state, setState] = useState(INITIAL_LIST_STATE)
  const active = hasActiveListState(state, delivery)
  const report = useRef(onActiveChange)
  report.current = onActiveChange
  useEffect(() => { report.current?.(active) }, [active])
  useEffect(() => () => report.current?.(false), [])
  return {
    state,
    patch: (changes) => setState((previous) => ({ ...previous, ...changes })),
    clear: () => setState(INITIAL_LIST_STATE),
    filtering: activeFilterCount(state, delivery) > 0
  }
}
