import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { HelmetTags } from '~/components/HelmetTags'
import settings from '~/config'
import { readChosenStore } from '~/utils/franchiseStore'
import { ORDER_TYPES } from '~/utils/orderTypes'
import { franchiseSlug, isFullWebsite, siteName } from '~/utils/siteSettings'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { seedFranchiseLocations, useFranchiseLocations } from '~ui/src/components/StoreSelector/useFranchiseLocations'
import { PageOrFixed } from '../CustomPage/PageOrFixed'
import { seedFranchiseLanding } from '../Landing/useFranchiseStores'
import { useNow, useStoreEntry } from '~ui/src/components/StoreSelector/useStoreSelector'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { LocationsPageView } from './View'
import { LOCATIONS_PATH, locationDescription, locationPath, locationTitle, locationsDescription, locationsTitle } from './locationsRoutes'

// What the Worker read and painted (`window.__LOCATIONS__`, worker/locationsSsr.js): the page's first render starts from it,
// as the markup did, and the hook refreshes it quietly. Taken once.
const takeSeed = (root, theme) => {
  if (typeof window === 'undefined' || !window.__LOCATIONS__) return
  const { stores } = window.__LOCATIONS__
  delete window.__LOCATIONS__
  seedFranchiseLocations(root, theme, stores)
  // the landing's list the header, the footer and the main store read: seeded on the server too (ssr.jsx), so the first frame is the same
  seedFranchiseLanding(root, theme, { franchiseStores: stores })
}

/**
 * `/locations` and `/locations/:slug` of a franchise's site (implementation notes, the routes are only registered there): the list of
 * every location, in the store selector's "list and map" design, and the page of one. The head tags say what the Worker's
 * said (locationsRoutes.js). It never skips to a store: it is where a visitor, or a search engine, reads about all of them.
 */
export const LocationsPage = () => {
  const { slug = null } = useParams()
  const theme = useTheme()
  const [ordering] = useApi()
  const [, t] = useLanguage()
  const { navigation } = useSiteNavigation()
  const franchise = franchiseSlug(theme, settings)
  // before the first read of the stores: it is the page's first render that starts from the Worker's data
  useState(() => takeSeed(ordering?.root, theme))
  const locations = useFranchiseLocations()
  const stores = Array.isArray(locations.data) ? locations.data : null
  const now = useNow()
  const entry = useStoreEntry({ stores: stores || [], franchise })

  // a read that never settles ends in the error with "Retry", as the selector's does
  const loading = locations.loading || (!stores && !locations.error)
  const { timedOut, restart } = useLoadDeadline(loading, { label: 'locations_page' })
  const status = timedOut || (!stores && locations.error) ? 'error' : loading ? 'loading' : 'ready'

  const site = siteName(theme)
  const store = slug && stores ? stores.find((entryStore) => entryStore.slug === slug) : null
  const head = slug
    ? (store ? { title: locationTitle(store, site), description: locationDescription(store, t), path: locationPath(store.slug) } : null)
    : { title: locationsTitle(site, t), description: locationsDescription(site, t), path: LOCATIONS_PATH }
  const origin = typeof window === 'undefined' ? '' : window.location.origin

  return (
    <>
      {status === 'ready' && head && (
        <HelmetTags page='locations' fullTitle helmetMetaTags={{ title: head.title, description: head.description }} canonicalUrl={`${origin}${head.path}`} />
      )}
      <LocationsPageView
        stores={stores}
        status={status}
        retry={() => { restart(); locations.retry() }}
        slug={slug}
        // `pickup`: "Order pickup" (the editorial page) changes the order's type before entering
        onOrder={(chosen, { pickup } = {}) => entry.enter(chosen, pickup ? { type: ORDER_TYPES.PICKUP } : undefined)}
        rememberedId={readChosenStore(franchise)?.id ?? null}
        now={now}
        navigation={navigation}
        withChrome={isFullWebsite(theme)}
      />
      {entry.dialog}
    </>
  )
}

/**
 * What App mounts: on a franchise's Full Website, `/locations` shows the site's Pages page of that slug when it has one, and
 * the list above when it does not. `/locations/<slug>` is always the page of one location.
 */
export const LocationsOrPages = () => {
  const { slug } = useParams()
  const theme = useTheme()
  return <PageOrFixed slug={!slug && isFullWebsite(theme) ? 'locations' : null}><LocationsPage /></PageOrFixed>
}

export default LocationsOrPages
