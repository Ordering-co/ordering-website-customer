import React, { useEffect, useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { UserFormDetails as UserFormController } from '~components/components/UserFormDetails'
import { LogoutAction as LogoutActionController } from '~components/components/LogoutAction'
import { useLanguage } from '~components/contexts/LanguageContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { LabeledField } from '~ui/src/styles/Field'
import { UserFormDetailsUI } from '~ui/src/components/UserFormDetails'
import { formatSeconds } from '~ui/utils'
import { AUTH_FORM, authTabsProps } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { CHANNEL_SMS, CHANNEL_WHATSAPP } from './useVerificationFlow'
import { Actions, Announce, Destination, ErrorText, Expiry, ExpiryTime, FieldError, Muted, WarningText } from './styles'

/* The pieces both designs of /verify draw with the same behavior: the email a guest corrects, the profile window that adds
   a phone, the exit, the countdowns, the choice of channel and what a failed call says. Each takes the `flow` of
   useVerificationFlow. */

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), [role='radio'][tabindex='0']"

/**
 * Moves the focus to the first control of `rootRef` (or of `within` inside it; `selector` says which controls) when `signal`
 * changes, once nothing is busy: the control the customer used (Cancel, the code field) is gone and the focus would fall to the top of the page. Not on
 * mount: a page that opens does not take the focus.
 */
export const useFocusFirst = (rootRef, signal, busy, { within, selector = FOCUSABLE } = {}) => {
  const mounted = useRef(false)
  const pending = useRef(false)
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    pending.current = true
  }, [signal])
  useEffect(() => {
    if (!pending.current || busy) return
    const target = (within ? rootRef.current?.querySelector(within) : rootRef.current)?.querySelector(selector)
    if (!target) return
    pending.current = false
    target.focus()
  })
}

const cancelLook = (theme, defaults = { color: 'secondary' }) => slotButtonOptions(theme, AUTH_FORM, 'cancel', defaults)
const submitLook = (theme) => slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary' })

const UserDetails = (props) => (
  <UserFormController
    {...props}
    isEdit
    useValidationFields
    useDefualtSessionManager
    UIComponent={UserFormDetailsUI}
  />
)

// "Update profile" (the phone is missing) opens the whole profile form in a window
export const ProfileDialog = ({ flow }) => {
  const [, t] = useLanguage()
  if (!flow.profileOpen) return null
  return (
    <DialogOverlay
      title={t('UPDATE_PROFILE', 'Update Profile')}
      open
      onClose={flow.closeProfile}
      size='lg'
    >
      <UserDetails user={flow.user} handleSuccessUpdate={flow.closeProfile} />
    </DialogOverlay>
  )
}

// What the guest sees when the email they typed is taken: where to go from here
export const EmailRecovery = () => {
  const [, t] = useLanguage()
  return (
    <WarningText>
      {t('VERIFICATION_EMAIL_RECOVERY', 'If this email is already in use, enter another email or log out, then log in or sign up with this email.')}
    </WarningText>
  )
}

const ExitUI = ({ formState, handleLogoutClick, disabled, onExiting, lead }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const handleExit = async () => {
    if (disabled || formState.loading) return
    onExiting(true)
    try {
      await handleLogoutClick()
    } finally {
      onExiting(false)
    }
  }
  return (
    <>
      <Actions>
        {lead && <Muted as='span'>{lead}</Muted>}
        <Button
          type='button'
          data-doc-control='verification-logout'
          {...cancelLook(theme)}
          appearance='ghost'
          shape='text'
          disabled={disabled || formState.loading}
          onClick={handleExit}
        >
          {t('LOGOUT', 'Logout')}
        </Button>
      </Actions>
      {!formState.loading && formState.result?.error && (
        <ErrorText>
          {t('LOGOUT', 'Logout')}. {getFormApiFeedback(t, formState.result).message}
        </ErrorText>
      )}
    </>
  )
}

// The way out of a page that holds the customer until they verify (it was only inside the header's menu): always here, quiet
// like Cancel (a ghost of the theme's cancel slot), so it does not compete with what the page asks
export const SessionExit = ({ flow, lead }) => (
  <LogoutActionController
    useDefualtSessionManager
    UIComponent={ExitUI}
    disabled={flow.busy}
    onExiting={flow.setExiting}
    lead={lead}
  />
)

// The email of a guest: type it, save it, then the code goes there. Its own error is a message in the page.
export const EmailEditor = ({ flow }) => {
  return (
    <UserFormController
      key={flow.user?.id}
      user={flow.user}
      useDefualtSessionManager
      UIComponent={EmailForm}
      verifyEmailState={flow.verifyEmailState}
      exiting={flow.exiting}
      handleSuccessUpdate={flow.stopEditingEmail}
      onCancel={flow.stopEditingEmail}
    />
  )
}

