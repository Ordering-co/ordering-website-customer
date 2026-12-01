import React, { useState, useEffect, useRef, useId } from 'react'
import { useTheme } from 'styled-components'
import { useForm } from 'react-hook-form'
import { useHistory } from 'react-router-dom'
import settings from '../../../../config'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import parsePhoneNumber from 'libphonenumber-js'
import { formatPhoneNumber } from 'react-phone-number-input'

import { ResendCode } from '../LoginForm/styles'
import { AuthError, AuthField, AuthHint, AuthLink, AuthLinks, AuthNotice, AuthSeparator, NameRow, noticeText } from '../LoginForm/authKit'
import { useAuthDraft } from '../LoginForm/authDraft'

import {
  SignUpContainer,
  FormSide,
  FormInput,
  SocialButtons,
  RedirectLink,
  SkeletonWrapper,
  SkeletonSocialWrapper,
  ReCaptchaWrapper,
  Title,
  TermsConditionWrapper,
  BussinessAndDriverSignUp,
  CheckboxArea,
  PromotionsWrapper,
  OtpStep
} from './styles'

import { SignupForm as SignUpController } from '~components/components/SignupForm'
import { applyFormApiErrors, getFormApiFeedback } from '~/utils/formApiFeedback'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSession } from '~components/contexts/SessionContext'
import { useToast, ToastType } from '~components/contexts/ToastContext'
import { ReCaptcha } from '~components/components/ReCaptcha'
import { useEvent } from '~components/contexts/EventContext'
import { useReferral } from '~components/contexts/ReferralContext'

import { useCountdownTimer } from '~ui/hooks/useCountdownTimer'
import { useRecaptcha } from '~ui/hooks/useRecaptcha'
import { SpinnerLoader } from '~ui/src/components/SpinnerLoader'
import { Checkbox } from '~ui/src/design-system/components/Checkbox'
import { Input } from '~ui/src/design-system/components/Input'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { Button } from '~ui/src/design-system/components/Button'
import { sortInputFields, formatSeconds } from '~ui/utils'
import { InputPhoneNumber } from '~ui/src/components/InputPhoneNumber'
import { SignupReferralField } from './SignupReferralField'
import { searchWithoutReferralCode } from './referralSignupUrl'
import { FacebookLoginButton } from '~ui/src/components/FacebookLogin'
import { GoogleLoginButton } from '~ui/src/components/GoogleLogin'
import { AppleLogin } from '~ui/src/components/AppleLogin'

import { RESEND_WAIT_SECONDS } from '~ui/src/components/AuthPage/authAccess'
import { Icon } from '~ui/src/design-system/components/Icon'
import { themeControlHeight, themeSpace } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'
import { singleStoreSlug } from '~/utils/siteSettings'
import { ModalHeading } from '~ui/src/components/Overlay/ModalHeading'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM, authLoginLinkVisible, authSocialVisible, signupPromotionsVisible } from '~/utils/authForm'
import { slotButtonOptions } from '~/utils/themeGroups'
import { validFacebookAppId } from '~/utils/integrationIds'
import { isSocialLoginEnabled } from '~/utils/socialLogin'
import { useOptimizationLoad } from '~components/contexts/OptimizationLoadContext'
import { isPartnerSignupAllowed } from '~/utils/partnerSignup'

const notValidationFields = ['coupon', 'driver_tip', 'mobile_phone', 'address', 'address_notes']
// The fields that make the name the store sees, in the order it reads them
const NAME_FIELDS = ['name', 'middle_name', 'lastname', 'second_lastname']
// The browser's name for each field of the checkout's list
const AUTOCOMPLETE = { name: 'given-name', middle_name: 'additional-name', lastname: 'family-name', email: 'username', birthdate: 'bday' }
// How long a code is good for (the timer under the code boxes counts down from it)
const CODE_VALID_SECONDS = 600
const EMPTY_NOTICE = { message: '', retry: false, taken: false }

// The newsletters and promotions of the three channels, all as the guest answered the opt-in (checked unless they said no)
const promotionsSettings = (accepted) => {
  const channel = { newsletter: accepted, promotions: accepted }
  return { email: { ...channel }, notification: { ...channel }, sms: { ...channel } }
}

