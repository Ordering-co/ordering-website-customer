import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useStoreLanding } from '../../useStoreLanding'
import { OrderLink } from '../../sections/shared/OrderLink'
import { directionsUrl } from '../../sections/Visit'
import { ClassicSkeleton } from './Frame'
import { WIDE_RATIO } from './theme'
import { StoreStatus } from './Hero'
import { useStoreHours } from './hours'
import { Band, Inner, Title } from './frameStyles'
import { Contact, HoursBlock, HoursDays, HoursHead, HoursList, HoursRow, HoursTime, TodayTag, VisitActions, VisitGrid, VisitInfo } from './visitStyles'

/** The week as rows, today marked (the rows are the store's, in its own zone). */
export const HoursTable = ({ rows, today, label }) => {
  const [, t] = useLanguage()
  if (!rows.length) return null
  return (
    <HoursList aria-label={label}>
      {rows.map((row) => {
        const isToday = row.indexes.includes(today?.index)
        return (
          <HoursRow key={row.days} $today={isToday}>
            <HoursDays>{row.days}{isToday && <TodayTag>{t('LANDING_TODAY', 'Today')}</TodayTag>}</HoursDays>
            <HoursTime>{row.hours}</HoursTime>
          </HoursRow>
        )
      })}
    </HoursList>
  )
}

/**
 * Where and when: the address, the phone, the week's hours in the store's own time with today marked and its state,
 * and the ways to order and to get there ("Get Directions" opens the store in Google Maps; the home paints no map, which
 * would cost a request per visit). No address: no section.
 */
export const ClassicVisit = ({ store }) => {
  const { business } = useStoreLanding(store, ['business'])
  const [, t] = useLanguage()
  const data = business.data
  const { rows, today } = useStoreHours(data)

  if (business.loading) return <ClassicSkeleton name='visit' items={2} min='30ch' ratio={WIDE_RATIO} />
  if (!String(data?.address || '').trim()) return null

  const phone = data.phone || data.cellphone
  return (
    <Band id='landing-visit' data-landing-section='visit' data-classic-band aria-labelledby='landing-visit-title'>
      <Inner>
        <VisitGrid $split={rows.length > 0}>
          <VisitInfo>
            <Title id='landing-visit-title'>{t('LANDING_VISIT_TITLE', 'Visit us')}</Title>
            <Contact><Icon name='location' size='md' /><address>{data.address}</address></Contact>
            {phone && <Contact><Icon name='phone' size='md' /><a href={`tel:${String(phone).replace(/[^\d+]/g, '')}`}>{phone}</a></Contact>}
            <VisitActions>
              <OrderLink>{t('ORDER_NOW', 'Order now')}</OrderLink>
              <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={directionsUrl(data)} target='_blank' rel='noopener noreferrer' />}>
                {t('GET_DIRECTIONS', 'Get Directions')}
              </Button>
            </VisitActions>
          </VisitInfo>
          {rows.length > 0 && (
            <HoursBlock>
              <HoursHead>
                <h3>{t('LANDING_OPENING_HOURS', 'Opening hours')}</h3>
                <StoreStatus status={today?.status} $quiet />
              </HoursHead>
              <HoursTable rows={rows} today={today} label={t('SCHEDULE', 'Schedule')} />
            </HoursBlock>
          )}
        </VisitGrid>
      </Inner>
    </Band>
  )
}