const EmailForm = (props) => {
  const {
    formState,
    handleButtonUpdateClick,
    verifyEmailState,
    user,
    onCancel,
    exiting
  } = props

  const [, t] = useLanguage()
  const theme = useTheme()
  const emailId = useId()
  const errorId = `${emailId}-error`
  const [email, setEmail] = useState(user?.email || user?.guest_email || '')
  const [validationError, setValidationError] = useState(null)
  const [editedResult, setEditedResult] = useState(null)
  const loading = exiting || formState?.loading || verifyEmailState?.loadingSendCode || verifyEmailState?.loadingCheckCode

  const handleSaveEmail = () => {
    if (loading) return
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setValidationError(t('VALIDATION_ERROR_EMAIL_REQUIRED', 'The field Email is required').replace('_attribute_', t('EMAIL', 'Email')))
      return
    }
    if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(normalizedEmail)) {
      setValidationError(t('INVALID_ERROR_EMAIL', 'Invalid email address').replace('_attribute_', t('EMAIL', 'Email')))
      return
    }
    setValidationError(null)
    if (user?.email && normalizedEmail === user.email.trim().toLowerCase()) {
      onCancel?.()
      return
    }
    handleButtonUpdateClick({ email: normalizedEmail })
  }

  const saveError = !formState?.loading && formState?.result?.error
  const feedback = saveError && formState.result !== editedResult
    ? getFormApiFeedback(t, formState.result, { fields: ['email'] })
    : null
  const emailError = validationError || feedback?.fields.email

  return (
    <>
      <LabeledField label={t('EMAIL', 'Email')} htmlFor={emailId}>
        <Input
          id={emailId}
          type='email'
          name='email'
          aria-label={t('EMAIL', 'Email')}
          placeholder={t('EMAIL', 'Email')}
          autoComplete='email'
          required
          value={email}
          disabled={loading}
          invalid={!!emailError}
          aria-describedby={emailError ? errorId : undefined}
          prefix={<Icon name='envelope' />}
          onChange={event => {
            setEmail(event.target.value)
            setValidationError(null)
            setEditedResult(formState?.result)
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              handleSaveEmail()
            }
          }}
        />
        {emailError && <FieldError id={errorId} role='alert'>{emailError}</FieldError>}
      </LabeledField>
      <Button
        data-doc-control='verification-save-email'
        type='button'
        {...submitLook(theme)}
        shape='text'
        cta
        loading={!!formState?.loading}
        disabled={loading}
        onClick={handleSaveEmail}
      >
        {t('SAVE', 'Save')}
      </Button>
      {user?.email && onCancel && (
        <Button
          data-doc-control='verification-cancel-email'
          type='button'
          {...cancelLook(theme)}
          shape='text'
          disabled={loading}
          onClick={onCancel}
        >
          {t('CANCEL', 'Cancel')}
        </Button>
      )}
      {feedback?.message && <ErrorText>{feedback.message}</ErrorText>}
      {saveError && user?.guest_id && <EmailRecovery />}
    </>
  )
}

// The wait before the same code can be asked again (a countdown), then the way to ask; when the code expired, the new one
export const ResendRow = ({ flow }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const label = flow.expired
    ? t('VERIFICATION_SEND_NEW_CODE', 'Send a new code')
    : t('RESEND_CODE', 'Resend code')
  return (
    <Actions>
      {/* when the wait ends: the button appears, and a screen reader is told (the seconds are not read) */}
      <Announce role='status' aria-live='polite'>
        {!flow.expired && flow.resendLeft === 0 ? t('VERIFICATION_RESEND_READY', 'You can ask for a new code now.') : ''}
      </Announce>
      {!flow.expired && flow.resendLeft > 0
        ? <Muted data-doc-control='verification-resend-wait'>{t('VERIFICATION_RESEND_IN', 'Resend in _time_').replace('_time_', formatSeconds(flow.resendLeft))}</Muted>
        : (
          <Button
            type='button'
            data-doc-control='verification-resend'
            {...cancelLook(theme)}
            shape='text'
            disabled={flow.busy}
            onClick={flow.send}
          >
            {label}
          </Button>
          )}
      <Button
        type='button'
        data-doc-control='verification-cancel'
        {...cancelLook(theme)}
        appearance='ghost'
        shape='text'
        disabled={flow.busy}
        onClick={flow.cancelCode}
      >
        {t('CANCEL', 'Cancel')}
      </Button>
    </Actions>
  )
}

// When the code stops being valid: the sentence, with the time in the theme's timer look (components.timer)
export const ExpiryLine = ({ flow }) => {
  const [, t] = useLanguage()
  const [before, after = ''] = t('VERIFICATION_CODE_EXPIRES_IN', 'The code expires in _time_').split('_time_')
  return (
    <>
      {/* a timer is not read as it counts: only the moment the code expires is */}
      <Expiry role='timer' $expired={flow.expired}>
        {flow.expired
          ? t('VERIFICATION_CODE_EXPIRED', 'The code expired.')
          : <>{before}<ExpiryTime>{formatSeconds(flow.expiresIn)}</ExpiryTime>{after}</>}
      </Expiry>
      <Announce role='status' aria-live='polite'>{flow.expired ? t('VERIFICATION_CODE_EXPIRED', 'The code expired.') : ''}</Announce>
    </>
  )
}

