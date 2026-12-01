import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { LoginForm as LoginFormController } from '~components/components/LoginForm'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSession } from '~components/contexts/SessionContext'
import { useOptimizationLoad } from '~components/contexts/OptimizationLoadContext'
import { FacebookLoginButton } from '~ui/src/components/FacebookLogin'
import { GoogleLoginButton } from '~ui/src/components/GoogleLogin'
import { AppleLogin } from '~ui/src/components/AppleLogin'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { useOnlineStatus } from '~ui/hooks/useOnlineStatus'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { authSignupLinkVisible, authSocialVisible } from '~/utils/authForm'
import { themeVisible } from '~/utils/themeVisibility'
import { validFacebookAppId } from '~/utils/integrationIds'
import { isSocialLoginEnabled } from '~/utils/socialLogin'
import {
  AUTH_STEP_CODE,
  AUTH_STEP_FORGOT,
  AUTH_STEP_PASSWORD,
  AUTH_STEP_PHONE,
  AUTH_STEP_PHONE_PASSWORD,
  AUTH_STEP_SIGNUP
} from './authAccess'
import { AccessField, Captcha, CodeField, Emphasis, PasswordField, PhoneField, ServerNotice } from './fields'
import {
  CenterAction,
  Chip,
  Column,
  FirstTime,
  Form,
  Heading,
  HiddenUser,
  Lede,
  Resend,
  Separator,
  Skeletons,
  SplitActions,
  Socials,
  SrOnly,
  StartAction,
  Status
} from './styles'
import { mmss, useFocusOnStep, useResendWait, useSecondaryOptions, useSubmitOptions, useTouched } from './useAccessForm'
import {
  CODE_LENGTH_OTP,
  CODE_LENGTH_TWILIO,
  cleanEmail,
  emailMessage,
  emailProblem,
  passwordMessage,
  passwordProblem,
  phoneIsValid,
  phoneMessage,
  splitPhone
} from './validation'

const SEND_BY_SMS = 2
const SEND_BY_WHATSAPP = 4

const isEnabled = (configs, key) => ['true', '1'].includes(String(configs?.[key]?.value))
const hasCode = (result, code) => [].concat(result?.result ?? [], result?.error_codes ?? []).includes(code)

// What the controllers' tab and OTP type must be for what the page is doing (one source: the step, or the code being sent)
const wantedTab = ({ step, target, phoneKind, emailPassword }) => {
  if (target) {
    if (target.via === 'email') return { tab: 'otp', otp: 'email' }
    return target.kind === 'twilio' ? { tab: 'cellphone' } : { tab: 'otp', otp: 'cellphone' }
  }
  if (step === AUTH_STEP_PHONE) return phoneKind === 'otp' ? { tab: 'otp', otp: 'cellphone' } : { tab: 'cellphone' }
  if (step === AUTH_STEP_PHONE_PASSWORD) return { tab: 'cellphone' }
  return emailPassword ? { tab: 'email' } : { tab: 'otp', otp: 'email' }
}

const LoadingSettings = () => {
  const [, t] = useLanguage()
  return (
    <Skeletons aria-busy='true' role='status'>
      <SrOnly>{t('ACCESS_LOADING', 'Loading the sign-in options')}</SrOnly>
      <span className='bar' /><span className='bar' /><span className='bar' />
    </Skeletons>
  )
}

