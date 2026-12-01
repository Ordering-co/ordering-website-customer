import { useEffect } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { CATERING_PATH, FRANCHISING_PATH, STORY_PATH } from '../../../InnerPages/routes'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { usePageSections } from '~ui/hooks/usePageSections'
import { goTo, jumpTo } from '../../chrome/navigate'
import { useFranchiseStores } from '../../useFranchiseStores'
import { useCatering } from './Frame'
import { cateringDishes, menuTiles } from './text'
import { useStory } from './useStory'

/**
 * The links of the header and the footer to the sections of this page, in the theme's order: only those the theme shows
 * and that have something to say (a menu with photos, deals, a story, stores), then the franchise page .
 * `[{ key, id, label }]`, `id` the section's.
 */
export const useAnchors = () => {
  const [, t] = useLanguage()
  const { sections } = usePageSections('landing')
  const story = useStory()
  const { grid, menu, deals } = useCatering()
  const stores = useFranchiseStores()
  const has = {
    featured: menuTiles(grid).length > 0,
    deals: cateringDishes(menu.data, deals.data).length > 0,
    about: !!story.text,
    locations: stores.data?.length > 0
  }
  const labels = {
    featured: t('MENU', 'Menu'),
    deals: t('LANDING_EDITORIAL_NAV_CATERING', 'Catering'),
    about: t('LANDING_EDITORIAL_STORY_TITLE', 'Our story'),
    locations: t('LANDING_EDITORIAL_NAV_LOCATIONS', 'Locations')
  }
  const anchors = sections.filter((section) => section.visible && has[section.key]).map(({ key }) => ({ key, id: `landing-${key}`, label: labels[key], page: { deals: CATERING_PATH, about: STORY_PATH }[key] }))
  // the franchise page is no section of the home: it comes last, once the franchise has stores to show on it
  return has.locations ? [...anchors, { key: 'franchising', id: 'landing-franchising', label: t('FRANCHISING_NAV', 'Franchising'), page: FRANCHISING_PATH }] : anchors
}

/**
 * `linkOf(anchor)`: where the header's or the footer's link of a section goes, `{ href, onClick, page, current }`. "Locations"
 * is the page of all of them (`/locations`, implementation notes), whatever page this is; an anchor with a `page` (the catering, the story and
 * the franchise page of the site's inner pages, which every franchise home has: InnerPages/routes.js) goes to it too, each home's
 * `useAnchors` saying which of its sections that is. Any other section scrolls on the home and, from another page,
 * is a plain link that loads the home at it.
 * `page`: the path to push (the phone's sheet closes first).
 */
export const useAnchorLink = () => {
  const history = useHistory()
  const { pathname } = useLocation()
  return ({ key, id, page = key === 'locations' ? LOCATIONS_PATH : undefined }) => {
    if (page) {
      const current = pathname.replace(/\/+$/, '') === page || pathname.startsWith(`${page}/`)
      return { href: page, onClick: goTo(history, page), page, current: current ? 'page' : undefined }
    }
    if (pathname === '/') return { href: `#${id}`, onClick: jumpTo(id) }
    return { href: `/#${id}` }
  }
}

// how long a section asked for by the address is held in view while the sections above it load (not a design value)
const LANDING_HOLD_MS = 6000
const OWN_MOVES = ['wheel', 'touchstart', 'pointerdown', 'keydown']

/**
 * A load of the home at `/#landing-<section>` (a header or footer link of another page, such as `/locations`) ends on that
 * section: the browser jumps before the app has painted it, and the sections above grow as their data arrives. It is held
 * until the page settles or the visitor moves.
 */
export const useLandOnSection = () => {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    const id = hash.slice(1)
    if (pathname !== '/' || !id.startsWith('landing-') || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => document.getElementById(id)?.scrollIntoView?.({ block: 'start' }))
    let timer = null
    const stop = () => {
      observer.disconnect()
      clearTimeout(timer)
      OWN_MOVES.forEach((name) => window.removeEventListener(name, stop))
    }
    timer = setTimeout(stop, LANDING_HOLD_MS)
    OWN_MOVES.forEach((name) => window.addEventListener(name, stop, { passive: true }))
    observer.observe(document.body)
    const root = document.getElementById('root')
    if (root) observer.observe(root)
    return stop
  }, [])
}
