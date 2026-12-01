import React, { useId } from 'react'
import { useHistory } from 'react-router-dom'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { CMS_LOADING, CMS_MISSING, cmsViewState, useCmsPage } from '../useCmsPage'
import { Actions, Column, Meta, Prose, SkeletonLines, SrOnly, Title } from '../cmsPageStyles'

const ReadingPage = ({ cmsState, pageTitle }) => {
  const [, t] = useLanguage()
  const base = useId()
  const page = useCmsPage(cmsState, pageTitle)
  return (
    <Column as='article' aria-labelledby={`${base}-title`}>
      <header>
        <Title id={`${base}-title`}>{page.title}</Title>
        {page.updated && <Meta><span>{t('CMS_PAGE_UPDATED', 'Updated on _date_').replace('_date_', page.updated)}</span></Meta>}
      </header>
      <Prose data-doc-section='content-page-body' dangerouslySetInnerHTML={{ __html: page.html }} />
    </Column>
  )
}

const ReadingSkeleton = () => {
  const [, t] = useLanguage()
  return (
    <Column aria-busy='true' data-doc-state='loading'>
      <SrOnly role='status'>{t('LOADING', 'Loading')}</SrOnly>
      <SkeletonLines aria-hidden='true'>
        <Skeleton width='70%' height='2.5em' />
        <Skeleton width='30%' />
        {[100, 97, 92, 100, 88, 95, 60].map((w, index) => <Skeleton key={index} width={`${w}%`} />)}
      </SkeletonLines>
    </Column>
  )
}

// The page does not exist: it says so and offers the list of pages and the home page
const ReadingMissing = ({ onPages }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  return (
    <Column data-doc-state='error'>
      <NotFoundSource
        headingLevel='h1'
        icon='signpost'
        content={t('CMS_PAGE_NOT_FOUND_TITLE', 'This page does not exist')}
        statusMessage={t('CMS_PAGE_NOT_FOUND_TEXT', 'It may have moved or is no longer published.')}
      >
        <Actions>
          <Button onClick={() => onPages()}>{t('CMS_PAGE_ALL_PAGES', 'See all pages')}</Button>
          <Button appearance='outline' color='neutral' onClick={() => history.push('/')}>
            <Icon name='home' aria-hidden='true' />
            <span>{t('GO_TO_HOME', 'Go to home')}</span>
          </Button>
        </Actions>
      </NotFoundSource>
    </Column>
  )
}

/**
 * A content page as clean reading (`cms_page` template `reading`): its title, the date it was updated (when the page has one)
 * and its own text in a column of about 70 characters, in the store's text, colors and scale. Nothing else around it.
 */
export const ReadingCms = ({ cmsState, pageTitle, onPages }) => {
  const view = cmsViewState(cmsState)
  if (view === CMS_LOADING) return <ReadingSkeleton />
  if (view === CMS_MISSING) return <ReadingMissing onPages={onPages} />
  return <ReadingPage cmsState={cmsState} pageTitle={pageTitle} />
}

export default ReadingCms
