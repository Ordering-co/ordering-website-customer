import React from 'react'
import { Redirect, useLocation } from 'react-router-dom'

export const LegacyResetPasswordRedirect = () => {
  const { search } = useLocation()
  return <Redirect to={{ pathname: '/password/reset', search }} />
}

export default LegacyResetPasswordRedirect
