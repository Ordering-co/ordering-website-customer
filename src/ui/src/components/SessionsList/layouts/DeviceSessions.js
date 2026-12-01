import React, { useEffect, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DeviceMark, Meta, Name, ThisDevice, sentence, useConfirmCopy } from '../parts'
import { Group, Help, Item, Layout, Main, Others, Positive, Question, ThisCard } from './deviceStyles'

const GROUPS = ['today', 'week', 'month', 'earlier']

const useGroupLabel = () => {
  const [, t] = useLanguage()
  return {
    today: t('TODAY', 'Today'),
    week: t('SESSION_GROUP_WEEK', 'This week'),
    month: t('SESSION_GROUP_MONTH', 'This month'),
    earlier: t('SESSION_GROUP_EARLIER', 'Earlier')
  }
}

// The question of signing out another device, asked in its own row: what goes and what happens
const SignOutQuestion = ({ view, onAccept, onCancel }) => {
  const [, t] = useLanguage()
  const copy = useConfirmCopy('one', view)
  const title = useRef(null)
  useEffect(() => { title.current?.focus() }, [])
  return (
    <Question
      role='group'
      aria-labelledby={`session-question-${view.id}`}
      data-doc-section='sessions-confirmation'
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.stopPropagation(); onCancel() }
      }}
    >
      <p id={`session-question-${view.id}`} className='title' tabIndex={-1} ref={title}>{copy.title}</p>
      <p>{copy.body}</p>
      <div className='actions'>
        <Button type='button' color='danger' size='md' data-doc-control='session-delete-confirm' onClick={onAccept}>{copy.accept}</Button>
        <Button type='button' color='neutral' appearance='outline' size='md' onClick={onCancel}>{t('CANCEL', 'Cancel')}</Button>
      </div>
    </Question>
  )
}

const OtherDevice = ({ view, busy, asking, onAsk, onCancel, onAccept }) => {
  const [, t] = useLanguage()
  const signOut = useRef(null)
  const cancel = () => {
    onCancel()
    // the question leaves with the focus in it: it goes back to what asked it
    setTimeout(() => signOut.current?.focus?.(), 0)
  }
  return (
    <Item data-doc-control='session-item' data-doc-current='false'>
      <DeviceMark view={view} />
      <div className='info'>
        <Name><bdi>{view.label}</bdi></Name>
        {(view.started || view.expires) && (
          <Meta>
            {view.started && <span>{view.started}</span>}
            {view.expires && <span>{view.expires}</span>}
          </Meta>
        )}
      </div>
      {!asking && (
        <Button
          ref={signOut}
          type='button'
          appearance='ghost'
          color='danger'
          size='sm'
          disabled={busy}
          data-doc-control='session-delete'
          aria-label={sentence(t('SESSION_SIGN_OUT_NAMED', 'Sign out _DEVICE_'), { DEVICE: view.label })}
          onClick={() => onAsk(view.id)}
        >
          <Icon name='signOut' />{t('SESSION_SIGN_OUT', 'Sign out')}
        </Button>
      )}
      {asking && <SignOutQuestion view={view} onAccept={() => onAccept(view)} onCancel={cancel} />}
    </Item>
  )
}

/**
 * This device and the others (`device`). `d` is what SessionsList hands every design: `sessions`, `current` (this
 * device's, when the list has it), `others`, `busy`, `showBulk` (the page's `bulk_actions` section), `ask(kind, view)`
 * (a confirmation in a window: this device, the others, all) and `signOut(view)` (another device, already confirmed in
 * its row).
 */
