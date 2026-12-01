import React from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { inkSurface } from '~/utils/themeColors'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSession } from '~components/contexts/SessionContext'
import { authPageLocation } from '~ui/src/components/AuthPage/authAccess'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { BrandLogo } from '../../chrome/Header/styles'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { AnchorRoom, BarEnd, BarInner, BrandName, MenuTrigger, Nav } from '../editorial/styles'
import { useLandOnSection } from '../editorial/useAnchors'
import { shopLabel } from '../partyShoppe/text'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { Lead, SignIn, Top, Where } from './styles'

/**
 * The header of the Deals home : the carbon bar with the brand's logo (or its name), the shop the order starts at
 * ("Ordering from: Troy · change", the same shop the order box starts at, `useOrderStore`; "change" is the store selector),
 * "Sign in" (the access page, which sends the visitor back here; "My account" once signed in) and "Start order". The cart is the
 * app's own and is not repeated here. The site's own navigation, when it has one, takes the place of the order button and adds its
 * links, which on a phone go into a sheet behind the menu button.
 */
export const DealsHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { pathname, search, hash } = useLocation()
  const [{ auth, user }] = useSession()
  const brand = useBrand()
  const selector = useStoreSelector()
  const { store } = useOrderStore()
  useLandOnSection()
  const menu = menuPath(theme)
  const builder = useHeaderNavigation({ color: 'inverse' })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: inkSurface(theme), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)
  const signedIn = !!auth && !user?.guest_id
  const account = signedIn ? '/profile' : authPageLocation({ volver: `${pathname}${search}${hash}` })

  return (
    <Top data-landing-chrome='header'>
      <AnchorRoom />
      <BarInner>
        <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
          {logo ? <BrandLogo src={logo} alt={brand.name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{brand.name}</BrandName>}
        </Button>
        {store && (
          <Where data-deals-where=''>
            <Icon name='mapMarker' aria-hidden='true' />
            <span>
              <Lead>{t('LANDING_DEALS_ORDERING_FROM', 'Ordering from:')} </Lead>
              <b>{shopLabel(store)}</b> · <a href={selector.href} onClick={selector.onLinkClick} aria-label={t('CHANGE_STORE', 'Change store')}>{t('CHANGE', 'Change')}</a>
            </span>
          </Where>
        )}
        {builder.custom && <Nav aria-label={t('LANDING_MAIN_NAV', 'Main')}>{builder.links}</Nav>}
        <BarEnd>
          <SignIn href={account} onClick={goTo(history, account)}>{signedIn ? t('MY_ACCOUNT', 'My Account') : t('SIGN_IN', 'Sign in')}</SignIn>
          {builder.custom
            ? builder.order
            : <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>{t('LANDING_START_ORDER_SHORT', 'Start order')}</Button>}
          {builder.custom && <MenuTrigger>{builder.trigger}</MenuTrigger>}
        </BarEnd>
      </BarInner>
      {builder.sheet}
    </Top>
  )
}

export default DealsHeader
