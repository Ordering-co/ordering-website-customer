import { useEffect, useRef, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { safeInternalPath } from '~/utils/safeInternalPath'

// What the page knows about the link of the email (`?code=&random=`), before the password is sent.

// The API's check of the link : `POST {root}/users/reset/check` with `{ code, random }`. It answers 200
// `{ error: false, result: { status: 'valid' | 'expired' | 'invalid', email } }`; the email comes only with `valid`.
export const RESET_CHECK_PATH = '/users/reset/check'

// The page waits for the check before it shows the form (an expired link must not look like a form for a moment). A check that has
// not answered by then is no check: the page goes on as if the API had none (the link is told at submit)
export const CHECK_TIMEOUT_MS = 5000

export const LINK_CHECKING = 'checking'
export const LINK_VALID = 'valid'
export const LINK_EXPIRED = 'expired'
export const LINK_INVALID = 'invalid'
// No answer to use (no endpoint, an error, no network, too many requests, too slow) or no link to check
export const LINK_UNKNOWN = 'unknown'

const ANSWERS = [LINK_VALID, LINK_EXPIRED, LINK_INVALID]
const UNKNOWN = { status: LINK_UNKNOWN, email: null }
const CHECKING = { status: LINK_CHECKING, email: null }

/** The answer of the check as `{ status, email }`, or null when it is not one this page can use. */
export const parseLinkCheck = (response) => {
  const content = response?.content
  if (response?.status !== 200 || !content || content.error) return null
  const { status, email } = content.result || {}
  if (!ANSWERS.includes(status)) return null
  return { status, email: status === LINK_VALID && typeof email === 'string' && email ? email : null }
}

/**
 * Checks the link when the page opens and says what it found: `{ status, email }`, `status` being checking, valid, expired,
 * invalid or unknown. Whatever goes wrong (404 while the API has no endpoint, 429, a server error, no network, too slow) is
 * `unknown`, never an error for the customer: the password form works as it always did and the API says at submit if the
 * link was bad.
 */
export const useResetLinkCheck = ({ code, random }) => {
  const [ordering] = useApi()
  // the check is for this link, not for the language the SDK client was rebuilt with
  const orderingRef = useRef(ordering)
  orderingRef.current = ordering
  const hasLink = !!(code && random)
  const [check, setCheck] = useState(hasLink ? CHECKING : UNKNOWN)

  useEffect(() => {
    if (!hasLink) {
      setCheck(UNKNOWN)
      return undefined
    }
    let active = true
    const request = {}
    const settle = (next) => {
      if (!active) return
      active = false
      clearTimeout(timer)
      setCheck(next)
    }
    const timer = setTimeout(() => {
      request.cancel?.()
      settle(UNKNOWN)
    }, CHECK_TIMEOUT_MS)
    setCheck((current) => current.status === LINK_CHECKING ? current : CHECKING)
    Promise.resolve()
      .then(() => orderingRef.current.post(RESET_CHECK_PATH, { code, random }, { json: true, cancelToken: request }))
      .then((response) => settle(parseLinkCheck(response) ?? UNKNOWN), () => settle(UNKNOWN))
    return () => {
      active = false
      clearTimeout(timer)
      request.cancel?.()
    }
  }, [code, random, hasLink])

  return check
}

const ERROR_RESET = 'ERROR_RESET_ERROR'
const asList = (value) => Array.isArray(value) ? value : value == null ? [] : [value]

/** Did the API refuse the password because the link is invalid or expired (`ERROR_RESET_ERROR`)? */
export const isBadLinkResult = (result) => !!result?.error && [...asList(result.error_codes), ...asList(result.result)].includes(ERROR_RESET)

/**
 * Where "Sign in" goes once the password is saved: the sign-in page  with the email of the link when the check
 * gave it, and the page to come back to (the one the customer came from, a string or the router's location object, else the home).
 */
export const signInHref = ({ email, from } = {}) => {
  const query = new URLSearchParams()
  if (email) query.set('correo', email)
  query.set('volver', safeInternalPath(from) ?? '/')
  return `/acceso?${query.toString()}`
}

const STRENGTH_ENOUGH = 8
const STRENGTH_STRONG = 12

export const PASSWORD_MIN = STRENGTH_ENOUGH

/** How hard the password is to guess, as a hint and never as a rule: 0 empty, 1 too short, 2 enough, 3 long and mixed. */
export const passwordStrength = (password) => {
  const value = typeof password === 'string' ? password : ''
  if (!value) return 0
  if (value.length < STRENGTH_ENOUGH) return 1
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((kind) => kind.test(value)).length
  return value.length >= STRENGTH_STRONG && kinds >= 2 ? 3 : 2
}
