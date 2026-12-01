import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { AddressList } from '~ui/src/components/AddressList'
import { SavedPlaces } from './styles'

// The saved places of the profile (the list of addresses, in the design the theme chose for it). It is its own file so
// the profile's views load it only when it is opened: the address list brings its maps and forms.
const ProfileSavedPlaces = ({ addresses }) => {
  const [, t] = useLanguage()
  return (
    <SavedPlaces>
      <AddressList isModal addressList={addresses} isProfile titleAs='h1' title={t('PROFILE_ADDRESSES', 'Addresses')} />
    </SavedPlaces>
  )
}

export default ProfileSavedPlaces
