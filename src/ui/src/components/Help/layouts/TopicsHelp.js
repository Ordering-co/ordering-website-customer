import React, { useEffect, useRef } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { CardButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Icon } from '~ui/src/design-system/components/Icon'
import { HelpStaticPage } from '~ui/src/components/HelpStaticPage'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { getThemeCss } from '~/utils/themeCss'
import { themeIconSize } from '~/utils/themeTokens'
import { TOPICS, fill, hasContact, topicById, topicDescription, topicName } from '../helpModel'
import { HelpContact, HelpOrder, useHelpActions } from '../HelpParts'
import { SectionBlock, SectionTitle, Title } from '../styles'
import { After, Column, Crumbs, RowBody, RowChevron, RowIcon, Reading, TopicItem, TopicList, Updated } from './topicsStyles'

const Row = ({ topic, described = true, onOpen }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  return (
    <TopicItem>
      <CardButton cardLayout='row' data-doc-control={`help-topic-${topic.n}`} onClick={() => onOpen(topic)}>
        {described && <RowIcon aria-hidden='true'><Icon name={topic.icon} /></RowIcon>}
        <RowBody>
          <span className='name'>{topicName(t, topic)}</span>
          {described && <span className='desc'>{topicDescription(t, topic)}</span>}
        </RowBody>
        {/* components.help_topic chevron_size (its color, chevron_color, is the wrapper's) */}
        <RowChevron><ChevronIcon kind='navigate' size={getThemeCss(theme, 'help_topic').base.chevron_size} /></RowChevron>
      </CardButton>
    </TopicItem>
  )
}

/**
 * The help page as a list of topics (`topics`): each one a row with its icon, its name and a line that says what is inside;
 * it opens on its own page (`/help/:topic`, so Back returns to the list and a topic can be shared) with crumbs, the text of
 * the topic, "Didn't solve your question?" with the contact and the other topics. The page's sections (the topics, the last
 * order, the contact) are shown, hidden and ordered by the theme.
 */
export const TopicsHelp = ({ topicId, topics, order, contact, sections, go }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ parseDate }] = useUtils()
  const { writeStore } = useHelpActions()
  const title = useRef(null)
  const previous = useRef(null)
  const topic = topicById(topicId)
  const state = topic && topics.topics[topic.id]
  const { isVisible, render } = sections
  const open = (next) => go(`/help/${next.id}`)

  // a topic's text is asked for when its page opens; the title takes the focus, and the list gets it back on the way out
  useEffect(() => {
    if (topic) {
      topics.request(topic)
      title.current?.focus({ preventScroll: true })
      window.scrollTo?.(0, 0)
    } else if (previous.current) {
      document.querySelector(`[data-doc-control="help-topic-${previous.current.n}"]`)?.focus()
    }
    previous.current = topic
  }, [topicId])

  if (!topic) {
    const renderers = {
      help_topics: () => (
        <TopicList>{TOPICS.map((item) => <Row key={item.id} topic={item} onOpen={open} />)}</TopicList>
      ),
      last_order: () => order && (
        <SectionBlock aria-labelledby='help-last-order-title'>
          <SectionTitle id='help-last-order-title'>{t('HELP_YOUR_LAST_ORDER', 'Your last order')}</SectionTitle>
          <HelpOrder order={order} />
        </SectionBlock>
      ),
      contact: () => (
        <HelpContact id='help-contact' contact={contact} title={t('HELP_CONTACT_TITLE', 'Still need help?')} />
      )
    }
    return (
      <Column>
        <Title>{t('HELP', 'Help')}</Title>
        {render(renderers, { group: 'main' })}
      </Column>
    )
  }

  const name = topicName(t, topic)
  const writeAbout = topic.id === 'order' && order && isVisible('last_order')
  const showContact = isVisible('contact') && (hasContact(contact) || writeAbout)
  return (
    <Column>
      <nav aria-label={t('HELP_BREADCRUMBS', 'Breadcrumbs')}>
        <Crumbs>
          <li><Button appearance='link' linkVariant='muted' size='sm' onClick={() => go('/help')}>{t('HELP', 'Help')}</Button></li>
          <li aria-current='page'><ChevronIcon kind='navigate' size={themeIconSize(theme, 'sm')} /><span>{name}</span></li>
        </Crumbs>
      </nav>
      <Title ref={title} tabIndex={-1}>{name}</Title>
      {state?.updated && <Updated>{fill(t('HELP_UPDATED', 'Updated _date_'), { date: parseDate(state.updated) })}</Updated>}
      <Reading><HelpStaticPage state={state} onRetry={() => topics.retry(topic)} /></Reading>
      <After>
        {showContact && (
          <HelpContact id='help-contact' contact={contact} title={t('HELP_STILL_NEED_HELP', 'Didn’t solve your question?')}>
            {writeAbout && (
              <Button data-doc-control='help-write-store' color='primary' size='md' layout='multiline' onClick={writeStore}>
                <Icon name='chat' aria-hidden='true' />{fill(t('HELP_WRITE_STORE_ORDER', 'Message the store about order no. _number_'), { number: order.id })}
              </Button>
            )}
          </HelpContact>
        )}
        <SectionBlock aria-labelledby='help-others-title'>
          <SectionTitle id='help-others-title'>{t('HELP_OTHER_TOPICS', 'Other topics')}</SectionTitle>
          <TopicList>{TOPICS.filter((item) => item.id !== topic.id).map((item) => <Row key={item.id} topic={item} described={false} onOpen={open} />)}</TopicList>
        </SectionBlock>
      </After>
    </Column>
  )
}

export default TopicsHelp
