import React from 'react'
import styled from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { FieldGroup, FieldLabel, fieldGap, fieldMessageCss } from '~ui/src/styles/Field'
import { alertAttrs, alertCss } from '~ui/src/styles/Alert'
import { dividerLineCss } from '~ui/src/styles/Divider'
import { themeSpace } from '~/utils/themeTokens'

// The pieces the sign in window, the sign up and the password recovery share (implementation notes, A refined): the label
// over its field and the error under it (what the person did wrong, in their words), a link of its own row, the
// message of the server inside the window and the separator of the social logins. Every value is the theme's.

/**
 * A field of the auth window: its label ALWAYS above it (the label never lives only inside the field: it would be gone
 * once there is text), the error under it, in the words of `error`. `optional` adds "(Optional)" to the label.
 * `id` is the control's: the label points at it and the error is `${id}-error` (give it to aria-describedby). `hint`:
 * a line under the error (what the password must have).
 */
export const AuthField = ({ id, label, optional, error, hint, children }) => {
  const [, t] = useLanguage()
  return (
    <FieldGroup data-auth-field={id}>
      <FieldLabel htmlFor={id}>{label}{optional && ` (${t('OPTIONAL', 'Optional')})`}</FieldLabel>
      {children}
      {error && <AuthError id={`${id}-error`}>{error}</AuthError>}
      {hint}
    </FieldGroup>
  )
}

export const AuthError = styled.p`
  ${({ theme }) => fieldMessageCss(theme, { error: true })}
`

// A line of text under a control (a hint, what the password must have): the field's helper text
export const AuthHint = styled.p`
  ${({ theme }) => fieldMessageCss(theme)}
`

/** A link of the window (`Use a code instead`, `Forgot your password?`): a base link Button on a row of its own. */
export const AuthLink = ({ children, ...props }) => (
  <Button type='button' appearance='link' size='sm' {...props}>{children}</Button>
)

export const AuthLinks = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  /* the links are 44px of touch each: they share a row only while there is room */
  gap: 0 ${({ theme }) => themeSpace(theme, 'md')};
  margin-block: calc(-1 * ${({ theme }) => themeSpace(theme, 'xs')});
`

const NoticeBox = styled.div.attrs(alertAttrs('danger'))`
  ${({ theme }) => alertCss(theme, 'danger')}
  align-items: center;
`

const NoticeBody = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  flex: 1;
  min-width: 0;
  p { overflow-wrap: anywhere; }
`

/**
 * What the server (or the network) answered, INSIDE the window and over the submit button, never in a second dialog:
 * the message in the theme's words and, when trying again can help, a Retry that repeats the last action.
 * `children`: more links (Reset password).
 */
export const AuthNotice = ({ message, onRetry, children, ...props }) => {
  const [, t] = useLanguage()
  if (!message) return null
  return (
    <NoticeBox data-auth-notice='' {...props}>
      <Icon name='warning' aria-hidden='true' />
      <NoticeBody>
        <p>{message}</p>
        {(onRetry || children) && (
          <AuthLinks>
            {onRetry && <AuthLink onClick={onRetry} data-auth-retry=''>{t('RETRY', 'Retry')}</AuthLink>}
            {children}
          </AuthLinks>
        )}
      </NoticeBody>
    </NoticeBox>
  )
}

/** The message of the server as a sentence (a message can be a list). */
export const noticeText = (content) => [].concat(content ?? []).filter(Boolean).join(' ')

const Separator = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
  width: 100%;
  color: inherit;
  &::before, &::after {
    content: '';
    flex: 1;
    ${({ theme }) => dividerLineCss(theme, 'item', { edge: 'top' })}
  }
  span { flex: none; }
`

/** "or" between the form and the way in with an account of another site. */
export const AuthSeparator = ({ children }) => (
  <Separator role='separator'><span>{children}</span></Separator>
)

/** Two fields in one row (first name and last name), each half of it; one under the other when there is no room. */
export const NameRow = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: 100%;
  gap: ${({ theme }) => fieldGap(theme)};
`

/** The form's column: its rows `fieldGap` apart (the theme's). */
export const AuthStack = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: ${({ theme }) => fieldGap(theme)};
`
