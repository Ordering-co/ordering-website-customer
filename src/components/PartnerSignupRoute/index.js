import React from 'react'
import { Redirect } from 'react-router-dom'
import { isPartnerSignupAllowed } from '../../utils/partnerSignup'

/**
 * The page of a partner sign up ('/signup_business', '/signup-driver'): it
 * shows its form only when the project allows it (`isPartnerSignupAllowed`),
 * like the sign up form's links. While the settings load it shows nothing, so
 * the form never flashes; when they do not allow it, the visitor goes to
 * `redirectTo`.
 */
export const PartnerSignupRoute = ({ kind, configs, loading, redirectTo, children }) => {
  if (loading) return null
  if (!isPartnerSignupAllowed(configs, kind)) return <Redirect to={redirectTo} />
  return children
}