/** The steps of signing in, in the controller of the login (its UIComponent): the whole flow before the account exists. */
const LoginUI = (props) => {
  const {
    step, go, draft, setDraft, codeTarget, setCodeTarget,
    formState, verifyPhoneState, checkPhoneCodeState, enableReCaptcha, handleReCaptcha,
    loginTab, otpType, handleChangeTab, setOtpType, handleButtonLoginClick,
    generateOtpCode, handleSendVerifyCode, handleCheckPhoneCode,
    useLoginByEmail, useLoginByCellphone, useLoginOtpEmail, useLoginOtpCellphone, useLoginOtpWhatsapp
  } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const online = useOnlineStatus()
  const [{ configs }] = useConfig()
  const [optimizationLoad] = useOptimizationLoad()
  const [, { login }] = useSession()
  const submitOptions = useSubmitOptions()
  const secondaryOptions = useSecondaryOptions()
  const [socialLoading, setSocialLoading] = useState({})
  const [socialFailed, setSocialFailed] = useState(false)
  const socialBusy = Object.values(socialLoading).some(Boolean)
  const markLoading = (name) => (loading) => setSocialLoading((current) => ({ ...current, [name]: !!loading }))

  const loadingSettings = !configs || Object.keys(configs).length === 0
  const twilio = !!useLoginByCellphone && isEnabled(configs, 'twilio_service_enabled')
  const phoneKind = useLoginOtpCellphone ? 'otp' : twilio ? 'twilio' : null
  const phonePassword = !!useLoginByCellphone
  const hasPhone = !!phoneKind || phonePassword
  const emailPassword = !!useLoginByEmail
  const emailCode = !!useLoginOtpEmail
  const hasEmail = emailPassword || emailCode
  const codeLength = (kind) => (kind === 'twilio' ? CODE_LENGTH_TWILIO : CODE_LENGTH_OTP)

  // ---- the controller follows the page: tab and OTP type for the step, or for the code being sent ----
  const [request, setRequest] = useState(null)
  const target = request || (step === AUTH_STEP_CODE ? codeTarget : null)
  const wanted = wantedTab({ step, target, phoneKind, emailPassword })
  // The controller sets its own tab when the configs arrive, right after this effect on a first render (a step opened
  // from a link): the sync is asked again once that effect has run. Setting the state it already has changes nothing.
  useEffect(() => {
    const sync = () => {
      handleChangeTab(wanted.tab)
      if (wanted.otp) setOtpType(wanted.otp)
    }
    sync()
    const later = setTimeout(sync, 0)
    return () => clearTimeout(later)
  }, [wanted.tab, wanted.otp, loginTab, otpType, configs])
  const tabReady = (r) => (r.via === 'email'
    ? loginTab === 'otp' && otpType === 'email'
    : r.kind === 'twilio' ? loginTab === 'cellphone' : loginTab === 'otp' && otpType === 'cellphone')

  // ---- a step that cannot be (no email to continue with, nothing to enter) goes back to the first one ----
  useEffect(() => {
    if (loadingSettings) return
    if (step === AUTH_STEP_PASSWORD && !draft.email) go('', { replace: true })
    else if (step === AUTH_STEP_CODE && !codeTarget) go('', { replace: true })
    else if (!step && !hasEmail && hasPhone) go(AUTH_STEP_PHONE, { replace: true })
    else if ((step === AUTH_STEP_PHONE || step === AUTH_STEP_PHONE_PASSWORD) && !hasPhone) go('', { replace: true })
    else if (step === AUTH_STEP_PHONE && !phoneKind && phonePassword) go(AUTH_STEP_PHONE_PASSWORD, { replace: true })
  }, [step, loadingSettings, hasEmail, hasPhone, phoneKind, phonePassword, !!codeTarget, draft.email])

  // ---- sending a code: it leaves when the controller is on the right tab, and the answer is read from its state ----
  const fired = useRef(null)
  const [resent, setResent] = useState(false)
  const [sendFailed, setSendFailed] = useState(false)
  const [left, restartWait] = useResendWait()
  useEffect(() => {
    if (!request || fired.current || !tabReady(request)) return
    fired.current = { check: checkPhoneCodeState, sawLoading: false }
    setSendFailed(false)
    if (request.kind === 'twilio') {
      handleSendVerifyCode({ cellphone: request.phone.cellphone, country_phone_code: request.phone.country_phone_code })
    } else if (request.via === 'email') {
      generateOtpCode({ email: request.email }, 1)
    } else {
      generateOtpCode({ cellphone: request.phone.cellphone, countryPhoneCode: request.phone.country_phone_code }, request.channel)
    }
  }, [request, loginTab, otpType])
  const finishSend = (ok) => {
    const sent = request
    fired.current = null
    setRequest(null)
    if (!ok) { setSendFailed(true); return }
    restartWait()
    setCodeTarget({ kind: sent.kind, via: sent.via, channel: sent.channel, email: sent.email, phone: sent.phone, number: sent.number })
    if (step === AUTH_STEP_CODE) setResent(true)
    else { setResent(false); go(AUTH_STEP_CODE) }
  }
  useEffect(() => {
    if (!request || !fired.current) return
    if (request.kind === 'twilio') {
      if (verifyPhoneState?.loading) fired.current.sawLoading = true
      else if (fired.current.sawLoading) finishSend(!verifyPhoneState?.result?.error)
    } else if (checkPhoneCodeState !== fired.current.check) {
      const result = checkPhoneCodeState?.result
      if (result?.error === null) finishSend(true)
      else if (result?.error) finishSend(false)
    }
  }, [checkPhoneCodeState, verifyPhoneState])

  // ---- what the server said is shown once, in the step it happened in ----
  const [dismissed, setDismissed] = useState({ form: null, check: null })
  useEffect(() => {
    setDismissed({ form: formState, check: checkPhoneCodeState })
    setSendFailed(false)
    setSocialFailed(false)
  }, [step])
  const formError = !formState?.loading && formState?.result?.error && formState !== dismissed.form ? formState.result : null
  const checkError = !checkPhoneCodeState?.loading && checkPhoneCodeState?.result?.error && checkPhoneCodeState !== dismissed.check ? checkPhoneCodeState.result : null
  const generic = t('ACCESS_ERROR_GENERIC', 'We could not complete this. Try again in a moment.')
  const retryOf = (action) => ({ key: 'retry', label: t('ACCESS_RETRY', 'Try again'), onClick: action })
  const notice = (result, { retry, kind }) => {
    if (!online) {
      return <ServerNotice icon='wifiOff' message={t('ACCESS_OFFLINE', 'No connection. Check your internet and try again.')} actions={[retryOf(retry)]} />
    }
    if (!result) return null
    const message = getFormApiFeedback(t, result, { fallback: generic }).message || generic
    const actions = [retryOf(retry)]
    if (hasCode(result, 'ERROR_AUTH_CREDENTIALS') && kind === 'password') {
      actions.push({ key: 'forgot', label: t('ACCESS_RECOVER_PASSWORD', 'Recover your password'), onClick: () => go(AUTH_STEP_FORGOT, { correo: draft.email }) })
    }
    return <ServerNotice message={message} actions={actions} />
  }
  const recaptchaV2 = hasCode(formState?.result, 'ERROR_AUTH_VERIFICATION_CODE') && configs?.security_recaptcha_site_key?.value
    ? { version: 'v2', siteKey: configs.security_recaptcha_site_key.value }
    : null

  // ---- social logins, as the window had them (the theme may hide them: visibility auth.social) ----
  const earlyConfigs = optimizationLoad?.result?.configs
  const showSocial = authSocialVisible(theme)
  const googleOn = showSocial && !!configs?.google_login_client_id?.value && !!configs?.google_login_auth_domain?.value && !!configs?.google_login_api_key?.value && isSocialLoginEnabled(configs, earlyConfigs, 'google_login_enabled')
  const appleOn = showSocial && !!configs?.apple_login_client_id?.value && isSocialLoginEnabled(configs, earlyConfigs, 'apple_login_enabled')
  const facebookAppId = validFacebookAppId(configs?.facebook_id?.value)
  const facebookOn = showSocial && !!facebookAppId && isSocialLoginEnabled(configs, earlyConfigs, 'facebook_login_enabled')
  const anySocial = googleOn || appleOn || facebookOn
  const onSocialSuccess = (user) => login({ user, token: user?.session?.access_token })
  const social = anySocial && (
    <Socials role='group' aria-label={t('ACCESS_OTHER_WAYS', 'Other ways to sign in')} data-access-socials>
      {googleOn && (
        <GoogleLoginButton
          initParams={{ client_id: configs.google_login_client_id.value, cookiepolicy: 'single_host_origin', scope: 'profile' }}
          handleSuccessGoogleLogin={onSocialSuccess}
          onLoadingChange={markLoading('google')}
          disabled={socialBusy}
        />
      )}
      {appleOn && (
        <AppleLogin
          onSuccess={onSocialSuccess}
          onFailure={() => setSocialFailed(true)}
          onLoadingChange={markLoading('apple')}
          disabled={socialBusy}
        />
      )}
      {facebookOn && (
        <FacebookLoginButton
          appId={facebookAppId}
          handleSuccessFacebookLogin={onSocialSuccess}
          onLoadingChange={markLoading('facebook')}
          disabled={socialBusy}
        />
      )}
      {socialFailed && (
        <ServerNotice
          message={t('ACCESS_SOCIAL_FAILED', 'We could not sign you in with that account. Try again.')}
          actions={[{ key: 'dismiss', label: t('ACCESS_DISMISS', 'Dismiss'), onClick: () => setSocialFailed(false) }]}
        />
      )}
    </Socials>
  )

  const forgotVisible = themeVisible(theme, 'auth.forgot_password_link')
  const forgotLink = forgotVisible && (
    <Button type='button' appearance='link' size='sm' onClick={() => go(AUTH_STEP_FORGOT, { correo: draft.email })}>
      {t('ACCESS_FORGOT', 'Forgot it?')}
    </Button>
  )

  const shared = {
    t,
    go,
    draft,
    setDraft,
    formError,
    checkError,
    notice,
    submitOptions,
    secondaryOptions,
    generic,
    formState,
    enableReCaptcha,
    handleReCaptcha,
    recaptchaV2,
    hasEmail,
    hasPhone,
    social,
    anySocial,
    socialBusy,
    forgotLink
  }

  if (loadingSettings) {
    return <Column><Heading tabIndex={-1}>{t('ACCESS_TITLE', 'Sign in or create your account')}</Heading><LoadingSettings /></Column>
  }

  if (step === AUTH_STEP_PASSWORD) {
    return (
      <PasswordStep
        {...shared}
        emailCode={emailCode}
        onSubmit={(password) => handleButtonLoginClick({ email: draft.email, password })}
        onEmailCode={() => setRequest({ kind: 'otp', via: 'email', email: draft.email })}
        sending={!!request}
        signupLink={authSignupLinkVisible(theme)}
      />
    )
  }

  if (step === AUTH_STEP_CODE && codeTarget) {
    return (
      <CodeStep
        {...shared}
        target={codeTarget}
        length={codeLength(codeTarget.kind)}
        left={left}
        resent={resent}
        sending={!!request}
        sendFailed={sendFailed}
        whatsapp={codeTarget.kind === 'otp' && codeTarget.via === 'phone' && !!useLoginOtpWhatsapp && codeTarget.channel !== SEND_BY_WHATSAPP}
        result={codeTarget.kind === 'twilio' ? checkError : formError}
        onSubmit={(code) => {
          if (codeTarget.kind === 'twilio') {
            handleCheckPhoneCode({ cellphone: codeTarget.phone.cellphone, country_phone_code: codeTarget.phone.country_phone_code, code })
          } else if (codeTarget.via === 'email') {
            handleButtonLoginClick({ email: codeTarget.email, code })
          } else {
            handleButtonLoginClick({ cellphone: codeTarget.phone.cellphone, country_phone_code: codeTarget.phone.country_phone_code, code })
          }
        }}
        onResend={(channel) => setRequest({ ...codeTarget, channel: channel ?? codeTarget.channel })}
        loading={codeTarget.kind === 'twilio' ? !!checkPhoneCodeState?.loading : !!formState?.loading}
        onChange={() => go(codeTarget.via === 'email' ? '' : AUTH_STEP_PHONE, { correo: codeTarget.via === 'email' ? draft.email : undefined })}
      />
    )
  }

  if (step === AUTH_STEP_PHONE || step === AUTH_STEP_PHONE_PASSWORD) {
    return (
      <PhoneStep
        {...shared}
        configs={configs}
        withPassword={step === AUTH_STEP_PHONE_PASSWORD}
        phoneKind={phoneKind}
        phonePassword={phonePassword}
        whatsapp={phoneKind === 'otp' && !!useLoginOtpWhatsapp}
        sending={!!request || !!verifyPhoneState?.loading}
        sendFailed={sendFailed}
        sendError={verifyPhoneState?.result?.error && !verifyPhoneState?.loading ? verifyPhoneState.result : null}
        onPassword={(number, password) => handleButtonLoginClick({ cellphone: number, password })}
        onSend={(phone, number, channel) => setRequest({ kind: phoneKind, via: 'phone', channel, phone, number })}
        passwordResult={formError}
      />
    )
  }

  return (
    <StartStep
      {...shared}
      emailPassword={emailPassword}
      emailCode={emailCode}
      sending={!!request}
      sendFailed={sendFailed}
      onContinue={(email) => {
        if (emailPassword) go(AUTH_STEP_PASSWORD, { correo: email })
        else setRequest({ kind: 'otp', via: 'email', email })
      }}
    />
  )
}

