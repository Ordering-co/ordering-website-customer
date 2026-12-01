import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { themeColor } from '~/utils/themeColors'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { BrandLogo } from '../../chrome/Header/styles'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { AnchorRoom, BarEnd, BrandName, MenuTrigger } from '../editorial/styles'
import { useLandOnSection } from '../editorial/useAnchors'
import { BarIn, Nav, NavLink, Top } from './styles'
import { useAnchors, useSectionLink } from './useAnchors'

/**
 * The header of the Mosaic home: white, the brand's logo (or its name), the links to the sections the page paints in a
 * cream pill (a link whose section is not there is not shown) and "Start order", which goes to the order flow (`/order`:
 * that flow picks the store; only the hero's button jumps to the locator). The site's own navigation, when it has one, takes the
 * place of the links and the button; on a tablet and below the links go into a sheet behind the menu button.
 */
export const MosaicHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const anchors = useAnchors()
  const linkOf = useSectionLink()
  useLandOnSection()
  const menu = menuPath(theme)
  // the menu is a section of the page when it paints one; else its link is the app's menu
  const menuHere = anchors.some(({ key }) => key === 'featured')
  const builder = useHeaderNavigation({ anchors: anchors.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuHere })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'background'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)

  return (
    <Top data-landing-chrome='header'>
      <AnchorRoom />
      <BarIn>
        <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
          {logo ? <BrandLogo src={logo} alt={brand.name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{brand.name}</BrandName>}
        </Button>
        <Nav aria-label={t('LANDING_MAIN_NAV', 'Main')}>
          {builder.custom
            ? builder.links
            : (
              <>
                {!menuHere && <NavLink href={menu} onClick={goTo(history, menu)}>{t('MENU', 'Menu')}</NavLink>}
                {anchors.map((anchor) => {
                  const { href, onClick } = linkOf(anchor)
                  return <NavLink key={anchor.id} href={href} onClick={onClick}>{anchor.label}</NavLink>
                })}
              </>
              )}
        </Nav>
        <BarEnd>
          {builder.custom
            ? builder.order
            : <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>{t('LANDING_START_ORDER_SHORT', 'Start order')}</Button>}
          <MenuTrigger>{builder.trigger}</MenuTrigger>
        </BarEnd>
      </BarIn>
      {builder.sheet}
    </Top>
  )
}

export default MosaicHeader
