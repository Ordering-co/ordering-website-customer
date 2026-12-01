import React, { Fragment, useEffect, useId, useState } from 'react'
import loadable from '@loadable/component'
import { useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { CardButton } from '~ui/src/design-system/components/ButtonAppearances'
import { Icon } from '~ui/src/design-system/components/Icon'
import { HelpStaticPage } from '~ui/src/components/HelpStaticPage'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { SearchField } from '~ui/src/components/SearchScreen'
import { ChevronIcon } from '~ui/src/styles/Chevron'
import { lazyRetry } from '~/components/LazyRetry'
import { CENTER_ORDER, TOPICS, fill, hasContact, savedHelpSections, topicById, topicName } from '../helpModel'
import { Highlight, excerpt, findTopics, searchQuery } from '../helpSearch'
import { HelpContact, HelpOrder, useHelpActions } from '../HelpParts'
import { SectionBlock, SectionTitle, SrOnly, Title } from '../styles'
import { RowBody, RowChevron } from './topicsStyles'
import { Accordion, Band, Body, Content, Guest, Index, Item, Panel, Results, Status, TopicIcon } from './centerStyles'

// The login window opens on interaction: firebase and the phone metadata stay out of the page's chunk
const AuthDialog = loadable(() => lazyRetry(() => import('../../Favorite/FavoriteAuthDialog')))

// The widest a phone's page is: from here the sections have an index beside them
const WIDE = 900

// The element each part of the page has: the order, a topic, the contact
const ids = (base) => ({ order: `${base}-order`, contact: `${base}-contact`, item: (id) => `${base}-item-${id}` })
const KEYS = { order: 'last_order', contact: 'contact' }

/**
 * The help page as a center (`center`): "How can we help?" with a search over the three topics, the customer's last order
 * first (a line to log in without a session), the topics as an accordion that opens in place and the contact. On a wide
 * screen an index beside the page marks where the customer is. Each topic has its anchor (`/help#guide`). The theme shows,
 * hides and orders the page's sections (the topics, the last order, the contact).
 */
export const CenterHelp = ({ auth, topics, order, contact, sections }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const { width } = useWindowSize()
  const { hash } = useLocation()
  const base = useId()
  const where = ids(base)
  const wide = width >= WIDE
  const [typed, setTyped] = useState('')
  const [open, setOpen] = useState({})
  const [active, setActive] = useState(null)
  const [login, setLogin] = useState(false)
  const { writeStore } = useHelpActions()
  const query = searchQuery(typed)
  const names = Object.fromEntries(TOPICS.map((topic) => [topic.id, topicName(t, topic)]))
  const showContact = sections.isVisible('contact') && hasContact(contact)

  // the parts of the page: the customer's order first, then the topics and the contact, unless the theme saved an order of its
  // own (and what it hides) in the builder: then that one
  const parts = savedHelpSections(theme)
    ? sections.sections.filter((section) => section.visible && section.group === 'main').map((section) => section.key)
    : CENTER_ORDER.filter((key) => sections.isVisible(key))
  const entries = parts.flatMap((key) => {
    if (key === 'last_order') return auth && !order ? [] : [{ key: KEYS.order, label: t('HELP_YOUR_ORDER', 'Your order') }]
    if (key === 'help_topics') return TOPICS.map((topic) => ({ key: topic.id, label: names[topic.id] }))
    if (key === 'contact') return hasContact(contact) ? [{ key: KEYS.contact, label: t('HELP_CONTACT_INDEX', 'Contact') }] : []
    return []
  })
  const elementOf = (key) => document.getElementById(key === KEYS.order ? where.order : key === KEYS.contact ? where.contact : where.item(key))

  const setTopicOpen = (topic, on) => {
    setOpen((all) => ({ ...all, [topic.id]: on }))
    if (on) topics.request(topic)
  }
  const goTo = (key) => {
    setTyped('')
    if (topicById(key)) setTopicOpen(topicById(key), true)
    setActive(key)
    // the page shows its sections again before the scroll
    setTimeout(() => {
      const element = elementOf(key)
      element?.scrollIntoView?.({ block: 'start' })
      const target = key === KEYS.contact ? element?.querySelector('h2') : element?.querySelector('button')
      target?.focus({ preventScroll: true })
    }, 0)
  }

  // the three topics are searched in the browser: their pages are asked for once the search has something to look for
  const searching = !!query
  useEffect(() => { if (searching) TOPICS.forEach((topic) => topics.request(topic)) }, [searching])

  // a link with an anchor (`/help#guide`) opens that topic and goes to it
  useEffect(() => {
    const key = hash.replace('#', '')
    if (topicById(key)) setTopicOpen(topicById(key), true)
    if (topicById(key) || key === KEYS.contact) setTimeout(() => elementOf(key)?.scrollIntoView?.({ block: 'start' }), 0)
  }, [hash])

  // the index marks the part of the page that is being read
  const marked = entries.map((entry) => entry.key).join()
  useEffect(() => {
    if (!wide || typeof IntersectionObserver === 'undefined') return undefined
    const observer = new IntersectionObserver((records) => {
      const reading = records.filter((record) => record.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (reading) setActive(reading.target.dataset.helpKey)
    }, { rootMargin: '-20% 0px -65% 0px' })
    marked.split(',').forEach((key) => { const element = key && elementOf(key); if (element) observer.observe(element) })
    return () => observer.disconnect()
  }, [wide, marked, searching])

  const found = (term) => findTopics(TOPICS, names, Object.fromEntries(TOPICS.map((topic) => [topic.id, topics.topics[topic.id]?.html])), term)
  const results = query && found(query)
  const label = t('HELP_SEARCH_LABEL', 'Search help')
  const status = results && (results.length === 1
    ? fill(t('HELP_SEARCH_RESULTS_ONE', '1 result for “_query_”'), { query })
    : fill(t('HELP_SEARCH_RESULTS', '_count_ results for “_query_”'), { count: results.length, query }))

  const renderers = {
    last_order: () => (!auth || order) && (
      <SectionBlock id={where.order} data-help-key={KEYS.order} aria-labelledby={`${where.order}-title`}>
        <SectionTitle id={`${where.order}-title`}>{t('HELP_YOUR_ORDER', 'Your order')}</SectionTitle>
        {order
          ? <HelpOrder order={order} primary />
          : (
            <Guest data-doc-state='guest'>
              <Icon name='receipt' aria-hidden='true' />
              <div><span>{t('HELP_GUEST_TITLE', 'A problem with an order?')}</span><span>{t('HELP_GUEST_TEXT', 'Log in to see its status and message the store.')}</span></div>
              <Button data-doc-control='help-login' appearance='outline' color='neutral' size='md' onClick={() => setLogin(true)}>
                <Icon name='login' aria-hidden='true' />{t('LOGIN', 'Login')}
              </Button>
            </Guest>
            )}
      </SectionBlock>
    ),
    help_topics: () => (
      <SectionBlock aria-labelledby={`${base}-topics-title`}>
        <SectionTitle id={`${base}-topics-title`}>{t('HELP_TOPICS', 'Topics')}</SectionTitle>
        <Accordion>
          {TOPICS.map((topic) => {
            const isOpen = !!open[topic.id]
            const panel = `${where.item(topic.id)}-panel`
            const button = `${where.item(topic.id)}-button`
            return (
              <Item key={topic.id} id={where.item(topic.id)} data-help-key={topic.id}>
                <h3>
                  <CardButton cardLayout='row' id={button} data-doc-control={`help-topic-${topic.n}`} aria-expanded={isOpen} aria-controls={panel} onClick={() => setTopicOpen(topic, !isOpen)}>
                    <TopicIcon aria-hidden='true'><Icon name={topic.icon} /></TopicIcon>
                    <RowBody><span className='name'>{names[topic.id]}</span></RowBody>
                    <RowChevron><ChevronIcon kind='disclose' open={isOpen} /></RowChevron>
                  </CardButton>
                </h3>
                {isOpen && (
                  <Panel id={panel} role='region' aria-labelledby={button}>
                    <HelpStaticPage state={topics.topics[topic.id]} onRetry={() => topics.retry(topic)}>
                      {showContact
                        ? <Button appearance='outline' color='neutral' size='md' onClick={() => goTo(KEYS.contact)}>{t('HELP_WRITE_US', 'Write to us')}</Button>
                        : order && <Button appearance='outline' color='neutral' size='md' onClick={writeStore}>{t('HELP_WRITE_STORE', 'Message the store')}</Button>}
                    </HelpStaticPage>
                  </Panel>
                )}
              </Item>
            )
          })}
        </Accordion>
      </SectionBlock>
    ),
    contact: () => showContact && (
      <SectionBlock as='div' data-help-key={KEYS.contact} id={where.contact}>
        <HelpContact id={`${where.contact}-block`} contact={contact} title={t('HELP_CONTACT_TITLE', 'Still need help?')} />
      </SectionBlock>
    )
  }

  return (
    <>
      <Band>
        <Title>{t('HELP_CENTER_TITLE', 'How can we help?')}</Title>
        <div role='search'>
          {/* the search is its own screen : the topics that match are the suggestions and a topic opens in place; the pages of the topics are asked for when it opens, so their text can be suggested */}
          <SearchField
            scope='help'
            dataDocControl='help-search'
            search={typed}
            onSearch={setTyped}
            placeholder={t('HELP_SEARCH_PLACEHOLDER', 'Search: payment, account, order…')}
            label={label}
            minLength={2}
            onOpenChange={(on) => on && TOPICS.forEach((topic) => topics.request(topic))}
            suggest={(term) => [{
              title: t('HELP_TOPICS', 'Topics'),
              items: found(term).map(({ topic, name, text }) => ({ key: topic.id, label: name, sub: text ? excerpt(text, term) : undefined, icon: topic.icon, onSelect: () => goTo(topic.id) }))
            }]}
            count={(term) => found(term).length}
          />
        </div>
        <Status role='status' aria-live='polite'>{status}</Status>
      </Band>
      <Body $wide={wide && entries.length > 1}>
        {wide && entries.length > 1 && (
          <Index aria-label={t('HELP_INDEX_LABEL', 'On this page')}>
            <p aria-hidden='true'>{t('HELP_INDEX_LABEL', 'On this page')}</p>
            <ul>
              {entries.map((entry) => (
                <li key={entry.key}>
                  <a href={`#${entry.key}`} aria-current={entry.key === (active || entries[0]?.key) ? 'location' : undefined} onClick={(event) => { event.preventDefault(); goTo(entry.key) }}>{entry.label}</a>
                </li>
              ))}
            </ul>
          </Index>
        )}
        <Content>
          {results
            ? results.length > 0
              ? (
                <>
                  <SrOnly as='h2'>{t('HELP_SEARCH_RESULTS_TITLE', 'Search results')}</SrOnly>
                  <Results>
                    {results.map(({ topic, name, text }) => (
                      <li key={topic.id}>
                        <CardButton cardLayout='row' data-doc-control={`help-result-${topic.n}`} onClick={() => goTo(topic.id)}>
                          <RowBody>
                            <span className='name'><Highlight text={name} query={query} /></span>
                            {text && <span className='snippet'><Highlight text={excerpt(text, query)} query={query} /></span>}
                          </RowBody>
                          <RowChevron><ChevronIcon kind='navigate' /></RowChevron>
                        </CardButton>
                      </li>
                    ))}
                  </Results>
                </>
                )
              : (
                <div data-doc-state='no-results'>
                  <NotFoundSource
                    compact
                    variant='empty'
                    headingLevel='h2'
                    icon='search'
                    content={fill(t('HELP_SEARCH_NO_RESULTS', 'We found no “_query_” in the help'), { query })}
                    subtitle={t('HELP_SEARCH_NO_RESULTS_TEXT', 'Try another word or write to us.')}
                    btnTitle={showContact ? t('HELP_SEE_CONTACT', 'See the contact') : undefined}
                    onClickButton={showContact ? () => goTo(KEYS.contact) : undefined}
                  />
                </div>
                )
            : parts.map((key) => <Fragment key={key}>{renderers[key]?.()}</Fragment>)}
        </Content>
      </Body>
      {login && !auth && <AuthDialog onClose={() => setLogin(false)} />}
    </>
  )
}

export default CenterHelp
