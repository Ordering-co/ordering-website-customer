import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DeviceMark, Meta, Name, ThisDevice, sentence } from '../parts'
import { Bulk, Info, Row, Rows } from './listStyles'

const SessionRow = ({ view, busy, onSignOut }) => {
  const [, t] = useLanguage()
  return (
    <Row data-doc-control='session-item' data-doc-current={view.current ? 'true' : 'false'}>
      <DeviceMark view={view} />
      <Info>
        <div className='title'>
          <Name><bdi>{view.label}</bdi></Name>
          {view.current && <ThisDevice />}
        </div>
        {(view.started || view.expires) && (
          <Meta>
            {view.started && <span>{view.started}</span>}
            {view.expires && <span>{view.expires}</span>}
          </Meta>
        )}
      </Info>
      <Button
        type='button'
        appearance='ghost'
        color={view.current ? 'neutral' : 'danger'}
        size='sm'
        disabled={busy}
        data-doc-control='session-delete'
        aria-label={sentence(t('SESSION_SIGN_OUT_NAMED', 'Sign out _DEVICE_'), { DEVICE: view.label })}
        onClick={() => onSignOut(view)}
      >
        <Icon name='signOut' />{t('SESSION_SIGN_OUT', 'Sign out')}
      </Button>
    </Row>
  )
}

/**
 * The clear list (`list`) of sessions. `d` is what SessionsList hands every design: `sessions` (this device first),
 * `others`, `busy`, `showBulk` (the page's `bulk_actions` section), `ask(kind, view)` (the confirmation of a sign out).
 */
export const ListSessions = ({ d }) => {
  const [, t] = useLanguage()
  return (
    <div data-doc-template='list'>
      <Rows>
        {d.sessions.map((view) => <SessionRow key={view.id} view={view} busy={d.busy} onSignOut={(item) => d.ask('one', item)} />)}
      </Rows>
      {d.showBulk && (
        <Bulk>
          {d.others.length > 0 && (
            <Button type='button' color='primary' disabled={d.busy} data-doc-control='sessions-delete-others' onClick={() => d.ask('others')}>
              {t('SESSION_SIGN_OUT_OTHERS', 'Sign out the other sessions')}
            </Button>
          )}
          <Button type='button' color='danger' appearance='ghost' disabled={d.busy} data-doc-control='sessions-delete-all' onClick={() => d.ask('all')}>
            {t('SESSION_SIGN_OUT_ALL', 'Sign out everywhere, this device included')}
          </Button>
        </Bulk>
      )}
    </div>
  )
}

export default ListSessions
