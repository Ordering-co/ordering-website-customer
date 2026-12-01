import React from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { appStoreUrl, menuPath, playStoreUrl, smartBanner } from '~/utils/siteSettings'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { inkSurface, themeColor } from '~/utils/themeColors'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageFooterVisible } from '~/utils/themePages'
import { themeVisible } from '~/utils/themeVisibility'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Footer as SiteFooter } from '~ui/src/components/Footer'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { profileUrl, whatsappUrl } from '../../chrome/Footer'
import { useFooterNavigation } from '../../chrome/Footer/useFooterNavigation'
import { Bar, Column, Columns, Legal, LocationList, SiteContent } from '../../chrome/Footer/styles'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { CONTACT_PATH } from '../../../InnerPages/routes'
import { useMainStore } from '../../useFranchiseStores'
import { useStoreLanding } from '../../useStoreLanding'
import { LogoPlate } from '../shared/LogoPlate'
import { Apps, Badge, FootBrand, FootTitle } from './styles'
import { useAnchorLink, useAnchors } from './useAnchors'

const dial = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`

/**
 * The footer of the editorial home, which the Party Shoppe home uses too : `anchors` are the links to the sections of the
 * page (`useAnchors` of each home), `menuKeys` and `companyKeys` the keys of those in each column, `inverse` the black one (the
 * editorial's, the default) or the page's own surface, and `before` what goes over it when it paints. Black, the brand's logo made for a dark ground (else on its plate), the main store's
 * address and phone, the links to the sections of the page, to the order flow and (`contact`, only the editorial's: implementation notes) to Contact, the networks, the app's badges (only
 * when the site has the app's ids) and the site's own footer content with its legal links. The site's own navigation, when
 * it has one, takes the place of the link columns. It takes the place of the app's footer on this page, so it hides as that
 * one does (`pages.landing.footer`, else `visibility.footer`).
 */
export const HomeFooter = ({ anchors, menuKeys = ['featured', 'deals'], companyKeys = ['about', 'locations'], contact = false, inverse = true, before = null }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { pathname } = useLocation()
  const { width } = useWindowSize()
  const brand = useBrand()
  const linkOf = useAnchorLink()
  const { store } = useMainStore()
  const business = useStoreLanding(store, ['business']).business.data
  const menu = menuPath(theme)
  const { appleId, androidId } = smartBanner(theme, settings)

  const pageFooter = pageFooterVisible(theme, 'landing', { mobile: typeof width === 'number' && width < MOBILE_WEB_MAX_WIDTH })
  const socials = [
    { key: 'facebook', label: 'Facebook', url: profileUrl('facebook', business?.facebook_profile) },
    { key: 'instagram', label: 'Instagram', url: profileUrl('instagram', business?.instagram_profile) },
    { key: 'tiktok', label: 'TikTok', url: profileUrl('tiktok', business?.tiktok_profile) },
    { key: 'whatsapp', label: 'WhatsApp', url: whatsappUrl(business?.whatsapp_number) }
  ].filter(({ url }) => url)
  const { custom, navigationColumns, legalRow } = useFooterNavigation({ socials })

  if (pageFooter === null ? !themeVisible(theme, 'footer') : !pageFooter) return null

  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background: inverse ? inkSurface(theme) : themeColor(theme, 'background'), fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : brand.logo)
  const address = String(business?.address || '').trim()
  const phone = String(business?.phone || business?.cellphone || '').trim()
  const link = (anchor) => {
    const { href, onClick, current } = linkOf(anchor)
    return <li key={anchor.id}><a href={href} onClick={onClick} aria-current={current}>{anchor.label}</a></li>
  }
  const inMenu = anchors.filter(({ key }) => menuKeys.includes(key))
  const inCompany = anchors.filter(({ key }) => companyKeys.includes(key))

  return (
    <>
      {before}
      <Bar data-landing-chrome='footer' $band $tone={inverse ? 'inverse' : undefined}>
        <Columns $grid $brand data-footer-links=''>
          <FootBrand>
            <LogoPlate
              key={logo} logo={logo} name={brand.name} kind='screen'
              background={themedLogo.src ? themedLogo.plate || themedLogo.surface : undefined}
              data-logo-plate={themedLogo.plate ? 'surface' : undefined}
            />
            {(address || phone) && (
              <address>
                {address}
                {address && phone && <br />}
                {phone && <a href={dial(phone)}>{phone}</a>}
              </address>
            )}
            {(appleId || androidId) && (
              <Apps>
                {appleId && (
                  <Badge $inverse={inverse} href={appStoreUrl(appleId)} target='_blank' rel='noopener noreferrer' aria-label={t('LANDING_APP_STORE_LABEL', 'Download on the App Store')}>
                    {t('LANDING_EDITORIAL_APP_STORE_PRE', 'Download on the')}<b>App Store</b>
                  </Badge>
                )}
                {androidId && (
                  <Badge $inverse={inverse} href={playStoreUrl(androidId)} target='_blank' rel='noopener noreferrer' aria-label={t('LANDING_PLAY_STORE_LABEL', 'Get it on Google Play')}>
                    {t('LANDING_EDITORIAL_PLAY_STORE_PRE', 'Get it on')}<b>Google Play</b>
                  </Badge>
                )}
              </Apps>
            )}
          </FootBrand>
          {custom
            ? navigationColumns
            : (
              <>
                <Column>
                  <FootTitle>{t('MENU', 'Menu')}</FootTitle>
                  <LocationList>
                    <li><a href={menu} onClick={goTo(history, menu)}>{t('LANDING_ORDER_ONLINE', 'Order online')}</a></li>
                    {inMenu.map(link)}
                  </LocationList>
                </Column>
                {inCompany.length > 0 && (
                  <Column>
                    <FootTitle>{t('LANDING_EDITORIAL_FOOTER_COMPANY', 'Company')}</FootTitle>
                    <LocationList>{inCompany.map(link)}</LocationList>
                  </Column>
                )}
                {contact && (
                  <Column>
                    <FootTitle>{t('LANDING_EDITORIAL_FOOTER_HELP', 'Help')}</FootTitle>
                    <LocationList>
                      <li><a href={CONTACT_PATH} onClick={goTo(history, CONTACT_PATH)} aria-current={pathname === CONTACT_PATH ? 'page' : undefined}>{t('LANDING_EDITORIAL_CONTACT_US', 'Contact us')}</a></li>
                    </LocationList>
                  </Column>
                )}
                {socials.length > 0 && (
                  <Column>
                    <FootTitle>{t('LANDING_FOLLOW_US', 'Follow')}</FootTitle>
                    <LocationList>
                      {socials.map(({ key, label, url }) => (
                        <li key={key}>
                          <Button appearance='plain' nativeButton={false} render={<a href={url} target='_blank' rel='noopener noreferrer' />}>
                            <Icon name={key} size='md' />
                            {label}
                          </Button>
                        </li>
                      ))}
                    </LocationList>
                  </Column>
                )}
              </>
              )}
        </Columns>
        {legalRow && <div data-footer-links=''>{legalRow}</div>}
        <SiteContent data-footer-links='' $inverse={inverse}>
          <SiteFooter bare isHome />
        </SiteContent>
        <Legal>{`© ${new Date().getFullYear()} ${brand.name}`}</Legal>
      </Bar>
    </>
  )
}

/** The editorial's footer: the links of its sections (the menu, the deals; the story, the stores). */
// The inner pages (Contact, Our story, Franchising) exist only on the editorial home's site (InnerPages/routes.js)
export const EditorialFooter = () => <HomeFooter anchors={useAnchors()} companyKeys={['about', 'locations', 'franchising']} contact />

export default EditorialFooter
