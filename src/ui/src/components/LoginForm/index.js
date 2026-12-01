import React, { useState, useEffect, useRef, useCallback, useId } from 'react'
import { useForm } from 'react-hook-form'
import { useTheme } from 'styled-components'
import parsePhoneNumber from 'libphonenumber-js'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import {
  LoginContainer,
  FormSide,
  FormInput,
  RedirectLink,
  SocialButtons,
  LoginWith,
  SkeletonSocialWrapper,
  ReCaptchaWrapper,
  Title,
  HeroSide,
  ResendCode
} from './styles'
import { AuthField, AuthLink, AuthLinks, AuthNotice, AuthSeparator, noticeText } from './authKit'
import { useAuthDraft } from './authDraft'

import { LoginForm as LoginFormController } from '~components/components/LoginForm'
import { applyFormApiErrors, getFormApiFeedback } from '~/utils/formApiFeedback'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { getSiteName } from '~/utils/siteBranding'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSession } from '~components/contexts/SessionContext'
import { ReCaptcha } from '~components/components/ReCaptcha'
import { useApi } from '~components/contexts/ApiContext'
import { useOptimizationLoad } from '~components/contexts/OptimizationLoadContext'

import { SpinnerLoader } from '~ui/src/components/SpinnerLoader'
import { InputPhoneNumber } from '~ui/src/components/InputPhoneNumber'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Checkbox'
import { Button } from '~ui/src/design-system/components/Button'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { Input } from '~ui/src/design-system/components/Input'
import { Icon } from '~ui/src/design-system/components/Icon'
import { FacebookLoginButton } from '~ui/src/components/FacebookLogin'
import { GoogleLoginButton } from '~ui/src/components/GoogleLogin'
import { AppleLogin } from '~ui/src/components/AppleLogin'
import { RESEND_WAIT_SECONDS } from '~ui/src/components/AuthPage/authAccess'
import { useCountdownTimer } from '~ui/hooks/useCountdownTimer'
import { useRecaptcha } from '~ui/hooks/useRecaptcha'
import { formatSeconds } from '~ui/utils'

import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'
import { ModalHeading } from '~ui/src/components/Overlay/ModalHeading'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM, authSignupLinkVisible, authSocialVisible, authTabsProps } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { validFacebookAppId } from '~/utils/integrationIds'
import { isSocialLoginEnabled } from '~/utils/socialLogin'

// How long a code is good for (the timer under the code boxes counts down from it)
const CODE_VALID_SECONDS = 600
const EMPTY_NOTICE = { message: '', retry: false }

