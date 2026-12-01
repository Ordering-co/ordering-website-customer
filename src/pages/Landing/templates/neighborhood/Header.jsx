import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { brandGift } from '~/utils/franchiseBrand'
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
import { useStatusLine } from '../../sections/Locations'
import { AnchorRoom, BarEnd, BrandName, MenuTrigger } from '../editorial/styles'
import { useBrandLink } from '../editorial/Frame'
import { useLandOnSection } from '../editorial/useAnchors'
import { useOrderStore } from '../partyShoppe/useOrderStore'
import { BarIn, Nav, NavLink, Top, Util, UtilIn, UtilLink, UtilNav, Where } from './styles'
import { useAnchors, useSectionLink } from './useAnchors'

/**
 * The header of the Neighborhood home : a small bar over it with the shop the order starts at (its address and whether it is
 * open, `useOrderStore`) and "Gift cards" (only when the brand wrote its eGift card with a link that can be followed; there is no
 * setting for a franchising link, so none is shown), and the header with the brand's logo (or its name), a link to Menu, Catering, Perks
 * and Shops (each only when its section is painted) and "Start order", which goes to the order flow (`/order`, never the shops section: only the hero's button jumps there). The
 * site's own navigation, when it has one, takes the place of the links and the button; on a tablet and below the links go into a
 * sheet behind the menu button.
 */
export const NeighborhoodHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const anchors = useAnchors()
  const linkOf = useSectionLink()
  const brandLink = useBrandLink()
  const statusOf = useStatusLine()
  const { store } = useOrderStore()
  useLandOnSection()
  const menu = menuPath(theme)
  const gift = brandGift(theme)
  const giftLink = gift ? brandLink(gift.url) : null
  const status = store ? statusOf(store) : null

  // the menu is the first of the two sections that tell it (trending, the cards); else its link is the app's menu
  const menuAnchor = anchors.find(({ key }) => key === 'featured' || key === 'menu')
  const labels = { deals: t('LANDING_EDITORIAL_NAV_CATERING', 'Catering'), services: t('LANDING_NEIGHBORHOOD_NAV_PERKS', 'Perks'), locations: t('LANDING_NEIGHBORHOOD_NAV_SHOPS', 'Shops') }
  const nav = [
    menuAnchor && { ...menuAnchor, label: t('MENU', 'Menu') },
    ...Object.keys(labels).map((key) => anchors.find((anchor) => anchor.key === key)).filter(Boolean).map((anchor) => ({ ...anchor, label: labels[anchor.key] }))
  ].filter(Boolean)
  const builder = useHeaderNavigation({ anchors: nav.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuAnchor })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'surface_alt'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)

  return (
    <>
      {(store || giftLink) && (
        <Util data-neighborhood-util='' $links={!!giftLink}>
          <UtilIn>
            {store ? <Where>{[store.address, status?.text].filter(Boolean).join(' · ')}</Where> : <span />}
            {giftLink && (
              <UtilNav aria-label={t('LANDING_NEIGHBORHOOD_UTIL_NAV', 'Secondary')}>
                <UtilLink {...giftLink}>{t('LANDING_HOSPITALITY_NAV_GIFT', 'Gift cards')}</UtilLink>
              </UtilNav>
            )}
          </UtilIn>
        </Util>
      )}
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
                  {!menuAnchor && <NavLink href={menu} onClick={goTo(history, menu)}>{t('MENU', 'Menu')}</NavLink>}
                  {nav.map((anchor) => {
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
    </>
  )
}

export default NeighborhoodHeader
