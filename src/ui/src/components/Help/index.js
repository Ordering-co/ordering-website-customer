import React, { useMemo } from 'react'
import { Redirect, useHistory, useParams } from 'react-router-dom'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useHelpTopics } from '~ui/src/components/HelpStaticPage'
import { lazyRetry } from '~/components/LazyRetry'
import { HELP_TEMPLATE_CENTER, HELP_TEMPLATE_TOPICS, helpTemplate } from './helpTemplate'
import { helpContact, topicById } from './helpModel'
import { HelpLastOrder } from './HelpParts'
import { HelpContainer, SkeletonLines, SrOnly } from './styles'

// The two designs load when the theme asks for one (neither belongs in any other chunk). While one loads, the page's skeleton.
const Loading = () => {
  const [, t] = useLanguage()
  return (
    <div aria-busy='true' data-doc-state='loading'>
      <SrOnly role='status'>{t('HELP_TOPIC_LOADING', 'Loading the topic…')}</SrOnly>
      <SkeletonLines aria-hidden='true'>{[40, 100, 96, 88].map((width) => <Skeleton key={width} width={`${width}%`} />)}</SkeletonLines>
    </div>
  )
}
const designs = { fallback: <Loading /> }
const TopicsHelp = loadable(() => lazyRetry(() => import('./layouts/TopicsHelp')), designs)
const CenterHelp = loadable(() => lazyRetry(() => import('./layouts/CenterHelp')), designs)

/**
 * The help page (`/help`) in the design the theme chooses (`components.help.base.template`: `center`, a help center, or
 * `topics`, a list of topics that open on their own page, `/help/:topic`). Both have the three topics (pages of the site's
 * CMS), the customer's last order, and the site's contact; the theme shows, hides and orders those sections
 * (`pages.help`). Without a session the page is there: the topics and the contact, and the center a line to log in.
 */
export const Help = (props) => {
  const theme = useTheme()
  const history = useHistory()
  const [{ auth }] = useSession()
  const { topic: topicId } = useParams()
  const topics = useHelpTopics()
  const sections = usePageSections('help')
  const contact = useMemo(() => helpContact(theme), [theme])
  const template = helpTemplate(theme)

  // a topic that does not exist is the list; the center keeps its topics on `/help` (an anchor: `/help#guide`)
  if (topicId && !topicById(topicId)) return <Redirect to='/help' />
  if (topicId && template === HELP_TEMPLATE_CENTER) return <Redirect to={{ pathname: '/help', hash: `#${topicId}` }} />
  const Design = template === HELP_TEMPLATE_TOPICS ? TopicsHelp : CenterHelp

  return (
    <HelpContainer data-doc-section='help' data-doc-template={template}>
      <HelpLastOrder auth={auth} {...props}>
        {({ order }) => (
          <Design topicId={topicId} auth={auth} topics={topics} order={order} contact={contact} sections={sections} go={(path) => history.push(path)} />
        )}
      </HelpLastOrder>
    </HelpContainer>
  )
}
