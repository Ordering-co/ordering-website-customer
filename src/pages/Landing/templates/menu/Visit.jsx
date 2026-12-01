import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useStoreLanding } from '../../useStoreLanding'
import { LandingSection } from '../../sections/shared/LandingSection'
import { OrderLink } from '../../sections/shared/OrderLink'
import { StatusLine } from './StatusLine'
import { orderWays } from './text'
import { useHours } from './useHours'
import { EveryDay, HoursTable, Note, Place, PlaceActions, PlaceModes, PlaceTitle, VisitGrid, VisitHours } from './styles'

const directionsUrl = (business) => {
  const { lat, lng } = business.location || {}
  const hasPoint = lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))
  return `https://www.google.com/maps/dir/?api=1&destination=${hasPoint ? `${lat},${lng}` : encodeURIComponent(business.address)}`
}

/**
 * Visit ("visit" in the design "The menu first", one store): the hours in the store's own time (the one row of the whole week
 * as one large line, else the week) with whether it is open now, and the address with the way to get there, its phone and the ways
 * to order. No address: no section.
 */
export const MenuVisit = ({ store }) => {
  const { business, services } = useStoreLanding(store, ['business', 'services'])
  const [, t] = useLanguage()
  const hours = useHours(business.data)
  const data = business.data
  if (!String(data?.address || '').trim()) return null

  const phone = String(data.phone || data.cellphone || '').trim()
  const ways = orderWays(services.data, t)

  return (
    <LandingSection name='visit' title={t('LANDING_VISIT', 'Visit')}>
      <VisitGrid>
        {hours.rows.length > 0 && (
          <VisitHours>
            {hours.everyDay
              ? <EveryDay><span>{t('LANDING_EVERY_DAY_TITLE', 'Every day')}</span><span>{hours.rows[0].hours}</span></EveryDay>
              : (
                <HoursTable aria-label={t('SCHEDULE', 'Schedule')}>
                  <tbody>
                    {hours.rows.map((row) => <tr key={row.days}><th scope='row'>{row.days}</th><td>{row.hours}</td></tr>)}
                  </tbody>
                </HoursTable>
                )}
            <Note>{t('LANDING_HOURS_LOCAL_TIME', 'Hours are in the restaurant’s local time.')}</Note>
            {hours.status && <StatusLine status={hours.status} />}
          </VisitHours>
        )}
        <Place>
          <PlaceTitle>{t('LANDING_ADDRESS', 'Address')}</PlaceTitle>
          <address>{data.address}</address>
          <PlaceActions>
            {/* one primary action (Order now, first); the directions and the phone are links */}
            <OrderLink>{t('ORDER_NOW', 'Order now')}</OrderLink>
            <Button appearance='link' nativeButton={false} render={<a href={directionsUrl(data)} target='_blank' rel='noopener noreferrer' />}>
              <Icon name='signpost' size='md' />
              {t('GET_DIRECTIONS', 'Get Directions')}
            </Button>
            {phone && (
              <Button appearance='link' nativeButton={false} render={<a href={`tel:${phone.replace(/[^\d+]/g, '')}`} />}>
                <Icon name='phone' size='md' />
                {phone}
              </Button>
            )}
          </PlaceActions>
          {ways.length > 0 && <PlaceModes>{ways.map((way) => <span key={way.key}><Icon name={way.icon} size='md' />{way.label}</span>)}</PlaceModes>}
        </Place>
      </VisitGrid>
    </LandingSection>
  )
}
