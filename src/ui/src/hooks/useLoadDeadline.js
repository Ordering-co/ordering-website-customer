import { useCallback, useEffect, useRef, useState } from 'react'
import { reportLoadTimeout } from '../../../utils/reportLoadTimeout'

// How long a loading state (skeleton, spinner) may last before the screen shows an error with "Retry".
export const LOAD_DEADLINE_MS = 20000

/**
 * The exit of a loading state that can last forever: a request the SDK never settles (it never settles a
 * cancelled XHR) or a flag that no answer clears. `timedOut` turns true once `loading` has lasted `ms`
 * without a break; the screen then shows an error with "Retry" instead of the skeleton. It goes back to
 * false by itself when `loading` ends (a late answer wins over the error), and `restart()` (the Retry
 * button's, next to the reload it asks for) arms the deadline again.
 *
 * `label` names the screen in the telemetry event (`reportLoadTimeout`) that the timeout records.
 *
 * @param {boolean} loading
 * @param {{ ms?: number, label: string }} options
 * @returns {{ timedOut: boolean, restart: () => void }}
 */
export const useLoadDeadline = (loading, { ms = LOAD_DEADLINE_MS, label } = {}) => {
  const [timedOut, setTimedOut] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const labelRef = useRef(label)
  labelRef.current = label

  useEffect(() => {
    if (!loading) {
      setTimedOut(false)
      return undefined
    }
    const timer = setTimeout(() => {
      setTimedOut(true)
      reportLoadTimeout(labelRef.current, ms)
    }, ms)
    return () => clearTimeout(timer)
  }, [loading, ms, attempt])

  const restart = useCallback(() => {
    setTimedOut(false)
    setAttempt((value) => value + 1)
  }, [])

  // `timedOut` is also false in the very render in which `loading` ends: the answer never shows next to the error
  return { timedOut: timedOut && Boolean(loading), restart }
}
