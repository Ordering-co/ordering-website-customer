import React, { useEffect, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { themeColor } from '~/utils/themeColors'
import { themeVisible } from '~/utils/themeVisibility'
import { useSession } from '~components/contexts/SessionContext'
import { HeaderCartButton } from '~ui/src/components/HeaderOption/HeaderCartButton'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { BrandLogo } from '../../chrome/Header/styles'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { MarketplaceCart } from '../../sections/MarketplaceHeader/MarketplaceCart'
import { AnchorRoom, BrandName } from '../editorial/styles'
import { useLandOnSection } from '../editorial/useAnchors'
import { useAccount } from '../hospitality/Frame'
import { BarEnd, BarIn, MenuSlot, Top } from './styles'
import { useAnchorLink, useAnchors } from './useAnchors'

// The app's own cart (its popover or dialog, the same as the marketplace's header), which needs the browser: the server and the first
// render paint its disabled button, so the markup is the same and the cart takes its place once mounted.
const Cart = () => {
  const theme = useTheme()
  const [{ auth }] = useSession()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!themeVisible(theme, 'header.cart')) return null
  return mounted ? <MarketplaceCart auth={auth} visible /> : <HeaderCartButton disabled />
}

/**
 * The header of the Daypart home : minimal and centered. At the start the menu button, at every width, which opens the
 * sheet with a link to each section the page paints and to the existing pages (the menu when the page has no section for it, the
 * page of all the locations); at the middle the brand's logo (or its name); at the end the visitor's account (the access page,
 * which sends them back here; "My account" once signed in) and the app's own cart, untouched. The site's own navigation, when it has
 * one, takes the sheet's place.
 */
export const DaypartHeader = () => {
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const anchors = useAnchors()
  const linkOf = useAnchorLink()
  const account = useAccount()
  useLandOnSection()
  // the menu is a section of the page when it paints one; else its link is the app's menu
  const menuHere = anchors.some(({ key }) => key === 'featured')
  const builder = useHeaderNavigation({ anchors: anchors.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuHere })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'surface_alt'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)

  return (
    <Top data-landing-chrome='header'>
      <AnchorRoom />
      <BarIn>
        <MenuSlot>{builder.trigger}</MenuSlot>
        <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
          {logo ? <BrandLogo src={logo} alt={brand.name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{brand.name}</BrandName>}
        </Button>
        <BarEnd>
          <Button appearance='ghost' color='neutral' shape='icon' nativeButton={false} render={<a href={account.href} />} onClick={account.onClick} aria-label={account.label}>
            <Icon name='user' size='md' aria-hidden='true' />
          </Button>
          <Cart />
        </BarEnd>
      </BarIn>
      {builder.sheet}
    </Top>
  )
}

export default DaypartHeader
