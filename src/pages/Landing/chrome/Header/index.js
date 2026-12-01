import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { menuPath, siteName } from '~/utils/siteSettings'
import { themeValue } from '~/utils/themeTokens'
import { useLanguage } from '~components/contexts/LanguageContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { surfaceLogoPlateProps } from '~ui/src/styles/Logo'
import { themeSurfaceLogo } from '~/utils/siteBranding'
import { LogoPlate } from '../../templates/shared/LogoPlate'
import { landingSectionsWithData, useStoreLanding } from '../../useStoreLanding'
import { goTo, jumpTo } from '../navigate'
import { useHeaderNavigation } from './useHeaderNavigation'
import { Actions, AnchorRoom, BrandLogo, BrandName, BrandText, BrandTextLine, Bar, Inner, Links, OrderOnPhone, Status } from './styles'

// The sections the header links to, in the page's order: they appear only when
// the theme shows them and the store has something to put in them.
const anchorLabels = (t) => ({
  about: t('LANDING_OUR_STORY', 'Our story'),
  gallery: t('LANDING_GALLERY', 'Gallery'),
  reviews: t('REVIEWS', 'Reviews'),
  visit: t('LANDING_VISIT_US', 'Visit us')
})

/**
 * The header of the marketing page of a store: its logo (or name), the links
 * to the sections that exist, and "Order now" to the menu. On a phone the
 * links go into a sheet behind the menu button.
 * @param {object} props
 * @param {number|string} props.store the store's id or slug
 * @param {string} [props.brandName] the name shown (and named by the logo) instead of the store's: the site's, on a franchise
 * @param {string[]} [props.sectionKeys] the sections of the store's links (about, gallery, reviews, visit) that the page paints; all by default
 * @param {Object<string,string>} [props.extraAnchors] more links by section key and label, to sections that need no data check (shown when the theme shows them)
 * @param {boolean} [props.logoPlate] the logo on a plate of its own (LogoPlate), and the name on it when there is no logo
 * @param {boolean} [props.showName] enables the name beside the logo plate when the theme allows it (a phone keeps the plate alone, unless `namePhone`)
 * @param {boolean} [props.namePhone] with `showName`, the name beside the plate on a phone too, one size smaller
 * @param {{ open: boolean, text: string, detail?: string }|null} [props.status] whether the store is open (`useHours().status`),
 *   between the links and the order button; a phone keeps the text only next to the menu button
 * @param {string} [props.orderLabel] the order button's text ("Order now" by default)
 * @param {boolean} [props.orderOnPhone] the order button on a phone too (true by default; a page with its own order bar there turns it off)
 * @param {boolean} [props.menuLink] the first link, "Menu", to the app's menu (true by default; a page whose own menu is a section lists that one in `extraAnchors`)
 * @param {Object<string,string>} [props.labels] other texts for the links of the store's sections by key (about, gallery, reviews, visit)
 * @param {object|null} [props.navigation] the site's navigation (`GET site_content/navigation`); the header's links are the ones
 *   it lists, in its order, and its last `order` link is the button. Without the prop the site's own is read
 *   (`useSiteNavigation`); null, a legacy navigation and an ordering-only site leave the header as it is without it
 */
export const LandingHeader = ({ store, brandName, sectionKeys, extraAnchors, logoPlate = false, showName = false, namePhone = false, status = null, orderLabel, orderOnPhone = true, menuLink = true, labels: labelOverrides, navigation }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const { sections } = usePageSections('landing')
  // the links read the business (about, gallery, visit) and the review count; nothing else is asked
  const reviewsVisible = sections.some((section) => section.key === 'reviews' && section.visible)
  const landing = useStoreLanding(store, reviewsVisible ? ['business', 'reviews'] : ['business'])
  const business = landing.business.data
  const themedLogo = themeSurfaceLogo(theme, 'logotype', { fallback: '' })
  const logo = themedLogo.src || (themedLogo.configured ? '' : business?.logo)
  const name = brandName || (themedLogo.configured && siteName(theme)) || business?.name || siteName(theme)
  const showBrandText = showName && logo && themeValue(theme, 'landing', 'base.show_name_with_logo')
  const menu = menuPath(theme, settings)
  const withData = landingSectionsWithData(landing)
  const labels = { ...anchorLabels(t), ...labelOverrides, ...extraAnchors }
  // an extra link needs no data of the store; the others need the page to paint the section and the store to have data for it
  const linked = (key) => !!extraAnchors?.[key] || ((!sectionKeys || sectionKeys.includes(key)) && withData.has(key))
  const anchors = sections
    .filter((section) => section.visible && labels[section.key] && linked(section.key))
    .map(({ key }) => ({ id: `landing-${key}`, label: labels[key] }))

  const builder = useHeaderNavigation({ navigation, orderLabel, anchors, menuLink })
  const { custom } = builder

  return (
    <Bar data-landing-chrome='header'>
      <AnchorRoom />
      <Inner>
        <Button appearance='brand' nativeButton={false} render={<a href='/' />} onClick={goTo(history, '/')}>
          {logoPlate
            ? (
              <>
                <LogoPlate
                  key={logo} logo={logo} name={name} kind='header'
                  background={themedLogo.src ? themedLogo.plate || themedLogo.surface : undefined}
                  data-logo-plate={themedLogo.plate ? 'surface' : undefined}
                />
                {/* the plate's logo already names the link: the same name in text would be read twice */}
                {showBrandText && <BrandText aria-hidden='true' $phone={namePhone}><BrandTextLine>{name}</BrandTextLine></BrandText>}
              </>
              )
            : logo ? <BrandLogo src={logo} alt={name} {...surfaceLogoPlateProps(themedLogo.plate)} /> : <BrandName>{name}</BrandName>}
        </Button>
        <Links aria-label={t('LANDING_MAIN_NAV', 'Main')}>
          {builder.links}
          {!custom && menuLink && (
            <Button appearance='ghost' color='neutral' nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>
              {t('MENU', 'Menu')}
            </Button>
          )}
          {!custom && anchors.map(({ id, label }) => (
            <Button key={id} appearance='ghost' color='neutral' nativeButton={false} render={<a href={`#${id}`} />} onClick={jumpTo(id)}>
              {label}
            </Button>
          ))}
        </Links>
        <Actions>
          {status && (
            <Status>
              <Dot color={status.open ? 'success' : 'danger'} />
              <span>{status.text}{status.detail ? `${status.open ? ' ' : ', '}${status.detail}` : ''}</span>
            </Status>
          )}
          {(!custom || builder.order) && (
            <OrderOnPhone $phone={orderOnPhone}>
              {custom
                ? builder.order
                : (
                  <Button nativeButton={false} render={<a href={menu} />} onClick={goTo(history, menu)}>
                    {orderLabel || t('ORDER_NOW', 'Order now')}
                  </Button>
                  )}
            </OrderOnPhone>
          )}
          {builder.trigger}
        </Actions>
      </Inner>
      {builder.sheet}
    </Bar>
  )
}

export default LandingHeader
