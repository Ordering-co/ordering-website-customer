import React from 'react'
import { useLocation } from 'react-router-dom'
import { HelmetTags } from '../../components/HelmetTags'

import { useEvent } from '~components/contexts/EventContext'
import { ResetPassword as ResetPasswordController } from '~ui/src/components/ResetPassword'

export const ResetPassword = (props) => {
  const [events] = useEvent()
  const { search } = useLocation()
  // by name, in any order, with anything else the address carries (the link of the email is ?code=…&random=…)
  const params = new URLSearchParams(search)
  const codeString = params.get('code') || undefined
  const randomString = params.get('random') || undefined

  const resetPasswordProps = {
    ...props,
    code: codeString,
    random: randomString,
    redirectResetPassword: ({ code, random }) => {
      events.emit('go_to_page', {
        page: 'reset_password',
        search: `?code=${code}&random=${random}`
      })
    }
  }
  return (
    <>
      <HelmetTags page='resetpassword' />
      <ResetPasswordController {...resetPasswordProps} />
    </>
  )
}

export default ResetPassword
