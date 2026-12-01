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
import { AnchorRoom, Bar, BarEnd, BarInner, BrandName, MenuTrigger, Nav, NavLink } from './styles'
import { useAnchorLink, useAnchors, useLandOnSection } from './useAnchors'

/**
 * The header of the editorial home: white, the brand's logo (or its name), a wide row of links to the sections the page
 * paints (the menu, the stores, the story, the catering) and "Order now". The site's own navigation, when it has one,
 * takes the place of the links and the button; on a phone the links go into a sheet behind the menu button.
 */
export const EditorialHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const anchors = useAnchors()
  const linkOf = useAnchorLink()
  useLandOnSection()
  const menu = menuPath(theme)
  // the menu is a section of the page when it paints one; else its link is the app's menu
  const menuHere = anchors.some((anchor) => anchor.key === 'featured')
  const builder = useHeaderNavigation({ anchors: anchors.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuHere })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'background'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)
  const name = brand.name

  return (
    <Bar data-landing-chrome='header'>
      <AnchorRoom />
      <BarInner>
        <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
          {logo ? <BrandLogo src={logo} alt={name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{name}</BrandName>}
        </Button>
        <Nav aria-label={t('LANDING_MAIN_NAV', 'Main')}>
          {builder.custom
            ? builder.links
            : (
              <>
                {!menuHere && <NavLink href={menu} onClick={goTo(history, menu)}>{t('MENU', 'Menu')}</NavLink>}
                {anchors.map((anchor) => {
                  const { href, onClick, current } = linkOf(anchor)
                  return <NavLink key={anchor.id} href={href} onClick={onClick} aria-current={current}>{anchor.label}</NavLink>
                })}
              </>
              )}
        </Nav>
        <BarEnd>
          {builder.custom
            ? builder.order
            : <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>{t('ORDER_NOW', 'Order now')}</Button>}
          <MenuTrigger>{builder.trigger}</MenuTrigger>
        </BarEnd>
      </BarInner>
      {builder.sheet}
    </Bar>
  )
}

export default EditorialHeader
