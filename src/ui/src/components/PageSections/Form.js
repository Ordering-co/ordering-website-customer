import React, { lazy, Suspense, useCallback, useEffect, useId, useRef, useState } from 'react'
import styled from 'styled-components'
import { useApi } from '~components/contexts/ApiContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { SectionInner, SectionRoot, SectionTitle } from '~/pages/Landing/sections/shared/styles'
import { themeColor } from '~/utils/themeColors'
import { themeSpace, themeText } from '~/utils/themeTokens'
import { Button } from '~ui/src/design-system/components/Button'
import { Checkbox } from '~ui/src/design-system/components/Checkbox'
import { Input } from '~ui/src/design-system/components/Input'
import { Textarea } from '~ui/src/design-system/components/Textarea'
import { visuallyHiddenControlCss } from '~ui/src/styles/Rules'
import { FORM_FIELDS, readFormFields, siteFormRequest } from './formRequest'
import { sectionText } from './text'
import { TitleGap } from './styles'
import { lazyRetry } from '../../../../components/LazyRetry'

const FormRecaptcha = import.meta.env.SSR ? null : lazy(() => lazyRetry(() => import('./FormRecaptcha')))

const FormLayout = styled.form`
  display: grid;
  max-inline-size: 65ch;
  gap: ${({ theme }) => themeSpace(theme, 'md')};
`

const Field = styled.div`
  display: grid;
  min-inline-size: 0;
  gap: ${({ theme }) => themeSpace(theme, 'xs')};
  ${({ theme }) => themeText(theme, 'label')}
`

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => themeColor(theme, 'danger_text')};
  ${({ theme }) => themeText(theme, 'body')}
`

const Honeypot = styled.div`
  ${visuallyHiddenControlCss}
  pointer-events: none;
