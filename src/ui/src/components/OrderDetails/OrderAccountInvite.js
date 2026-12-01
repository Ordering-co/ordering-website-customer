import React, { useId, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { SignupForm as SignUpController } from '~components/components/SignupForm'
import { useConfig } from '~components/contexts/ConfigContext'
import { useCustomer } from '~components/contexts/CustomerContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { useValidationFields } from '~components/contexts/ValidationsFieldsContext'
import settings from '~/config'
import { isTrackingOnly } from '~/utils/siteSettings'
import { getThemeComponent } from '~/utils/themeCss'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { canFinishInWindow, guestCellphone, guestEmail } from '~ui/src/components/AccountInvite/eligibility'
import { FieldHint, InviteCard } from './designStyles'

const MIN_LENGTH = 8

// What the controller's `formState` says went wrong (a string or a list of messages)
const apiError = (formState) => {
  if (!formState?.result?.error) return ''
  return [].concat(formState.result.result ?? []).filter((message) => typeof message === 'string').join(' ')
}

/**
 * The password step in the page (the sign-up controller's UIComponent): the guest's details are the order's, so
 * the only thing asked is a password. It sends through the controller, which adds the guest token.
 */
const PasswordForm = ({ guest, formState, handleButtonSignupClick }) => {
  const [, t] = useLanguage()
  const id = useId()
  const sending = useRef(false)
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [error, setError] = useState('')
  const loading = !!formState?.loading
  const message = error || apiError(formState)

  const submit = async (event) => {
    event.preventDefault()
    if (sending.current || loading) return
    const attribute = t('PASSWORD', 'Password')
    let next = ''
    if (!password) next = t('VALIDATION_ERROR_PASSWORD_REQUIRED', 'The field Password is required').replace('_attribute_', () => attribute)
    else if (password.length < MIN_LENGTH) next = t('VALIDATION_ERROR_PASSWORD_MIN_STRING', 'The Password must be at least 8 characters.').replace('_attribute_', () => attribute).replace('_min_', () => MIN_LENGTH)
    setError(next)
    if (next) return
    sending.current = true
    try {
      await handleButtonSignupClick({
        name: guest.name,
        lastname: guest.lastname,
        email: guest.email,
        cellphone: guest.cellphone,
        country_phone_code: guest.country_phone_code,
        password
      })
    } catch {
      // the controller throws before its own request when the number does not parse
      setError(t('ACCOUNT_INVITE_ERROR', 'We could not create your account. Please try again.'))
    } finally {
      sending.current = false
    }
  }

  const toggle = (
    <Button
      type='button'
      shape='icon'
      size='sm'
      color='neutral'
      appearance='ghost'
      aria-label={shown ? t('HIDE_PASSWORD', 'Hide password') : t('SHOW_PASSWORD', 'Show password')}
      aria-pressed={shown}
      onClick={() => setShown((value) => !value)}
    >
      <Icon name={shown ? 'eyeSlashBs' : 'eye'} />
    </Button>
  )

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={`${id}-password`}>{t('ACCOUNT_INVITE_CREATE_PASSWORD', 'Create a password')}</label>
      <Input
        id={`${id}-password`}
        type={shown ? 'text' : 'password'}
        autoComplete='new-password'
        value={password}
        invalid={!!message}
        aria-describedby={`${id}-hint`}
        suffix={toggle}
        onChange={(event) => { setPassword(event.target.value); setError('') }}
      />
      <FieldHint id={`${id}-hint`} $error={!!message} role={message ? 'alert' : undefined}>
        {message || t('ACCOUNT_INVITE_PASSWORD_HINT', 'At least 8 characters')}
      </FieldHint>
      <Button type='submit' cta loading={loading}>{t('CREATE_ACCOUNT', 'Create account')}</Button>
    </form>
  )
}

/**
 * Whether the page invites the customer to create an account: a guest, outside the kiosk, the call center's
 * customer mode and a tracking-only site (the same people the invitation that opens on its own was for).
 */
export const useInviteEligible = () => {
  const theme = useTheme()
  const [{ user }] = useSession()
  const [customerState] = useCustomer()
  return !!user?.guest_id && !settings?.use_kiosk && !customerState?.user?.id && !isTrackingOnly(theme)
}

/**
 * The invitation to create an account, in the page and not over it: a card after the order. When the store
 * finishes the account in the window (`components.account_invite.base.flow` = `in_window`) and the guest has
 * given everything the sign-up asks, a password is all that is asked here; otherwise the button opens the
 * invitation (`onOpen`), which goes on to the sign-up form. Once the account is made the card says so and
 * stays (`created`, kept by the page: the order loads again with the new session).
 */
export const OrderAccountInvite = ({ created, onCreated, onOpen }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ user }, { login }] = useSession()
  const [{ configs }] = useConfig()
  const [validationFields] = useValidationFields()
  const eligible = useInviteEligible()

  if (created) {
    return (
      <InviteCard $done data-doc-section='order-account-invite' aria-live='polite'>
        <h2>{t('ACCOUNT_INVITE_SUCCESS_TITLE', 'Account created')}</h2>
        <p>{t('ACCOUNT_INVITE_SUCCESS_DESCRIPTION', 'Account created. Your order is in My orders.')}</p>
      </InviteCard>
    )
  }
  if (!eligible) return null

  const email = guestEmail(user)
  const inWindow = getThemeComponent(theme, 'account_invite')?.base?.flow === 'in_window' && !!email && canFinishInWindow({ user, configs, validationFields })
  const guest = { name: user?.name, lastname: user?.lastname, email, cellphone: guestCellphone(user), country_phone_code: user?.country_phone_code }

  const handleSuccessSignup = async (account) => {
    await login({ user: account, token: account?.session?.access_token })
    onCreated?.()
  }

  return (
    <InviteCard data-doc-section='order-account-invite'>
      <h2>{t('ACCOUNT_INVITE_CONFIRMATION_TITLE', 'Save this order to an account')}</h2>
      {inWindow
        ? (
          <>
            <p>{t('ACCOUNT_INVITE_PASSWORD_CONFIRMATION_DESCRIPTION', 'Add a password and this order is waiting for you in your account.')}</p>
            <SignUpController isGuest handleSuccessSignup={handleSuccessSignup} UIComponent={PasswordForm} guest={guest} />
          </>
          )
        : (
          <>
            <p>{t('ACCOUNT_INVITE_CONFIRMATION_DESCRIPTION', 'Your order is placed. Create an account and it will be waiting for you, along with your details.')}</p>
            <div><Button type='button' cta onClick={onOpen}>{t('CREATE_ACCOUNT', 'Create account')}</Button></div>
          </>
          )}
    </InviteCard>
  )
}