const SendFailedNotice = ({ t, retry, show }) => show
  ? <ServerNotice message={t('ACCESS_SEND_FAILED', 'We could not send the code. Check the number or email and try again.')} actions={[{ key: 'retry', label: t('ACCESS_RETRY', 'Try again'), onClick: retry }]} />
  : null

// ---- step 1: the email (or the phone) alone, after the social buttons ----
const StartStep = ({ t, go, draft, setDraft, hasPhone, social, anySocial, submitOptions, enableReCaptcha, handleReCaptcha, recaptchaV2, sending, sendFailed, onContinue, formError, notice, emailCode, emailPassword }) => {
  const field = useFocusOnStep('start')
  const touched = useTouched()
  const [email, setEmail] = useState(draft.email || '')
  const problem = emailProblem(email)
  const error = touched.show('email') && problem ? emailMessage(t, problem) : ''
  const submit = (event) => {
    event.preventDefault()
    if (sending) return
    if (problem) { touched.focusFirst(event.currentTarget); return }
    setDraft((current) => ({ ...current, email }))
    onContinue(email)
  }
  const retry = () => onContinue(email)
  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_TITLE', 'Sign in or create your account')}</Heading>
      {social}
      {anySocial && <Separator>{t('ACCESS_OR_EMAIL', 'or with your email')}</Separator>}
      <Form noValidate onSubmit={submit} data-access-form='start'>
        <AccessField
          ref={field}
          name='email'
          label={t('EMAIL', 'Email')}
          type='email'
          value={email}
          autoComplete='username'
          inputMode='email'
          enterKeyHint='go'
          autoCapitalize='off'
          spellCheck={false}
          onChange={(event) => setEmail(cleanEmail(event.target.value))}
          onKeyDown={(event) => { if (event.key === ' ') event.preventDefault() }}
          onBlur={() => touched.touch('email')}
          error={error}
          required
        />
        <SendFailedNotice t={t} show={sendFailed} retry={retry} />
        {!sendFailed && notice(emailPassword ? null : formError, { retry, kind: 'email' })}
        <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} forceV2={recaptchaV2} />
        <Button {...submitOptions} type='submit' loading={sending}>
          {emailPassword || !emailCode ? t('ACCESS_CONTINUE', 'Continue') : t('ACCESS_SEND_CODE', 'Send me a code')}
        </Button>
        {hasPhone && (
          <CenterAction>
            <Button type='button' appearance='link' onClick={() => go(AUTH_STEP_PHONE)}>{t('ACCESS_USE_PHONE', 'Use my phone')}</Button>
          </CenterAction>
        )}
      </Form>
    </Column>
  )
}

