import React, { useEffect, useState, useId } from 'react'
import { useForm } from 'react-hook-form'
import { useTheme } from 'styled-components'

import {
  ForgotPasswordContainer,
  FormSide,
  FormInput,
  RedirectLink,
  ReCaptchaWrapper
} from './styles'
import { AuthField, AuthHint, AuthNotice, AuthStack, noticeText } from '../LoginForm/authKit'
import { useAuthDraft } from '../LoginForm/authDraft'

import { ForgotPasswordForm as ForgotPasswordController } from '~components/components/ForgotPasswordForm'
import { useLanguage } from '~components/contexts/LanguageContext'
import { ReCaptcha } from '~components/components/ReCaptcha'

import { Input } from '~ui/src/design-system/components/Input'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ModalHeading } from '~ui/src/components/Overlay/ModalHeading'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { RESEND_WAIT_SECONDS } from '~ui/src/components/AuthPage/authAccess'
import { useCountdownTimer } from '~ui/hooks/useCountdownTimer'
import { formatSeconds } from '~ui/utils'
import { AUTH_FORM, authLoginLinkVisible } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { getFormApiFeedback } from '~/utils/formApiFeedback'

const COUNT_FROM = 600

const ForgotPasswordUI = (props) => {
  const {
    hanldeChangeInput,
    handleButtonForgotPasswordClick,
    formState,
    elementLinkToLogin,
    isPopup,
    handleReCaptcha,
    enableReCaptcha
  } = props

  // the field says what is wrong when the person leaves it
  const formMethods = useForm({ mode: 'onBlur' })
  // what the server answered, inside the window; `sent`: the link is on its way (the window says so, in place)
  const [notice, setNotice] = useState('')
  const [sent, setSent] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [apiEmailError, setApiEmailError] = useState(null)
  const [, t] = useLanguage()
  const theme = useTheme()
  // with the labels above the fields: the id each label points at
  const fieldsId = useId()
  const { saved, save } = useAuthDraft()
  const [email, setEmail] = useState('')
  // the same clock as the code screens (counts down from COUNT_FROM once the link is sent); it may be sent again after
  // RESEND_WAIT_SECONDS
  const [clock, , resetResend] = useCountdownTimer(COUNT_FROM, sent)
  const resendLeft = Math.max(0, RESEND_WAIT_SECONDS - (COUNT_FROM - clock))
  const emailError = formMethods.errors?.email
  const emailErrorMessage = apiEmailError ??
    (emailError?.type === 'required'
      ? t('AUTH_ERROR_EMAIL_REQUIRED', 'Enter your email')
      : emailError?.type === 'pattern' ? t('AUTH_ERROR_EMAIL_INVALID', 'Check your email: it should look like name@example.com') : emailError?.message)

  const onSubmit = () => {
    setApiEmailError(null)
    setNotice('')
    setSubmitted(true)
    handleButtonForgotPasswordClick()
  }

  const handleChangeInputEmail = (e) => {
    setApiEmailError(null)
    const value = e.target.value.toLowerCase().replace(/[&,()%";:ç?<>{}\\[\]\s]/g, '')
    save('email', value)
    setEmail(value)
    hanldeChangeInput({ target: { name: 'email', value } })
    formMethods.setValue('email', value)
  }

  const sendAgain = () => {
    resetResend()
    setNotice('')
    handleButtonForgotPasswordClick()
  }

  // the email they typed in the sign in they came from
  useEffect(() => {
    if (saved.email) handleChangeInputEmail({ target: { value: saved.email } })
  }, [])

  useEffect(() => {
    if (formState.loading) return
    if (formState.result?.error) {
      const { fields, message } = getFormApiFeedback(t, formState.result, { fields: ['email'] })
      setApiEmailError(fields.email ?? null)
      setNotice(noticeText(message))
      setSent(false)
    } else if (submitted && formState.result?.result) {
      setNotice('')
      setSent(true)
    }
  }, [formState, submitted])

  // The title of the page, or of the popup
  const TitleTag = isPopup ? 'h2' : 'h1'
  const waiting = resendLeft > 0

  return (
    <ForgotPasswordContainer
      data-doc-section='password-recovery-request'
      data-doc-state={sent ? 'sent' : 'empty'}
      isPopup={isPopup}
    >
      <ModalHeading as={TitleTag}>{sent ? t('AUTH_CHECK_YOUR_EMAIL', 'Check your email') : t('TITLE_FORGOT_PASSWORD', 'Forgot your password?')}</ModalHeading>
      <FormSide isPopup={isPopup}>
        <ComponentScope group={AUTH_FORM}>
        {sent
          ? (
          <AuthStack data-auth-sent=''>
            <Icon name='envelope' size='lg' aria-hidden='true' />
            <p role='status'>
              {t('AUTH_FORGOT_SENT', 'If there is an account with _email_, you will get a link in a few minutes.').replace('_email_', email)}
            </p>
            <AuthNotice message={notice} />
            <AuthHint>{t('AUTH_FORGOT_NOT_ARRIVING', 'Not arriving? Look in your spam folder or send it again.')}</AuthHint>
            <Button
              data-doc-control='password-recovery-resend'
              type='button'
              appearance='link'
              disabled={waiting || !!formState.loading}
              loading={!!formState.loading}
              onClick={sendAgain}
            >
              {waiting
                ? t('AUTH_SEND_AGAIN_IN', 'Send again in _time_').replace('_time_', formatSeconds(resendLeft))
                : t('LANG_SEND_AGAIN', 'Send again')}
            </Button>
          </AuthStack>
            )
          : (
          <FormInput
            noValidate
            isPopup={isPopup}
            onSubmit={formMethods.handleSubmit(onSubmit)}
          >
            <AuthHint>{t('AUTH_FORGOT_LEAD', 'We’ll send you a link to create a new password.')}</AuthHint>
            <AuthField id={`${fieldsId}-email`} label={t('EMAIL', 'Email')} error={emailErrorMessage}>
              <Input
                id={`${fieldsId}-email`}
                type='email'
                name='email'
                placeholder={t('AUTH_EMAIL_EXAMPLE', 'name@example.com')}
                ref={formMethods.register({
                  required: t('VALIDATION_ERROR_EMAIL_REQUIRED', 'The field Email is required').replace('_attribute_', t('EMAIL', 'Email')),
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: t('INVALID_ERROR_EMAIL', 'Invalid email address').replace('_attribute_', t('EMAIL', 'Email'))
                  }
                })}
                onChange={handleChangeInputEmail}
                autoComplete='username'
                inputMode='email'
                autoCapitalize='off'
                invalid={!!emailErrorMessage}
                aria-describedby={emailErrorMessage ? `${fieldsId}-email-error` : undefined}
              />
            </AuthField>
            {props.isRecaptchaEnable && enableReCaptcha && (
              <ReCaptchaWrapper>
                <ReCaptcha handleReCaptcha={handleReCaptcha} />
              </ReCaptchaWrapper>
            )}
            <AuthNotice
              message={notice}
              onRetry={notice ? formMethods.handleSubmit(onSubmit) : undefined}
            />
            <Button
              data-doc-control='password-recovery-submit'
              {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })}
              shape='text'
              type='submit'
              loading={!!formState.loading}
            >
              {t('FRONT_RECOVER_PASSWORD', 'Recover Password')}
            </Button>
          </FormInput>
            )}
        {elementLinkToLogin && authLoginLinkVisible(theme) && (
          <RedirectLink register isPopup={isPopup}>
            <span>{t('SIGN_IN_MESSAGE', 'Do you want to sign in?')}</span>
            {elementLinkToLogin}
          </RedirectLink>
        )}
        </ComponentScope>
      </FormSide>
    </ForgotPasswordContainer>
  )
}

export const ForgotPasswordForm = (props) => {
  const ForgotPasswordProps = {
    ...props,
    isRecaptchaEnable: true,
    UIComponent: ForgotPasswordUI
  }
  return <ForgotPasswordController {...ForgotPasswordProps} />
}
