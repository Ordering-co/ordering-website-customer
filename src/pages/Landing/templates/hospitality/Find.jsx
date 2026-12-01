import React, { useEffect, useId, useMemo, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { geocodeMapbox } from '~/utils/mapboxForwardGeocode'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { useNearbyLocation } from '~ui/src/components/HomeNearby/nearbyLocation'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { goTo } from '../../chrome/navigate'
import { locate, nearestStores } from '../../sections/FranchiseHome/geo'
import { storeOrderPath, useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { useFranchiseStores, useMainStore } from '../../useFranchiseStores'
import { ReadError, Skeleton } from '../editorial/Frame'
import { shopLine } from '../partyShoppe/text'
import { NEAR_MAX_KM } from '../partyShoppe/useOrderStore'
import { Section } from './Frame'
import { CLOSEST, closestStores } from './text'
import { Field, FindBox, Lede, Result, Results, SeeAll, Status, Title } from './styles'
import { preorderLabel } from '../../sections/Locations/status'

const StoreRow = ({ store, km }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const [{ parseDistance }] = useUtils()
  const status = useStatusLine()(store)
  const path = storeOrderPath(theme, site, store)
  const online = acceptsOnlineOrders(store)
  const call = online ? null : callHref(store)
  const action = preorderLabel(t, status) ?? t('LANDING_ORDER_HERE', 'Order here')
  return (
    <Result>
      <h3>{shopLine(store)}</h3>
      <address>{[store.address, km !== null && km !== undefined && parseDistance(km)].filter(Boolean).join(' · ')}</address>
      <Status>
        {status && <><Dot color={status.open ? 'success' : 'danger'} />{status.text}</>}
        {!online && <>{status ? ' · ' : ''}{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</>}
      </Status>
      <div>
        {online
          ? <Button size='sm' appearance='outline' color='neutral' nativeButton={false} render={<a href={path} aria-label={`${action}: ${store.name}`} />} onClick={goTo(history, path)}>{action}</Button>
          : call && <Button size='sm' appearance='outline' color='neutral' nativeButton={false} render={<a href={call} aria-label={`${t('ORDER_VIEW_CALL', 'Call')}: ${store.name}`} />}>{t('ORDER_VIEW_CALL', 'Call')}</Button>}
      </div>
    </Result>
  )
}

/**
 * What the finders of the homes share (Hospitality, Daypart): the stores' read, the three closest locations `rows` and what the
 * field and the "Use my location" button do. The list starts as the closest to the main store (the same on the server and in the
 * browser) and, once mounted, becomes the closest to the visitor when a position is known without asking (the order's address, a
 * link's point, a position the browser already gave or the network's approximation, never more than `NEAR_MAX_KM` away), or to what
 * they asked for: the address (placed with Mapbox when the project has a token, else the store selector places it) or the browser's
 * position (asked only when the button is pressed).
 */
export const useClosestFinder = () => {
  const [{ configs }] = useConfig()
  const selector = useStoreSelector()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const main = useMainStore()
  const { location } = useNearbyLocation()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  // what the visitor asked for: a position from "Use my location" or an address that Mapbox placed
  const [asked, setAsked] = useState(null)
  const [busy, setBusy] = useState(false)
  const [address, setAddress] = useState('')

  const rows = useMemo(() => {
    const list = stores || []
    const nearest = mounted && location ? nearestStores(list, location, 1)[0] : null
    const known = nearest && nearest.km <= NEAR_MAX_KM ? location : null
    const mainStore = list.find((store) => String(store.id) === String(main.store)) || null
    return closestStores(list, asked || known, mainStore)
  }, [stores, mounted, location?.lat, location?.lng, asked, main.store])

  const submit = async (event) => {
    event.preventDefault()
    const text = address.trim()
    if (!text) return selector.open({})
    setBusy(true)
    const point = await geocodeMapbox(text, { token: configs?.map_box_token?.value })
    setBusy(false)
    // a place Mapbox does not know goes on to the selector, which asks again
    if (point) setAsked(point)
    else selector.open({ address: text })
  }
  const useMyLocation = async () => {
    setBusy(true)
    const point = await locate()
    setBusy(false)
    // no position (no permission, no geolocation): the selector is where the visitor goes on
    if (point) setAsked(point)
    else selector.open({})
  }
  return { stores, loading, error, retry, rows, busy, address, setAddress, submit, useMyLocation, located: !!asked }
}

/**
 * `locations`, "Find a location": a field for an address or ZIP, "Use my location" and the three closest locations with whether each
 * is open (`useClosestFinder`). A franchise with no stores paints nothing; loading is a bar of the same band; a failed read of the
 * stores, the message with a retry.
 */
export const HospitalityFind = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const { stores, loading, error, retry, rows, busy, address, setAddress, submit, useMyLocation } = useClosestFinder()
  const inputId = useId()

  if (!stores) {
    if (loading) return <Skeleton name='locations' ratio='3 / 1' />
    if (!error) return null
    return <Section name='locations'><ReadError retry={retry} /></Section>
  }
  if (!stores.length) return null

  const label = t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')

  return (
    <Section name='locations'>
      <FindBox>
        <div>
          <Title id='landing-locations-title'>{t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')}</Title>
          <Lede>{t('LANDING_HOSPITALITY_FIND_INTRO', 'Enter an address or ZIP code to see the closest locations.')}</Lede>
          <Field role='search' onSubmit={submit} noValidate>
            <Input
              id={inputId}
              type='text'
              autoComplete='street-address'
              enterKeyHint='search'
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              aria-label={label}
              placeholder={label}
            />
            <Button type='submit' size='lg' loading={busy}>{t('LANDING_FINDER_FIND', 'Find')}</Button>
          </Field>
          <Button type='button' appearance='link' color='neutral' onClick={useMyLocation}>
            <Icon name='mapMarker' aria-hidden='true' />
            {t('LANDING_USE_MY_LOCATION', 'Use my location')}
          </Button>
        </div>
        <div>
          <Results aria-label={t('LANDING_HOSPITALITY_CLOSEST', 'Closest locations')} aria-live='polite'>
            {rows.map(({ store, km }) => <StoreRow key={store.id} store={store} km={km} />)}
          </Results>
          {stores.length > CLOSEST && (
            <SeeAll href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{fill(t('LANDING_DEALS_ALL_LOCATIONS', 'All _count_ locations'), { count: stores.length })}</SeeAll>
          )}
        </div>
      </FindBox>
    </Section>
  )
}
