import React from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { authPageLocation } from '~ui/src/components/AuthPage/authAccess'
import { goTo } from '../../chrome/navigate'
import { Band, Wrap } from './styles'

/**
 * The band of a section of the Hospitality home: `<section id="landing-<name>">` named by the h2 whose id is `landing-<name>-title`.
 * `tone`: `paper` (the page) or `grey` (the quiet band). The loading bar and the failed read are the editorial's
 * (`Skeleton`, `ReadError`: templates/editorial/Frame.jsx).
 */
export const Section = ({ name, tone = 'paper', children }) => (
  <Band id={`landing-${name}`} data-landing-section={name} aria-labelledby={`landing-${name}-title`} $tone={tone}>
    <Wrap>{children}</Wrap>
  </Band>
)

/**
 * The visitor's way in: "Sign in" (the access page, which sends them back here) or "My account" once signed in.
 * `{ href, onClick, label }`, shared by the header and the rewards block.
 */
export const useAccount = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const { pathname, search, hash } = useLocation()
  const [{ auth, user }] = useSession()
  const signedIn = !!auth && !user?.guest_id
  const href = signedIn ? '/profile' : authPageLocation({ volver: `${pathname}${search}${hash}` })
  return { href, onClick: goTo(history, href), label: signedIn ? t('MY_ACCOUNT', 'My Account') : t('SIGN_IN', 'Sign in') }
}
