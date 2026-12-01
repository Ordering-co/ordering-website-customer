import React from 'react'
import { useTheme } from 'styled-components'
import { LogoutAction } from '~components/components/LogoutAction'
import { useEvent } from '~components/contexts/EventContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { singleStoreSlug } from '~/utils/singleStore'
import settings from '../../../../config'

// Sign out, from the account page itself (it was only in the side menu). The same controller as the menu's: it ends the
// session, and the customer goes home (or to the store of a single store site).
const ProfileLogoutUI = ({ handleLogoutClick, handleSuccessLogout, formState, appearance = 'outline', color = 'secondary' }) => {
  const [, t] = useLanguage()
  const onClick = () => {
    window.FB?.getLoginStatus?.((response) => {
      if (response.status === 'connected') window.FB?.logout()
    })
    const GoogleAuth = window?.gapi?.auth2?.getAuthInstance?.()
    if (GoogleAuth && GoogleAuth.isSignedIn.get()) {
      GoogleAuth.signOut().then(() => GoogleAuth.disconnect())
    }
    handleLogoutClick()
  }
  return (
    <Button
      type='button'
      color={color}
      appearance={appearance}
      size='md'
      loading={!!formState?.loading}
      data-doc-control='profile-logout'
      onClick={onClick}
    >
      <Icon name='logoutOutline' />
      {t('LOGOUT', 'Logout')}
    </Button>
  )
}

export const ProfileLogout = (props) => {
  const [events] = useEvent()
  const theme = useTheme()
  const slug = singleStoreSlug(theme, settings)
  const handleSuccessLogout = () => {
    events.emit('go_to_page', slug ? { page: 'business', params: { business_slug: slug } } : { page: 'home' })
  }
  return <LogoutAction {...props} UIComponent={ProfileLogoutUI} handleSuccessLogout={handleSuccessLogout} />
}