const LoginFormUI = (props) => {
  const {
    useLoginByEmail,
    useLoginByCellphone,
    handleChangeInput,
    handleReCaptcha,
    handleChangeTab,
    handleButtonLoginClick,
    handleSendVerifyCode,
    handleCheckPhoneCode,
    elementLinkToSignup,
    elementLinkToForgotPassword,
    formState,
    verifyPhoneState,
    checkPhoneCodeState,
    loginTab,
    isPopup,
    credentials,
    enableReCaptcha,
    useRootPoint,
    isCustomerMode,
    otpType,
    setOtpType,
    generateOtpCode,
    otpState,
    setOtpState,
    useLoginOtpEmail,
    useLoginOtpCellphone,
    useLoginOtpWhatsapp,
    onAuthLoadingChange
  } = props
  const numOtpInputs = loginTab === 'otp' ? 6 : 4
  const [ordering, { setOrdering }] = useApi()
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ site }] = useSite()
  // the label of each field points at it, and its error is described by it
  const fieldsId = useId()
  const [{ configs }] = useConfig()
  const [optimizationLoad] = useOptimizationLoad()
  // a field says what is wrong when the person leaves it
  const formMethods = useForm({ mode: 'onBlur' })
  const [recaptchaConfig] = useRecaptcha(enableReCaptcha)
  // what the server (or the network) answered: told inside the window, over the button
  const [notice, setNotice] = useState(EMPTY_NOTICE)
  const [reCaptchaVersion, setRecaptchaVersion] = useState({ version: '', siteKey: '' })
  const [, { login }] = useSession()
  const [passwordSee, setPasswordSee] = useState(false)
  const [loginWithOtpState, setLoginWithOtpState] = useState(false)
  const [willVerifyOtpState, setWillVerifyOtpState] = useState(false)
  const showEmailField = !willVerifyOtpState && (
    (useLoginByEmail && loginTab === 'email') || (loginTab === 'otp' && otpType === 'email')
  )
  const showPhoneField = !willVerifyOtpState && (
    (useLoginByCellphone && loginTab === 'cellphone') || (loginTab === 'otp' && otpType === 'cellphone')
  )
  const [validPhoneFieldState, setValidPhoneField] = useState(false)
  const [projectName, setProjectName] = useState(null)
  const [submitted, setSubmitted] = useState(false)
  const [socialLoadingState, setSocialLoadingState] = useState({
    facebook: false,
    google: false,
    apple: false
  })

  const isSocialLoading = Object.values(socialLoadingState).some(Boolean)

  const handleFacebookLoadingChange = useCallback((loading) => {
    setSocialLoadingState(prev => ({ ...prev, facebook: loading }))
  }, [])

  const handleGoogleLoadingChange = useCallback((loading) => {
    setSocialLoadingState(prev => ({ ...prev, google: loading }))
  }, [])

  const handleAppleLoadingChange = useCallback((loading) => {
    setSocialLoadingState(prev => ({ ...prev, apple: loading }))
  }, [])

  const [otpLeftTime, , resetOtpLeftTime] = useCountdownTimer(
    CODE_VALID_SECONDS, !checkPhoneCodeState?.loading && willVerifyOtpState)
  // a code can be asked for again once RESEND_WAIT_SECONDS passed since the last one
  const resendWait = Math.max(0, RESEND_WAIT_SECONDS - (CODE_VALID_SECONDS - otpLeftTime))
  const otpChannelRef = useRef(2)
  const isOtpCellphone = loginTab === 'otp' && otpType === 'cellphone'
  const initParams = {
    client_id: configs?.google_login_client_id?.value,
    cookiepolicy: 'single_host_origin',
    scope: 'profile'
  }

  // the same source as the sign up: the configs, the optimized load only as an early value (src/utils/socialLogin.js)
  const earlyConfigs = optimizationLoad?.result?.configs
  const googleLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'google_login_enabled')
  const facebookLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'facebook_login_enabled')
  const appleLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'apple_login_enabled')
  const facebookAppId = validFacebookAppId(configs?.facebook_id?.value)

  // the email or phone the person typed in the form they came from (sign up, password recovery)
  const { saved, save } = useAuthDraft()

  // The ways in, as the person sees them: Email or Phone (a segmented control when the site offers both) and, inside
  // each, the password or a code (a link). The controller keeps its own tabs (email, cellphone, otp).
  const twilioSms = !!(useLoginByCellphone && configs && Object.keys(configs).length > 0 &&
    (configs?.twilio_service_enabled?.value === 'true' || configs?.twilio_service_enabled?.value === '1'))
  const hasEmailMethod = !!(useLoginByEmail || useLoginOtpEmail)
  const hasPhoneMethod = !!(useLoginByCellphone || useLoginOtpCellphone)
  const method = (loginTab === 'cellphone' || isOtpCellphone) ? 'phone' : 'email'
  const codeMode = loginTab === 'otp' || loginWithOtpState

  const showError = (content, { retry = true } = {}) => {
    const message = noticeText(content)
    setNotice(message ? { message, retry } : EMPTY_NOTICE)
  }

  const onSubmit = async () => {
    setNotice(EMPTY_NOTICE)
    if (loginWithOtpState || loginTab === 'otp') {
      if (!validPhoneFieldState && (loginTab !== 'otp' || (otpType === 'cellphone' && loginTab === 'otp'))) {
        formMethods.setError('cellphone', { type: 'server', message: t('INVALID_PHONE_NUMBER', 'Invalid phone number') })
        return
      }
      if (loginTab === 'otp') {
        if (otpType === 'cellphone') {
          const { cellphone, countryPhoneCode } = parseNumber(credentials?.cellphone)
          generateOtpCode({ cellphone, countryPhoneCode }, otpChannelRef.current)
        } else {
          generateOtpCode(null, otpChannelRef.current)
        }
      }
      setWillVerifyOtpState(true)
    } else {
      if (projectName) {
        setOrdering({ ...ordering, project: projectName })
        localStorage.setItem('project_name', projectName)
        setSubmitted(true)
        return
      }
      handleButtonLoginClick()
    }
  }

  const handleSuccessFacebook = (user) => {
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const handleSuccessApple = (user) => {
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const handleSuccessGoogle = (user) => {
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const togglePasswordView = () => {
    setPasswordSee(!passwordSee)
  }

  const parseNumber = (unparsedNumber) => {
    if (!unparsedNumber) return {}

    const parsedNumber = parsePhoneNumber(unparsedNumber)
    const cellphone = parsedNumber?.nationalNumber
    const countryPhoneCode = +(parsedNumber?.countryCallingCode)

    return {
      cellphone,
      countryPhoneCode
    }
  }

  const handleChangeInputEmail = (e) => {
    if (formMethods.errors?.email?.type === 'server') formMethods.clearErrors('email')
    const value = e.target.value.toLowerCase().replace(/[&,()%";:ç?<>{}\\[\]\s]/g, '')
    save('email', value)
    handleChangeInput({ target: { name: 'email', value } })
    formMethods.setValue('email', value)
  }

  const handleChangePhoneNumber = (number, isValid) => {
    if (formMethods.errors?.cellphone?.type === 'server') formMethods.clearErrors('cellphone')
    save('phone', number)
    setValidPhoneField(isValid)
    handleChangeInput({ target: { name: 'cellphone', value: number } })
    formMethods.setValue('cellphone', number, '')
  }

  const handleChangeProject = (e) => {
    if (formMethods.errors?.project?.type === 'server') formMethods.clearErrors('project')
    setSubmitted(false)
    setProjectName(e.target.value)
  }

  const handleSendOtp = () => {
    if (willVerifyOtpState) {
      const { cellphone, countryPhoneCode } = parseNumber(credentials?.cellphone)

      resetOtpLeftTime()
      if (loginTab !== 'otp') {
        handleSendVerifyCode({
          cellphone,
          country_phone_code: countryPhoneCode
        })
      } else {
        onSubmit()
      }
    }
  }

  const handleChangeOtpType = (type) => {
    if (isSocialLoading) return
    setLoginWithOtpState(false)
    handleChangeTab('otp')
    setOtpType(type)
  }

  const handleChangeMethod = (value) => {
    if (isSocialLoading) return
    setNotice(EMPTY_NOTICE)
    setLoginWithOtpState(false)
    if (value === 'phone') {
      if (useLoginByCellphone) handleChangeTab('cellphone')
      else handleChangeOtpType('cellphone')
    } else if (useLoginByEmail) handleChangeTab('email')
    else handleChangeOtpType('email')
  }

  const useCodeInstead = () => {
    setNotice(EMPTY_NOTICE)
    if (method === 'phone' && !useLoginOtpCellphone) setLoginWithOtpState(true)
    else handleChangeOtpType(method === 'phone' ? 'cellphone' : 'email')
  }
  const usePasswordInstead = () => {
    setNotice(EMPTY_NOTICE)
    setLoginWithOtpState(false)
    handleChangeTab(method === 'phone' ? 'cellphone' : 'email')
  }
  // a code instead of the password: where the method has one (otp) or, for the phone, the SMS of the site
  const canUseCode = !codeMode && (method === 'phone' ? (useLoginOtpCellphone || twilioSms) : useLoginOtpEmail)
  const canUsePassword = codeMode && (method === 'phone' ? useLoginByCellphone : useLoginByEmail)

  useEffect(() => {
    if (showEmailField && saved.email) handleChangeInputEmail({ target: { value: saved.email } })
    else if (showPhoneField && saved.phone) handleChangePhoneNumber(saved.phone, !!parsePhoneNumber(saved.phone)?.isValid())
  }, [])

  useEffect(() => {
    onAuthLoadingChange?.(isSocialLoading)
    return () => onAuthLoadingChange?.(false)
  }, [isSocialLoading, onAuthLoadingChange])

  const preventWhiteSpaceOnKeyDown = (e) => {
    if (e.key === ' ') {
      e.preventDefault()
    }
  }

  useEffect(() => {
    if (!formState.loading && formState.result?.error) {
      if (formState.result?.result?.[0] === 'ERROR_AUTH_VERIFICATION_CODE' || formState.result?.error_codes?.includes('ERROR_AUTH_VERIFICATION_CODE')) {
        if (configs?.security_recaptcha_site_key?.value) {
          setRecaptchaVersion({ version: 'v2', siteKey: configs?.security_recaptcha_site_key?.value })
        }
        showError(t('TRY_AGAIN', 'Please try again'))
        setSubmitted(false)
        return
      }
      const fields = [
        ...(showEmailField ? ['email'] : []),
        ...(showPhoneField ? ['cellphone'] : []),
        ...(!loginWithOtpState && loginTab !== 'otp' ? ['password'] : []),
        ...(useRootPoint ? ['project'] : [])
      ]
      const message = applyFormApiErrors(t, formState.result, fields, formMethods.setError)
      const wrongCredentials = formState.result?.error_codes?.includes('ERROR_AUTH_CREDENTIALS') || formState.result?.result?.[0] === 'ERROR_AUTH_CREDENTIALS'
      showError(message, { retry: !wrongCredentials })
      // a code that did not work is typed again
      if (willVerifyOtpState && loginTab === 'otp') setOtpState('')
      setSubmitted(false)
    }
  }, [formState])

  useEffect(() => {
    formMethods.register('cellphone', {
      required: loginTab === 'cellphone'
        ? t('VALIDATION_ERROR_MOBILE_PHONE_REQUIRED', 'The field Mobile phone is required').replace('_attribute_', t('CELLPHONE', 'Cellphone'))
        : null
    })
    if (useRootPoint) {
      formMethods.register('project', {
        required: t('VALIDATION_ERROR_PROJECT_REQUIRED', 'The field project is required').replace('_attribute_', t('PROJECT', 'Project'))
      })
    }
  }, [formMethods])

  useEffect(() => {
    if (loginTab !== 'otp') {
      handleSendOtp()
    }
  }, [willVerifyOtpState])

  useEffect(() => {
    if (otpState?.length === numOtpInputs) {
      if (loginTab === 'otp') {
        handleButtonLoginClick()
      } else {
        const { cellphone, countryPhoneCode } = parseNumber(credentials?.cellphone)
        handleCheckPhoneCode({
          cellphone,
          country_phone_code: countryPhoneCode,
          code: otpState
        })
      }
    }
  }, [otpState])

  useEffect(() => {
    if (checkPhoneCodeState?.result?.error) {
      showError(getFormApiFeedback(t, checkPhoneCodeState.result).message, { retry: false })
      setOtpState('')
    } else if (checkPhoneCodeState?.result?.result) {
      setNotice(EMPTY_NOTICE)
      resetOtpLeftTime()
    }
  }, [checkPhoneCodeState])

  useEffect(() => {
    if (otpLeftTime === 0) {
      showError(t('TIME_IS_UP_PLEASE_RESEND_CODE', 'Time is up. Please resend code again'), { retry: false })
    }
  }, [otpLeftTime])

  useEffect(() => {
    if (verifyPhoneState?.result?.error) {
      showError(getFormApiFeedback(t, verifyPhoneState.result).message)
      setOtpState('')
    } else resetOtpLeftTime()
  }, [verifyPhoneState])

  useEffect(() => {
    formMethods.reset()
  }, [loginTab])

  useEffect(() => {
    if (ordering.project === null || !submitted || !useRootPoint) return
    handleButtonLoginClick()
  }, [ordering, submitted])

  useEffect(() => {
    if (recaptchaConfig?.siteKey) {
      setRecaptchaVersion({ version: recaptchaConfig?.version, siteKey: recaptchaConfig?.siteKey })
    }
  }, [recaptchaConfig])

  // The social logins (the theme may hide them: visibility auth.social)
  const showSocial = authSocialVisible(theme)
  const showSocialBlock = !props.isDisableButtons && !loginWithOtpState && !willVerifyOtpState && showSocial
  const emailError = formMethods.errors?.email
  const passwordError = formMethods.errors?.password
  const phoneError = formMethods.errors?.cellphone
  const projectError = formMethods.errors?.project
  const emailMessage = !emailError
    ? null
    : emailError.type === 'required'
      ? t('AUTH_ERROR_EMAIL_REQUIRED', 'Enter your email')
      : emailError.type === 'pattern'
        ? t('AUTH_ERROR_EMAIL_INVALID', 'Check your email: it should look like name@example.com')
        : emailError.message
  const passwordMessage = !passwordError
    ? null
    : passwordError.type === 'required' ? t('AUTH_ERROR_PASSWORD_REQUIRED', 'Enter your password') : passwordError.message
  const phoneMessage = !phoneError
    ? null
    : phoneError.type === 'server' ? phoneError.message : (!credentials?.cellphone ? t('AUTH_ERROR_PHONE_REQUIRED', 'Enter your phone number') : null)
  const submitting = !!formState.loading
  const sending = !!(verifyPhoneState?.loading || checkPhoneCodeState?.loading)
  const codeTarget = isOtpCellphone || (loginTab !== 'otp' && loginWithOtpState) ? credentials?.cellphone : credentials?.email

  return (
    <LoginContainer
      data-doc-section='authentication-login'
      data-doc-state={loginTab}
      data-doc-flow={loginWithOtpState ? 'sms-pre-send' : 'password'}
      data-auth-method={method}
      isPopup={isPopup}
    >
      {/* call center: the form keeps its column (55%) beside an empty one */}
      {isCustomerMode && <HeroSide />}
      <FormSide isPopup={isPopup} isCustomerMode={isCustomerMode}>
        {/* the controls of the form take components.auth_form */}
        <ComponentScope group={AUTH_FORM}>
        {!isCustomerMode && <ModalHeading as={Title}>{t('SIGN_IN', 'Sign in')}</ModalHeading>}

        {/* two ways in (Email, Phone) are a choice of the person: one segmented control, never a row of tabs */}
        {hasEmailMethod && hasPhoneMethod && !willVerifyOtpState && (
          <LoginWith isPopup={isPopup}>
            <RadioGroup
              {...authTabsProps(theme)}
              segmented
              aria-label={t('AUTH_SIGN_IN_METHOD', 'How do you want to sign in?')}
              value={method}
              readOnly={isSocialLoading}
              onValueChange={handleChangeMethod}
            >
              <Radio appearance='segment' value='email' data-doc-control='authentication-email-tab' label={t('EMAIL', 'Email')} />
              <Radio appearance='segment' value='phone' data-doc-control='authentication-phone-tab' label={t('PHONE', 'Phone')} />
            </RadioGroup>
          </LoginWith>
        )}

        <FormInput
          noValidate
          isPopup={isPopup}
          autoComplete='on'
        >
          {useRootPoint && (
            <AuthField id={`${fieldsId}-project`} label={t('PROJECT', 'Project')} error={projectError?.message}>
              <Input
                id={`${fieldsId}-project`}
                type='text'
                name='project'
                ref={formMethods.register({
                  required: t(
                    'VALIDATION_ERROR_REQUIRED',
                    'Project is required'
                  ).replace('_attribute_', t('PROJECT', 'Project'))
                })}
                onChange={(e) => handleChangeProject(e)}
                autoComplete='off'
                autoCapitalize='off'
                invalid={!!projectError}
                aria-describedby={projectError?.message ? `${fieldsId}-project-error` : undefined}
                prefix={<Icon name='boxArrowInRight' />}
              />
            </AuthField>
          )}
          {showEmailField && (
            <AuthField id={`${fieldsId}-email`} label={t('EMAIL', 'Email')} error={emailMessage}>
              <Input
                id={`${fieldsId}-email`}
                type='email'
                name='email'
                placeholder={t('AUTH_EMAIL_EXAMPLE', 'name@example.com')}
                ref={formMethods.register({
                  required: t('VALIDATION_ERROR_EMAIL_REQUIRED', 'The field Email is required').replace('_attribute_', t('EMAIL', 'Email')),
                  pattern: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i
                })}
                onKeyDown={preventWhiteSpaceOnKeyDown}
                onChange={handleChangeInputEmail}
                // the account's name: the browser and the password manager fill and save it
                autoComplete='username'
                inputMode='email'
                autoCapitalize='off'
                invalid={!!emailError}
                aria-describedby={emailError ? `${fieldsId}-email-error` : undefined}
              />
            </AuthField>
          )}
          {showPhoneField && (
            <InputPhoneNumber
              label={t('PHONE', 'Phone')}
              forceLabel
              autoComplete='tel-national'
              showPhoneIcon
              value={credentials?.cellphone}
              setValue={handleChangePhoneNumber}
              handleIsValid={() => { }}
              isError={!!phoneMessage}
              errorText={phoneMessage}
            />
          )}

          {willVerifyOtpState && !sending && (
            <>
              <p data-auth-code-lead=''>
                {t('AUTH_CODE_SENT_TO', 'Enter the code we sent to _to_').replace('_to_', codeTarget || '')}
              </p>
              <InputCode
                length={numOtpInputs}
                value={otpState}
                onChange={setOtpState}
                invalid={!!notice.message}
                aria-describedby={notice.message ? `${fieldsId}-notice` : undefined}
                autoFocus
              />
              <ResendCode disabled={resendWait > 0 || verifyPhoneState?.loading} onClick={handleSendOtp}>
                {resendWait > 0
                  ? t('AUTH_SEND_AGAIN_IN', 'Send again in _time_').replace('_time_', formatSeconds(resendWait))
                  : t('LANG_SEND_AGAIN', 'Send again')}
              </ResendCode>
            </>
          )}

          {sending && (
            <SpinnerLoader size='md' />
          )}

          {!loginWithOtpState && loginTab !== 'otp' && (
            <AuthField id={`${fieldsId}-password`} label={t('PASSWORD', 'Password')} error={passwordMessage}>
              <Input
                id={`${fieldsId}-password`}
                type={!passwordSee ? 'password' : 'text'}
                name='password'
                ref={formMethods.register({
                  required: t('VALIDATION_ERROR_PASSWORD_REQUIRED', 'The field Password is required').replace('_attribute_', t('PASSWORD', 'Password'))
                })}
                onChange={(e) => handleChangeInput(e)}
                autoComplete='current-password'
                invalid={!!passwordError}
                aria-describedby={passwordError ? `${fieldsId}-password-error` : undefined}
                suffix={(
                  <Button
                    shape='icon'
                    size='xs'
                    appearance='ghost'
                    color='neutral'
                    type='button'
                    onClick={togglePasswordView}
                    aria-label={passwordSee ? t('HIDE_PASSWORD', 'Hide password') : t('SHOW_PASSWORD', 'Show password')}
                    aria-pressed={!!passwordSee}
                  >
                    <Icon name={!passwordSee ? 'eyeFilled' : 'eyeSlashFilled'} />
                  </Button>
                )}
              />
            </AuthField>
          )}
          {/* unless the theme hides it (visibility auth.forgot_password_link) */}
          {!loginWithOtpState && loginTab !== 'otp' && elementLinkToForgotPassword && themeVisible(theme, 'auth.forgot_password_link') && (
            <RedirectLink
              isPopup={isPopup}
              style={{
                pointerEvents: isSocialLoading ? 'none' : 'auto',
                opacity: isSocialLoading ? 0.5 : 1
              }}
            >
              <span>{t('FORGOT_YOUR_PASSWORD', 'Forgot your password?')}</span>
              {elementLinkToForgotPassword}
            </RedirectLink>
          )}
          {props.isRecaptchaEnable && enableReCaptcha && (
            <ReCaptchaWrapper>
              <ReCaptcha handleReCaptcha={handleReCaptcha} reCaptchaVersion={reCaptchaVersion} />
            </ReCaptchaWrapper>
          )}

          {/* the other way of the same method: a link, not a tab */}
          {!willVerifyOtpState && (canUseCode || canUsePassword) && (
            <AuthLinks>
              {canUseCode && <AuthLink data-doc-control='authentication-use-code' disabled={isSocialLoading} onClick={useCodeInstead}>{t('AUTH_USE_CODE_INSTEAD', 'Use a code instead')}</AuthLink>}
              {canUsePassword && <AuthLink data-doc-control='authentication-use-password' disabled={isSocialLoading} onClick={usePasswordInstead}>{t('AUTH_SIGN_IN_WITH_PASSWORD', 'Sign in with password')}</AuthLink>}
            </AuthLinks>
          )}

          <AuthNotice
            id={`${fieldsId}-notice`}
            message={notice.message}
            onRetry={notice.retry && !willVerifyOtpState ? formMethods.handleSubmit(onSubmit) : undefined}
          />

          {(!willVerifyOtpState && isOtpCellphone && useLoginOtpWhatsapp)
            ? (
            <div style={{ display: 'flex', gap: themeSpace(theme, 'md'), width: '100%' }}>
              {/* each button fills half the row (the legacy button had flex: 1; nothing goes on the piece) */}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Button
                  data-doc-control='authentication-otp-sms-submit'
                  {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })}
                  shape='text'
                  type='button'
                  cta
                  loading={submitting}
                  disabled={isSocialLoading}
                  onClick={() => { otpChannelRef.current = 2; formMethods.handleSubmit(onSubmit)() }}
                >
                  {t('SEND_BY_SMS', 'Send by SMS')}
                </Button>
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Button
                  data-doc-control='authentication-otp-whatsapp-submit'
                  {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })}
                  shape='text'
                  type='button'
                  cta
                  loading={submitting}
                  disabled={isSocialLoading}
                  onClick={() => { otpChannelRef.current = 4; formMethods.handleSubmit(onSubmit)() }}
                >
                  {t('SEND_BY_WHATSAPP', 'Send by WhatsApp')}
                </Button>
              </div>
            </div>
              )
            : (!willVerifyOtpState &&
              <Button
                data-doc-control='authentication-submit'
                {...slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })}
                shape='text'
                type='submit'
                onClick={formMethods.handleSubmit(onSubmit)}
                loading={submitting}
                disabled={isSocialLoading}
              >
                {codeMode
                  ? t('GET_VERIFY_CODE', 'Get verify code')
                  : t('SIGN_IN', 'Sign in')}
              </Button>
              )}
          {willVerifyOtpState && (
            <Button
              type='button'
              {...slotButtonOptions(theme, AUTH_FORM, 'cancel', { color: 'secondary', size: 'lg' })}
              shape='text'
              disabled={formState.loading}
              onClick={() => {
                setLoginWithOtpState(false)
                setWillVerifyOtpState(false)
                setNotice(EMPTY_NOTICE)
              }}
            >
              {t('CANCEL', 'Cancel')}
            </Button>
          )}
        </FormInput>

        {/* Google, Apple and Facebook in one row BEFORE the sign up link */}
        {showSocialBlock && (
          <>
            <AuthSeparator>{t('AUTH_OR', 'or')}</AuthSeparator>
            {Object.keys(configs).length > 0
              ? (
                <SocialButtons isPopup={isPopup} data-auth-social=''>
                  {configs?.google_login_client_id?.value && configs?.google_login_auth_domain?.value && configs?.google_login_api_key?.value && googleLoginEnabled && (
                    <GoogleLoginButton
                      initParams={initParams}
                      handleSuccessGoogleLogin={handleSuccessGoogle}
                      onLoadingChange={handleGoogleLoadingChange}
                      disabled={isSocialLoading}
                    />
                  )}
                  {configs?.apple_login_client_id?.value && appleLoginEnabled &&
                    (
                      <AppleLogin
                        onSuccess={handleSuccessApple}
                        onFailure={() => showError(t('TRY_AGAIN', 'Please try again'), { retry: false })}
                        onLoadingChange={handleAppleLoadingChange}
                        disabled={isSocialLoading}
                      />
                    )}
                  {facebookLoginEnabled &&
                    facebookAppId &&
                    (
                      <FacebookLoginButton
                        appId={facebookAppId}
                        handleSuccessFacebookLogin={handleSuccessFacebook}
                        onLoadingChange={handleFacebookLoadingChange}
                        disabled={isSocialLoading}
                      />
                    )}
                </SocialButtons>
                )
              : (
                <SkeletonSocialWrapper>
                  <Skeleton height={themeControlHeight(theme, 'button', 'lg')} />
                </SkeletonSocialWrapper>
                )}
          </>
        )}

        {(elementLinkToSignup && !willVerifyOtpState && !loginWithOtpState && authSignupLinkVisible(theme)) && (
          <RedirectLink
            register
            isPopup={isPopup}
            className='new-account'
            style={{
              pointerEvents: isSocialLoading ? 'none' : 'auto',
              opacity: isSocialLoading ? 0.5 : 1
            }}
          >
            <span>{t('AUTH_NEW_TO_SITE', 'New to _site_?').replace('_site_', getSiteName({ theme, site }))}</span>
            {elementLinkToSignup}
          </RedirectLink>
        )}
        </ComponentScope>
      </FormSide>
    </LoginContainer>
  )
}

export const LoginForm = (props) => {
  const isKioskApp = props.useKioskApp
  const loginControllerProps = {
    ...props,
    isRecaptchaEnable: !isKioskApp,
    elementLinkToForgotPassword: isKioskApp ? null : props.elementLinkToForgotPassword,
    useLoginByCellphone: isKioskApp ? null : props.useLoginByCellphone,
    elementLinkToSignup: isKioskApp ? null : props.elementLinkToSignup,
    isDisableButtons: isKioskApp ? true : props.isDisableButtons,
    UIComponent: LoginFormUI
  }
  return <LoginFormController {...loginControllerProps} />
}
