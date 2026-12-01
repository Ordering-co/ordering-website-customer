import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { matchPath } from 'react-router-dom'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { removeLandingSsr } from '../Landing/ssrSwap'

// The page the Worker already read (window.__CUSTOM_PAGE__, worker/pageSsr.js), only for the slug and language it was read for
const seededPage = (slug, language) => {
  if (typeof window === 'undefined') return null
  const { language: seedLanguage, ...page } = window.__CUSTOM_PAGE__ || {}
  return language && seedLanguage === language && page.slug === slug ? page : null
}

/**
 * The custom page `slug` of a Full Website: `{ page, status, retry }`. `status` is `ready` (with its `page`), `loading`,
 * `not_found` (the API has no such published page) or `error` (the read failed; `retry()` asks again). The first render
 * paints what the Worker seeded, as its markup did, and asks for nothing.
 */
export const useCustomPage = (slug) => {
  const [ordering] = useApi()
  // the page is read in the language of the API root (it has the language in it): a language change reads it again
  const [{ language }] = useLanguage()
  const code = language?.code ?? ordering?.language
  const root = ordering?.language && ordering.language !== code ? null : ordering?.root
  const [state, setState] = useState(() => {
    const seed = slug && seededPage(slug, code)
    return seed ? { slug, root, status: 'ready', page: seed } : { slug, root, status: 'loading', page: null }
  })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!slug) {
      if (state.slug) setState({ slug, root, status: 'loading', page: null })
      return undefined
    }
    // the seed is for the first page, in the language it was read in, only
    if (typeof window !== 'undefined') delete window.__CUSTOM_PAGE__
    // the page of this slug and language is already here (the seed): nothing to ask
    if (!root) return undefined
    if (state.slug === slug && state.root === root && state.status === 'ready') return undefined
    let live = true
    setState({ slug, root, status: 'loading', page: null })
    import('./customPageReads')
      .then(({ readCustomPage }) => live && readCustomPage(ordering, slug))
      .then(
        (page) => live && setState({ slug, root, status: page ? 'ready' : 'not_found', page }),
        () => live && setState({ slug, root, status: 'error', page: null })
      )
    return () => { live = false }
  }, [slug, root, attempt])

  const retry = useCallback(() => setAttempt((count) => count + 1), [])
  // a slug or a language that just changed reads loading until its own answer arrives, never the previous page's
  const { root: _root, ...current } = state
  return state.slug === slug && state.root === root ? { ...current, retry } : { slug, status: 'loading', page: null, retry }
}

export const CUSTOM_PAGE_PATH = '/page/:slug'

/** Resolve the custom route before the switch so a 404 restores the business route and its usual chrome. */
export const useCustomPageRoute = (pathname, enabled) => {
  const match = enabled ? matchPath(pathname, { path: CUSTOM_PAGE_PATH, exact: true }) : null
  const state = useCustomPage(match?.params.slug)
  useLayoutEffect(() => {
    if (state.status === 'not_found') removeLandingSsr()
  }, [state.status])
  return state
}
