import React, { useEffect, useId, useRef, useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Checkbox } from '~ui/src/design-system/components/Checkbox'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { InputCode } from '~ui/src/design-system/components/InputCode'
import { FieldLabel } from '~ui/src/styles/Field'
import { InputPhoneNumber } from '~ui/src/components/InputPhoneNumber'
import { ReCaptcha } from '~components/components/ReCaptcha'
import { useRecaptcha } from '~ui/hooks/useRecaptcha'
import { Field, FieldError, Hint, LabelRow, Notice, NoticeActions } from './styles'

/**
 * A field of the access page: the label above (optionally with an action at its end), the control, and the error below
 * (the page shows it when the customer leaves the field or tries to continue). `error` is the text, never the API's.
 */
export const AccessField = React.forwardRef(({ label, optional, error, hint, aside, id, type = 'text', suffix, ...input }, ref) => {
  const [, t] = useLanguage()
  const own = useId()
  const fieldId = id || own
  const errorId = `${fieldId}-error`
  const hintId = `${fieldId}-hint`
  return (
    <Field data-field={input.name}>
      <LabelRow>
        <FieldLabel htmlFor={fieldId}>
          {label}{optional ? ` ${t('ACCESS_OPTIONAL', '(optional)')}` : ''}
        </FieldLabel>
        {aside}
      </LabelRow>
      <Input
        {...input}
        ref={ref}
        id={fieldId}
        type={type}
        invalid={!!error}
        suffix={suffix}
        aria-describedby={[error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined}
      />
      {error && (
        <FieldError id={errorId}>
          <Icon name='warning' size='sm' />
          <span>{error}</span>
        </FieldError>
      )}
      {!error && hint && <Hint id={hintId}>{hint}</Hint>}
    </Field>
  )
})
AccessField.displayName = 'AccessField'

/** A password field with its show/hide action (a named, pressed toggle in the field's suffix). */
export const PasswordField = React.forwardRef(({ autoComplete, ...props }, ref) => {
  const [, t] = useLanguage()
  const [shown, setShown] = useState(false)
  return (
    <AccessField
      {...props}
      ref={ref}
      name='password'
      type={shown ? 'text' : 'password'}
      autoComplete={autoComplete}
      autoCapitalize='off'
      spellCheck={false}
      suffix={(
        <Button
          type='button'
          shape='icon'
          size='xs'
          appearance='ghost'
          color='neutral'
          onClick={() => setShown(!shown)}
          aria-label={shown ? t('HIDE_PASSWORD', 'Hide password') : t('SHOW_PASSWORD', 'Show password')}
          aria-pressed={shown}
        >
          <Icon name={shown ? 'eyeInvisible' : 'eye'} />
        </Button>
      )}
    />
  )
})
PasswordField.displayName = 'PasswordField'

/** The phone: the project's phone input with its label always above and the page's error. */
export const PhoneField = ({ label, optional, error, value, onChange, onBlur, focusKey, ...rest }) => {
  const [, t] = useLanguage()
  const id = useId()
  const box = useRef(null)
  // `focusKey`: the field takes the focus when the step that owns it appears
  useEffect(() => { if (focusKey) box.current?.querySelector('input[type="tel"]')?.focus() }, [focusKey])
  return (
    <div onBlur={onBlur} data-field='phone' ref={box}>
      <InputPhoneNumber
        {...rest}
        id={id}
        forceLabel
        label={`${label}${optional ? ` ${t('ACCESS_OPTIONAL', '(optional)')}` : ''}`}
        value={value}
        setValue={onChange}
        isError={!!error}
        errorText={error || null}
      />
    </div>
  )
}

/** The code as boxes, with its error below. */
export const CodeField = ({ length, value, onChange, error, label }) => {
  const id = useId()
  return (
    <Field data-field='code'>
      <InputCode
        length={length}
        value={value}
        onChange={onChange}
        invalid={!!error}
        label={label}
        aria-describedby={error ? `${id}-error` : undefined}
        autoFocus
      />
      {error && (
        <FieldError id={`${id}-error`}>
          <Icon name='warning' size='sm' />
          <span>{error}</span>
        </FieldError>
      )}
    </Field>
  )
}

/** A checkbox of the form (the piece is 44 px to touch), with its error below. */
export const CheckField = ({ id, label, error, ...props }) => {
  const own = useId()
  const checkId = id || own
  return (
    <div data-field={props.name}>
      <Checkbox {...props} id={checkId} label={label} invalid={!!error} aria-describedby={error ? `${checkId}-error` : undefined} />
      {error && (
        <FieldError id={`${checkId}-error`}>
          <Icon name='warning' size='sm' />
          <span>{error}</span>
        </FieldError>
      )}
    </div>
  )
}

/** A sentence of the catalog with one value in bold where its token is (the whole sentence is translated, the order of the words is the language's). */
export const Emphasis = ({ text, token, value }) => {
  const [before, ...rest] = text.split(token)
  return <>{before}<b>{value}</b>{rest.join(token)}</>
}

/** The answer of the server or the network over the button: what happened, and always something to do. */
export const ServerNotice = ({ message, actions = [], icon = 'warning' }) => (
  <Notice role='alert' data-testid='access-notice'>
    <Icon name={icon} />
    <div>
      <p>{message}</p>
      <NoticeActions>
        {actions.map((action) => (
          <Button key={action.key} type='button' appearance='link' size='sm' onClick={action.onClick}>{action.label}</Button>
        ))}
      </NoticeActions>
    </div>
  </Notice>
)

/**
 * The project's captcha when it asks for one (`enabled` is the controller's flag). `forceV2` is the answer to a
 * rejected verification: the visible challenge.
 */
export const Captcha = ({ enabled, onChange, forceV2 }) => {
  const [recaptcha] = useRecaptcha(enabled)
  const version = forceV2 || recaptcha
  if (!enabled || !version?.siteKey) return null
  return <ReCaptcha handleReCaptcha={onChange} reCaptchaVersion={version} />
}
