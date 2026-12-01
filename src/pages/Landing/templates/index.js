import { useEffect, useState } from 'react'
import { lazyRetry } from '~/components/LazyRetry'
import { franchiseHome, landingTemplate, siteMode } from '~/utils/siteSettings'

/**
 * The designs of the home page of a one-store or franchise site (`components.landing.base.template`): each is a module
 * of `templates/<name>/index.js` that exports one map per site type (`single_store`, `franchise`). A map is the
 * page's contract (src/pages/Landing/index.js): a key of `pages.landing` to a component with no props, plus the optional
 * `Header`, `Footer` and `OrderBar` (no props), which the page paints before, after and over `<main>`.
 *
 * Each design is its own chunk and a site downloads only the one it paints: this file holds no design, only how to
 * find and load it. The browser loads a design with `useLandingSections`; the Worker's server render (which cannot wait
 * for a chunk) imports `./eager`, which registers all of them. To add a design: its folder, its loader here, its line in
 * `./eager`, its value in the schema's `components.landing.base.template` (and in LANDING_TEMPLATES, src/utils/siteSettings.js).
 */
const LOADERS = {
  // The marketplace's home page is its own: the design does not change it.
  marketplace: () => import('../sections/marketplace'),
  classic: () => import('./classic'),
  menu: () => import('./menu'),
  magazine: () => import('./magazine'),
  // The homes of a franchise (`components.landing.base.franchise_home`): a design of their own, whatever `template` says.
  // `brand` and `my_store` stay inside the chosen design.
  editorial: () => import('./editorial'),
  party_shoppe: () => import('./partyShoppe'),
  deals: () => import('./deals'),
  hospitality: () => import('./hospitality'),
  mosaic: () => import('./mosaic'),
  neighborhood: () => import('./neighborhood'),
  daypart: () => import('./daypart')
}

const SITE_TYPES = ['single_store', 'franchise', 'marketplace']

// key -> the module's map, once loaded (or registered by `./eager`)
const loaded = {}
const loading = {}

/**
 * Which design the page of `theme` paints: the marketplace's, or the one of a franchise's own home, or the chosen
 * design's (`landingTemplate`: `menu` for a site that never chose one). Null for a type that has no page.
 */
export const landingKey = (theme) => {
  const mode = siteMode(theme)
  if (!SITE_TYPES.includes(mode)) return null
  if (mode === 'marketplace') return 'marketplace'
  const home = franchiseHome(theme)
  return mode === 'franchise' && LOADERS[home] ? home : landingTemplate(theme)
}

/** Registers the map of a design, as its module exports it (the loaders do it; `./eager` and the tests do it by hand). */
export const registerSections = (key, map) => { loaded[key] = map }

/** Loads the design `key` once; resolves when `landingSections` can answer for it. */
export const loadSections = (key) => {
  if (!key || loaded[key]) return Promise.resolve()
  loading[key] ??= lazyRetry(LOADERS[key])
    .then((module) => registerSections(key, module.default))
    .finally(() => { delete loading[key] })
  return loading[key]
}

/**
 * The map of the page `theme` asks for, as far as it is loaded: the marketplace's, or the one of a franchise's own home
 * (a franchise whose home is `editorial`, `party_shoppe`, `deals`, `hospitality`, `mosaic`, `neighborhood` or `daypart`), or
 * the chosen design's for the site's type. Undefined for a type that has no map (an empty page) and while the design loads
 * (`useLandingSections` says which). The client's `LandingPage` and the Worker's render (src/pages/Landing/ssr/render.jsx
 * paints the same `LandingPage`) both read it.
 */
export const landingSections = (theme) => {
  const key = landingKey(theme)
  if (key === 'marketplace') return loaded.marketplace
  // a franchise home's map has the franchise type only
  return loaded[key]?.[siteMode(theme)]
}

/**
 * `landingSections` for a component: starts loading the design the first time and tells when it has arrived.
 * @returns {{ sections: object|undefined, ready: boolean }} `ready` is false only while the design's chunk loads
 */
export const useLandingSections = (theme) => {
  const key = landingKey(theme)
  const [failure, setFailure] = useState(null)
  const [, setArrived] = useState(false)
  const ready = !key || !!loaded[key]
  useEffect(() => { if (!ready) loadSections(key).then(() => setArrived(true), setFailure) }, [key, ready])
  // a chunk that cannot load (lazyRetry has already reloaded the page once) goes to the nearest error boundary
  if (failure) throw failure
  return { sections: ready ? landingSections(theme) : undefined, ready }
}