// ---- step 2: the password, with the email as a chip that can change ----
const PasswordStep = ({ t, go, draft, forgotLink, notice, formError, formState, submitOptions, enableReCaptcha, handleReCaptcha, recaptchaV2, onSubmit, onEmailCode, emailCode, sending, sendFailed, signupLink }) => {
  const field = useFocusOnStep('password')
  const touched = useTouched()
  const [password, setPassword] = useState('')
  const problem = passwordProblem(password)
  const error = touched.show('password') && problem ? passwordMessage(t, problem) : ''
  const loading = !!formState?.loading
  const submit = (event) => {
    event.preventDefault()
    if (loading) return
    if (problem) { touched.focusFirst(event.currentTarget); return }
    onSubmit(password)
  }
  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_PASSWORD_TITLE', 'Enter your password')}</Heading>
      <Form noValidate onSubmit={submit} data-access-form='password'>
        <Chip>
          <Icon name='envelope' />
          <span className='value'>{draft.email}</span>
          <Button type='button' appearance='link' size='sm' onClick={() => go('', { correo: draft.email })}>{t('ACCESS_CHANGE', 'Change')}</Button>
        </Chip>
        <HiddenUser aria-hidden='true'><Input type='email' name='email' autoComplete='username' value={draft.email} readOnly tabIndex={-1} /></HiddenUser>
        <PasswordField
          ref={field}
          label={t('PASSWORD', 'Password')}
          aside={forgotLink}
          value={password}
          autoComplete='current-password'
          enterKeyHint='go'
          onChange={(event) => setPassword(event.target.value)}
          onBlur={() => touched.touch('password')}
          error={error}
          required
        />
        <SendFailedNotice t={t} show={sendFailed} retry={onEmailCode} />
        {!sendFailed && notice(formError, { retry: () => onSubmit(password), kind: 'password' })}
        <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} forceV2={recaptchaV2} />
        <Button {...submitOptions} type='submit' loading={loading}>{t('ACCESS_SIGN_IN', 'Sign in')}</Button>
        {emailCode && (
          <CenterAction>
            <Button type='button' appearance='link' onClick={onEmailCode} disabled={sending}>{t('ACCESS_EMAIL_CODE', 'Sign in with a code by email')}</Button>
          </CenterAction>
        )}
        {signupLink && (
          <FirstTime>
            <p className='question'>{t('ACCESS_FIRST_TIME', 'First time with this email?')}</p>
            <Button type='button' appearance='link' align='start' onClick={() => go(AUTH_STEP_SIGNUP, { correo: draft.email })}>
              {t('ACCESS_CREATE_WITH', 'Create an account with _email_').replace('_email_', draft.email)}
            </Button>
          </FirstTime>
        )}
      </Form>
    </Column>
  )
}

