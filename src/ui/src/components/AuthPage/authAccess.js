import { useCallback } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { themeValue } from '~/utils/themeTokens'

// The component of the theme that says how customers sign in and create an account (one choice for both screens).
export const AUTH_PAGE = 'auth_page'

// `classic`: the window of today, refined (it opens over the page that asked for it). `page`: the access page,
// AUTH_PAGE_PATH, with its steps in the URL (the default).
export const AUTH_TEMPLATE_CLASSIC = 'classic'
export const AUTH_TEMPLATE_PAGE = 'page'

const TEMPLATES = [AUTH_TEMPLATE_CLASSIC, AUTH_TEMPLATE_PAGE]

// The route of the access page and its query: `volver` (where to go after signing in, internal paths only), `correo`
// (fills the email) and `paso` (the step; none is the first step of signing in).
export const AUTH_PAGE_PATH = '/acceso'
export const AUTH_RETURN_PARAM = 'volver'
export const AUTH_EMAIL_PARAM = 'correo'
export const AUTH_STEP_PARAM = 'paso'
export const AUTH_STEP_SIGNUP = 'registro'
// The other steps of the access page (`paso`): the password after the email, the phone as the first field (with a code,
// or with its password), the code that was sent, the password recovery.
export const AUTH_STEP_PASSWORD = 'contrasena'
export const AUTH_STEP_PHONE = 'telefono'
export const AUTH_STEP_PHONE_PASSWORD = 'telefono-contrasena'
export const AUTH_STEP_CODE = 'codigo'
export const AUTH_STEP_FORGOT = 'recuperar'

// Seconds before a code can be sent again (login, sign up and verification share it).
export const RESEND_WAIT_SECONDS = 60

// The design of sign in and sign up, by `components.auth_page.base.template`. A theme without it, or with a value this
// code does not know, is `page`, the schema's default.
export const authTemplate = (theme) => {
  // Development only: `?auth_template=<value>` forces a design to compare them without publishing a theme. The
  // condition is static, so the production build drops it.
  const forced = import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('auth_template')
    : null
  const template = TEMPLATES.includes(forced) ? forced : (theme?.values?.components ? themeValue(theme, AUTH_PAGE, 'base.template') : undefined)
  return TEMPLATES.includes(template) ? template : AUTH_TEMPLATE_PAGE
}

// eslint-disable-next-line no-control-regex -- control characters are exactly what the guard rejects
const CONTROL_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/

/**
 * Where the access page may send the customer back: a path of this site ("/…", never "//host", "/\host", a scheme or
 * the access page itself), as path + query + hash. Anything else is `/`. This is the open-redirect guard: every
 * `volver` goes through it before it is used.
 */
export const safeReturnPath = (value) => {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || CONTROL_OR_BACKSLASH.test(value)) return '/'
  try {
    const base = 'https://site.invalid'
    const url = new URL(value, base)
    const path = url.pathname.toLowerCase()
    if (url.origin !== base || path === AUTH_PAGE_PATH || path.startsWith(`${AUTH_PAGE_PATH}/`)) return '/'
    const out = `${url.pathname}${url.search}${url.hash}`
    // dot segments can collapse into "//host", and the router decodes %5C to "\": neither may leave as a path
    let decoded
    try { decoded = decodeURI(url.pathname) } catch { return '/' }
    if (out.startsWith('//') || /^\/[\\/]/.test(decoded) || decoded.includes('\\')) return '/'
    return out
  } catch {
    return '/'
  }
}

/** The access page's location: `{ volver, correo, paso }`, each optional; `volver` is checked with safeReturnPath. */
export const authPageLocation = ({ volver, correo, paso } = {}) => {
  const params = new URLSearchParams()
  if (paso) params.set(AUTH_STEP_PARAM, paso)
  if (correo) params.set(AUTH_EMAIL_PARAM, correo)
  if (volver) params.set(AUTH_RETURN_PARAM, safeReturnPath(volver))
  const query = params.toString()
  return query ? `${AUTH_PAGE_PATH}?${query}` : AUTH_PAGE_PATH
}

/**
 * For every place that opens sign in or sign up: `openAuth('login' | 'signup', { volver })` goes to the access page
 * and returns true when the theme's design is `page`; with `classic` it does nothing and returns false, and the caller
 * opens its window as before. `volver` defaults to the current path, query and hash.
 */
// Outside a router (some isolated tests and widgets) it reads and changes window.location instead.
export const useAuthEntry = () => {
  const theme = useTheme()
  // outside a router (isolated tests and widgets) `useHistory` is undefined, where `useLocation` would throw
  const history = useHistory()
  const usesPage = authTemplate(theme) === AUTH_TEMPLATE_PAGE
  const openAuth = useCallback((page, { volver } = {}) => {
    if (!usesPage) return false
    const where = history?.location ?? window.location
    const target = authPageLocation({
      volver: volver ?? `${where.pathname}${where.search}${where.hash}`,
      paso: page === 'signup' ? AUTH_STEP_SIGNUP : undefined
    })
    if (history) history.push(target)
    else window.location.assign(target)
    return true
  }, [usesPage, history])
  return { usesPage, openAuth }
}
