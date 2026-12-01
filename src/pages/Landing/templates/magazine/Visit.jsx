import React from 'react'
import { useTheme } from 'styled-components'
import { Button } from '~ui/src/design-system/components/Button'
import { OrderLink } from '../../sections/shared/OrderLink'
import { useStoreLanding } from '../../useStoreLanding'
import { directionsUrl } from '../../sections/Visit'
import { addressLines, fitName, headingFont, scheduleFacts, trackingEm } from './facts'
import { FitWords, fitVars, StatusLine, useCapital, useText } from './parts'
import { useHoursRows, useMagazineSetting, useStoreStatus, waysOf } from './useMagazine'
import { Band, Buttons, FitBox, PosterActions, PosterAddress, PosterDays, PosterGrid, PosterHours, PosterRows, PosterTitle, ServicesList, Wrap } from './styles'

/**
 * `visit` of the magazine, "Find us": a poster in the inverse colors with the hours set large ("12:00 – 01:45, every
 * day"; one row per stretch when the week is not one), the address, the state, the ways to order and to get there,
 * the phone and how the store serves. No address: no section.
 */
export const MagazineVisit = ({ store }) => {
  const t = useText()
  const theme = useTheme()
  const capital = useCapital()
  const tracking = trackingEm(useMagazineSetting('magazine_letter_spacing'))
  const { business, services } = useStoreLanding(store, ['services'])
  const data = business.data
  const status = useStoreStatus(data)
  const hours = useHoursRows(data)
  if (!data || !String(data.address || '').trim()) return null

  const { single, everyDay } = scheduleFacts(hours.rows, hours.closed)
  const fit = single ? fitName(single.join(' – '), tracking, 1, headingFont(theme)) : null
  const phone = String(data.phone || data.cellphone || '').trim()
  const ways = waysOf(services.data, t)
  const lines = addressLines(data.address)
  return (
    <Band id='landing-visit' data-landing-section='visit' $tone='inverse' aria-labelledby='landing-visit-title'>
      <Wrap>
        <PosterTitle id='landing-visit-title'>{t('LANDING_FIND_US', 'Find us')}</PosterTitle>
        {fit
          ? (
          <>
            <FitBox><PosterHours style={fitVars(fit)}><FitWords fit={fit} /></PosterHours></FitBox>
            <PosterDays>{everyDay ? capital(t('LANDING_EVERY_DAY', 'every day')) : hours.rows[0].days}</PosterDays>
          </>
            )
          : hours.rows.length > 0 && (
          <PosterRows aria-label={t('SCHEDULE', 'Schedule')}>
            {hours.rows.map((row) => (
              <div key={row.days}>
                <dt>{capital(row.days)}</dt>
                <dd>{row.hours}</dd>
              </div>
            ))}
          </PosterRows>
          )}
        <PosterGrid>
          <PosterAddress>{lines.map((line, index) => <React.Fragment key={index}>{index > 0 && <br />}{line}</React.Fragment>)}</PosterAddress>
          <PosterActions>
            <StatusLine status={status} />
            <Buttons>
              <OrderLink size='lg'>{status && !status.open ? t('LANDING_SEE_THE_MENU', 'See the menu') : t('ORDER_NOW', 'Order now')}</OrderLink>
              <Button size='lg' color='secondary' nativeButton={false} render={<a href={directionsUrl(data)} target='_blank' rel='noopener noreferrer' />}>
                {t('GET_DIRECTIONS', 'Get Directions')}
              </Button>
              {phone && (
                <Button size='lg' color='secondary' nativeButton={false} render={<a href={`tel:${phone.replace(/[^\d+]/g, '')}`} />}>
                  {t('LANDING_CALL', 'Call _phone_', { phone })}
                </Button>
              )}
            </Buttons>
            {ways.length > 0 && (
              <ServicesList>
                {ways.map((way) => <li key={way.key}><b>{way.name}</b>{way.time ? ` ${way.time.charAt(0).toLocaleLowerCase()}${way.time.slice(1)}` : ''}</li>)}
              </ServicesList>
            )}
          </PosterActions>
        </PosterGrid>
      </Wrap>
    </Band>
  )
}
