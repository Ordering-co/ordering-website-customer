import React, { useId, useState } from 'react'
import { useTheme } from 'styled-components'

import { ForgotPasswordForm as ForgotPasswordController } from '~components/components/ForgotPasswordForm'
import { ReCaptcha } from '~components/components/ReCaptcha'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Input } from '~ui/src/design-system/components/Input'
import { LabeledField } from '~ui/src/styles/Field'
import { AUTH_FORM } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { RequestForm, RequestNote } from './partsStyles'

const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i

const RequestNewLinkUI = ({ formState, handleButtonForgotPasswordClick, handleReCaptcha, enableReCaptcha, isRecaptchaEnable }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const fieldId = useId()
  const [email, setEmail] = useState('')
  const [invalid, setInvalid] = useState(false)
  // the email the last request went to: asking again for the same one waits for a change
  const [sentTo, setSentTo] = useState(null)

  const failed = !formState.loading && formState.result?.error
  const feedback = failed ? getFormApiFeedback(t, formState.result, { fields: ['email'] }) : null
  const emailError = invalid
    ? t('INVALID_ERROR_EMAIL', 'Invalid email address').replace('_attribute_', t('EMAIL', 'Email'))
    : feedback?.fields.email
  const sent = !failed && !formState.loading && !!sentTo && sentTo === email && !!formState.result?.result

  const submit = (event) => {
    event.preventDefault()
    if (!EMAIL_PATTERN.test(email)) {
      setInvalid(true)
      return
    }
    setInvalid(false)
    setSentTo(email)
    handleButtonForgotPasswordClick({ email })
  }

  return (
    <RequestForm noValidate onSubmit={submit} data-doc-section='password-reset-new-link'>
      <LabeledField label={t('EMAIL', 'Email')} htmlFor={`${fieldId}-email`}>
        <Input
          id={`${fieldId}-email`}
          type='email'
          name='email'
          inputMode='email'
          autoComplete='email'
          autoCapitalize='off'
          spellCheck='false'
          aria-label={t('EMAIL', 'Email')}
          placeholder={t('EMAIL', 'Email')}
          value={email}
          onChange={(event) => {
            setInvalid(false)
            setEmail(event.target.value.trim().toLowerCase())
          }}
          invalid={!!emailError}
          aria-describedby={emailError ? `${fieldId}-email-error` : undefined}
        />
      </LabeledField>
      {emailError && <RequestNote id={`${fieldId}-email-error`} role='alert' data-tone='error'>{emailError}</RequestNote>}
      {isRecaptchaEnable && enableReCaptcha && <ReCaptcha handleReCaptcha={handleReCaptcha} />}
      <Button
        data-doc-control='password-reset-new-link'
        type='submit'
        {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })}
        shape='text'
        loading={!!formState.loading}
        disabled={sent}
      >
        {sent ? t('LINK_SEND_FORGOT_PASSWORD', 'Link Sent') : t('RESET_REQUEST_NEW_LINK', 'Request a new link')}
      </Button>
      {sent && (
        <RequestNote role='status' data-tone='success'>
          {t('RESET_NEW_LINK_SENT', 'If an account exists with this email, we sent a new link. It can take a minute to arrive.')}
        </RequestNote>
      )}
      {failed && !feedback.fields.email && feedback.message && (
        <RequestNote role='alert' data-tone='error'>{feedback.message}</RequestNote>
      )}
    </RequestForm>
  )
}

/**
 * Asks for another link right where the expired one stopped: the email and one button, the answer under it, no dialog. It
 * is the password recovery of ordering-components (`ForgotPasswordForm`), drawn here.
 */
export const RequestNewLink = (props) => (
  <ForgotPasswordController {...props} isRecaptchaEnable UIComponent={RequestNewLinkUI} />
)
