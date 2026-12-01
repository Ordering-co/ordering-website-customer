import { useCallback, useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { AUTH_FORM } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { RESEND_WAIT_SECONDS } from './authAccess'

/** The main action of a step: the theme's `auth_form` submit slot, full width. */
export const useSubmitOptions = () => {
  const theme = useTheme()
  return { ...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' }), shape: 'text', cta: true, fullWidth: true }
}

/** The secondary action of a pair (the theme's `auth_form` cancel slot). */
export const useSecondaryOptions = () => {
  const theme = useTheme()
  return { ...slotButtonOptions(theme, AUTH_FORM, 'cancel', { color: 'secondary', size: 'lg' }), shape: 'text', fullWidth: true }
}

/**
 * When a field shows its error: after the customer leaves it, or after the form was tried. `focusFirst(form)` puts the
 * focus on the first field in error once the errors are drawn.
 */
export const useTouched = () => {
  const [touched, setTouched] = useState({})
  const [tried, setTried] = useState(false)
  const pressing = useRef(false)
  // A press on a link or a button blurs the field first, and the error that then appears moves the page under the
  // pointer: the click is lost (the first tap on "Forgot it?" or "Use my phone" with an empty field did nothing). While
  // a pointer is down the error waits for its release, which comes after the press and before the click is handled.
  useEffect(() => {
    const down = () => { pressing.current = true }
    const up = () => { pressing.current = false }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
    }
  }, [])
  const show = (name) => tried || !!touched[name]
  const touch = useCallback((name) => {
    const mark = () => setTouched((current) => (current[name] ? current : { ...current, [name]: true }))
    if (pressing.current) window.addEventListener('pointerup', () => setTimeout(mark, 0), { once: true, capture: true })
    else mark()
  }, [])
  const focusFirst = (form) => {
    setTried(true)
    setTimeout(() => form?.querySelector('[aria-invalid="true"]')?.focus(), 0)
  }
  return { show, touch, focusFirst, tried }
}

/** The seconds left before a code can be sent again; `restart()` begins the wait. */
export const useResendWait = (seconds = RESEND_WAIT_SECONDS) => {
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (left <= 0) return undefined
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [left])
  const restart = useCallback(() => setLeft(seconds), [seconds])
  return [left, restart]
}

export const mmss = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** Focuses the first field of a step when it appears (the step changes, the field is new). */
export const useFocusOnStep = (key) => {
  const ref = useRef(null)
  useEffect(() => { ref.current?.focus?.() }, [key])
  return ref
}
