import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { menuPath, siteName } from '~/utils/siteSettings'
import { getThemeCss, MOBILE_WEB_MAX_WIDTH } from '~/utils/themeCss'
import { pageFooterVisible } from '~/utils/themePages'
import { themeVisible } from '~/utils/themeVisibility'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Footer as SiteFooter } from '~ui/src/components/Footer'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { useStoreLanding } from '../../useStoreLanding'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { inkSurface } from '~/utils/themeColors'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { LogoPlate } from '../../templates/shared/LogoPlate'
import { directionsUrl } from '../../sections/Visit'
import { goTo } from '../navigate'
import { useFooterNavigation } from './useFooterNavigation'
import { BrandLogo, BrandName, Bar, Band, BandBrand, BandLine, BandName, Column, ColumnTitle, Columns, HoursList, HoursNote, Legal, LocationList, SiteContent, Socials, TodayMark } from './styles'

// the columns of the band layout and their default order: the ways to order, the hours, where to find the store (or its locations), the networks
const BAND_COLUMNS = ['order', 'hours', 'find', 'social']

// Where a store's profile of each network lives, for a profile saved as a handle
const PROFILE_BASES = {
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/@'
}
const HANDLE = /^[\w.-]+$/
// a domain saved without its scheme: `www.instagram.com` or `facebook.com/foo` (a bare `foo.bar` is a handle)
const BARE_DOMAIN = /^(www\.[\w-]+(\.[\w-]+)+|[\w-]+(\.[\w-]+)+\/)\S*$/i

