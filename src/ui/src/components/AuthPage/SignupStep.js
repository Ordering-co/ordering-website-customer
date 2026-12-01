import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import settings from '../../../../config'
import { SignupForm as SignupFormController } from '~components/components/SignupForm'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useEvent } from '~components/contexts/EventContext'
import { useSession } from '~components/contexts/SessionContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useOnlineStatus } from '~ui/hooks/useOnlineStatus'
import { sortInputFields } from '~ui/utils'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { authLoginLinkVisible, signupPromotionsVisible } from '~/utils/authForm'
import { isPartnerSignupAllowed } from '~/utils/partnerSignup'
import { singleStoreSlug } from '~/utils/siteSettings'
import { themeVisible } from '~/utils/themeVisibility'
import { SignupReferralField } from '../SignUpForm/SignupReferralField'
import { searchWithoutReferralCode } from '../SignUpForm/referralSignupUrl'
import { AUTH_STEP_FORGOT } from './authAccess'
import { AccessField, Captcha, CheckField, CodeField, Emphasis, PasswordField, PhoneField, ServerNotice } from './fields'
import {
  Checks,
  Chip,
  Column,
  Foot,
  Form,
  Heading,
  Lede,
  NameLine,
  Pair,
  Partners,
  Requirement,
  Resend,
  SplitActions,
  StartAction,
  Skeletons,
  SrOnly,
  Status
} from './styles'
import { mmss, useFocusOnStep, useResendWait, useSecondaryOptions, useSubmitOptions, useTouched } from './useAccessForm'
import {
  CODE_LENGTH_OTP,
  PASSWORD_MIN,
  cleanEmail,
  emailMessage,
  emailProblem,
  fullName,
  passwordMessage,
  passwordProblem,
  phoneIsValid,
  phoneMessage,
  signupPhone,
  takenMessage
} from './validation'

const SEND_BY_SMS = 2
const SEND_BY_WHATSAPP = 4
const NAMES = {
  name: { key: 'NAME', label: 'Name', autoComplete: 'given-name' },
  middle_name: { key: 'MIDDLE_NAME', label: 'Middle name', autoComplete: 'additional-name' },
  lastname: { key: 'LASTNAME', label: 'Last name', autoComplete: 'family-name' },
  second_lastname: { key: 'SECOND_LASTNAME', label: 'Second last name', autoComplete: 'off' }
}

// The newsletters and promotions of the three channels, all as the customer answered the opt-in (checked unless they said no)
const promotionsSettings = (accepted) => {
  const channel = { newsletter: accepted, promotions: accepted }
  return { email: { ...channel }, notification: { ...channel }, sms: { ...channel } }
}

