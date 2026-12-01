import React, { useState } from 'react'
import { ForgotPasswordForm as ForgotPasswordController } from '~components/components/ForgotPasswordForm'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useOnlineStatus } from '~ui/hooks/useOnlineStatus'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { AccessField, Captcha, Emphasis, ServerNotice } from './fields'
import { CenterAction, Chip, Column, Done, Form, Heading, Lede, Resend, Status } from './styles'
import { mmss, useFocusOnStep, useResendWait, useSubmitOptions, useTouched } from './useAccessForm'
import { cleanEmail, emailMessage, emailProblem } from './validation'

const ForgotUI = (props) => {
  const { draft, setDraft, go, formState, handleButtonForgotPasswordClick, enableReCaptcha, handleReCaptcha, sent } = props
  const [, t] = useLanguage()
  const online = useOnlineStatus()
  const submitOptions = useSubmitOptions()
  const field = useFocusOnStep('forgot')
  const touched = useTouched()
  const [email, setEmail] = useState(draft.email || '')
  const [editing, setEditing] = useState(false)
  const [dismissed, setDismissed] = useState(null)
  const [resent, setResent] = useState(false)
  const [left, restartWait] = useResendWait()
  const problem = emailProblem(email)
  const error = touched.show('email') && problem ? emailMessage(t, problem) : ''
  const result = !formState?.loading && formState?.result?.error && formState !== dismissed ? formState.result : null
  const generic = t('ACCESS_ERROR_GENERIC', 'We could not complete this. Try again in a moment.')

  // the controller reads the email it sends from its own state; `values` carries it
  const send = (again) => {
    setDismissed(formState)
    setDraft((current) => ({ ...current, email: email.trim() }))
    if (again) { setResent(true); restartWait() }
    handleButtonForgotPasswordClick({ email: email.trim() })
  }
  const submit = (event) => {
    event.preventDefault()
    if (formState?.loading) return
    if (problem) { touched.focusFirst(event.currentTarget); return }
    restartWait()
    send(false)
  }
  // the answer: a request without error is "sent", whatever the account (the page never says whether it exists)
  const requested = !formState?.loading && formState?.result?.result && !formState?.result?.error && formState !== dismissed

  if (sent || requested) {
    return (
      <Column>
        <Done>
          <span className='mark'><Icon name='envelope' size='lg' /></span>
          <Heading tabIndex={-1}>{t('ACCESS_SENT_TITLE', 'Check your email')}</Heading>
          <Lede><Emphasis text={t('ACCESS_SENT_LEDE', 'If there is an account with _email_, a link will arrive in a few minutes.')} token='_email_' value={email} /></Lede>
        </Done>
        <Button {...submitOptions} type='button' onClick={() => go('', { correo: email })}>{t('ACCESS_BACK_TO_SIGN_IN', 'Back to sign in')}</Button>
        <Resend>
          {left > 0
            ? <span>{t('ACCESS_NOT_ARRIVING', 'Not arriving?')} <Emphasis text={t('ACCESS_RESEND_IN', 'Send it again in _time_')} token='_time_' value={mmss(left)} /></span>
            : <Button type='button' appearance='link' loading={!!formState?.loading} onClick={() => send(true)}>{t('ACCESS_RESEND_LINK', 'Send the link again')}</Button>}
        </Resend>
        {resent && !result && <Status role='status'><Icon name='check' />{t('ACCESS_LINK_RESENT', 'We sent you another link.')}</Status>}
      </Column>
    )
  }

  const valid = !problem
  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_FORGOT_TITLE', 'Recover your password')}</Heading>
      <Lede>{t('ACCESS_FORGOT_LEDE', 'We will send you a link to create a new one.')}</Lede>
      <Form noValidate onSubmit={submit} data-access-form='forgot'>
        {valid && draft.email && !editing
          ? (
            <Chip>
              <Icon name='envelope' />
              <span className='value'>{email}</span>
              <Button type='button' appearance='link' size='sm' onClick={() => setEditing(true)}>{t('ACCESS_CHANGE', 'Change')}</Button>
            </Chip>
            )
          : (
            <AccessField
              ref={field}
              name='email'
              label={t('EMAIL', 'Email')}
              type='email'
              value={email}
              autoComplete='username'
              inputMode='email'
              autoCapitalize='off'
              spellCheck={false}
              onChange={(event) => setEmail(cleanEmail(event.target.value))}
              onBlur={() => touched.touch('email')}
              error={error}
              required
            />
            )}
        {!online && <ServerNotice icon='wifiOff' message={t('ACCESS_OFFLINE', 'No connection. Check your internet and try again.')} actions={[]} />}
        {result && (
          <ServerNotice
            message={getFormApiFeedback(t, result, { fallback: generic }).message || generic}
            actions={[{ key: 'retry', label: t('ACCESS_RETRY', 'Try again'), onClick: () => send(false) }]}
          />
        )}
        <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} />
        <Button {...submitOptions} type='submit' loading={!!formState?.loading}>{t('ACCESS_SEND_LINK', 'Send link')}</Button>
        <CenterAction>
          <Button type='button' appearance='link' onClick={() => go('', { correo: email })}>{t('ACCESS_BACK_TO_SIGN_IN', 'Back to sign in')}</Button>
        </CenterAction>
      </Form>
    </Column>
  )
}

/** Recovering the password: the controller of the recovery with the page's own UI. */
export const ForgotFlow = (props) => {
  const [sent, setSent] = useState(false)
  return (
    <ForgotPasswordController
      {...props}
      defaultEmail={props.draft?.email}
      isRecaptchaEnable
      handleSuccessForgotPassword={() => setSent(true)}
      sent={sent}
      UIComponent={ForgotUI}
    />
  )
}
