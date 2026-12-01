import React from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useSite } from '~components/contexts/SiteContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { isFullWebsite } from '~/utils/siteSettings'
import { singleStorePath } from '~/utils/singleStore'
import { Button } from '~ui/src/design-system/components/Button'
import { Icon } from '~ui/src/design-system/components/Icon'
import { useNow } from '../shared/useNow'
import { goTo } from '../../chrome/navigate'
import { storeHoursToday } from '../../storeHours'
import { useFranchiseStores } from '../../useFranchiseStores'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { ErrorBox } from '../../sections/shared/styles'
import { StatusLine, useText } from './parts'
import { Band, Muted, PosterTitle, SkeletonBlock, StoreAction, StoreDetails, StoreName, StoreRow, Stores, Wrap } from './styles'
import { preorderLabel } from '../../sections/Locations/status'

/**
 * `locations` of the magazine (a franchise, in place of "Find us"): the poster becomes an index of the stores, each with
 * its address, its hours of today and state (in its own time) and its own way to order. A failed read is a message with
 * a retry; a franchise with no stores draws nothing.
 */
export const MagazineLocations = () => {
  const t = useText()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const [{ configs }] = useConfig()
  const now = useNow()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const { timeFormat } = getDateTimeFormats(configs?.dates_general_format?.value)

  if (!stores) {
    if (loading) return <Band id='landing-locations' data-landing-section='locations' $tone='inverse' aria-busy='true'><Wrap><SkeletonBlock $width='30%' /><SkeletonBlock $tall /></Wrap></Band>
    if (!error) return null
    return (
      <Band id='landing-locations' data-landing-section='locations' $tone='inverse' aria-labelledby='landing-locations-title'>
        <Wrap>
          <PosterTitle id='landing-locations-title'>{t('LANDING_OUR_LOCATIONS', 'Our locations')}</PosterTitle>
          <ErrorBox role='alert'>
            <Muted>{t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}</Muted>
            <Button type='button' onClick={retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        </Wrap>
      </Band>
    )
  }
  if (!stores.length) return null

  return (
    <Band id='landing-locations' data-landing-section='locations' $tone='inverse' aria-labelledby='landing-locations-title'>
      <Wrap>
        <PosterTitle id='landing-locations-title'>{t('LANDING_OUR_LOCATIONS', 'Our locations')}</PosterTitle>
        <Stores>
          {stores.map((store) => {
            const path = singleStorePath(site, store.slug, { fullWebsite: isFullWebsite(theme) })
            const today = storeHoursToday(store, { now, timeFormat, t })
            const nameId = `landing-locations-store-${store.id}`
            const linkId = `${nameId}-order`
            // a store that takes phone orders only has no order link: its Call button (when it has a phone) and a quiet note
            const online = acceptsOnlineOrders(store)
            const call = online ? null : callHref(store)
            return (
              <StoreRow key={store.id}>
                <StoreName id={nameId}>{store.name}</StoreName>
                <StoreDetails>
                  {store.address && <address>{store.address}</address>}
                  {today.text && <p>{today.text}</p>}
                  <StatusLine status={today.status} small />
                  {!online && <Muted><Icon name='phone' /> {t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</Muted>}
                </StoreDetails>
                <StoreAction>
                  {online && (
                    <Button nativeButton={false} render={<a id={linkId} href={path} onClick={goTo(history, path)} aria-labelledby={`${linkId} ${nameId}`} />}>
                      {preorderLabel(t, today.status) ?? t('LANDING_ORDER_HERE', 'Order here')}
                    </Button>
                  )}
                  {call && (
                    <Button nativeButton={false} render={<a id={linkId} href={call} aria-labelledby={`${linkId} ${nameId}`} />}>
                      <Icon name='phone' />
                      {t('ORDER_VIEW_CALL', 'Call')}
                    </Button>
                  )}
                </StoreAction>
              </StoreRow>
            )
          })}
        </Stores>
      </Wrap>
    </Band>
  )
}
