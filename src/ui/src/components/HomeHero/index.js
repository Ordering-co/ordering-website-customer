import React, { useState } from 'react'
import { useTheme } from 'styled-components'
import {
  HeroContainer,
  ContentWrapper,
  HeroContent,
  Title,
  Bar,
  BarField,
  WrapInput,
  HeroAddressLabel,
  FieldText,
  FieldCaption,
  FieldChange,
  OrderTypeSlot,
  LogoWrapper,
  LogoName,
  AccountRow,
  SearchAction
} from './styles'
import { useSession } from '~components/contexts/SessionContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'

import { Button } from '~ui/src/design-system/components/Button'
import { AuthDialog } from './AuthDialog'
import { useAuthEntry } from '~ui/src/components/AuthPage/authAccess'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { useAddressGate } from '~ui/src/components/AddressSheet/useAddressGate'
import { SavedAddresses } from './SavedAddresses'
import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { slotButtonOptions } from '~/utils/themeGroups'
import { getSiteLogoUrl, getThemeInverseLogo, isInverseLogo } from '~/utils/siteBranding'
import { ownSiteName } from '~/utils/resolvePwaBranding'
import { BUNDLED_IMAGES } from '~/utils/bundledImages'
import { themeImage, themeValue } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'

import { Icon } from '~ui/src/design-system/components/Icon'

// the order types that are delivered (1 delivery, 7 catering delivery); the others are picked up
const DELIVERED_TYPES = [1, 7]

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The title with its highlighted words (their weight is home_hero.base.highlight_weight). The words are a translation
 * of their own (`TITLE_HOME_2_HIGHLIGHT`, words separated by `|`) so they work in any language: a language without that
 * translation finds none of the English words in its title and highlights nothing.
 */
const titleWithHighlights = (title, highlight) => {
  const words = String(highlight).split('|').map((word) => word.trim()).filter(Boolean)
  if (!words.length) return title
  const pattern = new RegExp(`(${words.map(escapeRegExp).join('|')})`, 'giu')
  return title.split(pattern).map((part, index) => (index % 2 ? <span className='highlight' key={index}>{part}</span> : part))
}