const SignupUI = (props) => {
  const {
    go, draft, setDraft,
    formState, validationFields, showField, isRequiredField, checkPhoneCodeState, enableReCaptcha, handleReCaptcha,
    handleButtonSignupClick, generateOtpCode, setOtpState, setWillVerifyOtpState, willVerifyOtpState, signUpTab, setSignUpTab,
    useSignUpFullDetails, useSignUpOtpEmail, useSignUpOtpCellphone, useSignUpOtpWhatsapp
  } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const online = useOnlineStatus()
  const [events] = useEvent()
  const [{ configs }] = useConfig()
  const submitOptions = useSubmitOptions()
  const secondaryOptions = useSecondaryOptions()
  const touched = useTouched()
  const first = useFocusOnStep(signUpTab)

  const [values, setValues] = useState({ name: '', middle_name: '', lastname: '', second_lastname: '', password: '' })
  const [email, setEmail] = useState(draft.email || '')
  const [phone, setPhone] = useState(draft.phone || '')
  const [editEmail, setEditEmail] = useState(false)
  const [terms, setTerms] = useState(false)
  const [promotions, setPromotions] = useState(true)
  const [dismissed, setDismissed] = useState(null)
  const [sent, setSent] = useState(null)
  const [resent, setResent] = useState(false)
  const [left, restartWait] = useResendWait()
  const [otpCode, setOtpCode] = useState('')

  const loadingFields = !!validationFields?.loading
  const fields = loadingFields ? [] : sortInputFields({ values: validationFields?.fields?.checkout })
  const names = fields.filter((field) => NAMES[field.code] && showField(field.code))
  const phoneRequired = (validationFields?.fields?.checkout?.cellphone?.enabled && validationFields?.fields?.checkout?.cellphone?.required) || configs?.verification_phone_required?.value === '1'
  const phoneShown = !!(validationFields?.fields?.checkout?.cellphone?.enabled) || configs?.verification_phone_required?.value === '1'
  const termsRequired = configs?.terms_and_conditions?.value === 'true'
  const promotionsVisible = signUpTab === 'default' && signupPromotionsVisible(theme)
  const viaCode = signUpTab !== 'default'
  const byPhone = signUpTab === 'otpCellphone'

  // ---- what each field needs ----
  const emailIssue = emailProblem(email)
  const passwordIssue = passwordProblem(values.password, { creating: true })
  const phoneProvided = !!phone
  const phoneIssue = (byPhone || phoneRequired || phoneProvided) && (!phone || !phoneIsValid(phone, configs) || !signupPhone(phone, configs))
  const nameIssue = (code) => (isRequiredField(code) && !String(values[code]).trim() ? 'empty' : null)
  const problems = {
    ...(signUpTab !== 'otpCellphone' && { email: emailIssue }),
    ...(!viaCode && { password: passwordIssue }),
    ...((phoneShown || byPhone) && !(signUpTab === 'otpEmail') && { phone: phoneIssue ? 'invalid' : null }),
    ...(termsRequired && { terms: terms ? null : 'empty' }),
    ...(!viaCode && Object.fromEntries(names.map((field) => [field.code, nameIssue(field.code)])))
  }
  const messageOf = (name) => {
    const problem = problems[name]
    if (!problem) return ''
    if (name === 'email') return emailMessage(t, problem)
    if (name === 'password') return passwordMessage(t, problem, { creating: true })
    if (name === 'phone') return phoneMessage(t, phone)
    if (name === 'terms') return t('ACCESS_TERMS_REQUIRED', 'Accept the terms to create your account')
    return t('ACCESS_NAME_REQUIRED', 'Enter your first name')
  }
  const errorOf = (name) => (touched.show(name) ? messageOf(name) : '')

  // ---- what the server said, once: field errors under their field, a duplicate as the neutral notice ----
  const result = !formState?.loading && formState?.result?.error && formState !== dismissed ? formState.result : null
  const generic = t('ACCESS_ERROR_GENERIC', 'We could not complete this. Try again in a moment.')
  const feedback = result ? getFormApiFeedback(t, result, { fields: ['email', 'cellphone', 'password'], fallback: generic, softDuplicates: ['email', 'cellphone'] }) : null
  const taken = feedback?.duplicates?.[0] || null
  const serverField = (name) => feedback?.fields?.[name] || ''
  const dismiss = () => setDismissed(formState)

  const attempt = (form) => {
    if (formState?.loading) return
    if (Object.values(problems).some(Boolean)) { touched.focusFirst(form); return }
    dismiss()
    const data = {
      email: email.trim(),
      password: values.password,
      ...Object.fromEntries(names.map((field) => [field.code, values[field.code].trim()])),
      ...(phoneProvided && signupPhone(phone, configs)),
      ...(promotionsVisible && { settings: promotionsSettings(promotions) })
    }
    setDraft((current) => ({ ...current, email: email.trim(), phone }))
    handleButtonSignupClick(data)
  }
  const submitDefault = (event) => {
    event.preventDefault()
    attempt(event.currentTarget)
  }

  const sendCode = (channel) => {
    if (Object.values(problems).some(Boolean)) { touched.focusFirst(document.querySelector('[data-access-form="signup"]')); return }
    const phoneParts = byPhone ? signupPhone(phone, configs) : null
    const values = byPhone ? { cellphone: phoneParts.cellphone, country_phone_code: phoneParts.country_phone_code } : { email: email.trim() }
    setSent({ channel, ...values, via: byPhone ? 'phone' : 'email', number: phone })
    setDraft((current) => ({ ...current, email: email.trim(), phone }))
    setOtpCode('')
    setResent(false)
    restartWait()
    generateOtpCode(values, channel)
  }
  const submitCode = (event) => {
    event.preventDefault()
    sendCode(SEND_BY_SMS)
  }

  // a new code resets the boxes; leaving the code step forgets the code
  useEffect(() => { if (!willVerifyOtpState) { setOtpCode(''); setOtpState('') } }, [willVerifyOtpState])
  const codeError = willVerifyOtpState && !checkPhoneCodeState?.loading && checkPhoneCodeState?.result?.error ? checkPhoneCodeState.result : null
  useEffect(() => { if (codeError && !codeError.generate) { setOtpCode(''); setOtpState('') } }, [checkPhoneCodeState])

  const partners = !!configs && Object.keys(configs).length > 0 && themeVisible(theme, 'auth.partner_signup')
  const businessSlug = singleStoreSlug(theme, settings)
  const partnerLinks = partners && [
    isPartnerSignupAllowed(configs, 'business') && !businessSlug && { page: 'signup_business', label: t('SIGNUP_FOR_BUSINESS', 'Sign up for business') },
    isPartnerSignupAllowed(configs, 'driver') && { page: 'signup_driver', label: t('SIGNUP_FOR_DRIVER', 'Sign up for driver') }
  ].filter(Boolean)

  const offlineNotice = !online && <ServerNotice icon='wifiOff' message={t('ACCESS_OFFLINE', 'No connection. Check your internet and try again.')} actions={[]} />

  if (willVerifyOtpState) {
    const channelText = sent?.via === 'email'
      ? t('ACCESS_CODE_SENT_EMAIL', 'We sent a _n_-digit code to _to_.')
      : sent?.channel === SEND_BY_WHATSAPP ? t('ACCESS_CODE_SENT_WHATSAPP', 'We sent a _n_-digit code by WhatsApp to _to_.') : t('ACCESS_CODE_SENT_SMS', 'We sent a _n_-digit code by SMS to _to_.')
    const resend = (channel) => {
      setResent(true)
      restartWait()
      setSent((current) => ({ ...current, channel }))
      generateOtpCode(sent?.via === 'email' ? { email: sent.email } : { cellphone: sent.cellphone, country_phone_code: sent.country_phone_code }, channel)
    }
    return (
      <Column>
        <Heading tabIndex={-1}>{t('ACCESS_CODE_TITLE', 'Enter the code')}</Heading>
        <Lede><Emphasis text={channelText.replace('_n_', CODE_LENGTH_OTP)} token='_to_' value={sent?.via === 'email' ? sent.email : sent?.number} /></Lede>
        <StartAction>
          <Button type='button' appearance='link' size='sm' onClick={() => setWillVerifyOtpState(false)}>
            {sent?.via === 'email' ? t('ACCESS_CHANGE_EMAIL', 'Change email') : t('ACCESS_CHANGE_PHONE', 'Change number')}
          </Button>
        </StartAction>
        <Form noValidate onSubmit={(event) => event.preventDefault()} data-access-form='signup-code'>
          <CodeField
            length={CODE_LENGTH_OTP}
            value={otpCode}
            label={t('ACCESS_CODE_LABEL', 'Code of _n_ digits').replace('_n_', CODE_LENGTH_OTP)}
            onChange={(value) => { setOtpCode(value); setOtpState(value) }}
          />
          <Resend>
            {left > 0
              ? <span><Emphasis text={t('ACCESS_RESEND_IN', 'Send it again in _time_')} token='_time_' value={mmss(left)} /></span>
              : <Button type='button' appearance='link' disabled={!!checkPhoneCodeState?.loading} onClick={() => resend(sent?.channel)}>{t('ACCESS_RESEND', 'Send the code again')}</Button>}
          </Resend>
          {resent && !codeError && <Status role='status'><Icon name='check' />{t('ACCESS_RESENT', 'We sent you another code.')}</Status>}
          {offlineNotice}
          {codeError && (
            <ServerNotice
              message={codeError.generate
                ? t('ACCESS_SEND_FAILED', 'We could not send the code. Check the number or email and try again.')
                : getFormApiFeedback(t, { error: true, result: ['ERROR_VERIFICATION_CODE_INVALID'] }).message}
              actions={[{ key: 'resend', label: t('ACCESS_RESEND', 'Send the code again'), onClick: () => resend(sent?.channel) }]}
            />
          )}
        </Form>
      </Column>
    )
  }

  const emailLocked = !!draft.email && !emailProblem(draft.email) && !editEmail && signUpTab !== 'otpCellphone'
  const showEmailField = signUpTab !== 'otpCellphone'
  const showPhoneField = byPhone || (!viaCode && phoneShown)
  const liveName = fullName(values)

  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_SIGNUP_TITLE', 'Create your account')}</Heading>
      {loadingFields
        ? (
          <Skeletons aria-busy='true' role='status'>
            <SrOnly>{t('ACCESS_LOADING', 'Loading the sign-in options')}</SrOnly>
            <span className='bar' /><span className='bar' /><span className='bar' />
          </Skeletons>
          )
        : (
          <Form noValidate onSubmit={viaCode ? submitCode : submitDefault} data-access-form='signup' data-signup-tab={signUpTab}>
            {viaCode && (
              <Lede>
                {byPhone
                  ? t('ACCESS_SIGNUP_CODE_SMS', 'We will send a code by SMS to confirm your account. You do not need a password.')
                  : t('ACCESS_SIGNUP_CODE_EMAIL', 'We will send a code to your email to confirm your account. You do not need a password.')}
              </Lede>
            )}
            {!viaCode && names.length > 0 && (
              <>
                <Pair>
                  {names.map((field, index) => (
                    <AccessField
                      key={field.code}
                      ref={index === 0 ? first : undefined}
                      name={field.code}
                      label={t(NAMES[field.code].key, field.name || NAMES[field.code].label)}
                      optional={!isRequiredField(field.code)}
                      value={values[field.code]}
                      autoComplete={NAMES[field.code].autoComplete}
                      autoCapitalize='words'
                      onChange={(event) => { setValues((current) => ({ ...current, [field.code]: event.target.value })); dismiss() }}
                      onBlur={() => touched.touch(field.code)}
                      error={errorOf(field.code)}
                      required={!!isRequiredField(field.code)}
                    />
                  ))}
                </Pair>
                {names.some((field) => field.code === 'name') && (
                  <NameLine aria-live='polite' data-live-name>
                    <Emphasis text={t('ACCESS_NAME_PREVIEW', 'This is how the store will see you: _name_')} token='_name_' value={liveName || t('ACCESS_YOUR_NAME', 'Your name')} />
                  </NameLine>
                )}
              </>
            )}
            {showEmailField && (emailLocked
              ? (
                <Chip>
                  <Icon name='envelope' />
                  <span className='value'>{draft.email}</span>
                  <Button type='button' appearance='link' size='sm' onClick={() => setEditEmail(true)}>{t('ACCESS_CHANGE', 'Change')}</Button>
                </Chip>
                )
              : (
                <AccessField
                  ref={viaCode || names.length === 0 ? first : undefined}
                  name='email'
                  label={t('EMAIL', 'Email')}
                  type='email'
                  value={email}
                  autoComplete='username'
                  inputMode='email'
                  autoCapitalize='off'
                  spellCheck={false}
                  onChange={(event) => { setEmail(cleanEmail(event.target.value)); dismiss() }}
                  onKeyDown={(event) => { if (event.key === ' ') event.preventDefault() }}
                  onBlur={() => touched.touch('email')}
                  error={errorOf('email') || serverField('email')}
                  required
                />
                ))}
            {showPhoneField && (
              <PhoneField
                label={t('PHONE', 'Phone')}
                optional={!byPhone && !phoneRequired}
                focusKey={byPhone ? 'phone' : null}
                value={phone}
                onChange={(value) => { setPhone(value || ''); dismiss() }}
                onBlur={() => touched.touch('phone')}
                error={errorOf('phone') || serverField('cellphone')}
              />
            )}
            {!viaCode && (
              <div>
                <PasswordField
                  label={t('PASSWORD', 'Password')}
                  value={values.password}
                  autoComplete='new-password'
                  onChange={(event) => { setValues((current) => ({ ...current, password: event.target.value })); dismiss() }}
                  onBlur={() => touched.touch('password')}
                  error={errorOf('password') || serverField('password')}
                  required
                />
                <Requirement $met={values.password.length >= PASSWORD_MIN} data-requirement>
                  <Icon name='check' size='sm' />
                  <span>{t('ACCESS_PASSWORD_RULE', 'At least 8 characters')}</span>
                </Requirement>
              </div>
            )}
            {!viaCode && useSignUpOtpEmail && (
              <StartAction><Button type='button' appearance='link' onClick={() => setSignUpTab('otpEmail')}>{t('ACCESS_PREFER_CODE_EMAIL', 'I prefer a code by email, without a password')}</Button></StartAction>
            )}
            {!viaCode && useSignUpOtpCellphone && (
              <StartAction><Button type='button' appearance='link' onClick={() => setSignUpTab('otpCellphone')}>{t('ACCESS_PREFER_CODE_SMS', 'I prefer a code by SMS')}</Button></StartAction>
            )}
            {viaCode && useSignUpFullDetails && (
              <StartAction><Button type='button' appearance='link' onClick={() => setSignUpTab('default')}>{t('ACCESS_PREFER_PASSWORD', 'I prefer to create a password')}</Button></StartAction>
            )}
            {viaCode && signUpTab === 'otpEmail' && useSignUpOtpCellphone && (
              <StartAction><Button type='button' appearance='link' onClick={() => setSignUpTab('otpCellphone')}>{t('ACCESS_PREFER_CODE_SMS', 'I prefer a code by SMS')}</Button></StartAction>
            )}
            {!viaCode && <SignupReferralField formState={formState} />}
            {(termsRequired || promotionsVisible) && (
              <Checks>
                {termsRequired && (
                  <CheckField
                    name='acceptTerms'
                    checked={terms}
                    onCheckedChange={(checked) => setTerms(!!checked)}
                    error={errorOf('terms')}
                    label={(
                      <span>
                        {t('TERMS_AND_CONDITIONS_TEXT', 'I’m agree with')}{' '}
                        <a href={configs?.terms_and_conditions_url?.value} target='_blank' rel='noopener noreferrer'>
                          {t('TERMS_AND_CONDITIONS', 'Terms & Conditions')}
                          <SrOnly>{` (${t('ACCESS_OPENS_NEW_WINDOW', 'opens in a new window')})`}</SrOnly>
                        </a>
                      </span>
                    )}
                  />
                )}
                {promotionsVisible && (
                  <CheckField
                    name='promotions'
                    checked={promotions}
                    onCheckedChange={(checked) => setPromotions(!!checked)}
                    label={t('RECEIVE_NEWS_EXCLUSIVE_PROMOTIONS', 'Receive newsletters and exclusive promotions')}
                  />
                )}
              </Checks>
            )}
            {offlineNotice}
            {taken && (
              <ServerNotice
                message={takenMessage(t, taken)}
                actions={[
                  { key: 'signin', label: t('ACCESS_SIGN_IN', 'Sign in'), onClick: () => go('', { correo: email.trim() }) },
                  { key: 'recover', label: t('ACCESS_RECOVER_PASSWORD', 'Recover your password'), onClick: () => go(AUTH_STEP_FORGOT, { correo: email.trim() }) }
                ]}
              />
            )}
            {feedback?.message && !taken && (
              <ServerNotice
                message={feedback.message}
                actions={[{ key: 'retry', label: t('ACCESS_RETRY', 'Try again'), onClick: viaCode ? () => sendCode(SEND_BY_SMS) : () => attempt(document.querySelector('[data-access-form="signup"]')) }]}
              />
            )}
            <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} />
            {byPhone && useSignUpOtpWhatsapp
              ? (
                <SplitActions>
                  <Button {...submitOptions} cta={false} type='submit' loading={!!checkPhoneCodeState?.loading}>{t('SEND_BY_SMS', 'Send by SMS')}</Button>
                  <Button {...secondaryOptions} type='button' onClick={() => sendCode(SEND_BY_WHATSAPP)}>{t('SEND_BY_WHATSAPP', 'Send by WhatsApp')}</Button>
                </SplitActions>
                )
              : (
                <Button {...submitOptions} type='submit' loading={!!formState?.loading || !!checkPhoneCodeState?.loading}>
                  {viaCode ? t('ACCESS_CREATE_SEND_CODE', 'Create account and send me the code') : t('CREATE_AN_ACCOUNT', 'Create an account')}
                </Button>
                )}
          </Form>
          )}
      {authLoginLinkVisible(theme) && (
        <Foot>
          {t('MOBILE_FRONT_ALREADY_HAVE_AN_ACCOUNT', 'Already have an account?')}{' '}
          <Button type='button' appearance='link' onClick={() => go('', { correo: email.trim() })}>{t('ACCESS_SIGN_IN_LINK', 'Sign in')}</Button>
        </Foot>
      )}
      {partnerLinks?.length > 0 && (
        <Partners>
          {partnerLinks.map((link) => (
            <Button key={link.page} type='button' appearance='link' size='sm' onClick={() => events.emit('go_to_page', { page: link.page })}>{link.label}</Button>
          ))}
        </Partners>
      )}
    </Column>
  )
}

/** Signing up: the controller of the sign-up with the page's own UI. A signed-up customer is signed in and the page's route sends them back. */
export const SignupFlow = (props) => {
  const [, { login }] = useSession()
  const history = useHistory()
  return (
    <SignupFormController
      {...props}
      // as the checkout's window: guest_token goes only when the session has a guest_id, so a guest's cart passes on
      isGuest
      useChekoutFileds
      isRecaptchaEnable
      numOtpInputs={CODE_LENGTH_OTP}
      handleSuccessSignup={(user) => {
        const nextSearch = searchWithoutReferralCode(history.location?.search)
        if (nextSearch !== null) history.replace({ pathname: history.location.pathname, search: nextSearch, hash: history.location.hash })
        login({ user, token: user?.session?.access_token })
      }}
      UIComponent={SignupUI}
    />
  )
}
