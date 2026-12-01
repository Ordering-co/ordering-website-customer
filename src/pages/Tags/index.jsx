import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { HelmetTags } from '~/components/HelmetTags'
import { seoTemplates, siteMode, siteName } from '~/utils/siteSettings'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { takeLandingSeed } from '../Landing/ssrSwap'
import { useFranchiseStores, seedLanding } from '../Landing/useFranchiseStores'
import { useStoreLanding } from '../Landing/useStoreLanding'
import { TagPageView, useChromeStore } from './View'
import { tagCategories, tagPath, tagSeo } from './tagsRoutes'

// What the Worker read and painted (`window.__TAG__`, worker/tagsSsr.js): the category, so the first render is the markup's and asks
// for nothing; the store's data for the header and the footer comes in `window.__LANDING__`, as on the home page. Taken once.
const takeSeed = (root, theme, slug) => {
  const landing = takeLandingSeed()
  if (landing?.business || landing?.franchiseStores) seedLanding(root, theme, landing)
  const seed = window.__TAG__
  delete window.__TAG__
  return seed?.slug === slug ? seed.category : null
}

/**
 * `/tags/:slug` of a Full Website (one store or a franchise, implementation notes): a page for a category of the main store's menu. The head
 * tags say what the Worker's said (tagsRoutes.js `tagSeo`). A slug the menu has no category for is the web's 404.
 */
export const TagPage = () => {
  const { slug } = useParams()
  const theme = useTheme()
  const [ordering] = useApi()
  const [{ language }, t] = useLanguage()
  const { navigation } = useSiteNavigation()
  // before the first read of the store: it is the page's first render that starts from the Worker's data
  const [seeded] = useState(() => (typeof window === 'undefined' ? null : takeSeed(ordering?.root, theme, slug)))
  const store = useChromeStore()
  const { business, menu } = useStoreLanding(store, ['menu'])
  const stores = useFranchiseStores().data

  const fresh = menu.data ? tagCategories(menu.data).find((entry) => entry.slug === slug)?.category ?? null : null
  const category = fresh || (menu.data ? null : seeded)
  const loading = !category && !menu.error && !menu.data
  // a read that never settles ends in the error with "Retry"
  const { timedOut, restart } = useLoadDeadline(loading, { label: 'tag_page' })
  const status = category ? 'ready' : menu.data ? 'not_found' : timedOut || menu.error ? 'error' : 'loading'

  const name = siteName(theme) || business.data?.name
  const seo = category && tagSeo({
    category,
    name,
    business: business.data,
    oneStore: siteMode(theme) === 'single_store' || stores?.length === 1,
    templates: seoTemplates(theme),
    t,
    language: language?.code
  })
  const origin = typeof window === 'undefined' ? '' : window.location.origin

  return (
    <>
      {seo && <HelmetTags page='tags' fullTitle helmetMetaTags={{ title: seo.title, description: seo.description }} canonicalUrl={`${origin}${tagPath(slug)}`} />}
      <TagPageView category={category} status={status} retry={() => { restart(); menu.retry() }} navigation={navigation} />
    </>
  )
}

export default TagPage
