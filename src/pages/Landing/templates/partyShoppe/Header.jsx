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
import { useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { AnchorRoom, Bar, BarEnd, BarInner, BrandName, MenuTrigger, Nav, NavLink } from '../editorial/styles'
import { useAnchorLink, useLandOnSection } from '../editorial/useAnchors'
import { MiniStore, NavCount } from './styles'
import { shopLabel } from './text'
import { useAnchors } from './useAnchors'
import { useOrderStore } from './useOrderStore'

/**
 * The header of the Party Shoppe home: white, the brand's logo (or its name), the links to the sections the page paints (the
 * menu, the party trays, the stores with their number, the story), the shop the order starts at and "Start order". The site's
 * own navigation, when it has one, takes the place of the links; on a phone the links go into a sheet behind the menu button.
 */
export const PartyHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const anchors = useAnchors()
  const linkOf = useAnchorLink()
  const selector = useStoreSelector()
  const { store } = useOrderStore()
  useLandOnSection()
  const menu = menuPath(theme)
  const menuHere = anchors.some((anchor) => anchor.key === 'featured')
  const builder = useHeaderNavigation({ anchors: anchors.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuHere })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'background'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)

  return (
    <Bar data-landing-chrome='header'>
      <AnchorRoom />
      <BarInner>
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
                  const { href, onClick, current } = linkOf(anchor)
                  return (
                    <NavLink key={anchor.id} href={href} onClick={onClick} aria-current={current}>
                      {anchor.label}
                      {anchor.count > 0 && <NavCount>{anchor.count}</NavCount>}
                    </NavLink>
                  )
                })}
              </>
              )}
        </Nav>
        <BarEnd>
          {store && !builder.custom && (
            <MiniStore href={selector.href} onClick={selector.onLinkClick} data-party-mini-store=''>
              {t('LANDING_PARTY_YOUR_SHOP', 'Your shop')}
              <b>{shopLabel(store)}</b>
            </MiniStore>
          )}
          {builder.custom
            ? builder.order
            : <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>{t('LANDING_START_ORDER_SHORT', 'Start order')}</Button>}
          <MenuTrigger>{builder.trigger}</MenuTrigger>
        </BarEnd>
      </BarInner>
      {builder.sheet}
    </Bar>
  )
}

export default PartyHeader
