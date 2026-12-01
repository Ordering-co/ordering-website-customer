import React from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { useLanguage } from '~components/contexts/LanguageContext'
import { themeControlHeight } from '~/utils/themeTokens'
import { InputGroup } from './styles'
import { ErrorMsg } from '~ui/src/components/InputPhoneNumber/styles'
import { ControlSkeleton, FormFoot, LiveNote, NameGrid, PasswordRow, ProfileGroup, ProfileSkeletonFrame } from './profileStyles'

// the classic profile's form while the project's validation fields load (they decide which fields the
// account asks). The groups of the real form (`profileForm` of UserFormDetailsUI: your name, contact, password) with
// their titles, a label and a field of the control's own height for each, so nothing jumps when the fields arrive. The
// name, the email and the phone are what almost every project asks; a field it does not ask is not reserved.
// `phone`: the phone field keeps the line of its error under the control (the real one reserves it)
const Field = ({ control, phone }) => (
  <InputGroup>
    <label><Skeleton inline width='30%' /></label>
    <ControlSkeleton $height={control}><Skeleton inline height='100%' /></ControlSkeleton>
    {phone && <ErrorMsg aria-hidden='true' />}
  </InputGroup>
)

export const ProfileFormSkeleton = ({ showPassword }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const control = themeControlHeight(theme, 'input')
  const button = themeControlHeight(theme, 'button')
  return (
    <ProfileSkeletonFrame aria-busy='true' data-doc-section='profile-form-skeleton'>
      <ProfileGroup aria-hidden='true'>
        <h2>{t('PROFILE_GROUP_NAME', 'Your name')}</h2>
        <NameGrid><Field control={control} /><Field control={control} /></NameGrid>
        <LiveNote><Skeleton inline width='60%' /></LiveNote>
      </ProfileGroup>
      <ProfileGroup aria-hidden='true'>
        <h2>{t('PROFILE_GROUP_CONTACT', 'Contact')}</h2>
        <Field control={control} />
        <Field control={control} phone />
      </ProfileGroup>
      {showPassword && (
        <ProfileGroup aria-hidden='true'>
          <h2>{t('PASSWORD', 'Password')}</h2>
          <PasswordRow>
            <span><Skeleton inline width='6em' /></span>
            <Skeleton inline width='9em' height={themeControlHeight(theme, 'button', 'sm')} />
          </PasswordRow>
        </ProfileGroup>
      )}
      <FormFoot aria-hidden='true' data-state='idle'>
        <Skeleton inline width='9em' height={button} />
      </FormFoot>
    </ProfileSkeletonFrame>
  )
}
