import React, { useState } from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { UserFormDetailsUI } from '~ui/src/components/UserFormDetails'
import { PROFILE_ROWS, withoutRow } from '../UserFormDetails/profileChanges'
import { Icon } from '~ui/src/design-system/components/Icon'
import { ProfileLogout } from './ProfileLogout'
import { fieldLabel, useProfileRequirements } from './useProfileRequirements'
import { ClassicGrid, ClassicAside, ClassicMain, AccountCard, SessionBlock, MissingNote } from './classicStyles'

// The account of the classic profile, refined : the photo to one side and one card with the form, a label
// over every field, the name in a group with the note of how the store will see it, the password as its own row and one
// Save changes that says when there is nothing to save. The form is the same as ever (`UserFormDetailsUI`, its `form`
// mode): its validation, its phone and its API are the ones the checkout uses.
export const ProfileClassic = ({ props, detailsProps, photoCard, user }) => {
  const { cleanFormState, formState } = props
  const [, t] = useLanguage()
  const { required, missing } = useProfileRequirements(user)
  const [formKey, setFormKey] = useState(0)
  const guest = !!user?.guest_id

  // Discard: what was typed goes, and the fields come back with what is saved
  const discard = () => {
    const changes = Object.keys(PROFILE_ROWS).reduce((rest, row) => withoutRow(rest, row), formState?.changes)
    cleanFormState({ changes })
    setFormKey((value) => value + 1)
  }

  return (
    <ClassicGrid>
      {photoCard && <ClassicAside>{photoCard}</ClassicAside>}
      <ClassicMain>
        {missing.length > 0 && (
          <MissingNote role='status' data-doc-control='profile-missing'>
            <Icon name='warning' />
            <span>{t('PROFILE_MISSING_TO_ORDER', 'To order, you are missing:')} <b>{missing.map((field) => fieldLabel(t, field)).filter(Boolean).join(', ')}</b></span>
          </MissingNote>
        )}
        <AccountCard className='user-form'>
          <UserFormDetailsUI
            key={formKey}
            {...props}
            {...detailsProps}
            profileMode='form'
            profileRequired={required}
            onProfileCancel={discard}
          />
        </AccountCard>
        {!guest && (
          <SessionBlock aria-label={t('PROFILE_SECTION_SESSION', 'Session')}>
            <ProfileLogout appearance='outline' color='secondary' />
          </SessionBlock>
        )}
      </ClassicMain>
    </ClassicGrid>
  )
}