export const HomeHero = (props) => {
  // `hideLoginAccount`: a page that has its own sign-in (the marketing page's header) leaves this block out
  const { onFindBusiness, notificationState, urlLocation, hideLoginAccount } = props

  const [{ auth }] = useSession()
  const [orderState] = useOrder()
  const [{ site }] = useSite()
  const [, t] = useLanguage()
  const theme = useTheme()
  const windowSize = useWindowSize()
  const { openAuth } = useAuthEntry()
  const [authModalOpen, setAuthModalOpen] = useState(false)
  // with an address the stores open at once; without one the address sheet asks for it first
  const { withAddress, openSheet, sheetProps } = useAddressGate({ urlLocation })

  // The "Do you have an account?" row of the home on a phone: a section of the
  // home (pages.home login_account)
  const { isVisible } = usePageSections('home')
  const isShowLoginAccount = isVisible('login_account') && !hideLoginAccount
  // the hero's logo and title can be hidden (visibility home.hero.logo /
  // home.hero.title); the logo shows on phones by default (its
  // platforms.mobile_web value), not on wider screens
  const showHeroLogo = themeVisible(theme, 'home.hero.logo')
  const showHeroTitle = themeVisible(theme, 'home.hero.title')
  const bgImg = themeImage(theme, 'home_hero')
  const mobileBgImg = themeImage(theme, 'home_hero_mobile')
  const photo = (windowSize.width < 576 && mobileBgImg) || bgImg
  const isFullScreen = themeValue(theme, 'home_hero', 'base.fullscreen')

  const address = orderState?.options?.address?.address
  const picksUp = orderState?.options?.type != null && !DELIVERED_TYPES.includes(orderState.options.type)
  const placeholder = t('WHERE_DO_WE_DELIVER_2', 'Enter where you want your order delivered.')
  const caption = picksUp
    ? t('HOME_HERO_ADDRESS_PICKUP', 'Pickup address')
    : t('HOME_HERO_ADDRESS_DELIVERY', 'Delivery address')

  const handleFindBusinesses = () => withAddress(() => onFindBusiness && onFindBusiness())

  const title = t('TITLE_HOME_2', 'Shop easily, quickly, and securely.')

  return (
    <>
      <HeroContainer
        data-doc-section='website-home-hero'
        bgimage={photo}
        isFullScreen={isFullScreen}
      >
        <ContentWrapper>
          <HeroContent>
            {showHeroLogo && (() => {
              // the theme's logo for dark backgrounds: the isotype on phones
              // (the header's breakpoint), else the logotype; each falls back to
              // its own (isotype, logotype), not to the other
              // (in dark mode, a phone without any isotype takes the inverse logotype before the normal one)
              const logoSrc = getThemeInverseLogo(theme, { mobile: windowSize.width <= 768 }) ||
                (theme.light && themeImage(theme, 'logotype_inverse')) ||
                getSiteLogoUrl(themeImage(theme, 'logotype'), BUNDLED_IMAGES.logos.logotypeInvert)
              const ownName = !logoSrc && ownSiteName({ theme, site })
              if (!logoSrc && !ownName) return null
              // in dark mode a logo not made for dark backgrounds sits on its plate
              const plate = !!theme.light && !isInverseLogo(theme, logoSrc)
              return (
                <LogoWrapper>
                  {logoSrc
                    ? <img alt={t('LOGO', 'Logo')} src={logoSrc} data-logo-plate={plate || undefined} loading='lazy' />
                    : <LogoName title={ownName}>{ownName}</LogoName>}
                </LogoWrapper>
              )
            })()}
            {/* a hidden title stays the page's h1, read but not seen */}
            <Title $srOnly={!showHeroTitle} $band={!photo}>
              {titleWithHighlights(title, t('TITLE_HOME_2_HIGHLIGHT', 'easily|quickly|securely'))}
            </Title>
            <OrderTypeSlot>
              <AddressOrderType />
            </OrderTypeSlot>
            <Bar>
              <BarField>
                {/* the field that opens the address sheet; what it holds is the order's address, never a "Guest" form */}
                <WrapInput
                  heroBar
                  data-doc-control='website-location-open'
                  aria-haspopup='dialog'
                  onClick={() => openSheet()}
                >
                  <Icon name='mapMarker' aria-hidden />
                  <FieldText>
                    <FieldCaption>{caption}</FieldCaption>
                    <HeroAddressLabel title={address || placeholder}>
                      {address || placeholder}
                    </HeroAddressLabel>
                  </FieldText>
                  {address && <FieldChange aria-hidden>{t('CHANGE', 'Change')}</FieldChange>}
                </WrapInput>
              </BarField>
              <SearchAction>
                <Button
                  data-doc-control='website-find-businesses'
                  {...slotButtonOptions(theme, 'home_hero', 'search', { color: 'primary', size: 'lg' })}
                  fullWidth
                  layout='multiline' /* the bar's row is as tall as the field: the button takes that height, never less than its own */
                  name='find-business'
                  onClick={handleFindBusinesses}
                >
                  {t('HOME_HERO_SEE_STORES', 'See stores')}
                </Button>
              </SearchAction>
            </Bar>
            {auth && !hideLoginAccount && <SavedAddresses />}
          </HeroContent>
        </ContentWrapper>
      </HeroContainer>

      {windowSize.width < 576 && !auth && isShowLoginAccount && (
        <AccountRow data-doc-section='website-home-account'>
          <p>{t('HOME_HERO_HAVE_ACCOUNT', 'Do you have an account?')}</p>
          <Button {...slotButtonOptions(theme, 'home_hero', 'login', { color: 'primary', size: 'md' })} onClick={() => { if (!openAuth('login')) setAuthModalOpen(true) }}>{t('HOME_NEARBY_LOG_IN', 'Log in')}</Button>
        </AccountRow>
      )}
      <LazyAddressSheet {...sheetProps} />
      {authModalOpen && !auth && <AuthDialog open={authModalOpen} onClose={() => setAuthModalOpen(false)} notificationState={notificationState} />}
    </>
  )
}
