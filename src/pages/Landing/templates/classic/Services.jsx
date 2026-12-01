import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Icon } from '~ui/src/design-system/components/Icon'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useStoreLanding } from '../../useStoreLanding'
import { SkeletonBlock } from '../../sections/shared/styles'
import { jumpTo } from '../../chrome/navigate'
import { useStoreHours } from './hours'
import { Mode, ModeIcon, ModeName, ModeText, ModeTime, Modes, Strip, StripRow, TodayHours } from './heroStyles'

const MODES = [
  { key: 'delivery', icon: 'truckDelivery' },
  { key: 'pickup', icon: 'bag' },
  { key: 'eatin', icon: 'locationFood' }
]

/**
 * How the store serves, as a compact strip under the hero: the modes it has (delivery, pickup, dine in), each with
 * its time only when the store set one, and today's hours. `services` of `pages.landing` is this strip: the hero
 * paints it under itself (it is not a section of its own), and it follows that section's visibility.
 * It leaves nothing when the store has no mode.
 */
export const ClassicServices = ({ store }) => {
  const { business, services } = useStoreLanding(store, ['services'])
  const [, t] = useLanguage()
  const { isVisible } = usePageSections('landing')
  const { today } = useStoreHours(business.data)
  if (!isVisible('services')) return null

  const label = t('LANDING_SERVICES_TITLE', 'How you can enjoy us')
  if (services.loading) {
    return (
      <Strip id='landing-services' data-landing-section='services' data-classic-strip aria-busy='true'>
        <StripRow aria-hidden='true'><SkeletonBlock $tone='alt' $width='40%' /></StripRow>
      </Strip>
    )
  }
  const data = services.data
  const modes = MODES.filter(({ key }) => data?.[key]?.enabled).map(({ key, icon }) => ({
    key,
    icon,
    name: { delivery: t('DELIVERY', 'Delivery'), pickup: t('PICKUP', 'Pickup'), eatin: t('EAT_IN', 'Eat in') }[key],
    time: data[key].time ? t('LANDING_ABOUT_MINUTES', 'About _minutes_ min').replace('_minutes_', data[key].time) : null
  }))
  if (!modes.length) return null

  // today's hours only when the store has a schedule to tell them from; the link only when "Visit us" paints (it needs an address)
  const hasSchedule = !!(today?.text || today?.status)
  const todayText = t('LANDING_TODAY_HOURS', 'Today _hours_').replace('_hours_', today?.text || t('CLOSED', 'Closed'))
  const hasVisit = isVisible('visit') && !!String(business.data?.address || '').trim()
  return (
    <Strip id='landing-services' data-landing-section='services' data-classic-strip aria-label={label}>
      <StripRow>
        <Modes>
          {modes.map(({ key, icon, name, time }) => (
            <Mode key={key}>
              <ModeIcon><Icon name={icon} size='lg' /></ModeIcon>
              <ModeText>
                <ModeName>{name}</ModeName>
                {time && <ModeTime>{time}</ModeTime>}
              </ModeText>
            </Mode>
          ))}
        </Modes>
        {hasSchedule && (
          <TodayHours as={hasVisit ? 'a' : 'p'} href={hasVisit ? '#landing-visit' : undefined} onClick={hasVisit ? jumpTo('landing-visit') : undefined}>
            <Icon name='clock' size='md' />
            <span>{todayText}</span>
          </TodayHours>
        )}
      </StripRow>
    </Strip>
  )
}
