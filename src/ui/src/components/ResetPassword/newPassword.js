import React, { useEffect, useId, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'

import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { LabeledField } from '~ui/src/styles/Field'
import { getFormApiFeedback } from '~/utils/formApiFeedback'
import { FieldError } from './styles'
import { Rule, Rules, SrOnly, Strength, StrengthBars, StrengthWord } from './partsStyles'
import { isBadLinkResult, PASSWORD_MIN, passwordStrength } from './resetLink'

/* The new-password form both designs share : its fields with their rule in view, what the API said about each,
   and what the controller (ordering-components) reports. The designs draw around it: the hero and the dialogs of the
   classic one, the panel of the link check one. */

const NO_FEEDBACK = { fields: {}, message: null }

/**
 * The state of the form: the react-hook-form of the fields, what is typed (for the rule), the eye, the API's feedback by
 * field and its general message, and the three ways the controller's last answer ends: sent, bad link, other failure.
 */
export const useNewPasswordForm = (props) => {
  const { code, random, formState, resetPasswordData, handleResetPassword, handleChangeInput, redirectResetPassword } = props
  const { handleSubmit, register, errors } = useForm()
  const [, t] = useLanguage()
  const [typed, setTyped] = useState({ password: '', 'confirm-password': '' })
  // react-hook-form keeps the first options a field registered with: the check reads what is typed through a ref
  const latest = useRef(typed)
  latest.current = typed
  const [show, setShow] = useState(false)
  const [feedback, setFeedback] = useState(NO_FEEDBACK)
  // the labels above the fields: the id each label points at
  const fieldsId = useId()
  const hasLink = !!(code && random)

  const answer = formState.loading ? null : formState.result
  const saved = !!answer && !answer.error && !!answer.result?.length
  const badLink = isBadLinkResult(answer)

  // The API's word on a failure that is not the link: by field when it says which, else one message
  useEffect(() => {
    if (answer?.error && !badLink) {
      setFeedback(getFormApiFeedback(t, answer, { fields: hasLink ? ['password', 'confirm-password'] : [] }))
    }
  }, [formState])

  const fieldMessage = (field) => feedback.fields[field] ?? errors?.[field]?.message
  const errorProps = (field) => ({
    invalid: !!fieldMessage(field),
    'aria-describedby': fieldMessage(field) ? `${fieldsId}-${field}-error` : undefined
  })
  const errorText = (field) => (
    fieldMessage(field) && <FieldError id={`${fieldsId}-${field}-error`}>{fieldMessage(field)}</FieldError>
  )

  const editField = (event) => {
    const { name, value } = event.target
    setTyped((current) => ({ ...current, [name]: value }))
    if (feedback.fields[name]) setFeedback((current) => ({ ...current, fields: { ...current.fields, [name]: null } }))
    handleChangeInput(event)
  }

  const onSubmit = () => {
    setFeedback(NO_FEEDBACK)
    if (hasLink) handleResetPassword()
    else redirectResetPassword && redirectResetPassword(resetPasswordData)
  }

  return {
    hasLink,
    register,
    errors,
    submit: handleSubmit(onSubmit),
    typed,
    matchesPassword: (value) => value === latest.current.password,
    show,
    toggleShow: () => setShow((current) => !current),
    feedback,
    clearMessage: () => setFeedback((current) => ({ ...current, message: null })),
    fieldsId,
    fieldMessage,
    errorProps,
    errorText,
    editField,
    saved,
    badLink,
    loading: !!formState.loading
  }
}

/** The eye in the password field: shows what is typed (in both fields). */
const ShowPassword = ({ show, onToggle }) => {
  const [, t] = useLanguage()
  return (
    <Button
      shape='icon'
      size='xs'
      appearance='ghost'
      color='neutral'
      type='button'
      onClick={onToggle}
      aria-label={show ? t('HIDE_PASSWORD', 'Hide password') : t('SHOW_PASSWORD', 'Show password')}
      aria-pressed={show}
    >
      <Icon name={show ? 'eyeInvisible' : 'eye'} />
    </Button>
  )
}

/** One rule of the password: what it asks, met or not (a mark and a word for a screen reader, never only a color). */
const PasswordRule = ({ met, children }) => {
  const [, t] = useLanguage()
  return (
    <Rule data-met={met ? '' : undefined}>
      <Icon name={met ? 'check' : 'circleFill'} aria-hidden='true' />
      <span>{children}</span>
      <SrOnly>{met ? t('PASSWORD_RULE_MET', 'done') : t('PASSWORD_RULE_PENDING', 'pending')}</SrOnly>
    </Rule>
  )
}

/**
 * The rule under the new password, in step with what is typed: at least 8 characters. `meter` adds how strong the password
 * is (a hint: only the length is asked).
 */
export const PasswordRules = ({ id, typed, meter = false }) => {
  const [, t] = useLanguage()
  const password = typed.password
  const level = passwordStrength(password)
  const word = [null, t('PASSWORD_STRENGTH_WEAK', 'Weak'), t('PASSWORD_STRENGTH_FAIR', 'Fair'), t('PASSWORD_STRENGTH_STRONG', 'Strong')][level]
  return (
    <>
      <Rules id={id}>
        <PasswordRule met={password.length >= PASSWORD_MIN}>
          {t('PASSWORD_RULE_MIN_LENGTH', 'At least _min_ characters').replace('_min_', PASSWORD_MIN)}
        </PasswordRule>
      </Rules>
      {meter && (
        <Strength>
          <StrengthBars data-level={level} aria-hidden='true'><span /><span /><span /></StrengthBars>
          <StrengthWord>{word}</StrengthWord>
        </Strength>
      )}
    </>
  )
}

/** The two fields of the new password: the eye shows both, the password manager is offered a new one for both. */
export const NewPasswordFields = ({ form, meter = false }) => {
  const [, t] = useLanguage()
  const { fieldsId, register, typed, show, toggleShow, editField, errorProps, errorText, fieldMessage } = form
  const rulesId = `${fieldsId}-rules`
  const describedBy = (field) => [fieldMessage(field) && `${fieldsId}-${field}-error`, field === 'password' && rulesId].filter(Boolean).join(' ') || undefined
  const type = show ? 'text' : 'password'
  return (
    <>
      <div>
        <LabeledField label={t('NEW_PASSWORD', 'New password')} htmlFor={`${fieldsId}-password`}>
          <Input
            id={`${fieldsId}-password`}
            type={type}
            name='password'
            aria-label={t('NEW_PASSWORD', 'New password')}
            spellCheck='false'
            autoCapitalize='off'
            autoCorrect='off'
            ref={register({
              required: t('VALIDATION_ERROR_PASSWORD_REQUIRED', 'The field password is required'),
              minLength: {
                value: PASSWORD_MIN,
                message: t('VALIDATION_ERROR_PASSWORD_MIN_STRING', 'The Password must be at least 8 characters.').replace('_attribute_', t('PASSWORD', 'Password')).replace('_min_', PASSWORD_MIN)
              }
            })}
            placeholder={t('NEW_PASSWORD', 'New password')}
            onChange={editField}
            autoComplete='new-password'
            suffix={<ShowPassword show={show} onToggle={toggleShow} />}
            {...errorProps('password')}
            aria-describedby={describedBy('password')}
          />
        </LabeledField>
        {errorText('password')}
        <PasswordRules id={rulesId} typed={typed} meter={meter} />
      </div>
      <div>
        <LabeledField label={t('CONFIRM_PASSWORD', 'Confirm Password')} htmlFor={`${fieldsId}-confirm-password`}>
          <Input
            id={`${fieldsId}-confirm-password`}
            type={type}
            name='confirm-password'
            aria-label={t('CONFIRM_PASSWORD', 'Confirm Password')}
            spellCheck='false'
            autoCapitalize='off'
            autoCorrect='off'
            ref={register({
              required: t('VALIDATION_ERROR_PASSWORD_CONFIRM_REQUIRED', 'The field password confirm is required'),
              validate: value =>
                form.matchesPassword(value) || t('VALIDATION_ERROR_PASSWORDS_MATCH', 'The passwords do not match')
            })}
            placeholder={t('CONFIRM_PASSWORD', 'Confirm Password')}
            onChange={editField}
            autoComplete='new-password'
            {...errorProps('confirm-password')}
          />
        </LabeledField>
        {errorText('confirm-password')}
        {/* said only when it is so: while it is typed, a "does not match" would be wrong at every key (the submit says it) */}
        {!!typed['confirm-password'] && typed['confirm-password'] === typed.password && (
          <Rules>
            <PasswordRule met>{t('PASSWORD_RULE_MATCH', 'Passwords match')}</PasswordRule>
          </Rules>
        )}
      </div>
    </>
  )
}
