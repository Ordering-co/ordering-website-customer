import React from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { slotButtonOptions } from '~/utils/themeGroups'
import { isFullWebsite } from '~/utils/siteSettings'
import { singleStorePath } from '~/utils/singleStore'
import { goTo } from '../../chrome/navigate'
import { useFranchiseStores } from '../../useFranchiseStores'
import { storeHoursToday } from '../../storeHours'
import { ErrorBox, Muted } from '../../sections/shared/styles'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { Action, Address, Card, Cards, PhoneOnly, StoreName } from '../../sections/Locations/styles'
import { ClassicSection, ClassicSkeleton } from './Frame'
import { WIDE_RATIO } from './theme'
import { Lead } from './frameStyles'
import { StoreStatus } from './Hero'
import { useNow } from '../shared/useNow'
import { useTimeFormat } from './hours'
import { StoreHours } from './locationsStyles'
import { preorderLabel } from '../../sections/Locations/status'

const StoreCard = ({ store, now, timeFormat, path, onNavigate, t }) => {
  const theme = useTheme()
  const { text, status } = storeHoursToday(store, { now, timeFormat, t })
  const nameId = `landing-locations-store-${store.id}`
  const linkId = `${nameId}-order`
  // a store that takes phone orders only has no order link: its Call button (when it has a phone) and a quiet note
  const online = acceptsOnlineOrders(store)
  const call = online ? null : callHref(store)
  return (
    <Card>
      <StoreName id={nameId}>{store.name}</StoreName>
      {store.address && <Address>{store.address}</Address>}
      <StoreStatus status={status} $quiet />
      {status && <StoreHours>{t('LANDING_TODAY_HOURS', 'Today _hours_').replace('_hours_', text || t('CLOSED', 'Closed'))}</StoreHours>}
      <Action>
        {online
          ? (
        // components.business_card.slots.cta; the store's name is part of the link's name: three "Order here" would not tell them apart
            <Button
              {...slotButtonOptions(theme, 'business_card', 'cta', { color: 'secondary' })}
              nativeButton={false}
              render={<a id={linkId} href={path} onClick={onNavigate} aria-labelledby={`${linkId} ${nameId}`} />}
            >
              {preorderLabel(t, status) ?? t('LANDING_ORDER_HERE', 'Order here')}
            </Button>
            )
          : (
            <>
              {call && (
                <Button
                  {...slotButtonOptions(theme, 'business_card', 'cta', {})}
                  color='neutral'
                  appearance='outline'
                  nativeButton={false}
                  render={<a id={linkId} href={call} aria-labelledby={`${linkId} ${nameId}`} />}
                >
                  <Icon name='phone' />
                  {t('ORDER_VIEW_CALL', 'Call')}
                </Button>
              )}
              <PhoneOnly><Icon name='phone' />{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</PhoneOnly>
            </>
            )}
      </Action>
    </Card>
  )
}

/**
 * "Our locations" of a franchise in the classic design, in place of "Visit us": a card per store (name, address, its
 * state and today's hours in its own zone, and the way to order from it). No map (it would cost a request per visit):
 * "See all locations" opens `/locations`, which has it.
 * Loading is its skeleton, a failed read of the stores a message with a retry, and a franchise with no stores
 * draws nothing.
 */
export const ClassicLocations = () => {
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const [, t] = useLanguage()
  const [{ site }] = useSite()
  const history = useHistory()
  const theme = useTheme()
  const now = useNow()
  const timeFormat = useTimeFormat()

  const title = t('LANDING_OUR_LOCATIONS', 'Our locations')
  if (!stores) {
    if (loading) return <ClassicSkeleton name='locations' items={3} min='30ch' ratio={WIDE_RATIO} />
    if (!error) return null
    return (
      <ClassicSection name='locations' title={title}>
        <ErrorBox role='alert'>
          <Muted>{t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}</Muted>
          <Button type='button' onClick={retry}>{t('RETRY', 'Retry')}</Button>
        </ErrorBox>
      </ClassicSection>
    )
  }
  if (!stores.length) return null

  return (
    // no link at the title: the strip under the hero (a layout of the selector other than `cards`, the only one that paints this section) has it
    <ClassicSection name='locations' title={title}>
      <Lead>{t('LANDING_LOCATIONS_SUBTITLE', 'Pick the one closest to you.')}</Lead>
      <Cards>
        {stores.map((store) => {
          const path = singleStorePath(site, store.slug, { fullWebsite: isFullWebsite(theme) })
          return <StoreCard key={store.id} store={store} now={now} timeFormat={timeFormat} path={path} onNavigate={goTo(history, path)} t={t} />
        })}
      </Cards>
    </ClassicSection>
  )
}