/** The profile's URL from what the store saved (a link, a domain or a handle); null when it is neither (never a `javascript:` link). */
export const profileUrl = (network, saved) => {
  const value = String(saved || '').trim()
  if (/^https?:\/\//i.test(value)) return value
  if (BARE_DOMAIN.test(value)) return `https://${value}`
  const handle = value.replace(/^@/, '')
  return HANDLE.test(handle) ? `${PROFILE_BASES[network]}${handle}` : null
}

/** The WhatsApp chat link of a number, whatever its punctuation; null without digits. */
export const whatsappUrl = (saved) => {
  const digits = String(saved || '').replace(/\D/g, '')
  return digits ? `https://wa.me/${digits}` : null
}

const mapsUrl = (address) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`

/**
 * The footer of the marketing page of a store: its logo (or name), its
 * networks, where to find it, the way to the menu and, under them, the site's
 * own footer content (the footer page or `footer_html`, with its legal links).
 * It takes the place of the app's footer on this page (LANDING_FOOTER_MODES),
 * so it hides as that one does: `pages.landing.footer`, else `visibility.footer`.
 * @param {object} props
 * @param {number|string} props.store the store's id or slug
 * @param {string} [props.brandName] the name shown (and named by the logo) instead of the store's: the site's, on a franchise
 * @param {string[]} [props.locations] the names of the site's stores (a franchise's): a column lists them and
 *   takes the place of the single store's address and phone
 * @param {boolean} [props.logoPlate] the logo on a plate of its own (LogoPlate), and the name on it when there is no logo
 * @param {{ rows: { days: string, hours: string, indexes: number[] }[], today?: { index: number } }} [props.hours] the
 *   week's hours (storeHours.hoursRows), as a column with today in bold
 * @param {string[]} [props.modes] the ways to order the store has (names), listed under the link to the menu
 * @param {'columns'|'band'} [props.layout] `columns` (default): the brand and its networks, then the columns in a row. `band`: a band
 *   with the brand (the plate, the name beside it and `tagline`) and `cta`, and under it the columns on a grid: the ways to
 *   order, the hours, where to find the store and the networks, each with its name
 * @param {string} [props.tagline] `band` only: a line under the name (what the store cooks)
 * @param {React.ReactNode} [props.cta] `band` only: the call to action at the end of the band
 * @param {{ key: string, node: React.ReactNode }[]} [props.orderLinks] `band` only: the links of the "Order" column (each node is a link),
 *   before "Full menu"
 * @param {string} [props.hoursNote] a line under the hours (the zone they are in)
 * @param {'inverse'} [props.tone] `inverse`: the footer on the theme's inverse surface (dark on a light page) instead of the footer's own
 * @param {('order'|'hours'|'find'|'social')[]} [props.columns] `band` only: which columns, in which order (`find` is the store's address or,
 *   on a franchise, its locations). The default is the order shown
 * @param {boolean} [props.menuFirst] `band` only: "Full menu" before `orderLinks`, not after
 * @param {boolean} [props.directions] `band` only: the address as text with a "Get directions" link under it, not the address as a link
 * @param {string} [props.todayLabel] a word that marks the row of today's hours ("Today"); without it only the row's weight does
 * @param {'h1'|'h2'} [props.nameLevel] `band` only: the size of the name, a level of the theme's headings (h1 by default)
 * @param {number|string} [props.year] a line under the footer, "© <year> <name>"
 * @param {object|null} [props.navigation] the site's navigation (`GET site_content/navigation`): its footer links, in its order,
 *   take the place of the column of the menu (and of the band's order and networks columns), the networks and the app's badges
 *   where it lists `system:social` and `system:app_badges`, and the legal pages go in a row of their own. Without the prop the
 *   site's own is read (`useSiteNavigation`); null, a legacy navigation and an ordering-only site leave the footer as it is without it
 */
export const LandingFooter = ({ store, brandName, locations, logoPlate = false, hours, modes, layout = 'columns', tagline, cta, orderLinks, hoursNote, tone, columns = BAND_COLUMNS, menuFirst = false, directions = false, todayLabel, nameLevel, year, navigation }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { width } = useWindowSize()
  const pageFooter = pageFooterVisible(theme, 'landing', { mobile: typeof width === 'number' && width < MOBILE_WEB_MAX_WIDTH })
  const hidden = pageFooter === null ? !themeVisible(theme, 'footer') : !pageFooter
  const business = useStoreLanding(store, ['business']).business.data
  const menu = menuPath(theme, settings)
  const band = layout === 'band'
  const background = band && tone === 'inverse' ? inkSurface(theme) : getThemeCss(theme, 'footer').base.background
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { background, fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : business?.logo)
  const name = brandName || (themedLogo.configured && siteName(theme)) || business?.name || siteName(theme)
  const address = String(business?.address || '').trim()
  const phone = String(business?.phone || business?.cellphone || '').trim()
  const socials = [
    { key: 'facebook', label: 'Facebook', url: profileUrl('facebook', business?.facebook_profile) },
    { key: 'instagram', label: 'Instagram', url: profileUrl('instagram', business?.instagram_profile) },
    { key: 'tiktok', label: 'TikTok', url: profileUrl('tiktok', business?.tiktok_profile) },
    { key: 'whatsapp', label: 'WhatsApp', url: whatsappUrl(business?.whatsapp_number) }
  ].filter(({ url }) => url)

  const { custom, navigationColumns, legalRow } = useFooterNavigation({ navigation, socials })

  if (hidden) return null

  const brand = logoPlate
    ? (
      <LogoPlate
        key={logo} logo={logo} name={name} kind='screen'
        background={themedLogo.src ? themedLogo.plate || themedLogo.surface : undefined}
        data-logo-plate={themedLogo.plate ? 'surface' : undefined}
      />
      )
    : logo && <BrandLogo src={logo} alt={name} {...surfaceLogoPlateProps(themedLogo.plate)} />

  const hoursColumn = hours?.rows?.length > 0 && (
    <Column>
      <ColumnTitle>{t('LANDING_OPENING_HOURS', 'Opening hours')}</ColumnTitle>
      <HoursList>
        {hours.rows.map((row) => (
          <li key={row.days} data-today={row.indexes.includes(hours.today?.index) || undefined}>
            <span>
              {row.days}
              {todayLabel && row.indexes.includes(hours.today?.index) && <TodayMark>{todayLabel}</TodayMark>}
            </span>
            <span>{row.hours}</span>
          </li>
        ))}
      </HoursList>
      {hoursNote && <HoursNote>{hoursNote}</HoursNote>}
    </Column>
  )
  const locationsColumn = locations?.length > 0 && (
    <Column>
      <ColumnTitle>{t('LANDING_OUR_LOCATIONS', 'Our locations')}</ColumnTitle>
      <LocationList>
        {locations.map((location, index) => <li key={`${index}-${location}`}>{location}</li>)}
      </LocationList>
    </Column>
  )
  // a single store's address and phone, in the place of the list of locations
  const findColumn = !locations?.length && (address || phone) && (
    <Column>
      <ColumnTitle>{band ? t('LANDING_FIND_US', 'Find us') : t('LANDING_VISIT_US', 'Visit us')}</ColumnTitle>
      {address && directions && (
        <>
          <address>{address}</address>
          <p>
            <Button appearance='plain' nativeButton={false} render={<a href={directionsUrl(business)} target='_blank' rel='noopener noreferrer' />}>
              {t('LANDING_GET_DIRECTIONS', 'Get directions')}
            </Button>
          </p>
        </>
      )}
      {address && !directions && (
        <address>
          <a href={mapsUrl(address)} target='_blank' rel='noopener noreferrer'>{address}</a>
        </address>
      )}
      {phone && directions && (
        <p>
          <Button appearance='plain' nativeButton={false} render={<a href={`tel:${phone.replace(/[^\d+]/g, '')}`} />}>{phone}</Button>
        </p>
      )}
      {phone && !directions && <p><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></p>}
    </Column>
  )
  const fullMenu = (
    <li>
      <Button appearance='plain' nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>
        {t('LANDING_FULL_MENU', 'Full menu')}
      </Button>
    </li>
  )
  const orderColumn = (
    <Column>
      <ColumnTitle>{t('LANDING_FOOTER_ORDER', 'Order')}</ColumnTitle>
      <LocationList>
        {menuFirst && fullMenu}
        {orderLinks?.map(({ key, node }) => <li key={key}>{node}</li>)}
        {!menuFirst && fullMenu}
      </LocationList>
    </Column>
  )
  const socialColumn = socials.length > 0 && (
    <Column>
      <ColumnTitle>{t('LANDING_FOLLOW_US', 'Follow')}</ColumnTitle>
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
  )
  const bandColumns = { order: orderColumn, hours: hoursColumn, find: locationsColumn || findColumn, social: socialColumn }

  if (band) {
    return (
      <Bar data-landing-chrome='footer' $band $tone={tone}>
        <Band>
          <BandBrand>
            {brand}
            <div>
              {(!logoPlate || logo) && <BandName $level={nameLevel}>{name}</BandName>}
              {tagline && <BandLine>{tagline}</BandLine>}
            </div>
          </BandBrand>
          {cta}
        </Band>
        <Columns $grid data-footer-links=''>
          {columns.map((key) => (
            <React.Fragment key={key}>
              {custom && key === 'order' ? navigationColumns : custom && key === 'social' ? null : bandColumns[key]}
            </React.Fragment>
          ))}
          {custom && !columns.includes('order') && navigationColumns}
        </Columns>
        {legalRow && <div data-footer-links=''>{legalRow}</div>}
        <SiteContent data-footer-links='' $inverse={tone === 'inverse'}>
          <SiteFooter bare isHome />
        </SiteContent>
        {year && <Legal>{`© ${year} ${name}`}</Legal>}
      </Bar>
    )
  }

  return (
    <Bar data-landing-chrome='footer'>
      <Columns>
        <Column>
          {brand || <BrandName>{name}</BrandName>}
          {!custom && socials.length > 0 && (
            <Socials>
              {socials.map(({ key, label, url }) => (
                <li key={key}>
                  <Button appearance='plain' nativeButton={false} render={<a href={url} target='_blank' rel='noopener noreferrer' />} aria-label={label}>
                    <Icon name={key} size='lg' />
                  </Button>
                </li>
              ))}
            </Socials>
          )}
        </Column>
        {hoursColumn}
        {locationsColumn}
        {findColumn}
        {custom
          ? navigationColumns
          : (
            <Column>
              <ColumnTitle>{t('MENU', 'Menu')}</ColumnTitle>
              <p>
                <Button appearance='plain' nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>
                  {t('LANDING_ORDER_ONLINE', 'Order online')}
                </Button>
              </p>
              {modes?.length > 0 && <LocationList>{modes.map((mode) => <li key={mode}>{mode}</li>)}</LocationList>}
            </Column>
            )}
      </Columns>
      {legalRow}
      <SiteContent>
        <SiteFooter bare isHome />
      </SiteContent>
    </Bar>
  )
}

export default LandingFooter
