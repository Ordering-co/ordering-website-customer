import React, { useEffect, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { slotButtonOptions } from '~/utils/themeGroups'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { goTo } from '../../chrome/navigate'
import { useFranchiseStores } from '../../useFranchiseStores'
import { storeOrderPath } from '../FranchiseHome/storeEntry'
import { LandingSection, LandingSkeleton } from '../shared/LandingSection'
import { ErrorBox, Muted } from '../shared/styles'
import { acceptsOnlineOrders, callHref } from './orderingMode'
import { preorderLabel, statusLine } from './status'
import { Action, Address, Card, Cards, Distance, PhoneOnly, Status, StoreName } from './styles'

// the clock of the statuses moves on without a reload
const STATUS_REFRESH_MS = 60 * 1000

export const useNow = () => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), STATUS_REFRESH_MS)
    return () => clearInterval(id)
  }, [])
  return now
}

// only the nearest stores have a distance: the others do not need the project's units
const DistanceLine = ({ km }) => {
  const [{ parseDistance }] = useUtils()
  return <Distance>{parseDistance(km)}</Distance>
}

/**
 * The card of a store: its name, address, whether it is open now (and until/from when, in its own zone) and the way
 * to order from it. A store that takes phone orders only (`online_ordering === false`, orderingMode.js) has no order
 * link: its Call button (when it has a phone) and a quiet "Phone orders only". `distance` (km) is the nearest
 * stores' line; `idPrefix` keeps the ids of two lists of cards on one page apart; `titleAs` is the level of the store's
 * name (`h3` under a section's h2, `h2` in a hero that has only the h1 above).
 */
export const StoreCard = ({ store, now, timeFormat, path, onNavigate, t, distance, idPrefix = 'landing-locations-store', titleAs = 'h3' }) => {
  const theme = useTheme()
  const status = statusLine(store, { now, timeFormat, t })
  const nameId = `${idPrefix}-${store.id}`
  const linkId = `${nameId}-order`
  const online = acceptsOnlineOrders(store)
  const call = online ? null : callHref(store)
  return (
    <Card>
      <StoreName as={titleAs} id={nameId}>{store.name}</StoreName>
      {store.address && <Address>{store.address}</Address>}
      {Number.isFinite(distance) && <DistanceLine km={distance} />}
      {status && (
        <Status>
          <Dot color={status.open ? 'success' : 'danger'} />
          {status.text}
        </Status>
      )}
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
 * The cards of a franchise's stores for the page's clock, project time format and site: `cardOf(store, extra)` is a
 * `StoreCard` whose link is the store's own address (`storeOrderPath`); `extra` is the card's own props (`distance`,
 * `idPrefix`). Both lists of cards of a page (all the locations, the nearest ones) are made with it.
 */
export const useStoreCards = () => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const [{ site }] = useSite()
  const history = useHistory()
  const theme = useTheme()
  const now = useNow()
  const timeFormat = getDateTimeFormats(configs?.dates_general_format?.value).timeFormat
  return (store, extra) => {
    const path = storeOrderPath(theme, site, store)
    return <StoreCard key={store.id} store={store} now={now} timeFormat={timeFormat} path={path} onNavigate={goTo(history, path)} t={t} {...extra} />
  }
}

/** A store's status line (`statusLine`: "Open · until 9:00 pm") for the page's clock and the project's time format. */
export const useStatusLine = () => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const now = useNow()
  const timeFormat = getDateTimeFormats(configs?.dates_general_format?.value).timeFormat
  return (store) => statusLine(store, { now, timeFormat, t })
}

export { Cards }

/**
 * "See all locations", the link to the `/locations` page (the list with the map: the home paints none, a map costs a request
 * per visit). `Section` bands take it as their `action`.
 */
export const SeeAllLocations = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  return (
    <Button appearance='link' nativeButton={false} render={<a href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)} />}>
      {t('LANDING_SEE_ALL_LOCATIONS', 'See all locations')}
      <Icon name='arrowRight' />
    </Button>
  )
}

/**
 * "Our locations" of a franchise's marketing page: a card per store (StoreCard), with no map (it would cost a request per
 * visit: `/locations` has it, "See all locations"). The status comes from each store's schedule and zone (status.js); a store without schedule
 * shows only its address. Loading is its skeleton, a failed read of the stores is a message with a retry,
 * and a franchise with no stores draws nothing. `title` and `description` are the brand home's own ("Pick your
 * …"); the section is `landing-locations` either way, so the header's "Our locations" link finds it.
 */
export const LocationsSection = ({ title: customTitle, description: customDescription } = {}) => {
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const [, t] = useLanguage()
  const cardOf = useStoreCards()

  const title = customTitle || t('LANDING_OUR_LOCATIONS', 'Our locations')
  if (!stores) {
    if (loading) return <LandingSkeleton name='locations' tone='alt' items={3} min='30ch' ratio='3 / 2' />
    if (!error) return null
    return (
      <LandingSection name='locations' title={title} tone='alt'>
        <ErrorBox role='alert'>
          <Muted>{t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}</Muted>
          <Button type='button' onClick={retry}>{t('RETRY', 'Retry')}</Button>
        </ErrorBox>
      </LandingSection>
    )
  }
  if (!stores.length) return null

  return (
    <LandingSection name='locations' title={title} description={customDescription || t('LANDING_LOCATIONS_SUBTITLE', 'Pick the one closest to you.')} tone='alt' action={<SeeAllLocations />}>
      <Cards>
        {stores.map((store) => cardOf(store))}
      </Cards>
    </LandingSection>
  )
}
