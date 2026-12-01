import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { menuPath, siteName } from '~/utils/siteSettings'
import { MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageFooterVisible } from '~/utils/themePages'
import { themeVisible } from '~/utils/themeVisibility'
import { Footer as SiteFooter } from '~ui/src/components/Footer'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { profileUrl, whatsappUrl } from '../../chrome/Footer'
import { useFooterNavigation } from '../../chrome/Footer/useFooterNavigation'
import { goTo, jumpTo } from '../../chrome/navigate'
import { galleryPhotos, useStoreLanding } from '../../useStoreLanding'
import { directionsUrl } from '../../sections/Visit'
import { LANDING_HERO_ID } from '../shared/PhoneOrderBar'
import { addressLines, nativeLang, scheduleFacts, splitGallery, splitNative } from './facts'
import { useCapital, useText } from './parts'
import { useHoursRows, useLocale } from './useMagazine'
import { Foot, FootBase, FootColumns, FootHeading, FootName, FootNative, SiteContent, Wrap } from './styles'

/**
 * The footer of the magazine: the name set large (its suffix in another script, "一鍋", small beside it, as on the cover), then the hours, the address, the ways to order and the networks, the
 * site's own footer content (its legal links) and the base line. It takes the place of the app's footer on this page,
 * so it hides as that one does (`pages.landing.footer`, else `visibility.footer`).
 * @param {object} props
 * @param {number|string} props.store the store's id or slug
 * @param {string} [props.brandName] the name shown instead of the store's (the franchise's)
 * @param {string[]} [props.locations] the names of the franchise's stores: a column lists them in place of the store's hours and address
 */
export const MagazineFooter = ({ store, brandName, locations }) => {
  const t = useText()
  const capital = useCapital()
  const locale = useLocale()
  const theme = useTheme()
  const history = useHistory()
  const { width } = useWindowSize()
  const { isVisible } = usePageSections('landing')
  const { business, menu: menuRead } = useStoreLanding(store, ['menu'])
  const data = business.data
  const hours = useHoursRows(data)
  const pageFooter = pageFooterVisible(theme, 'landing', { mobile: typeof width === 'number' && width < MOBILE_WEB_MAX_WIDTH })

  const menu = menuPath(theme, settings)
  const name = splitNative(brandName || data?.name || siteName(theme))
  const { everyDay } = scheduleFacts(hours.rows, hours.closed)
  const address = String(data?.address || '').trim()
  const phone = String(data?.phone || data?.cellphone || '').trim()
  const hasPhotos = isVisible('gallery') && splitGallery(galleryPhotos(data).map((photo) => photo.file), { logo: data?.logo, aboutShown: isVisible('about') }).gallery.length > 0
  const socials = [
    { key: 'instagram', label: 'Instagram', url: profileUrl('instagram', data?.instagram_profile) },
    { key: 'facebook', label: 'Facebook', url: profileUrl('facebook', data?.facebook_profile) },
    { key: 'tiktok', label: 'TikTok', url: profileUrl('tiktok', data?.tiktok_profile) },
    { key: 'whatsapp', label: 'WhatsApp', url: whatsappUrl(data?.whatsapp_number) }
  ].filter(({ url }) => url)
  const { custom, navigationColumns, legalRow } = useFooterNavigation({ socials, Group: 'div', Title: FootHeading, List: 'ul' })
  if (pageFooter === null ? !themeVisible(theme, 'footer') : !pageFooter) return null

  const external = { target: '_blank', rel: 'noopener noreferrer' }
  const single = !locations?.length

  return (
    <Foot data-landing-chrome='footer'>
      <Wrap>
        <FootName>{name.latin}{name.native && <>{' '}<FootNative lang={nativeLang(name.native, locale) || undefined}>{name.native}</FootNative></>}</FootName>
        <FootColumns>
          {single && hours.rows.length > 0 && (
            <div>
              <FootHeading>{t('LANDING_HOURS', 'Hours')}</FootHeading>
              {everyDay
                ? <p>{capital(t('LANDING_EVERY_DAY', 'every day'))}<br />{hours.rows[0].hours}</p>
                : hours.rows.map((row) => <p key={row.days}>{capital(row.days)}<br />{row.hours}</p>)}
            </div>
          )}
          {single && (address || (custom && phone)) && (
            <div>
              <FootHeading>{address ? t('ADDRESS', 'Address') : t('PHONE', 'Phone')}</FootHeading>
              {address && (
                <>
                  <address>{addressLines(address).map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{line}</React.Fragment>)}</address>
                  <Button appearance='link' nativeButton={false} render={<a href={directionsUrl(data)} {...external} />}>{t('LANDING_GET_DIRECTIONS', 'Get directions')}</Button>
                </>
              )}
              {custom && phone && <p><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></p>}
            </div>
          )}
          {!single && (
            <div>
              <FootHeading>{t('LANDING_OUR_LOCATIONS', 'Our locations')}</FootHeading>
              <ul>{locations.map((location, index) => <li key={`${index}-${location}`}><p>{location}</p></li>)}</ul>
            </div>
          )}
          {custom
            ? navigationColumns
            : (
              <>
                <div>
                  <FootHeading>{t('LANDING_ORDER_BAR', 'Order')}</FootHeading>
                  <ul>
                    <li><a href={menu} onClick={goTo(history, menu)}>{t('LANDING_ORDER_ONLINE', 'Order online')}</a></li>
                    {isVisible('menu') && menuRead.data?.length > 0 && <li><a href='#landing-menu' onClick={jumpTo('landing-menu')}>{t('LANDING_THE_MENU', 'The menu')}</a></li>}
                    {hasPhotos && <li><a href='#landing-gallery' onClick={jumpTo('landing-gallery')}>{t('PHOTOS', 'Photos')}</a></li>}
                    {single && phone && <li><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></li>}
                  </ul>
                </div>
                {socials.length > 0 && (
                  <div>
                    <FootHeading>{t('LANDING_FOLLOW', 'Follow')}</FootHeading>
                    <ul>{socials.map(({ key, label, url }) => <li key={key}><a href={url} {...external}>{label}</a></li>)}</ul>
                  </div>
                )}
              </>
              )}
        </FootColumns>
        {legalRow}
        <SiteContent><SiteFooter bare isHome /></SiteContent>
        <FootBase>
          <p>{`© ${new Date().getFullYear()} ${name.latin}`}</p>
          <a href={`#${LANDING_HERO_ID}`} onClick={jumpTo(LANDING_HERO_ID)}>{t('LANDING_BACK_TO_TOP', 'Back to top')}</a>
        </FootBase>
      </Wrap>
    </Foot>
  )
}

export default MagazineFooter
