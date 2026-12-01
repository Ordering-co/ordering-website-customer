import React from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { HelmetTags } from '~/components/HelmetTags'
import { resolveSeoDescription } from '~/utils/seoDescription'
import { seoTemplates, singleStoreSlug, siteDescription, siteMode, siteName } from '~/utils/siteSettings'
import { landingSeo } from './landingSeo'
import { useFranchiseStores, useMainStore } from './useFranchiseStores'
import { useStoreLanding } from './useStoreLanding'

// what the Worker injected for this load of the page
const injectedSeo = () => (window.__SEO__?.pathname === window.location.pathname ? window.__SEO__ : null)

const Tags = ({ store }) => {
  const theme = useTheme()
  const [{ language }, t] = useLanguage()
  const [{ site }] = useSite()
  const { business, menu } = useStoreLanding(store, ['menu'])
  const stores = useFranchiseStores().data
  const injected = injectedSeo()
  const name = siteName(theme) || business.data?.name
  const seo = landingSeo({
    mode: siteMode(theme),
    name,
    business: business.data,
    menu: menu.data,
    stores,
    templates: seoTemplates(theme),
    // on a load of `/`, the Worker's description (the site's, the SEO API's or a template) is the one to keep
    siteDescription: resolveSeoDescription(injected?.description, siteDescription(theme), site?.description),
    t,
    language: language?.code
  })
  // while the store and its menu are read, a load of `/` keeps the Worker's title
  const title = seo.title || injected?.title || name
  return <HelmetTags page='landing' fullTitle helmetMetaTags={{ title, description: seo.description || undefined }} />
}

const StoreTags = () => <Tags store={singleStoreSlug(useTheme(), settings)} />
const FranchiseTags = () => <Tags store={useMainStore().store} />
const MarketplaceTags = () => <Tags store={null} />

const BY_MODE = { single_store: StoreTags, franchise: FranchiseTags, marketplace: MarketplaceTags }

/** The home page's own title and descriptions (the owner of those tags on `/`, docs/SEO_METADATA.md). */
export const LandingHead = () => {
  const ByMode = BY_MODE[siteMode(useTheme())] || MarketplaceTags
  return <ByMode />
}
