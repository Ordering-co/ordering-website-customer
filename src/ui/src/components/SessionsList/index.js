import React, { useMemo, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import loadable from '@loadable/component'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'

import { SessionsListContainer, Title, SessionsWrapper, StateActions } from './styles'

import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { Sessions as SessionsController } from '~components/components/Sessions'
import { Button } from '~ui/src/design-system/components/Button'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { themeImage } from '~/utils/themeTokens'
import { usePageSections } from '~ui/hooks/usePageSections'
import { lazyRetry } from '~/components/LazyRetry'
import { SESSIONS_TEMPLATE_LIST, sessionsTemplate } from './sessionsTemplate'
import { buildSessions, failureText } from './sessionData'
import { ActionError, SessionConfirm } from './parts'

const SessionsSkeleton = () => (
  <SessionsWrapper aria-busy='true'>
    {[...Array(3).keys()].map(i => <Skeleton key={i} height={56} />)}
  </SessionsWrapper>
)

// The designs of the sessions load when the theme asks for one (only the chosen design is downloaded). While one loads,
// the list's own skeleton.
const designs = { fallback: <SessionsSkeleton /> }
const ListSessions = loadable(() => lazyRetry(() => import('./layouts/ListSessions')), designs)
const DeviceSessions = loadable(() => lazyRetry(() => import('./layouts/DeviceSessions')), designs)

const SessionsListUI = (props) => {
  const {
    sessionsList,
    actionState,
    handleDeleteSession,
    handleDeleteAllSessions,
    onRetry
  } = props

  const [languageState, t] = useLanguage()
  const theme = useTheme()
  const [{ user }] = useSession()
  const template = sessionsTemplate(theme)
  // the "sign out" buttons under the list (pages.sessions section bulk_actions)
  const { isVisible } = usePageSections('sessions')
  const showBulk = isVisible('bulk_actions')
  // what the customer was asked ({ kind, view }); and the last sign out, which Retry runs again
  const [pending, setPending] = useState(null)
  const lastRun = useRef(null)
  const locale = languageState?.language?.code || 'en'

  const sessions = useMemo(
    () => buildSessions(sessionsList.sessions, { t, locale }),
    [sessionsList.sessions, locale, t]
  )
  const current = sessions.find((view) => view.current)
  const others = sessions.filter((view) => !view.current)

  const run = (action) => {
    lastRun.current = action
    action()
  }
  const accept = () => {
    const asked = pending
    setPending(null)
    if (!asked) return
    if (asked.kind === 'one') run(() => handleDeleteSession(asked.view.raw))
    else if (asked.kind === 'all') run(() => handleDeleteAllSessions(true))
    // "the others" and the activation of an old account are the same call: the others go (and the account moves to sessions)
    else run(() => handleDeleteAllSessions(false))
  }

  const isActive = user?.session_strategy === 'jwt_session'
  let documentationState = 'inactive'
  if (isActive) {
    if (sessionsList.loading) documentationState = 'loading'
    else if (sessionsList.error) documentationState = 'error'
    else if (sessions.length === 0) documentationState = 'empty'
    else documentationState = 'ready'
  }

  const failed = !actionState.loading && actionState.error ? failureText(actionState.error) || ' ' : ''
  const Design = template === SESSIONS_TEMPLATE_LIST ? ListSessions : DeviceSessions
  const design = {
    sessions,
    current,
    others,
    busy: !!actionState.loading,
    showBulk,
    ask: (kind, view) => setPending({ kind, view }),
    signOut: (view) => run(() => handleDeleteSession(view.raw))
  }

  return (
    <SessionsListContainer
      data-doc-section='sessions-list'
      data-doc-state={documentationState}
      data-doc-template={template}
    >
      <Title>{t('SESSIONS', 'Sessions')}</Title>
      {!isActive && (
        /* sessions not enabled: the empty state of the app, a section of the page's h1, with what turning them on does
           and its button */
        <NotFoundSource
          variant='empty'
          headingLevel='h2'
          icon='clockHistory'
          image={themeImage(theme, 'empty.sessions')}
          content={t('SESSIONS_ACTIVATE_TITLE', 'Control where your account is open')}
          subtitle={t('SESSIONS_ACTIVATE_BODY', 'Turn on session control to see your devices and sign them out. Turning it on signs out your other devices.')}
        >
          <StateActions>
            <Button
              data-doc-control='sessions-activate'
              appearance='outline'
              color='primary'
              size='md'
              type='button'
              onClick={() => setPending({ kind: 'activate' })}
            >
              {t('SESSIONS_ACTIVATE', 'Turn on')}
            </Button>
          </StateActions>
        </NotFoundSource>
      )}
      {isActive && sessionsList.loading && <SessionsSkeleton />}
      {isActive && !sessionsList.loading && sessionsList.error && (
        /* a list that failed to load is not an empty list: it says so and can try again */
        <NotFoundSource headingLevel='h2' icon='clockHistory' content={t('SESSIONS_LOAD_FAILED', 'We could not load your sessions.')}>
          <StateActions>
            <Button type='button' appearance='outline' data-doc-control='sessions-retry' onClick={onRetry}>
              {t('RETRY', 'Retry')}
            </Button>
          </StateActions>
        </NotFoundSource>
      )}
      {isActive && !sessionsList.loading && !sessionsList.error && sessions.length === 0 && (
        /* the empty state of the app, a section of the page's h1: images.empty.sessions, else the theme's
           empty.not_found (no fixed illustration) */
        <NotFoundSource
          variant='empty'
          headingLevel='h2'
          icon='clockHistory'
          image={themeImage(theme, 'empty.sessions')}
          content={t('YOU_DONT_HAVE_ANY_SESSIONS', 'You don\'t have any sessions')}
        />
      )}
      {isActive && !sessionsList.loading && !sessionsList.error && sessions.length > 0 && (
        <>
          {failed && <ActionError message={failed.trim()} onRetry={() => lastRun.current?.()} />}
          <Design d={design} />
        </>
      )}
      <SessionConfirm pending={pending} onCancel={() => setPending(null)} onAccept={accept} />
    </SessionsListContainer>
  )
}

export const SessionsList = (props) => {
  // The controller keeps its own state and exposes no way to ask again: a new `key` mounts it again, which asks
  const [attempt, setAttempt] = useState(0)
  const sessionsProps = {
    ...props,
    UIComponent: SessionsListUI,
    onRetry: () => setAttempt((count) => count + 1)
  }
  return <SessionsController key={attempt} {...sessionsProps} />
}
