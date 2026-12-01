import { useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'

// How long a button says "Copied" before it goes back to "Copy"
export const COPIED_MS = 2000

// The text on the clipboard: the Clipboard API where the browser gives it (it needs a secure page and a user gesture),
// else the selection trick of the old way. True only when the browser says it copied.
export const copyText = async (text) => {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch (error) {
    // refused (permission, insecure page): the fallback below tries once more
  }
  try {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.select()
    const done = document.execCommand('copy')
    document.body.removeChild(field)
    return done === true
  } catch (error) {
    return false
  }
}

/**
 * Copies an offer's code and says so: `copied` / `failed` is the code the buttons show "Copied" / "Couldn't copy" for,
 * and `message` the sentence for a live region (a screen reader hears it without moving focus).
 */
export const useCopyCode = () => {
  const [, t] = useLanguage()
  const [state, setState] = useState({ code: null, ok: false })
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = useCallback(async (code) => {
    const ok = await copyText(code)
    setState({ code, ok })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState({ code: null, ok: false }), COPIED_MS)
    return ok
  }, [])

  const message = !state.code
    ? ''
    : state.ok
      ? t('PROMO_CODE_COPIED', 'Code _code_ copied').replace('_code_', state.code)
      : t('PROMO_CODE_NOT_COPIED', "Couldn't copy. Select the code and copy it by hand.")

  return {
    copy,
    message,
    copied: state.ok ? state.code : null,
    failed: !state.ok ? state.code : null
  }
}
