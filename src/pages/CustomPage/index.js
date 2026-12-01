import React, { useState } from 'react'
import { Helmet } from 'react-helmet'
import { useTheme } from 'styled-components'
import { HelmetTags } from '~/components/HelmetTags'
import settings from '~/config'
import { siteName } from '~/utils/siteSettings'
import { useSiteNavigation } from '~/utils/siteNavigation'
import { useApi } from '~components/contexts/ApiContext'
import { ownPathOf } from '../InnerPages/pagesRoutes'
import { customPageTitle } from './customPageReads'
import { PageRedirect } from './PageRedirect'
import { pageTakesRoute } from './pageTakesRoute'
import { takePageSeeds } from './pageSeeds'
import { CustomPageView } from './View'

/**
 * A custom page of a Full Website (`/page/:slug`, or the address of its own that the site's Pages give `/locations`, `/catering`,
 * `/contact`, `/our-story` and `/franchising`, with `canonicalPath`): its head tags (title, description and share image)
 * and its body (View.js). Its first render is what the Worker painted (worker/pageSsr.js), live sections' data included
 * (pageSeeds.js): once mounted, the server's markup goes away in the same frame. `/page/<slug>` of one of those five slugs, on a site
 * that has the address, is canonical at the address when the page takes it (pageTakesRoute), and at itself when it does not.
 */
export const CustomPage = ({ pageState: { page, status, retry }, canonicalPath }) => {
  const theme = useTheme()
  const [ordering] = useApi()
  // the data the Worker read for the live sections goes into the caches before the first render, once
  useState(() => takePageSeeds(ordering?.root, theme))
  const { navigation } = useSiteNavigation()

  // a page that is not there (App mounts it so only for this): nothing to paint, but its address may have moved
  if (status === 'not_found') return <PageRedirect />

  const title = page ? customPageTitle(page, siteName(theme)) : ''
  // `/page/<one of the five slugs>` is a copy of the address of its own only when the page takes that address (pageTakesRoute); else it is its own canonical
  const ownPath = page ? ownPathOf(page.slug, theme, settings) : null
  const canonical = canonicalPath ?? (ownPath && (pageTakesRoute(page) ? ownPath : `/page/${encodeURIComponent(page.slug)}`))
  return (
    <>
      {page && (
        <>
          <HelmetTags
            page='custom_page'
            fullTitle
            helmetMetaTags={{ title, description: page.seo_description }}
            // the page of an address of its own (`/contact`) is canonical there, not at `/page/contact`
            canonicalUrl={canonical ? `${typeof window === 'undefined' ? '' : window.location.origin}${canonical}` : undefined}
          />
          <Helmet>
            <meta property='og:title' content={title} />
            {page.seo_image && <meta property='og:image' content={page.seo_image} />}
            {page.seo_image && <meta name='twitter:image' content={page.seo_image} />}
          </Helmet>
        </>
      )}
      <CustomPageView page={page} status={status} retry={retry} navigation={navigation} />
    </>
  )
}

export default CustomPage
