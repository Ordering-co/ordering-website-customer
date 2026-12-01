import React from 'react'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { EMPTY, FAILED, LOADING, READY } from './useHelpTopics'
import { HelpBody, SkeletonLines, SrOnly } from '../Help/styles'

export { useHelpTopics } from './useHelpTopics'

/**
 * What a help topic shows where its text goes, by the state `useHelpTopics` gives it: the text of its CMS page (cleaned
 * already: it reads the theme's letter and colors, never the owner's), a skeleton of the final shape while it loads, "could
 * not load" with Retry, or "no information yet". `empty` may carry an action (its children) for the customer to get help
 * another way.
 */
export const HelpStaticPage = ({ state, onRetry, children }) => {
  const [, t] = useLanguage()
  if (!state) return null
  if (state.phase === LOADING) {
    return (
      <div aria-busy='true' data-doc-state='loading'>
        <SrOnly role='status'>{t('HELP_TOPIC_LOADING', 'Loading the topic…')}</SrOnly>
        <SkeletonLines aria-hidden='true'>
          {[100, 96, 88, 92, 60].map((width) => <Skeleton key={width} width={`${width}%`} />)}
        </SkeletonLines>
      </div>
    )
  }
  if (state.phase === FAILED) {
    return (
      <div data-doc-state='error' role='alert'>
        <NotFoundSource
          compact
          headingLevel='h2'
          icon='wifiOff'
          content={t('HELP_TOPIC_ERROR_TITLE', 'We couldn’t load this topic')}
          btnTitle={t('RETRY', 'Retry')}
          onClickButton={onRetry}
        />
      </div>
    )
  }
  if (state.phase === EMPTY) {
    return (
      <div data-doc-state='empty'>
        <NotFoundSource
          compact
          variant='empty'
          headingLevel='h2'
          icon='search'
          content={t('HELP_TOPIC_EMPTY_TITLE', 'This topic has no information yet')}
          subtitle={t('HELP_TOPIC_EMPTY_TEXT', 'In the meantime, get in touch and we will help you.')}
        >
          {children}
        </NotFoundSource>
      </div>
    )
  }
  return state.phase === READY ? <HelpBody data-doc-section='help-topic-body' dangerouslySetInnerHTML={{ __html: state.html }} /> : null
}
