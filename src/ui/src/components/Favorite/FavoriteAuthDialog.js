import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { LoginForm } from '~ui/src/components/LoginForm'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { ForgotPasswordForm } from '~ui/src/components/ForgotPasswordForm'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'

/**
 * The login window the site opens from its header (login, sign up, forgot password), for a customer who reached
 * `/favorite` without a session. A successful login changes the session and the page shows the favorites.
 */
const FavoriteAuthDialog = ({ onClose }) => {
  const [, t] = useLanguage()
  const [, { login }] = useSession()
  const [page, setPage] = useState('login')
  const goTo = (to) => (event) => {
    event.preventDefault()
    setPage(to)
  }
  const link = (to, label) => <a onClick={goTo(to)} href='#'>{label}</a>
  return (
    <DialogOverlay open onClose={onClose} width={AUTH_WINDOW_WIDTH}>
      {page === 'login' && (
        <LoginForm
          handleSuccessLogin={(user) => user && onClose()}
          elementLinkToSignup={link('signup', t('CREATE_ACCOUNT', 'Create account'))}
          elementLinkToForgotPassword={link('forgotpassword', t('RESET_PASSWORD', 'Reset password'))}
          useLoginByCellphone
          isPopup
        />
      )}
      {page === 'signup' && (
        <SignUpForm
          elementLinkToLogin={link('login', t('LOGIN', 'Login'))}
          useLoginByCellphone
          useChekoutFileds
          handleSuccessSignup={(user) => login({ user, token: user?.session?.access_token })}
          isPopup
          closeModal={onClose}
        />
      )}
      {page === 'forgotpassword' && (
        <ForgotPasswordForm elementLinkToLogin={link('login', t('LOGIN', 'Login'))} isPopup />
      )}
    </DialogOverlay>
  )
}

export default FavoriteAuthDialog