`

const labels = (t) => ({
  name: t('NAME', 'Name'),
  email: t('EMAIL', 'Email'),
  phone: t('SITE_FORM_PHONE', 'Phone (optional)'),
  message: t('SITE_FORM_MESSAGE', 'Message'),
  date: t('SITE_FORM_DATE', 'Event date'),
  guests: t('GUESTS', 'Guests'),
  needs_catering: t('SITE_FORM_NEEDS_CATERING', 'I need catering')
})

const inputProps = {
  name: { autoComplete: 'name' },
  email: { type: 'email', autoComplete: 'email' },
  phone: { type: 'tel', autoComplete: 'tel' },
  date: { type: 'date' },
  guests: { type: 'number', min: 1, max: 100000, step: 1 }
}

const fieldMessage = (error, t) => {
  switch (error) {
    case 'required': return t('REQUIRED', 'Required')
    case 'length': return t('SITE_FORM_LENGTH', 'Shorten this value and try again.')
    case 'email': return t('SITE_FORM_EMAIL', 'Enter a valid email address.')
    case 'date': return t('SITE_FORM_VALID_DATE', 'Enter a valid date.')
    case 'guests': return t('SITE_FORM_GUESTS', 'Enter a whole number from 1 to 100,000.')
    default: return null
  }
}

const submissionMessage = (code, t) => {
  switch (code) {
    case 'form.too_fast': return t('SITE_FORM_TOO_FAST', 'You submitted too quickly. Wait a few seconds and try again.')
    case 'form.rate_limited': return t('SITE_FORM_RATE_LIMIT', 'Too many requests. Please try again later.')
    case 'form.recaptcha_invalid': return t('SITE_FORM_CAPTCHA', 'Verification failed. Please try again.')
    case 'form.recaptcha_unavailable': return t('SITE_FORM_CAPTCHA_UNAVAILABLE', 'Verification is unavailable. Please try again later.')
    case 'form.recipients_unavailable':
    case 'site.not_found':
    case 'STORE_PRIVATE': return t('SITE_FORM_UNAVAILABLE', 'This form is unavailable. Please try again later.')
    case 'form.token_invalid':
    case 'form.token_used': return t('SITE_FORM_NEW_CHALLENGE', 'The form was refreshed. Review your answers and try again.')
    case 'form.invalid': return t('SITE_FORM_INVALID', 'Review your answers and try again.')
    default: return t('SITE_FORM_SEND_FAILED', 'Your request could not be sent. Please try again.')
  }
}

const FormField = ({ id, name, label, error, disabled }) => {
  if (name === 'needs_catering') return <Checkbox name={name} label={label} disabled={disabled} />
  const Control = name === 'message' ? Textarea : Input
  return (
    <Field>
      <label htmlFor={id}>{label}</label>
      <Control
        id={id}
        name={name}
        required={name !== 'phone'}
        disabled={disabled}
        invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        // Count characters on submit, including characters represented by UTF-16 pairs.
        {...inputProps[name]}
      />
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
    </Field>
  )
}

const SiteForm = ({ ordering, type, titleId }) => {
  const [, t] = useLanguage()
  const id = useId()
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(true)
  const [challengeError, setChallengeError] = useState(false)
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState(null)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const request = useRef(null)
  const executor = useRef(null)
  const inFlight = useRef(false)
  const form = useRef(null)
  const success = useRef(null)
  const focusFirst = useRef(false)

  const loadChallenge = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setChallenge(null)
    setChallengeError(false)
    setLoading(true)
    try {
      const { result } = await siteFormRequest(ordering, type, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (typeof result?.form_token !== 'string' || !result.form_token) throw new Error()
      setChallenge(result)
    } catch {
      if (!controller.signal.aborted) setChallengeError(true)
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }, [ordering, type])

  useEffect(() => {
    loadChallenge()
    return () => request.current?.abort()
  }, [loadChallenge])

  useEffect(() => {
    if (sent) success.current?.focus()
    else if (focusFirst.current) {
      focusFirst.current = false
      form.current?.elements.namedItem('name')?.focus()
    }
  }, [sent])

  const submit = async (event) => {
    event.preventDefault()
    if (!challenge || inFlight.current) return
    const data = new FormData(event.currentTarget)
    const { fields, errors } = readFormFields(type, data)
    setErrors(errors)
    setFailure(null)
    const firstError = Object.keys(errors)[0]
    if (firstError) {
      form.current?.elements.namedItem(firstError)?.focus()
      return
    }

    inFlight.current = true
    setSending(true)
    const { signal } = request.current
    try {
      const payload = { form_token: challenge.form_token, form_guard_2: data.get('form_guard_2') || '', fields }
      if (challenge.recaptcha) {
        const verification = await Promise.resolve().then(() => executor.current?.()).catch(() => null)
        if (signal.aborted) return
        if (!verification) {
          setFailure('form.recaptcha_invalid')
          return
        }
        payload.verification_code = verification
      }
      const answer = await siteFormRequest(ordering, type, { payload, signal })
      if (signal.aborted) return
      if (answer.result?.status === 'sent') {
        setSent(true)
        setChallenge(null)
        return
      }
      const code = answer.code || 'send_failed'
      setFailure(code)
      if (['form.delivery_failed', 'form.token_invalid', 'form.token_used'].includes(code)) loadChallenge()
    } catch {
      if (!signal.aborted) setFailure('send_failed')
    } finally {
      inFlight.current = false
      setSending(false)
    }
  }

  const startAgain = () => {
    focusFirst.current = true
    setSent(false)
    loadChallenge()
  }

  if (sent) {
    return (
      <div>
        <TitleGap><SectionTitle ref={success} tabIndex={-1}>{t('SITE_FORM_SENT', 'Request sent!')}</SectionTitle></TitleGap>
        <Button type='button' onClick={startAgain}>{t('SITE_FORM_ANOTHER', 'Send another request')}</Button>
      </div>
    )
  }

  const names = labels(t)
  return (
    <FormLayout ref={form} noValidate aria-labelledby={titleId} onSubmit={submit}>
      {FORM_FIELDS[type].map((name) => (
        <FormField
          key={name}
          id={`${id}-${name}`}
          name={name}
          label={names[name]}
          error={fieldMessage(errors[name], t)}
          disabled={sending}
        />
      ))}
      <Honeypot aria-hidden='true'>
        <Input name='form_guard_2' tabIndex={-1} autoComplete='off' defaultValue='' />
      </Honeypot>
      {FormRecaptcha && challenge?.recaptcha?.site_key && (
        <Suspense fallback={null}>
          <FormRecaptcha config={challenge.recaptcha} executor={executor} />
        </Suspense>
      )}
      {(challengeError || failure) && (
        <ErrorText role='alert'>
          {challengeError ? submissionMessage('site.not_found', t) : submissionMessage(failure, t)}
        </ErrorText>
      )}
      <div>
        {challengeError
          ? <Button type='button' onClick={loadChallenge}>{t('RETRY', 'Retry')}</Button>
          : <Button type='submit' disabled={loading} loading={sending}>{t('SITE_FORM_SEND', 'Send request')}</Button>}
      </div>
    </FormLayout>
  )
}

export const Form = ({ section }) => {
  const [ordering] = useApi()
  const type = section.settings?.form_type
  if (!Object.hasOwn(FORM_FIELDS, type)) return null
  const { title } = sectionText(section)
  const sectionId = `page-section-${section.id}`
  const titleId = title ? `${sectionId}-title` : undefined

  return (
    <SectionRoot id={sectionId} data-page-section='form' aria-labelledby={titleId}>
      <SectionInner>
        {title && <TitleGap><SectionTitle id={titleId}>{title}</SectionTitle></TitleGap>}
        <SiteForm key={`${ordering?.root}:${type}`} ordering={ordering} type={type} titleId={titleId} />
      </SectionInner>
    </SectionRoot>
  )
}
