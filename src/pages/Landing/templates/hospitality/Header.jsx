import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { menuPath } from '~/utils/siteSettings'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { themeColor } from '~/utils/themeColors'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { BrandLogo } from '../../chrome/Header/styles'
import { useHeaderNavigation } from '../../chrome/Header/useHeaderNavigation'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { useFranchiseStores } from '../../useFranchiseStores'
import { AnchorRoom, BarEnd, BrandName, MenuTrigger } from '../editorial/styles'
import { useLandOnSection } from '../editorial/useAnchors'
import { useAccount } from './Frame'
import { BarIn, LinkItem, Links, Top, Util, UtilIn, UtilLink } from './styles'
import { useAnchors, useSectionLink } from './useAnchors'

// the links of the header: the sections a visitor comes to order from or to look at (the stores have the bar over it)
const NAV = ['featured', 'deals', 'services', 'gallery']

/**
 * The header of the Hospitality home : a thin bar over it with "Find a location" (the stores' panel of this page, else
 * the page of all the stores) and "Sign in" (the access page, which sends the visitor back here; "My account" once signed in), and the
 * header with the brand's logo (or its name), a link to each section the page paints (the menu, catering, rewards, gift cards: a
 * link whose section is not there is not shown) and "Order now". The site's own navigation, when it has one, takes the place of
 * the links and the button; on a phone the links go into a sheet behind the menu button.
 */
export const HospitalityHeader = () => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const brand = useBrand()
  const stores = useFranchiseStores()
  const anchors = useAnchors()
  const linkOf = useSectionLink()
  const account = useAccount()
  useLandOnSection()
  const menu = menuPath(theme)
  const nav = anchors.filter(({ key }) => NAV.includes(key))
  // the menu is a section of the page when it paints one; else its link is the app's menu
  const menuHere = nav.some(({ key }) => key === 'featured')
  const builder = useHeaderNavigation({ anchors: nav.map((anchor) => ({ id: anchor.id, label: anchor.label, link: linkOf(anchor) })), menuLink: !menuHere })
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: themeColor(theme, 'background'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)
  const find = anchors.find(({ key }) => key === 'locations')
  const findLink = find ? linkOf(find) : { href: LOCATIONS_PATH, onClick: goTo(history, LOCATIONS_PATH) }

  return (
    <>
      <Util data-hospitality-util=''>
        <UtilIn>
          {stores.data?.length > 0 ? <UtilLink {...findLink}><Icon name='mapMarker' size='sm' aria-hidden='true' />{t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')}</UtilLink> : <span />}
          <UtilLink href={account.href} onClick={account.onClick}><Icon name='user' size='sm' aria-hidden='true' />{account.label}</UtilLink>
        </UtilIn>
      </Util>
      <Top data-landing-chrome='header'>
        <AnchorRoom />
        <BarIn>
          <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
            {logo ? <BrandLogo src={logo} alt={brand.name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{brand.name}</BrandName>}
          </Button>
          <Links aria-label={t('LANDING_MAIN_NAV', 'Main')}>
            {builder.custom
              ? builder.links
              : (
                <>
                  {!menuHere && <LinkItem href={menu} onClick={goTo(history, menu)}>{t('MENU', 'Menu')}</LinkItem>}
                  {nav.map((anchor) => {
                    const { href, onClick } = linkOf(anchor)
                    return <LinkItem key={anchor.id} href={href} onClick={onClick}>{anchor.label}</LinkItem>
                  })}
                </>
                )}
          </Links>
          <BarEnd>
            {builder.custom
              ? builder.order
              : <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>{t('ORDER_NOW', 'Order now')}</Button>}
            <MenuTrigger>{builder.trigger}</MenuTrigger>
          </BarEnd>
        </BarIn>
        {builder.sheet}
      </Top>
    </>
  )
}

export default HospitalityHeader
