import React, { Suspense, lazy } from 'react'
import { Redirect, useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { UserVerification as UserVerificationController } from '~components/components/UserVerification'
import { useSession } from '~components/contexts/SessionContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { lazyRetry } from '~/components/LazyRetry'
import { themeImage } from '~/utils/themeTokens'
import { safeInternalPath } from '~/utils/safeInternalPath'
import { siteName } from '~/utils/siteSettings'
import { entityLogo, getSiteLogoUrl } from '~/utils/siteBranding'
import { BUNDLED_IMAGES } from '~/utils/bundledImages'
import { Container } from './styles'
import { useVerificationFlow } from './useVerificationFlow'
import { USER_VERIFICATION_TEMPLATE_CLASSIC, userVerificationTemplate } from './userVerificationTemplate'

// The two designs of the page (components.user_verification.base.template) load when the theme asks for one: the other never
// reaches the customer.
const ClassicVerification = lazy(() => lazyRetry(() => import('./layouts/ClassicVerification')))
const ChecklistVerification = lazy(() => lazyRetry(() => import('./layouts/ChecklistVerification')))

// Where the customer was going when the page held them (the redirect to /verify leaves it in `location.state.from`), else
// where the route sends whoever has nothing left to verify.
export const verificationReturnPath = (location, fallback = '/') => safeInternalPath(location?.state?.from) ?? fallback

const UserVerificationUI = (props) => {
  const { done, fallbackTo } = props
  const [, t] = useLanguage()
  const theme = useTheme()
  const location = useLocation()
  const history = useHistory()
  const [orderState] = useOrder()
  const flow = useVerificationFlow(props)
  const template = userVerificationTemplate(theme)
  const returnTo = verificationReturnPath(location, fallbackTo)

  // nothing is left to verify: the classic page goes on to where the customer was going, the checklist says so and offers it
  if (done && !flow.current && template === USER_VERIFICATION_TEMPLATE_CLASSIC) return <Redirect to={returnTo} />

  // what the customer goes back to: the order they started, else the site
  const cart = Object.values(orderState?.carts || {}).find((item) => item?.products?.length > 0)
  const name = cart?.business?.name || siteName(theme) || ''
  const storeLogo = entityLogo(theme, cart?.business)
  const context = cart
    ? { kind: 'order', name, logo: storeLogo.src || null, logoPlate: storeLogo.plate, note: t('VERIFICATION_CONTEXT_ORDER', 'Your order is saved. Verify to continue it.') }
    : {
        kind: 'site',
        name,
        logo: getSiteLogoUrl(themeImage(theme, 'isotype'), BUNDLED_IMAGES.logos.isotype) || null,
        note: t('VERIFICATION_CONTEXT_SITE', 'Verify your account to start ordering.')
      }
  // (replace, not push: Back from the checkout must not come back to a page that has nothing left to ask)
  const view = { done: !!done && !flow.current, context, onReturn: () => history.replace(returnTo) }

  const Design = template === USER_VERIFICATION_TEMPLATE_CLASSIC ? ClassicVerification : ChecklistVerification
  return (
    <Suspense fallback={<Container aria-busy='true' data-doc-section='user-verification' />}>
      <Design flow={flow} view={view} />
    </Suspense>
  )
}

export const UserVerification = (props) => {
  const [{ user }] = useSession()
  const verifyProps = {
    ...props,
    includeResponse: true,
    UIComponent: UserVerificationUI
  }
  return (
    <UserVerificationController
      key={JSON.stringify([user?.id, user?.email])}
      {...verifyProps}
    />
  )
}