// ---- the phone as the first field: a code by SMS (or WhatsApp), or its password ----
const PhoneStep = ({
  t, go, draft, setDraft, configs, formState, withPassword, phoneKind, phonePassword, whatsapp, hasEmail, social, anySocial, submitOptions, secondaryOptions,
  enableReCaptcha, handleReCaptcha, recaptchaV2, sending, sendFailed, sendError, onPassword, onSend, passwordResult, notice, forgotLink
}) => {
  const field = useFocusOnStep(withPassword ? 'phone-password' : 'phone')
  const touched = useTouched()
  const [number, setNumber] = useState(draft.phone || '')
  const [password, setPassword] = useState('')
  const phoneOk = phoneIsValid(number, configs)
  const phoneError = touched.show('phone') && !phoneOk ? phoneMessage(t, number) : ''
  const passError = touched.show('password') && withPassword ? (passwordProblem(password) ? passwordMessage(t, passwordProblem(password)) : '') : ''
  const send = (channel) => {
    const phone = splitPhone(number)
    setDraft((current) => ({ ...current, phone: number }))
    onSend(phone, number, channel)
  }
  const submit = (event) => {
    event.preventDefault()
    if (sending) return
    if (!phoneOk || !splitPhone(number) || (withPassword && passwordProblem(password))) { touched.touch('phone'); touched.touch('password'); touched.focusFirst(event.currentTarget); return }
    if (withPassword) { setDraft((current) => ({ ...current, phone: number })); onPassword(number, password) } else send(SEND_BY_SMS)
  }
  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_TITLE', 'Sign in or create your account')}</Heading>
      {social}
      {anySocial && <Separator>{t('ACCESS_OR_PHONE', 'or with your phone')}</Separator>}
      <Form noValidate onSubmit={submit} data-access-form={withPassword ? 'phone-password' : 'phone'}>
        <PhoneField
          label={t('PHONE', 'Phone')}
          focusKey={withPassword ? null : 'phone'}
          value={number}
          onChange={(value) => setNumber(value || '')}
          onBlur={() => touched.touch('phone')}
          error={phoneError}
          enterKeyHint='go'
        />
        {withPassword && (
          <PasswordField
            ref={field}
            label={t('PASSWORD', 'Password')}
            aside={forgotLink}
            value={password}
            autoComplete='current-password'
            onChange={(event) => setPassword(event.target.value)}
            onBlur={() => touched.touch('password')}
            error={passError}
            required
          />
        )}
        <SendFailedNotice t={t} show={sendFailed || !!sendError} retry={() => send(SEND_BY_SMS)} />
        {!sendFailed && !sendError && withPassword && notice(passwordResult, { retry: () => onPassword(number, password), kind: 'password' })}
        <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} forceV2={recaptchaV2} />
        {withPassword
          ? <Button {...submitOptions} type='submit' loading={!!formState?.loading}>{t('ACCESS_SIGN_IN', 'Sign in')}</Button>
          : whatsapp
            ? (
              <SplitActions>
                <Button {...submitOptions} cta={false} type='submit' loading={sending}>{t('SEND_BY_SMS', 'Send by SMS')}</Button>
                <Button {...secondaryOptions} type='button' disabled={sending} onClick={() => { if (phoneIsValid(number, configs)) send(SEND_BY_WHATSAPP); else { touched.touch('phone'); touched.focusFirst(null) } }}>{t('SEND_BY_WHATSAPP', 'Send by WhatsApp')}</Button>
              </SplitActions>
              )
            : <Button {...submitOptions} type='submit' loading={sending}>{t('ACCESS_SEND_CODE', 'Send me a code')}</Button>}
        <CenterAction>
          {phonePassword && phoneKind && (
            <Button type='button' appearance='link' onClick={() => go(withPassword ? AUTH_STEP_PHONE : AUTH_STEP_PHONE_PASSWORD)}>
              {withPassword ? t('ACCESS_GET_CODE', 'Get a code instead') : t('ACCESS_WITH_PASSWORD', 'Sign in with a password')}
            </Button>
          )}
          {hasEmail && <Button type='button' appearance='link' onClick={() => go('', { correo: draft.email })}>{t('ACCESS_USE_EMAIL', 'Use my email')}</Button>}
        </CenterAction>
      </Form>
    </Column>
  )
}

