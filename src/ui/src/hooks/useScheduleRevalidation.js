import { useEffect, useMemo, useRef, useState } from 'react'
import { nextScheduleChange } from '~/utils/businessTime'

// The API turns `open` at the minute of the change: ask a little after it.
export const AFTER_CHANGE_MS = 5000
// A long wait is cut into pieces of at most this (a sleeping computer or a throttled tab drifts the timer).
export const MAX_WAIT_MS = 60 * 60 * 1000

/**
 * a store page left open follows the schedule. The store's open/closed state (`business.open`) is the
 * one the API sent when the page asked; nothing changed it when the store closed with the page open, so the page
 * kept "Open now" and an Add to cart that the API then refused. When the next close or opening arrives
 * (`nextScheduleChange`), `reload` asks for the store again; a tab that was hidden at that moment asks when it is
 * shown. Only for ASAP (`enabled`): with a scheduled moment the state is the moment's and does not change with time.
 *
 * @param {{ business: object, enabled: boolean, reload: () => void }} params
 */
export const useScheduleRevalidation = ({ business, enabled, reload }) => {
  const [lookAgain, setLookAgain] = useState(0)
  const latest = useRef(reload)
  latest.current = reload
  // fixed per answer of the store: the pieces of a long wait never recompute it (one landing just after the change
  // would already see the next one)
  const change = useMemo(
    () => (enabled ? nextScheduleChange(business) : null),
    [enabled, business?.id, business?.open, business?.timezone, business?.today, business?.schedule]
  )
  const due = useRef(null)
  due.current = change == null ? null : change + AFTER_CHANGE_MS

  useEffect(() => {
    if (due.current == null) return undefined
    const timer = setTimeout(() => {
      if (Date.now() < due.current) return setLookAgain((value) => value + 1)
      if (document.visibilityState !== 'hidden') latest.current()
    }, Math.min(Math.max(due.current - Date.now(), 0), MAX_WAIT_MS))
    return () => clearTimeout(timer)
  }, [change, lookAgain])

  useEffect(() => {
    const onShown = () => {
      if (document.visibilityState !== 'hidden' && due.current != null && Date.now() >= due.current) latest.current()
    }
    document.addEventListener('visibilitychange', onShown)
    return () => document.removeEventListener('visibilitychange', onShown)
  }, [])
}
