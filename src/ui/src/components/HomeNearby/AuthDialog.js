import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { LoginForm } from '~ui/src/components/LoginForm'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { ForgotPasswordForm } from '~ui/src/components/ForgotPasswordForm'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'

// The log in, sign up and reset password of the home's account line (the same forms the banner's account block opens).
// A lazy chunk of its own: it loads when the customer asks for it.
export const AuthDialog = ({ open, onClose, notificationState }) => {
  const [, t] = useLanguage()
  const [, { login }] = useSession()
  const [page, setPage] = useState('login')

  const switchTo = (next) => (event) => {
    event.preventDefault()
    setPage(next)
  }

  return (
    <DialogOverlay open={open} onRemove={onClose} width={AUTH_WINDOW_WIDTH}>
      {page === 'login' && (
        <LoginForm
          notificationState={notificationState}
          handleSuccessLogin={(user) => { if (user) onClose() }}
          elementLinkToSignup={<a onClick={switchTo('signup')} href='#'>{t('CREATE_ACCOUNT', 'Create account')}</a>}
          elementLinkToForgotPassword={<a onClick={switchTo('forgotpassword')} href='#'>{t('RESET_PASSWORD', 'Reset password')}</a>}
          useLoginByCellphone
          isPopup
        />
      )}
      {page === 'signup' && (
        <SignUpForm
          notificationState={notificationState}
          elementLinkToLogin={<a onClick={switchTo('login')} href='#'>{t('LOGIN', 'Login')}</a>}
          useLoginByCellphone
          useChekoutFileds
          handleSuccessSignup={(user) => login({ user, token: user?.session?.access_token })}
          isPopup
        />
      )}
      {page === 'forgotpassword' && (
        <ForgotPasswordForm
          elementLinkToLogin={<a onClick={switchTo('login')} href='#'>{t('LOGIN', 'Login')}</a>}
          isPopup
        />
      )}
    </DialogOverlay>
  )
}

export default AuthDialog