// ---- the code that was sent: boxes, a wait before sending again, and what to do when it is wrong ----
const CodeStep = ({ t, target, length, left, resent, sending, sendFailed, whatsapp, result, loading, onSubmit, onResend, onChange, notice, submitOptions, enableReCaptcha, handleReCaptcha, recaptchaV2 }) => {
  const [code, setCode] = useState('')
  const sentCode = useRef('')
  const destination = target.via === 'email' ? target.email : target.number
  const how = target.via === 'email'
    ? t('ACCESS_CODE_SENT_EMAIL', 'We sent a _n_-digit code to _to_.')
    : target.channel === SEND_BY_WHATSAPP ? t('ACCESS_CODE_SENT_WHATSAPP', 'We sent a _n_-digit code by WhatsApp to _to_.') : t('ACCESS_CODE_SENT_SMS', 'We sent a _n_-digit code by SMS to _to_.')
  const submit = (value) => {
    if (loading || value.length !== length || sentCode.current === value) return
    sentCode.current = value
    onSubmit(value)
  }
  // a wrong code clears the boxes so it can be typed again
  useEffect(() => {
    if (result) { sentCode.current = ''; setCode('') }
  }, [result])
  return (
    <Column>
      <Heading tabIndex={-1}>{t('ACCESS_CODE_TITLE', 'Enter the code')}</Heading>
      <Lede><Emphasis text={how.replace('_n_', length)} token='_to_' value={destination} /></Lede>
      <StartAction>
        <Button type='button' appearance='link' size='sm' onClick={onChange}>
          {target.via === 'email' ? t('ACCESS_CHANGE_EMAIL', 'Change email') : t('ACCESS_CHANGE_PHONE', 'Change number')}
        </Button>
      </StartAction>
      <Form noValidate onSubmit={(event) => { event.preventDefault(); submit(code) }} data-access-form='code'>
        <CodeField
          length={length}
          value={code}
          label={t('ACCESS_CODE_LABEL', 'Code of _n_ digits').replace('_n_', length)}
          onChange={(value) => { setCode(value); submit(value) }}
        />
        <Resend>
          {left > 0
            ? <span><Emphasis text={t('ACCESS_RESEND_IN', 'Send it again in _time_')} token='_time_' value={mmss(left)} /></span>
            : <Button type='button' appearance='link' disabled={sending} onClick={() => onResend()}>{t('ACCESS_RESEND', 'Send the code again')}</Button>}
        </Resend>
        {resent && !sendFailed && <Status role='status'><Icon name='check' />{t('ACCESS_RESENT', 'We sent you another code.')}</Status>}
        <SendFailedNotice t={t} show={sendFailed} retry={() => onResend()} />
        {!sendFailed && result && notice(
          { error: true, result: [hasCode(result, 'ERROR_AUTH_LIMIT_REACHED') ? 'ERROR_AUTH_LIMIT_REACHED' : 'ERROR_VERIFICATION_CODE_INVALID'] },
          { retry: () => onResend(), kind: 'code' }
        )}
        <Captcha enabled={!!enableReCaptcha} onChange={handleReCaptcha} forceV2={recaptchaV2} />
        <Button {...submitOptions} type='submit' loading={loading}>{t('ACCESS_SIGN_IN', 'Sign in')}</Button>
        {whatsapp && (
          <CenterAction>
            <Button type='button' appearance='link' disabled={sending} onClick={() => onResend(SEND_BY_WHATSAPP)}>{t('SEND_BY_WHATSAPP', 'Send by WhatsApp')}</Button>
          </CenterAction>
        )}
      </Form>
    </Column>
  )
}

/** The login steps: the controller of the login with the page's own UI. `step`, `draft`, `go` come from the page. */
// isGuest as the checkout's window: the controller sends guest_token only when the session has a guest_id, so a guest's
// cart passes to the account they sign in to.
export const LoginFlow = (props) => (
  <LoginFormController {...props} isGuest isRecaptchaEnable UIComponent={LoginUI} />
)
