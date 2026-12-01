import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { LoginForm } from '~ui/src/components/LoginForm'
import { SignUpForm } from '~ui/src/components/SignUpForm'
import { ForgotPasswordForm } from '~ui/src/components/ForgotPasswordForm'
import { themeVisible } from '~/utils/themeVisibility'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AUTH_WINDOW_WIDTH } from '~ui/src/components/LoginForm/authWindow'
import { FavoriteSlot } from './cardStyles'

/**
 * The favorite heart of a store card of the grid and of the showcase, what `BusinessController`'s card has: a signed-in
 * customer toggles it (`handleFavoriteBusiness` of the submodule's controller), a guest gets the login first. The theme
 * hides it with `visibility.business_card.favorite`. Props are the controller's: `businessState`,
 * `handleFavoriteBusiness`; the heart answers no tap (and keeps the focus)
 * while its request is on its way.
 */
export const StoreFavorite = ({ businessState, handleFavoriteBusiness }) => {
  const theme = useTheme()
  const { openAuth } = useAuthEntry()
  const [, t] = useLanguage()
  const [{ auth }, { login }] = useSession()
  const [page, setPage] = useState(null)
  const [busy, setBusy] = useState(false)
  if (!themeVisible(theme, 'business_card.favorite')) return null
  const favorite = !!businessState?.business?.favorite

  // while the request is on its way the heart is off: a second tap would send it again
  const toggle = async () => {
    // the access page when the theme uses it; else the window
    if (!auth) return openAuth('login') ? undefined : setPage('login')
    setBusy(true)
    try { await handleFavoriteBusiness?.(!favorite) } finally { setBusy(false) }
  }
  const goTo = (to) => (event) => {
    event.preventDefault()
    setPage(to)
  }
  const link = (to, label) => <a onClick={goTo(to)} href='#'>{label}</a>

  return (
    <FavoriteSlot>
      <Button favorite bleed aria-pressed={favorite} aria-label={t('FAVORITE', 'Favorite')} loading={busy} onClick={toggle} data-doc-control='favorite-business-toggle' data-doc-favorite={String(favorite)}>
        <Icon name={favorite ? 'heartFilled' : 'heartOutline'} aria-hidden='true' />
      </Button>
      {page && (
        <DialogOverlay open onClose={() => setPage(null)} width={AUTH_WINDOW_WIDTH}>
          {page === 'login' && (
            <LoginForm
              handleSuccessLogin={(user) => user && setPage(null)}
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
              closeModal={() => setPage(null)}
            />
          )}
          {page === 'forgotpassword' && (
            <ForgotPasswordForm elementLinkToLogin={link('login', t('LOGIN', 'Login'))} isPopup />
          )}
        </DialogOverlay>
      )}
    </FavoriteSlot>
  )
}