const SignUpFormUI = (props) => {
  const {
    handleChangeInput,
    handleButtonSignupClick,
    handleReCaptcha,
    elementLinkToLogin,
    useChekoutFileds,
    validationFields,
    showField,
    isRequiredField,
    formState,
    handleSuccessSignup,
    isPopup,
    externalPhoneNumber,
    saveCustomerUser,
    fieldsNotValid,
    signupData,
    enableReCaptcha,
    closeModal,
    isCustomerMode,
    checkPhoneCodeState,
    generateOtpCode,
    numOtpInputs,
    setWillVerifyOtpState,
    willVerifyOtpState,
    setOtpState,
    otpState,
    setSignUpTab,
    signUpTab,
    useSignUpFullDetails,
    useSignUpOtpEmail,
    useSignUpOtpCellphone,
    useSignUpOtpWhatsapp,
    isGuest,
    // "Sign up for faster checkout" prefills name, lastname and
    // email from the guest's own session data; applied once on mount through
    // handleChangeInput so the existing signupData -> setValue sync fills them
    initialValues
  } = props
  const [, t] = useLanguage()
  const history = useHistory()
  const [, { consumeReferralCode }] = useReferral()
  const [, { showToast }] = useToast()
  const [{ configs }] = useConfig()
  const [optimizationLoad] = useOptimizationLoad()
  const theme = useTheme()
  const submitOptions = slotButtonOptions(theme, AUTH_FORM, 'submit', { color: 'primary', size: 'lg' })
  const cancelOptions = slotButtonOptions(theme, AUTH_FORM, 'cancel', { color: 'secondary', size: 'lg' })
  // the labels above the fields: the id each label points at
  const fieldsId = useId()
  const updatedBusinessSlug = singleStoreSlug(theme, settings)
  // a field says what is wrong when the person leaves it
  const formMethods = useForm({ mode: 'onBlur' })
  const [events] = useEvent()
  // what the server (or the network) answered: told inside the window, over the button
  const [notice, setNotice] = useState(EMPTY_NOTICE)
  const { saved, save } = useAuthDraft()
  const [recaptchaConfig] = useRecaptcha(enableReCaptcha)
  const [reCaptchaVersion, setRecaptchaVersion] = useState({ version: '', siteKey: '' })
  const [, { login }] = useSession()
  // the same source as the login: the configs, the optimized load only as an early value (src/utils/socialLogin.js)
  const earlyConfigs = optimizationLoad?.result?.configs
  const googleLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'google_login_enabled')
  const facebookLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'facebook_login_enabled')
  const appleLoginEnabled = isSocialLoginEnabled(configs, earlyConfigs, 'apple_login_enabled')
  const facebookAppId = validFacebookAppId(configs?.facebook_id?.value)

  const [otpLeftTime, , resetOtpLeftTime] = useCountdownTimer(600, !checkPhoneCodeState?.loading && willVerifyOtpState)
  const [userPhoneNumber, setUserPhoneNumber] = useState('')
  const [isValidPhoneNumber, setIsValidPhoneNumber] = useState(null)
  const [passwordSee, setPasswordSee] = useState(false)
  const [, setCurrentPhoneNumber] = useState(null)
  const otpChannelRef = useRef(2)
  // by default every guest receives offers, so the opt-in starts checked and only an explicit
  // «no» (the guest unchecks it) turns the promotions off. The state is the theme's own, not the controller's
  // `handleChangePromotions`: the controller only sets settings when it is checked and then replaces whatever
  // `values` carried, so an unchecked box sent nothing and the API defaulted every channel to true
  const [promotionsChecked, setPromotionsChecked] = useState(true)
  const promotionsVisible = signUpTab === 'default' && !isCustomerMode && signupPromotionsVisible(theme)

  const showInputPhoneNumber = (validationFields?.fields?.checkout?.cellphone?.enabled ?? false) || configs?.verification_phone_required?.value === '1'

  const initParams = {
    client_id: configs?.google_login_client_id?.value,
    cookiepolicy: 'single_host_origin',
    scope: 'profile'
  }

  const clearReferralAfterSignup = () => {
    const nextSearch = searchWithoutReferralCode(history.location?.search)
    if (nextSearch !== null) {
      history.replace({
        pathname: history.location.pathname,
        search: nextSearch,
        hash: history.location.hash
      })
    }
    consumeReferralCode?.()
  }

  const handleSuccessFacebook = (user) => {
    clearReferralAfterSignup()
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const handleSuccessApple = (user) => {
    clearReferralAfterSignup()
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const handleSuccessGoogle = (user) => {
    clearReferralAfterSignup()
    login({
      user,
      token: user?.session?.access_token
    })
  }

  const togglePasswordView = () => {
    setPasswordSee(!passwordSee)
  }

  const showError = (content, { retry = true, taken = false } = {}) => {
    const message = noticeText(content)
    setNotice(message ? { message, retry, taken } : EMPTY_NOTICE)
  }

  const handleGoToPage = (data) => {
    events.emit('go_to_page', data)
    closeModal && closeModal()
  }

  // a code can be asked for again once RESEND_WAIT_SECONDS passed since the last one
  const resendWait = Math.max(0, RESEND_WAIT_SECONDS - (CODE_VALID_SECONDS - otpLeftTime))
  const handleSendOtp = () => {
    if (resendWait === 0 && willVerifyOtpState) {
      resetOtpLeftTime()
      onSubmit()
    }
  }

  const handleSignUpTab = (tab) => {
    setSignUpTab(tab)
    setNotice(EMPTY_NOTICE)
    formMethods.clearErrors()
  }

  const onSubmit = async () => {
    setNotice(EMPTY_NOTICE)
    const isPhoneNumberValid = userPhoneNumber ? isValidPhoneNumber : true
    // the phone's errors go under the phone field, not in a second dialog
    if (!userPhoneNumber &&
      ((validationFields?.fields?.checkout?.cellphone?.enabled &&
        validationFields?.fields?.checkout?.cellphone?.required) ||
        configs?.verification_phone_required?.value === '1') && signUpTab !== 'otpEmail'
    ) {
      formMethods.setError('cellphone', { type: 'server', message: t('AUTH_ERROR_PHONE_REQUIRED', 'Enter your phone number') })
      return
    }
    if (!isPhoneNumberValid && signUpTab !== 'otpEmail') {
      formMethods.setError('cellphone', { type: 'server', message: t('INVALID_ERROR_PHONE_NUMBER', 'The Phone Number field is invalid') })
      return
    }
    if (signUpTab === 'otpEmail' || signUpTab === 'otpCellphone') {
      generateOtpCode(null, otpChannelRef.current)
      return
    }
    if (handleButtonSignupClick) {
      // `values` replaces the controller's `signupData`, so it carries all of it. The opt-in is answered on every
      // channel; without the box (hidden by the theme, customer mode) nothing is sent and the API decides
      if (promotionsVisible) handleButtonSignupClick({ ...signupData, settings: promotionsSettings(promotionsChecked) })
      else handleButtonSignupClick()
    }
    if (!formState.loading && formState.result.result && !formState.result.error) {
      handleSuccessSignup(formState.result.result)
    }
  }

  // the phone as the controller's fields (country_phone_code, cellphone)
  const phoneFields = (number, isValid) => {
    let phoneNumberParser = null
    let phoneNumber = {
      country_phone_code: {
        name: 'country_phone_code',
        value: ''
      },
      cellphone: {
        name: 'cellphone',
        value: ''
      }
    }
    if (isValid) {
      phoneNumberParser = parsePhoneNumber(number)
      if (!parseInt(configs?.validation_phone_number_lib?.value ?? 1, 10)) {
        if (phoneNumberParser?.nationalNumber) phoneNumberParser.nationalNumber = formatPhoneNumber(number)?.replace?.(/\s/g, '')
      }
    }
    if (phoneNumberParser) {
      phoneNumber = {
        country_phone_code: {
          name: 'country_phone_code',
          value: phoneNumberParser?.countryCallingCode
        },
        cellphone: {
          name: 'cellphone',
          value: phoneNumberParser?.nationalNumber
        }
      }
    }
    return phoneNumber
  }

  const handleChangePhoneNumber = (number, isValid) => {
    if (formMethods.errors?.cellphone?.type === 'server') formMethods.clearErrors('cellphone')
    save('phone', number)
    setUserPhoneNumber(number)
    handleChangeInput(phoneFields(number, isValid), true)
  }

  const handleChangeInputEmail = (e) => {
    if (formMethods.errors?.email?.type === 'server') formMethods.clearErrors('email')
    const value = e.target.value.toLowerCase().replace(/[&,()%";:ç?<>{}\\[\]\s]/g, '')
    save('email', value)
    handleChangeInput({ target: { name: 'email', value } })
    formMethods.setValue('email', value)
  }

  useEffect(() => {
    if (!formState.loading && formState.result?.error) {
      if (formState.result?.result?.[0] === 'ERROR_AUTH_VERIFICATION_CODE' || formState.result?.error_codes?.includes('ERROR_AUTH_VERIFICATION_CODE')) {
        if (configs?.security_recaptcha_site_key?.value) {
          setRecaptchaVersion({ version: 'v2', siteKey: configs?.security_recaptcha_site_key?.value })
        }
        showError(t('TRY_AGAIN', 'Please try again'))
        return
      }
      const fields = willVerifyOtpState
        ? []
        : Object.keys(validationFields?.fields?.checkout ?? {}).filter((field) =>
          showField?.(field) && (signUpTab === 'default' || (field === 'email' && signUpTab === 'otpEmail'))
        )
      if (!willVerifyOtpState && signUpTab === 'default' && !fieldsNotValid?.includes('password')) fields.push('password')
      if (!willVerifyOtpState && showInputPhoneNumber && (signUpTab === 'default' || signUpTab === 'otpCellphone')) fields.push('cellphone')
      // an email that already has an account is never told as such (it would say who is a customer): a neutral
      // sentence, with the way to sign in
      let taken = false
      const message = applyFormApiErrors(t, formState.result, fields, (name, error) => {
        formMethods.setError(name, error)
      }, { softDuplicates: ['email', 'cellphone'], onDuplicates: (duplicates) => { taken = duplicates.includes('email') || duplicates.includes('cellphone') } })
      if (taken) {
        showError(t('AUTH_ACCOUNT_NOT_CREATED', 'We couldn’t create an account with this email. If you already have one, sign in or reset your password.'), { retry: false, taken: true })
      } else showError(message)
      // a code that did not work is typed again
      if (willVerifyOtpState) setOtpState('')
    } else if (!formState.loading && !formState.result?.error && formState.result?.result) {
      clearReferralAfterSignup()
      saveCustomerUser && saveCustomerUser(formState.result?.result)
    }
  }, [formState])

  useEffect(() => {
    Object.keys(signupData).map(fieldName => {
      formMethods.setValue(fieldName, signupData[fieldName])
    })
  }, [signupData])

  useEffect(() => {
    if (externalPhoneNumber) {
      setUserPhoneNumber(externalPhoneNumber)
      handleChangePhoneNumber(externalPhoneNumber, true)
    }
  }, [externalPhoneNumber])

  // applied once, on mount only (not every time the parent's
  // props re-render), so it never overwrites what the person is typing. What they typed in the sign in they came from
  // (the email, the phone) goes in the same call, and a prefill of the parent wins over it
  const appliedInitialValues = useRef(false)
  useEffect(() => {
    if (appliedInitialValues.current) return
    appliedInitialValues.current = true
    const many = {}
    Object.entries(initialValues || {}).forEach(([name, value]) => {
      if (value) many[name] = { name, value }
    })
    if (!many.email && saved.email) many.email = { name: 'email', value: saved.email }
    // the controller merges each call into the signupData of its render, so this call would undo the
    // external phone's, made just before on mount : it carries the phone too
    if (Object.keys(many).length && externalPhoneNumber) Object.assign(many, phoneFields(externalPhoneNumber, true))
    if (Object.keys(many).length) handleChangeInput(many, true)
  }, [])

  // the phone of the sign in they came from, once the form knows it asks for one
  const appliedSavedPhone = useRef(false)
  useEffect(() => {
    if (appliedSavedPhone.current || !showInputPhoneNumber || externalPhoneNumber || !saved.phone) return
    appliedSavedPhone.current = true
    handleChangePhoneNumber(saved.phone, !!parsePhoneNumber(saved.phone)?.isValid())
  }, [showInputPhoneNumber])

  useEffect(() => {
    if (signUpTab === 'default' || signUpTab === 'otpCellphone') {
      formMethods.register('cellphone', {
        required: isRequiredField('cellphone')
          ? t('VALIDATION_ERROR_MOBILE_PHONE_REQUIRED', 'The field Mobile phone is required').replace('_attribute_', t('CELLPHONE', 'Cellphone'))
          : null
      })
    } else {
      formMethods.unregister('cellphone')
    }
  }, [formMethods, signUpTab])

  useEffect(() => {
    if (checkPhoneCodeState?.result?.error) {
      showError(getFormApiFeedback(t, checkPhoneCodeState.result).message, { retry: false })
      setOtpState('')
    } else if (checkPhoneCodeState?.result?.result && checkPhoneCodeState?.result?.result?.[0] === 'VERIFICATION_CODE_WAS_SENT_TO') {
      showToast(ToastType.Success, t('CODE_SENT', 'The code has been sent'))
      resetOtpLeftTime()
    }
  }, [checkPhoneCodeState])

  useEffect(() => {
    if (recaptchaConfig?.siteKey) {
      setRecaptchaVersion({ version: recaptchaConfig?.version, siteKey: recaptchaConfig?.siteKey })
    }
  }, [recaptchaConfig])

  const preventWhiteSpaceOnKeyDown = (e) => {
    if (e.key === ' ') {
      e.preventDefault()
    }
  }

  // The fields of the checkout's list (name, email…), in the order the store asks them; the name's fields share a row
  const checkoutFields = validationFields?.fields?.checkout
  const listedFields = checkoutFields && showField
    ? sortInputFields({ values: checkoutFields }).filter((field) => showField(field.code))
    : []
  const nameFields = signUpTab === 'default' ? listedFields.filter((field) => NAME_FIELDS.includes(field.code)) : []
  const otherFields = listedFields.filter((field) => !NAME_FIELDS.includes(field.code))
  const nameRows = nameFields.length <= 2
    ? [nameFields]
    : [nameFields.filter((field) => ['name', 'middle_name'].includes(field.code)), nameFields.filter((field) => ['lastname', 'second_lastname'].includes(field.code))]
  // the name the store will read in an order: what they typed in each field, in its order
  const fullName = NAME_FIELDS.map((code) => signupData?.[code]).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim()

  const fieldMessage = (code) => {
    const error = formMethods.errors?.[code]
    if (!error || notValidationFields.includes(code)) return null
    if (error.type === 'required') return code === 'email' ? t('AUTH_ERROR_EMAIL_REQUIRED', 'Enter your email') : t('AUTH_ERROR_FIELD_REQUIRED', 'Fill in this field')
    if (error.type === 'pattern') return t('AUTH_ERROR_EMAIL_INVALID', 'Check your email: it should look like name@example.com')
    return error.message
  }

  const renderField = (field) => {
    const code = field.code
    const isEmail = code === 'email'
    const id = `${fieldsId}-${code}`
    const message = fieldMessage(code)
    return (
      <AuthField
        key={field.id ?? code}
        id={id}
        label={t(code.toUpperCase(), field.name || code)}
        optional={!isRequiredField(code) || (isEmail && isCustomerMode)}
        error={message}
      >
        <Input
          id={id}
          type={field.type}
          name={code}
          placeholder={isEmail ? t('AUTH_EMAIL_EXAMPLE', 'name@example.com') : undefined}
          onChange={isEmail ? handleChangeInputEmail : handleChangeInput}
          ref={formMethods.register(isEmail
            ? {
                required: !isCustomerMode && isRequiredField(code)
                  ? t('VALIDATION_ERROR_EMAIL_REQUIRED', 'The field Email is required').replace('_attribute_', t('EMAIL', 'Email'))
                  : null,
                pattern: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i
              }
            : {
                required: isRequiredField(code)
                  ? t(`VALIDATION_ERROR_${code.toUpperCase()}_REQUIRED`, `${field.name} is required`).replace('_attribute_', t(field.name, code))
                  : null
              })}
          onKeyDown={isEmail ? preventWhiteSpaceOnKeyDown : undefined}
          required={isEmail ? !!field.required && !isCustomerMode : field.required}
          // what each field is, for the browser and the password manager (the name, the account's username)
          autoComplete={AUTOCOMPLETE[code] || 'off'}
          inputMode={isEmail ? 'email' : undefined}
          autoCapitalize={isEmail ? 'off' : undefined}
          invalid={!!message}
          aria-describedby={message ? `${id}-error` : undefined}
        />
      </AuthField>
    )
  }

  const passwordError = formMethods.errors?.password
  const passwordMessage = !passwordError
    ? null
    : passwordError.type === 'required'
      ? t('AUTH_ERROR_PASSWORD_NEW_REQUIRED', 'Create a password')
      : passwordError.type === 'minLength' ? t('AUTH_ERROR_PASSWORD_SHORT', 'Use at least 8 characters') : passwordError.message
  const passwordLongEnough = String(signupData?.password || '').length >= 8
  const phoneError = formMethods.errors?.cellphone
  const phoneMessage = !phoneError
    ? null
    : phoneError.type === 'server' ? phoneError.message : (!userPhoneNumber ? t('AUTH_ERROR_PHONE_REQUIRED', 'Enter your phone number') : null)
  const termsMessage = formMethods.errors?.acceptTerms ? t('AUTH_ERROR_TERMS', 'Accept the Terms & Conditions to create your account') : null
  const sending = !!checkPhoneCodeState?.loading

  // The other ways of the same sign up are links: a code by email or SMS, or the password
  const modeLinks = [
    signUpTab !== 'default' && useSignUpFullDetails && { tab: 'default', text: t('AUTH_SIGNUP_WITH_PASSWORD', 'I’d rather use a password') },
    signUpTab !== 'otpEmail' && useSignUpOtpEmail && { tab: 'otpEmail', text: t('AUTH_SIGNUP_CODE_EMAIL', 'I’d rather get a code by email, no password') },
    signUpTab !== 'otpCellphone' && useSignUpOtpCellphone && { tab: 'otpCellphone', text: t('AUTH_SIGNUP_CODE_SMS', 'I’d rather get a code by SMS, no password') }
  ].filter(Boolean)

  const canSignUpBusiness = isPartnerSignupAllowed(configs, 'business') && !updatedBusinessSlug
  const canSignUpDriver = isPartnerSignupAllowed(configs, 'driver')
  const showPartnerLinks = Object.keys(configs).length > 0 && !isGuest && !isCustomerMode && themeVisible(theme, 'auth.partner_signup') &&
    (isPartnerSignupAllowed(configs, 'business') || canSignUpDriver)
  const showSocial = !externalPhoneNumber && !isCustomerMode && authSocialVisible(theme) && !willVerifyOtpState

  return (
    <SignUpContainer data-doc-section='authentication-signup' data-doc-state={signUpTab} isPopup={isPopup}>
      <FormSide isPopup={isPopup}>
        <ComponentScope group={AUTH_FORM}>
        <ModalHeading as={Title}>{t('SIGN_UP', 'Sign up')}</ModalHeading>
        {/* the full sign up is the way; the code without a password is a link, not a tab */}
        {!willVerifyOtpState && modeLinks.length > 0 && (
          <AuthLinks data-auth-modes=''>
            {modeLinks.map((mode) => (
              <AuthLink key={mode.tab} data-doc-control={`authentication-signup-${mode.tab}`} onClick={() => handleSignUpTab(mode.tab)}>{mode.text}</AuthLink>
            ))}
          </AuthLinks>
        )}
        {(!willVerifyOtpState) && (
          <FormInput
            noValidate
            isPopup={isPopup}
            onSubmit={formMethods.handleSubmit(onSubmit)}
            isSkeleton={useChekoutFileds && validationFields?.loading}
            autoComplete='on'
          >
            {
              !(useChekoutFileds && validationFields?.loading)
                ? (
                <>
                  {nameFields.length > 0 && nameRows.filter((row) => row.length).map((row) => (
                    row.length > 1
                      ? <NameRow key={row.map((field) => field.code).join('-')}>{row.map(renderField)}</NameRow>
                      : renderField(row[0])
                  ))}
                  {nameFields.some((field) => field.code === 'name') && (
                    <AuthHint data-auth-name-preview=''>
                      {t('AUTH_NAME_PREVIEW', 'This is how the store will see you:')} <b>{fullName || t('AUTH_NAME_PREVIEW_EMPTY', 'your name')}</b>
                    </AuthHint>
                  )}
                  {otherFields.filter((field) => field.code === 'email' ? (signUpTab === 'default' || signUpTab === 'otpEmail') : signUpTab === 'default').map(renderField)}

                  {(signUpTab === 'default' && (!fieldsNotValid || (fieldsNotValid && !fieldsNotValid.includes('password')))) && (
                    <AuthField
                      id={`${fieldsId}-password`}
                      label={t('PASSWORD', 'Password')}
                      error={passwordMessage}
                      hint={(
                        <AuthHint data-auth-password-rule='' data-ok={String(passwordLongEnough)}>
                          <Icon name='check' aria-hidden='true' style={{ visibility: passwordLongEnough ? 'visible' : 'hidden' }} />
                          {t('AUTH_PASSWORD_RULE', 'At least 8 characters')}
                        </AuthHint>
                      )}
                    >
                      <Input
                        id={`${fieldsId}-password`}
                        type={!passwordSee ? 'password' : 'text'}
                        name='password'
                        onChange={handleChangeInput}
                        required
                        ref={formMethods.register({
                          required: isRequiredField('password') ? t('VALIDATION_ERROR_PASSWORD_REQUIRED', 'The field Password is required').replace('_attribute_', t('PASSWORD', 'password')) : null,
                          minLength: {
                            value: 8,
                            message: t('VALIDATION_ERROR_PASSWORD_MIN_STRING', 'The Password must be at least 8 characters.').replace('_attribute_', t('PASSWORD', 'Password')).replace('_min_', 8)
                          }
                        })}
                        // a new password: the password manager offers a strong one and saves it
                        autoComplete='new-password'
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
                            <Icon name={!passwordSee ? 'eye' : 'eyeInvisible'} />
                          </Button>
                        )}
                      />
                    </AuthField>
                  )}
                  {(!!showInputPhoneNumber && (signUpTab === 'default' || signUpTab === 'otpCellphone')) && (
                    <InputPhoneNumber
                      label={t('PHONE', 'Phone')}
                      forceLabel
                      autoComplete='tel-national'
                      showPhoneIcon
                      value={userPhoneNumber}
                      currentCountryCode={signupData?.country_phone_code}
                      setValue={handleChangePhoneNumber}
                      handleIsValid={setIsValidPhoneNumber}
                      setCurrentPhoneNumber={setCurrentPhoneNumber}
                      isError={!!phoneMessage}
                      errorText={phoneMessage}
                    />
                  )}
                  {(signUpTab === 'default' || signUpTab === 'otpCellphone') && (
                    <SignupReferralField formState={formState} />
                  )}
                </>
                  )
                : (
                <>
                  {[...Array(5)].map((_, i) => (
                    <SkeletonWrapper key={i}>
                      <Skeleton height={themeControlHeight(theme, 'input')} />
                    </SkeletonWrapper>
                  ))}
                </>
                  )
            }
            {props.isRecaptchaEnable && enableReCaptcha && (
              <ReCaptchaWrapper>
                <ReCaptcha handleReCaptcha={handleReCaptcha} reCaptchaVersion={reCaptchaVersion} />
              </ReCaptchaWrapper>
            )}

            <CheckboxArea>
              {configs?.terms_and_conditions?.value === 'true' && !isCustomerMode && (
                <>
                  <TermsConditionWrapper>
                    <Checkbox
                      name='acceptTerms'
                      inputRef={formMethods.register({
                        required: t('ERROR_ACCEPT_TERMS', 'You must accept the Terms & Conditions.')
                      })}
                      label={(
                        <span>
                          <span>{t('AUTH_ACCEPT_TERMS', 'I accept the')}</span>
                          <a
                            href={configs?.terms_and_conditions_url?.value}
                            target='_blank'
                            rel='noopener noreferrer'
                          >
                            {t('TERMS_AND_CONDITIONS', 'Terms & Conditions')}
                          </a>
                        </span>
                      )}
                      id='acceptTerms'
                      aria-describedby={termsMessage ? 'acceptTerms-error' : undefined}
                    />
                  </TermsConditionWrapper>
                  {termsMessage && <AuthError id='acceptTerms-error'>{termsMessage}</AuthError>}
                </>

              )}
              {promotionsVisible && (
                <PromotionsWrapper>
                  <Checkbox
                    name='promotions'
                    id='promotions'
                    label={t('RECEIVE_NEWS_EXCLUSIVE_PROMOTIONS', 'Receive newsletters and exclusive promotions')}
                    checked={promotionsChecked}
                    onCheckedChange={(checked) => setPromotionsChecked(!!checked)}
                  />
                </PromotionsWrapper>
              )}
            </CheckboxArea>

            <AuthNotice
              message={notice.message}
              onRetry={notice.retry ? formMethods.handleSubmit(onSubmit) : undefined}
            >
              {notice.taken && elementLinkToLogin && (
                <RedirectLink isPopup={isPopup}>{elementLinkToLogin}</RedirectLink>
              )}
            </AuthNotice>

            {(signUpTab === 'otpCellphone' && useSignUpOtpWhatsapp)
              ? (
              <div style={{ display: 'flex', gap: themeSpace(theme, 'md'), width: '100%' }}>
                <Button
                  type='button'
                  disabled={formState.loading || validationFields?.loading}
                  onClick={() => { otpChannelRef.current = 2; formMethods.handleSubmit(onSubmit)() }}
                  style={{ flex: 1 }}
                  {...submitOptions}
                  cta
                  fullWidth
                  loading={!!formState.loading}
                >
                  {t('SEND_BY_SMS', 'Send by SMS')}
                </Button>
                <Button
                  type='button'
                  disabled={formState.loading || validationFields?.loading}
                  onClick={() => { otpChannelRef.current = 4; formMethods.handleSubmit(onSubmit)() }}
                  style={{ flex: 1 }}
                  {...submitOptions}
                  cta
                  fullWidth
                  loading={!!formState.loading}
                >
                  {t('SEND_BY_WHATSAPP', 'Send by WhatsApp')}
                </Button>
              </div>
                )
              : (
              <Button
                data-doc-control='authentication-signup-submit'
                {...submitOptions}
                fullWidth
                type='submit'
                loading={!!formState.loading}
                disabled={formState.loading || validationFields?.loading}
              >
                {signUpTab === 'default'
                  ? t('CREATE_AN_ACCOUNT', 'Create an account')
                  : t('GET_VERIFY_CODE', 'Get verify code')}
              </Button>
                )}
          </FormInput>
        )}
        {(willVerifyOtpState) && (
          <OtpStep isPopup={isPopup}>
            <p data-auth-code-lead=''>
              {t('AUTH_CODE_SENT_TO', 'Enter the code we sent to _to_').replace('_to_', (signUpTab === 'otpEmail' ? signupData?.email : userPhoneNumber) || '')}
            </p>
            <InputCode
              length={numOtpInputs || 6}
              value={otpState}
              onChange={setOtpState}
              invalid={!!notice.message}
              aria-describedby={notice.message ? `${fieldsId}-notice` : undefined}
              autoFocus
            />
            <ResendCode disabled={resendWait > 0} onClick={handleSendOtp}>
              {resendWait > 0
                ? t('AUTH_SEND_AGAIN_IN', 'Send again in _time_').replace('_time_', formatSeconds(resendWait))
                : t('LANG_SEND_AGAIN', 'Send again')}
            </ResendCode>
            <AuthNotice id={`${fieldsId}-notice`} message={notice.message} />
            <Button
              type='button'
              {...cancelOptions}
              disabled={formState.loading}
              onClick={() => { setWillVerifyOtpState(false); setNotice(EMPTY_NOTICE) }}
            >
              {t('CANCEL', 'Cancel')}
            </Button>
          </OtpStep>
        )}

        {sending && (
          <SpinnerLoader size='md' />
        )}
        {/* Google, Apple and Facebook in one row BEFORE the link to sign in */}
        {showSocial && (
          <>
            <AuthSeparator>{t('AUTH_OR', 'or')}</AuthSeparator>
            {Object.keys(configs).length > 0
              ? (
              <SocialButtons isPopup={isPopup} data-auth-social=''>
                {configs?.google_login_client_id?.value && configs?.google_login_auth_domain?.value && configs?.google_login_api_key?.value && googleLoginEnabled && (
                  <GoogleLoginButton
                    initParams={initParams}
                    handleSuccessGoogleLogin={handleSuccessGoogle}
                  />
                )}
                {configs?.apple_login_client_id?.value && appleLoginEnabled && (
                  <AppleLogin
                    onSuccess={handleSuccessApple}
                    onFailure={() => showError(t('TRY_AGAIN', 'Please try again'), { retry: false })}
                  />
                )}
                {facebookLoginEnabled && facebookAppId && (
                  <FacebookLoginButton
                    appId={facebookAppId}
                    handleSuccessFacebookLogin={handleSuccessFacebook}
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
        {elementLinkToLogin && !willVerifyOtpState && authLoginLinkVisible(theme) && (
          <RedirectLink register isPopup={isPopup}>
            <span>{t('MOBILE_FRONT_ALREADY_HAVE_AN_ACCOUNT', 'Already have an account?')}</span>
            {elementLinkToLogin}
          </RedirectLink>
        )}
        {/* the business and driver sign ups: two discreet links at the end, unless the theme hides them
            (visibility auth.partner_signup) */}
        {showPartnerLinks && !willVerifyOtpState && (
          <BussinessAndDriverSignUp data-auth-partners=''>
            {canSignUpBusiness && (
              <AuthLink onClick={() => handleGoToPage({ page: 'signup_business' })}>
                {t('SIGNUP_FOR_BUSINESS', 'Sign up for business')}
              </AuthLink>
            )}
            {canSignUpDriver && (
              <AuthLink onClick={() => handleGoToPage({ page: 'signup_driver' })}>
                {t('SIGNUP_FOR_DRIVER', 'Sign up for driver')}
              </AuthLink>
            )}
          </BussinessAndDriverSignUp>
        )}
        </ComponentScope>
      </FormSide>
    </SignUpContainer>
  )
}

export const SignUpForm = (props) => {
  const _numOtpInputs = 6
  const loginControllerProps = {
    ...props,
    isRecaptchaEnable: true,
    numOtpInputs: _numOtpInputs,
    UIComponent: SignUpFormUI
  }
  return <SignUpController {...loginControllerProps} />
}
