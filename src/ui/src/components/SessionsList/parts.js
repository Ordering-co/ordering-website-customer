import React, { useRef } from 'react'
import styled, { css } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { themeIconSize, themeSpace, themeText } from '~/utils/themeTokens'
import { alertAttrs, alertCss } from '~ui/src/styles/Alert'
import { Badge } from '~ui/src/styles/Badge'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Confirm } from '~ui/src/components/Confirm'
import { deviceIcon } from './sessionData'

/* What the two designs of the sessions share: the confirmations that name the device and say what happens, the mark of
   a device, the message of a failed action and the pieces of text that must not overflow. */

export const phone = `@media (width < ${MOBILE_WEB_MAX_WIDTH}px)`

// Text of any script and length (a device named by its owner, a language +40 % longer): it breaks before it overflows
export const wrapText = css`
  min-width: 0;
  overflow-wrap: anywhere;
`

export const sentence = (text, values = {}) => Object.entries(values).reduce((out, [key, value]) => out.replace(`_${key}_`, () => value), text)

/**
 * The words of a confirmation: what is asked (`title`), what happens, and the button that does it. `kind`: `one` (a
 * session of `view`; this device's or another's), `others` (every session but this one), `all` (every session, this
 * one too) or `activate` (an account without session control: turning it on signs the others out).
 */
export const useConfirmCopy = (kind, view) => {
  const [, t] = useLanguage()
  if (kind === 'activate') {
    return {
      title: t('SESSIONS_ACTIVATE_CONFIRM_TITLE', 'Turn on session control?'),
      body: t('SESSIONS_ACTIVATE_CONFIRM_BODY', 'You will see the devices where your account is open and be able to sign them out. Turning it on signs out your other devices: they will have to sign in again.'),
      accept: t('SESSIONS_ACTIVATE', 'Turn on')
    }
  }
  if (kind === 'all') {
    return {
      title: t('SESSION_CONFIRM_ALL_TITLE', 'Sign out everywhere?'),
      body: t('SESSION_CONFIRM_ALL_BODY', 'Every device, this one included, will be signed out. You will have to sign in again.'),
      accept: t('SESSION_CONFIRM_ALL_ACCEPT', 'Sign out everywhere')
    }
  }
  if (kind === 'others') {
    return {
      title: t('SESSION_CONFIRM_OTHERS_TITLE', 'Sign out the other sessions?'),
      body: t('SESSION_CONFIRM_OTHERS_BODY', 'Every other device will be signed out and will have to sign in again. This device stays signed in.'),
      accept: t('SESSION_CONFIRM_OTHERS_ACCEPT', 'Sign out the others')
    }
  }
  if (view?.current) {
    return {
      title: t('SESSION_CONFIRM_THIS_TITLE', 'Sign out of this device?'),
      body: t('SESSION_CONFIRM_THIS_BODY', 'You will leave your account on this device and will have to sign in again.'),
      accept: t('SESSION_SIGN_OUT', 'Sign out')
    }
  }
  return {
    title: view?.name
      ? sentence(t('SESSION_CONFIRM_OTHER_TITLE', 'Sign out _DEVICE_?'), { DEVICE: view.name })
      : sentence(t('SESSION_CONFIRM_DATED_TITLE', 'Sign out the session from _DATE_?'), { DATE: view?.dateText || '' }),
    body: t('SESSION_CONFIRM_OTHER_BODY', 'That device will be signed out and will have to sign in again.'),
    accept: t('SESSION_SIGN_OUT', 'Sign out')
  }
}

/** The window that asks before a sign out: it names what goes (the device) and says what happens. */
export const SessionConfirm = ({ pending, onCancel, onAccept }) => {
  // the window leaves with its motion: it keeps what it asked while it closes
  const last = useRef(null)
  if (pending) last.current = pending
  const asked = pending || last.current
  const copy = useConfirmCopy(asked?.kind, asked?.view)
  return (
    <Confirm
      data-doc-section='sessions-confirmation'
      title={copy.title}
      content={copy.body}
      acceptText={copy.accept}
      open={!!pending}
      onClose={onCancel}
      onCancel={onCancel}
      onAccept={onAccept}
      closeOnBackdrop={false}
    />
  )
}

const Mark = styled.span`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  color: ${({ theme }) => themeColor(theme, 'text_muted')};

  svg {
    width: ${({ theme, $size }) => themeIconSize(theme, $size)};
    height: ${({ theme, $size }) => themeIconSize(theme, $size)};
  }
`

/** The icon of a device (a phone, a tablet, a computer or a globe without a device). Decorative: the name is beside it. */
export const DeviceMark = ({ view, size = 'lg' }) => (
  <Mark $size={size} aria-hidden='true'><Icon name={deviceIcon(view.device)} /></Mark>
)

/** This device's badge */
export const ThisDevice = (props) => {
  const [, t] = useLanguage()
  return <Badge $variant='primary' $size='sm' data-doc-control='session-current' {...props}>{t('SESSIONS_THIS_DEVICE', 'This device')}</Badge>
}

const ErrorBox = styled.div.attrs(alertAttrs('danger'))`
  ${({ theme }) => alertCss(theme, 'danger')}
  flex-wrap: wrap;
  align-items: center;
  margin-bottom: ${({ theme }) => themeSpace(theme, 'lg')};

  > p {
    flex: 1 1 0;
    min-width: min(100%, 16ch);
    ${wrapText}
  }
`

/** A sign out that failed, where the list is: what happened and Retry. */
export const ActionError = ({ message, onRetry }) => {
  const [, t] = useLanguage()
  return (
    <ErrorBox data-doc-section='sessions-alert'>
      <Icon name='warning' />
      <p>{[t('SESSIONS_ACTION_FAILED', 'We could not sign out. Try again.'), message].filter(Boolean).join(' ')}</p>
      <Button type='button' color='neutral' appearance='outline' size='sm' data-doc-control='sessions-retry-action' onClick={onRetry}>
        {t('RETRY', 'Retry')}
      </Button>
    </ErrorBox>
  )
}

/** The way to read the dates of a session under its name */
export const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => themeSpace(theme, 'xxs')} ${({ theme }) => themeSpace(theme, 'md')};
  color: ${({ theme }) => themeColor(theme, 'text_muted')};
  ${({ theme }) => themeText(theme, 'caption', { props: ['size', 'line'] })}
  ${wrapText}
`

export const Name = styled.span`
  color: ${({ theme }) => themeColor(theme, 'text')};
  ${({ theme }) => themeText(theme, 'label', { props: ['size', 'line', 'weight'] })}
  ${wrapText}
`
