import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { LoginForm } from '~ui/src/components/LoginForm'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { ForgotPasswordForm } from '~ui/src/components/ForgotPasswordForm'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'

/**
 * The sign-in dialog of the home on a phone (login, sign-up, forgot password in one dialog). Closed only by its own
 * close button (`onRemove`, as the legacy auth modal was); a login that succeeds closes it.
 */
export const AuthDialog = ({ open, onClose, notificationState }) => {
  const [, t] = useLanguage()
  const [, { login }] = useSession()
  const [page, setPage] = useState('login')

  const goTo = (target) => (e) => {
    e.preventDefault()
    setPage(target)
  }
  const close = () => {
    onClose()
    setPage('login')
  }
  const toLogin = <a onClick={goTo('login')} href='#'>{t('LOGIN', 'Login')}</a>

  return (
    <DialogOverlay open={open} onRemove={close} width={AUTH_WINDOW_WIDTH}>
      {page === 'login' && (
        <LoginForm
          notificationState={notificationState}
          handleSuccessLogin={(user) => { if (user) close() }}
          elementLinkToSignup={<a onClick={goTo('signup')} href='#'>{t('CREATE_ACCOUNT', 'Create account')}</a>}
          elementLinkToForgotPassword={<a onClick={goTo('forgotpassword')} href='#'>{t('RESET_PASSWORD', 'Reset password')}</a>}
          useLoginByCellphone
          isPopup
        />
      )}
      {page === 'signup' && (
        <SignUpForm
          notificationState={notificationState}
          elementLinkToLogin={toLogin}
          useLoginByCellphone
          useChekoutFileds
          handleSuccessSignup={(user) => login({ user, token: user?.session?.access_token })}
          isPopup
        />
      )}
      {page === 'forgotpassword' && <ForgotPasswordForm elementLinkToLogin={toLogin} isPopup />}
    </DialogOverlay>
  )
}
