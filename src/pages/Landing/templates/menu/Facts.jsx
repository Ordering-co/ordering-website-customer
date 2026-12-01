import React from 'react'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useStoreLanding } from '../../useStoreLanding'
import { joinList, orderWays, statusParts } from './text'
import { useHours } from './useHours'
import { Fact, FactMain, FactsList, FactsRoot, FactSub } from './styles'

const telephone = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`

/**
 * The information strip ("services" in the design "The menu first"): what a visitor wants to know before ordering,
 * in a line of facts with the ones the store has: its rating, the ways to order (with their time), today's hours in the
 * store's zone and whether it is open, its address and its phone. A store with none of them draws nothing.
 */
export const MenuFacts = ({ store }) => {
  const { business, services, reviews } = useStoreLanding(store, ['business', 'services', 'reviews'])
  const [{ language }, t] = useLanguage()
  const hours = useHours(business.data)
  const data = business.data
  if (!data) return null

  const ways = orderWays(services.data, t)
  const times = ways.filter((way) => way.time).map((way) => t('LANDING_WAY_ABOUT_TIME', '_way_ about _time_').replace('_way_', way.label).replace('_time_', t('LANDING_MINUTES_SHORT', '_minutes_ min').replace('_minutes_', way.time)))
  const rating = reviews.data?.count > 0 ? reviews.data : null
  const address = String(data.address || '').trim()
  const phone = String(data.phone || data.cellphone || '').trim()
  if (!rating && !ways.length && !hours.today && !address && !phone) return null

  return (
    <FactsRoot data-landing-section='services' aria-label={t('LANDING_GOOD_TO_KNOW', 'Good to know')}>
      <FactsList>
        {rating && (
          <Fact>
            <Icon name='starFilled' size='lg' />
            <div>
              <FactMain>{t('LANDING_RATING_OUT_OF', '_rating_ out of 5').replace('_rating_', rating.average.toFixed(1))}</FactMain>
              <FactSub>{t('LANDING_REVIEWS_COUNT', '_count_ reviews').replace('_count_', rating.count)}</FactSub>
            </div>
          </Fact>
        )}
        {ways.length > 0 && (
          <Fact>
            <Icon name={ways[0].icon} size='lg' />
            <div>
              <FactMain>{joinList(ways.map((way) => way.label), language?.code)}</FactMain>
              {times.length > 0 && <FactSub>{times.join(', ')}</FactSub>}
            </div>
          </Fact>
        )}
        {hours.today && (
          <Fact>
            <Icon name='clock' size='lg' />
            <div>
              <FactMain>{t('LANDING_TODAY_HOURS', 'Today _hours_').replace('_hours_', hours.today)}</FactMain>
              {hours.status && (
                <FactSub>
                  <Dot color={hours.status.open ? 'success' : 'danger'} />
                  <span>{statusParts(hours.status).text}{statusParts(hours.status).rest}</span>
                </FactSub>
              )}
            </div>
          </Fact>
        )}
        {address && (
          <Fact>
            <Icon name='mapMarker' size='lg' />
            <div><FactMain>{address}</FactMain></div>
          </Fact>
        )}
        {phone && (
          <Fact>
            <Icon name='phone' size='lg' />
            <div>
              <FactMain>
                <Button appearance='link' nativeButton={false} render={<a href={telephone(phone)} />}>{phone}</Button>
              </FactMain>
              <FactSub>{t('LANDING_CALL_US', 'Call the restaurant')}</FactSub>
            </div>
          </Fact>
        )}
      </FactsList>
    </FactsRoot>
  )
}