export const DeviceSessions = ({ d }) => {
  const [, t] = useLanguage()
  const groupLabel = useGroupLabel()
  const [askedId, setAskedId] = useState(null)
  const [foldOpen, setFoldOpen] = useState(false)
  const heading = useRef(null)
  const { current, others } = d
  // the row that was asked leaves with its sign out: the focus goes to the heading of the list it was in
  const accept = (view) => {
    setAskedId(null)
    d.signOut(view)
    setTimeout(() => heading.current?.focus?.(), 0)
  }

  return (
    <Layout data-doc-template='device'>
      <Main>
        {current && (
          <ThisCard aria-labelledby='sessions-this-title' data-doc-section='sessions-this-device' data-doc-control='session-item' data-doc-current='true'>
            <div className='head'>
              <DeviceMark view={current} />
              <div className='text'>
                <h2 id='sessions-this-title' className='title'><Name><bdi>{current.label}</bdi></Name><ThisDevice /></h2>
                {(current.started || current.expires) && (
                  <Meta>
                    {current.started && <span>{current.started}</span>}
                    {current.expires && <span>{current.expires}</span>}
                  </Meta>
                )}
              </div>
            </div>
            <div className='actions'>
              <Button type='button' color='neutral' appearance='outline' disabled={d.busy} data-doc-control='session-delete' onClick={() => d.ask('one', current)}>
                <Icon name='signOut' />{t('SESSION_SIGN_OUT_HERE', 'Sign out here')}
              </Button>
            </div>
            {d.showBulk && (
              <div className='fold'>
                <Button
                  type='button'
                  color='neutral'
                  appearance='ghost'
                  size='sm'
                  layout='multiline'
                  aria-expanded={foldOpen}
                  aria-controls='sessions-sign-out-everywhere'
                  data-doc-control='sessions-everywhere-toggle'
                  onClick={() => setFoldOpen((open) => !open)}
                >
                  {/* an element, not a string: a label 40 % longer wraps instead of ending in … (the button's own rule for bare text) */}
                  <span>{t('SESSION_SIGN_OUT_EVERYWHERE', 'Sign out everywhere')}</span><Icon name={foldOpen ? 'caretUpFill' : 'chevronDown'} />
                </Button>
                {foldOpen && (
                  <div id='sessions-sign-out-everywhere' className='folded'>
                    <p>{t('SESSION_CONFIRM_ALL_BODY', 'Every device, this one included, will be signed out. You will have to sign in again.')}</p>
                    <Button type='button' color='danger' disabled={d.busy} data-doc-control='sessions-delete-all' onClick={() => d.ask('all')}>
                      {t('SESSION_CONFIRM_ALL_ACCEPT', 'Sign out everywhere')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </ThisCard>
        )}

        <Others aria-labelledby='sessions-others-title'>
          <div className='head'>
            <h2 id='sessions-others-title' tabIndex={-1} ref={heading}>{t('SESSIONS_OTHERS_TITLE', 'Other devices')}</h2>
            {d.showBulk && others.length > 0 && (
              <Button type='button' color='neutral' appearance='outline' size='sm' disabled={d.busy} data-doc-control='sessions-delete-others' onClick={() => d.ask('others')}>
                {t('SESSION_SIGN_OUT_OTHERS', 'Sign out the other sessions')}
              </Button>
            )}
          </div>
          {others.length === 0
            ? (
              <Positive data-doc-section='sessions-no-others'>
                <Icon name='checkCircleFill' />
                <span>{t('SESSIONS_NO_OTHERS', 'Your account is open only on this device.')}</span>
              </Positive>
              )
            : GROUPS.map((key) => {
              const views = others.filter((view) => view.group === key)
              if (!views.length) return null
              return (
                <Group key={key} data-doc-section={`sessions-group-${key}`}>
                  <h3>{groupLabel[key]}</h3>
                  <ul>
                    {views.map((view) => (
                      <OtherDevice
                        key={view.id}
                        view={view}
                        busy={d.busy}
                        asking={askedId === view.id}
                        onAsk={setAskedId}
                        onCancel={() => setAskedId(null)}
                        onAccept={accept}
                      />
                    ))}
                  </ul>
                </Group>
              )
            })}
        </Others>
      </Main>

      <Help data-doc-section='sessions-help'>
        <h2>{t('SESSIONS_HELP_TITLE', 'Do not recognize a device?')}</h2>
        <p>{t('SESSIONS_HELP_BODY', 'Sign it out. Then change your password in your profile, so that nobody can sign in again with the old one.')}</p>
      </Help>
    </Layout>
  )
}

export default DeviceSessions
