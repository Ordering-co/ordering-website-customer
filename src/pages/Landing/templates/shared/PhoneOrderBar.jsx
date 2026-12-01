import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { Dot } from '~ui/src/design-system/components/Dot'
import { BOTTOM_NAV_DOCKED } from '~ui/src/components/NavigationBar/styles'
import { landingOrderBar } from '~/utils/siteSettings'
import { prefersReducedMotion, themeMotionEnabled } from '~/utils/themeMotion'
import { useStoreLanding } from '../../useStoreLanding'
import { storeHoursToday } from '../../storeHours'
import { OrderLink } from '../../sections/shared/OrderLink'
import { useFooterColor } from './FooterBleed'
import { useNow } from './useNow'
import { Bar, Spacer, Status, StatusDetail, StatusText } from './phoneOrderBarStyles'

// The bar comes in once less than this share of the hero is on screen
const HERO_SHOWN_RATIO = 0.25
export const LANDING_HERO_ID = 'landing-hero'

/**
 * Whether the visitor has left the hero: the bar waits there so the hero's own buttons are the only call to
 * action while they are on screen. Without a hero in the page (or an IntersectionObserver) it is always past.
 * `track` changes when the hero's element is replaced (its skeleton by the real one), so the new node is observed.
 */
const usePastHero = (track) => {
  const [past, setPast] = useState(false)
  useEffect(() => {
    const hero = document.getElementById(LANDING_HERO_ID)
    if (!hero || typeof IntersectionObserver === 'undefined') {
      setPast(true)
      return undefined
    }
    const observer = new IntersectionObserver(
      ([entry]) => setPast(entry.intersectionRatio < HERO_SHOWN_RATIO),
      { threshold: [0, HERO_SHOWN_RATIO] }
    )
    observer.observe(hero)
    return () => observer.disconnect()
  }, [track])
  return past
}

/**
 * Whether the bar now covers the app's bottom navigation: while it is on screen, and once it has slid in (so that the
 * navigation never leaves a gap under a bar that is still on its way). It stops covering the moment the bar leaves, so
 * the navigation is there under the bar as it slides out. Without the bar's slide (no motion), at once.
 */
const useCovering = (shown, slideMs) => {
  const [covering, setCovering] = useState(false)
  useEffect(() => {
    if (!shown) {
      setCovering(false)
      return undefined
    }
    if (!slideMs) {
      setCovering(true)
      return undefined
    }
    const timer = setTimeout(() => setCovering(true), slideMs)
    return () => clearTimeout(timer)
  }, [shown, slideMs])
  return covering
}

/**
 * The room under the page the bar covers, painted as the footer above it: left in the page's color it is a stripe under a footer
 * of another one.
 */
const FooterSpacer = () => {
  const ref = useRef(null)
  useFooterColor(ref)
  return <Spacer ref={ref} aria-hidden='true' />
}

/**
 * The order bar of the home page on a phone: fixed at the bottom, with whether the store is open (in the store's own
 * time) and a button to the menu. It is the bottom bar of the theme (`components.bottom_nav`: background, line,
 * shadow, padding and the device's safe area) and takes the place of the app's bottom navigation on this page: the
 * navigation hides while the bar is on screen (`data-bottom-nav-cover`, only then), so at the top of the page, with
 * the bar waiting, the app's navigation is the one in view (with its own shadow: the bar only continues it while on screen)
 * and the phone never has neither. It slides in when the hero
 * leaves the screen, and out of the way while a text field is being typed in. Painted only on a phone and only when the theme
 * keeps `components.landing.base.order_bar` on; a store with no data yet shows the button alone, so the bar does not
 * change size when the data arrives.
 * @param {object} props
 * @param {number|string} props.store the store's id or slug (as the sections ask for it)
 * @param {string} [props.label] the button's text ("Start your order" by default; "Order now" in the classic design)
 */
export const PhoneOrderBar = ({ store, label }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const { business } = useStoreLanding(store, ['business'])
  const now = useNow()
  const past = usePastHero(business.loading)
  const slideMs = themeMotionEnabled(theme) && !prefersReducedMotion() ? theme.values.tokens.motion.base : 0
  const covering = useCovering(past, slideMs)
  if (!landingOrderBar(theme) || !store) return null

  const { timeFormat } = getDateTimeFormats(configs?.dates_general_format?.value)
  const status = business.data ? storeHoursToday(business.data, { now, timeFormat, t }).status : null
  return (
    <>
      <Bar
        className={past ? BOTTOM_NAV_DOCKED : undefined}
        role='region'
        aria-label={t('LANDING_ORDER_BAR', 'Order')}
        $hidden={!past}
        $covering={covering}
      >
        {status && (
          <Status>
            <Dot color={status.open ? 'success' : 'danger'} />
            <StatusText>
              {status.text}
              {status.detail && <StatusDetail>{` · ${status.detail}`}</StatusDetail>}
            </StatusText>
          </Status>
        )}
        <OrderLink fullWidth={!status}>{label || t('LANDING_START_ORDER', 'Start your order')}</OrderLink>
      </Bar>
      <FooterSpacer />
    </>
  )
}
