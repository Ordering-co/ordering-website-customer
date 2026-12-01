import React, { useRef } from 'react'
import { Redirect, useLocation } from 'react-router-dom'

/**
 * `<Redirect to='/verify' />` that remembers where the customer was going: the page that holds them until they verify
 * reads it from `location.state.from` to take them back (the checkout they came from, not the home).
 */
export const VerifyRedirect = () => {
  const location = useLocation()
  return <Redirect to={{ pathname: '/verify', state: { from: location } }} />
}

/**
 * The /verify route. While something is left to verify (`required`) it is the page. Once the customer has verified it all
 * on this page it stays (`done`), so the page can say so and offer the way back; one who logs out, or who had nothing to
 * verify, goes to `fallbackTo`.
 */
export const VerifyRoute = ({ required, auth, Page, fallbackTo }) => {
  const wasRequired = useRef(false)
  if (required) wasRequired.current = true
  if (required || (wasRequired.current && auth)) return <Page done={!required} fallbackTo={fallbackTo} />
  return <Redirect to={fallbackTo} />
}
