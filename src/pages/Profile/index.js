import React from 'react'
import { useLocation } from 'react-router-dom'
import { useConfig } from '~components/contexts/ConfigContext'
import { HelmetTags } from '../../components/HelmetTags'

import { UserProfileForm as UserProfileFormOriginal } from '~ui/src/components/UserProfileForm'
import { useWindowSize } from '~ui/hooks/useWindowSize'

// The profile's views with their own content; any other (none: /profile, the
// header's link) shows the account's form
const PROFILE_VIEWS = ['account', 'notifications', 'language', 'savedPlaces', 'students']

export const Profile = (props) => {
  const windowSize = useWindowSize()
  const { search } = useLocation()
  const searchParams = new URLSearchParams(search)
  const searchView = searchParams.get('view') || ''
  const [{ configs }] = useConfig()
  // the students are a module of the site: a link to them on a site without it (a saved address) is the account's
  const hasView = searchView !== 'students' || configs?.school_module_enabled?.value === '1'
  // a view without its own content is the account's (its title and photo
  // too), as the form below already shows it
  const view = PROFILE_VIEWS.includes(searchView) && hasView ? searchView : 'account'

  const profileProps = {
    ...props,
    view,
    refreshSessionUser: true,
    showLogout: true,
    hideOptions: windowSize.width < 576
  }

  return (
    <>
      <HelmetTags page='profile' />
      <UserProfileFormOriginal {...profileProps} />
    </>
  )
}

export default Profile
