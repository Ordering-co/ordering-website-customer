import React from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { CmsContent } from '~components/components/CmsContent'
import { lazyRetry } from '~/components/LazyRetry'
import { CMS_PAGE_TEMPLATE_READING, cmsPageTemplate } from './cmsPageTemplate'
import { CmsContainer, Column, SkeletonLines } from './cmsPageStyles'

// The two designs load when the theme asks for one (a page of its own: neither belongs in the entry chunk). While one loads,
// the shape of a page.
const designs = {
  fallback: (
    <Column aria-busy='true'>
      <SkeletonLines>
        <Skeleton width='70%' height='2.5em' />
        {[100, 97, 92, 100, 88, 95, 60].map((width, index) => <Skeleton key={index} width={`${width}%`} />)}
      </SkeletonLines>
    </Column>
  )
}
const ReadingCms = loadable(() => lazyRetry(() => import('./layouts/ReadingCms')), designs)
const DocumentCms = loadable(() => lazyRetry(() => import('./layouts/DocumentCms')), designs)

/**
 * A page of the CMS (`/pages/:pageSlug`) in the design the theme chooses (`components.cms_page.base.template`: `document`,
 * with a breadcrumb, an index of its sections and a way out, or `reading`, a clean column). Its HTML is the owner's, cleaned of
 * their styles and anything unsafe (`cmsHtml.js`); the title, the date and the SEO come from the page itself.
 */
const CmsUI = (props) => {
  const { cmsState, pageTitle, pageSlug, handleCmsRedirect } = props
  const theme = useTheme()
  const template = cmsPageTemplate(theme)
  const Design = template === CMS_PAGE_TEMPLATE_READING ? ReadingCms : DocumentCms

  return (
    <CmsContainer id='cms' data-doc-section='content-page' data-doc-template={template}>
      <Design cmsState={cmsState} pageTitle={pageTitle} pageSlug={pageSlug} onPages={handleCmsRedirect} />
    </CmsContainer>
  )
}

export const Cms = (props) => {
  const CmsProps = {
    ...props,
    UIComponent: CmsUI
  }
  return <CmsContent {...CmsProps} />
}
