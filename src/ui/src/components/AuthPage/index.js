import React, { useCallback, useEffect, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { ComponentScope } from '~ui/src/styles/ComponentScope'
import { AUTH_FORM } from '~/utils/authForm'
import {
  AUTH_EMAIL_PARAM,
  AUTH_RETURN_PARAM,
  AUTH_STEP_CODE,
  AUTH_STEP_FORGOT,
  AUTH_STEP_PARAM,
  AUTH_STEP_PASSWORD,
  AUTH_STEP_PHONE,
  AUTH_STEP_PHONE_PASSWORD,
  AUTH_STEP_SIGNUP,
  authPageLocation,
  safeReturnPath
} from './authAccess'
import { AccessShell } from './AccessShell'
import { ForgotFlow } from './ForgotStep'
import { LoginFlow } from './LoginSteps'
import { SignupFlow } from './SignupStep'
import { useReturnContext } from './useReturnContext'
import { cleanEmail } from './validation'

const STEPS = [AUTH_STEP_PASSWORD, AUTH_STEP_PHONE, AUTH_STEP_PHONE_PASSWORD, AUTH_STEP_CODE, AUTH_STEP_SIGNUP, AUTH_STEP_FORGOT]

/**
 * The access page (`/acceso`): signing in and creating an account, one step at a time, each step in the URL
 * (`?paso=`) so the browser's Back goes between them. `?volver=` is where to go afterwards (an internal path, checked by
 * `safeReturnPath`, query and hash kept) and `?correo=` fills the email. The route sends a signed-in customer on, so a
 * step that signs in only has to sign in. It is the same page whatever the theme's `auth_page` template says: the
 * `classic` design only decides whether the entry points open the window or come here.
 */
export const AuthPage = () => {
  const history = useHistory()
  const location = useLocation()
  const [, t] = useLanguage()
  const params = new URLSearchParams(location.search)
  const volver = params.get(AUTH_RETURN_PARAM)
  const correo = params.get(AUTH_EMAIL_PARAM)
  const requested = params.get(AUTH_STEP_PARAM)
  const step = STEPS.includes(requested) ? requested : ''
  const [draft, setDraft] = useState({ email: cleanEmail(correo || ''), phone: '' })
  const [codeTarget, setCodeTarget] = useState(null)
  const context = useReturnContext(volver)

  // the email of the address (a link from an email, the checkout) follows the URL when it changes
  useEffect(() => {
    if (correo !== null) setDraft((current) => (current.email === cleanEmail(correo) ? current : { ...current, email: cleanEmail(correo) }))
  }, [correo])

  const go = useCallback((to, { correo: email, replace } = {}) => {
    const target = authPageLocation({ volver, correo: email || undefined, paso: to || undefined })
    // `access` marks a step this page pushed: its Back button can go back to it
    if (replace) history.replace(target, { access: true })
    else history.push(target, { access: true })
  }, [history, volver])

  const leave = () => {
    if (!step) history.replace(safeReturnPath(volver))
    else if (history.location.state?.access) history.goBack()
    else go('', { correo: draft.email })
  }

  const flow = { step, go, draft, setDraft, codeTarget, setCodeTarget }
  return (
    <AccessShell
      context={context}
      onBack={leave}
      backLabel={step ? t('ACCESS_BACK', 'Back') : t('ACCESS_BACK_TO', 'Back to _name_').replace('_name_', context.name)}
    >
      <ComponentScope group={AUTH_FORM}>
        {step === AUTH_STEP_SIGNUP
          ? <SignupFlow {...flow} />
          : step === AUTH_STEP_FORGOT
            ? <ForgotFlow {...flow} />
            : <LoginFlow {...flow} />}
      </ComponentScope>
    </AccessShell>
  )
}