// Text message or WhatsApp, only when the site has WhatsApp: a choice of the value the send takes, one Send code after it
export const ChannelChoice = ({ flow }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  if (!flow.useWhatsapp || flow.current !== 'phone' || flow.codeSent) return null
  return (
    <RadioGroup
      {...authTabsProps(theme)}
      segmented
      group={AUTH_FORM}
      aria-label={t('VERIFICATION_SEND_VIA', 'Send the code by')}
      aria-describedby={flow.feedback?.fields.channel ? `${flow.fieldsId}-channel-error` : undefined}
      value={String(flow.channel)}
      disabled={flow.busy}
      onValueChange={(value) => flow.setChannel(Number(value))}
    >
      <Radio appearance='segment' value={String(CHANNEL_SMS)} data-doc-control='verification-channel-sms' label={t('VERIFICATION_CHANNEL_SMS', 'SMS')} />
      <Radio appearance='segment' value={String(CHANNEL_WHATSAPP)} data-doc-control='verification-channel-whatsapp' label={t('VERIFICATION_CHANNEL_WHATSAPP', 'WhatsApp')} />
    </RadioGroup>
  )
}

// The one Send code of the current thing (a phone without a number asks for the profile instead)
export const SendButton = ({ flow }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const channelError = flow.feedback?.fields.channel
  const noEmail = flow.current === 'email' && !flow.user?.email
  return (
    <>
      <Button
        data-doc-control={flow.current === 'phone' ? 'verification-send-phone' : 'verification-send-email'}
        type='button'
        {...submitLook(theme)}
        shape='text'
        cta
        loading={flow.sending}
        aria-describedby={channelError ? `${flow.fieldsId}-channel-error` : undefined}
        disabled={noEmail || flow.busy}
        onClick={flow.send}
      >
        {t('SEND_CODE', 'Send code')}
      </Button>
      {channelError && <FieldError id={`${flow.fieldsId}-channel-error`} role='alert'>{channelError}</FieldError>}
    </>
  )
}

// A phone the account does not have: the profile is where it is added
export const PhoneMissing = ({ flow }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  return (
    <>
      <WarningText>
        {t('WARNING_PHONE_CODE_VALIDATION', 'Please update your phone number to continue')}
      </WarningText>
      <Button
        data-doc-control='verification-update-contact'
        type='button'
        {...submitLook(theme)}
        shape='text'
        cta
        onClick={flow.openProfile}
      >
        {t('UPDATE_PROFILE', 'Update profile')}
      </Button>
    </>
  )
}

// What a failed call says, in the page and with what to do: a failed send offers to try again, a failed check a new code;
// the digits stay. A message that belongs to a field (the code, the channel, the email) is drawn by that field.
export const FailureNote = ({ flow }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const feedback = flow.feedback
  if (!feedback?.message) return null
  return (
    <>
      <ErrorText>{feedback.message}</ErrorText>
      <Actions>
        <Button
          type='button'
          data-doc-control='verification-retry'
          {...cancelLook(theme)}
          shape='text'
          disabled={flow.busy}
          onClick={flow.send}
        >
          {feedback.action === 'check' ? t('VERIFICATION_SEND_NEW_CODE', 'Send a new code') : t('RETRY', 'Retry')}
        </Button>
      </Actions>
    </>
  )
}

// An account (not a guest) with no email cannot get an email code
export const WarningNoEmail = () => {
  const [, t] = useLanguage()
  return (
    <WarningText>
      {t('VERIFICATION_EMAIL_MISSING', 'This account has no email address. An email address is required to send a verification code.')}
    </WarningText>
  )
}

// Where the code goes, in full: what it is and its value, with Change only for a guest (an account's email is not changed
// here) and only before the code is sent. A guest with no email, or changing it, types it instead.
export const DestinationRow = ({ flow, kind = flow.current }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const emailError = flow.feedback?.fields.email
  const errorId = `${flow.fieldsId}-email-error`
  if (kind === 'email' && flow.guest && !flow.codeSent && (!flow.user?.email || flow.editingEmail)) return <EmailEditor flow={flow} />
  const value = kind === 'phone' ? flow.phone?.formatted : flow.user?.email
  return (
    <>
      <Destination data-doc-control='verification-destination'>
        <div>
          <span>{kind === 'phone' ? t('PHONE', 'Phone') : t('EMAIL', 'Email')}</span>
          <strong>{value}</strong>
        </div>
        {kind === 'email' && flow.guest && !flow.codeSent && (
          <Button
            data-doc-control='verification-edit-email'
            type='button'
            {...cancelLook(theme)}
            shape='text'
            disabled={flow.busy}
            onClick={flow.editEmail}
          >
            {t('CHANGE', 'Change')}
          </Button>
        )}
      </Destination>
      {kind === 'email' && emailError && <FieldError id={errorId} role='alert'>{emailError}</FieldError>}
      {kind === 'email' && !flow.user?.email && <WarningNoEmail />}
    </>
  )
}
