/**
 * The site's navigation of a Full Website (`GET site_content/navigation`, docs/FULL_WEBSITE.md "Navigation"):
 * `{ source, header, footer, faq }`, each header/footer link `{ type, target, order, label }` with
 * `type` page | section | order | system | external. The header and the footer of the marketing page and of the
 * custom pages draw it through `customNavigation`; without it they are the v1 ones.
 */
import { useEffect, useMemo, useState } from 'react'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { read } from '~/pages/Landing/landingReads'
import { LEGAL_SLUGS } from './pageSections'

/** Whether the link is one of the legal pages (they go in their own row of the footer). */
export const isLegalLink = (link) => link?.type === 'page' && LEGAL_SLUGS.includes(link.target)

// the links with a type that are not turned off (`enabled: false`; the API already leaves them out, a draft preview may not), by `order` (a tie keeps the order the API gave them)
const inOrder = (links) => (Array.isArray(links) ? links : [])
  .filter((link) => link && typeof link === 'object' && link.type && link.enabled !== false)
  .map((link, index) => ({ link, index }))
  .sort((a, b) => (Number(a.link.order) || 0) - (Number(b.link.order) || 0) || a.index - b.index)
  .map(({ link }) => link)

/**
 * The navigation the header and the footer draw, or null when they stay as they were (v1): without a
 * navigation, with `source` legacy, or on an ordering-only site. Otherwise it returns the API's
 * header and footer links by `order`, including only the legal pages the API supplies.
 * @param {object|null} navigation the API's answer
 * @param {{ orderingOnly?: boolean }} [options]
 */
export const customNavigation = (navigation, { orderingOnly = false } = {}) => {
  if (!navigation || typeof navigation !== 'object' || orderingOnly || navigation.source === 'legacy') return null
  return { header: inOrder(navigation.header), footer: inOrder(navigation.footer) }
}

const SAFE_KEY = /[^\w-]/g

/**
 * Where a link goes: the app's path or the external URL. null for the footer's own elements (`system:social`,
 * `system:app_badges`, which the footer fills with the store's profiles and the app's badges) and for a link
 * that has nowhere safe to go (an external URL that is not http(s), a path that is not local).
 * @param {{ type: string, target: string }} link
 * @param {{ menuPath?: string }} [options] the menu's path ('/order' on a full website)
 */
export const navigationHref = (link, { menuPath } = {}) => {
  const target = String(link?.target ?? '').trim()
  switch (link?.type) {
    case 'page': return target ? `/page/${encodeURIComponent(target)}` : null
    // the id the marketing page gives each of its sections (`landing-<key>`)
    case 'section': return target ? `/#landing-${target.replace(SAFE_KEY, '')}` : null
    case 'order': return menuPath || '/order'
    // a local path: not `//host` nor `/\host` (browsers read `\` as `/`), no whitespace
    case 'system': return /^\/(?![/\\])[^\s\\]*$/.test(target) ? target : null
    case 'external': return /^https?:\/\//i.test(target) ? target : null
    default: return null
  }
}

// ---- the client's read -------------------------------------------------------------------------------------------

// by API root: the answer (kept for the session: the header and the footer share it and a page change does not ask again),
// and the request in flight
const loaded = new Map()
const pending = new Map()

/** Empties what the hook remembers (tests). */
export const resetSiteNavigationCache = () => {
  loaded.clear()
  pending.clear()
}

// The seed can populate only the first API root, and only in the language the Worker read.
const takeSeed = (root, language) => {
  if (!root || typeof window === 'undefined' || !window.__SITE_NAVIGATION__) return
  const { language: seedLanguage, ...navigation } = window.__SITE_NAVIGATION__
  delete window.__SITE_NAVIGATION__
  if (language && seedLanguage === language) loaded.set(root, navigation)
}

const stateOf = (root, language) => {
  takeSeed(root, language)
  return loaded.has(root) ? { root, navigation: loaded.get(root), loading: false } : { root, navigation: null, loading: !!root }
}

// A failed read (an API that does not have it yet, a timeout) is not an error of the page: no navigation, so the v1 chrome.
const request = (ordering) => {
  const key = ordering.root
  if (!pending.has(key)) {
    pending.set(key, read(ordering, 'site_content/navigation')
      .then((result) => {
        const navigation = result && typeof result === 'object' && typeof result.source === 'string' ? result : null
        if (navigation) loaded.set(key, navigation)
        return navigation
      })
      .catch(() => null)
      .finally(() => pending.delete(key)))
  }
  return pending.get(key)
}

/**
 * The site's navigation for the client, in the language of the API root: what the Worker painted (`window.__SITE_NAVIGATION__`,
 * when its language matches the app's), else the one already read this session, else it asks `site_content/navigation` once (the domain is
 * the browser's Origin). `navigation` is null while it loads, when the read fails and for a site without one.
 * @returns {{ navigation: object|null, loading: boolean }}
 */
export const useSiteNavigation = () => {
  const [ordering] = useApi()
  const [{ language }] = useLanguage()
  const code = language?.code ?? ordering?.language
  // The language context can change one render before the SDK switches its root.
  const root = ordering?.language && ordering.language !== code ? null : ordering?.root
  const [state, setState] = useState(() => stateOf(root, code))
  // the root has the language in it: another language is another navigation
  if (state.root !== root) setState(stateOf(root, code))
  useEffect(() => {
    if (!state.loading || state.root !== root) return undefined
    let current = true
    request(ordering).then((navigation) => current && setState({ root, navigation, loading: false }))
    return () => { current = false }
  }, [root, state.root])
  return useMemo(() => ({ navigation: state.navigation, loading: state.loading }), [state])
}
