import React, { useId } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { goTo } from '../../chrome/navigate'
import { useBrand } from '../../sections/FranchiseHome'
import { storeOrderPath } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { preorderLabel } from '../../sections/Locations/status'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { ReadError, Skeleton } from '../editorial/Frame'
import { useClosestFinder } from '../hospitality/Find'
import { CLOSEST } from '../hospitality/text'
import { shopLine } from '../partyShoppe/text'
import { Grab, Near, Pin, Search, SeeAll, Sheet, SheetIn, Shop, State } from './styles'

const ShopRow = ({ store, km, first }) => {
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
    <Shop data-store-id={store.id}>
      <Pin $first={first}><Icon name='mapMarker' aria-hidden='true' /></Pin>
      <div>
        <h3>{shopLine(store)}</h3>
        <address>{[store.address, km !== null && km !== undefined && parseDistance(km)].filter(Boolean).join(' · ')}</address>
      </div>
      <State>
        {status && <><Dot color={status.open ? 'success' : 'danger'} />{status.text}</>}
        {!online && <>{status ? ' · ' : ''}{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</>}
      </State>
      <div>
        {online
          ? <Button size='sm' nativeButton={false} render={<a href={path} aria-label={`${action}: ${store.name}`} />} onClick={goTo(history, path)}>{action}</Button>
          : call && <Button size='sm' nativeButton={false} render={<a href={call} aria-label={`${t('ORDER_VIEW_CALL', 'Call')}: ${store.name}`} />}>{t('ORDER_VIEW_CALL', 'Call')}</Button>}
      </div>
    </Shop>
  )
}

/**
 * `locations`, "Pick your <brand>": on a white sheet that rises over the page, an address or ZIP field, "Use my location" and the
 * three closest locations with whether each is open and how to order from it, then "See all N" (the page of all the stores). The
 * list and what the field and the button do are the Hospitality home's finder (`useClosestFinder`). A franchise with no stores
 * paints nothing; loading is a bar of the same band; a failed read of the stores, the message with a retry.
 */
export const DaypartFind = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const brand = useBrand()
  const { stores, loading, error, retry, rows, busy, address, setAddress, submit, useMyLocation } = useClosestFinder()
  const inputId = useId()

  if (!stores) {
    if (loading) return <Skeleton name='locations' tone='grey' ratio='3 / 1' />
    if (!error) return null
  }
  const title = brand.name ? fill(t('LANDING_DAYPART_PICK_TITLE', 'Pick your _brand_'), { brand: brand.name }) : t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')
  const frame = { id: 'landing-locations', 'data-landing-section': 'locations', 'aria-labelledby': 'landing-locations-title' }
  if (!stores) return <Sheet {...frame}><SheetIn><ReadError retry={retry} /></SheetIn></Sheet>
  if (!stores.length) return null

  const label = t('LANDING_FINDER_ADDRESS', 'Enter your address or ZIP')
  return (
    <Sheet {...frame}>
      <Grab aria-hidden='true' />
      <SheetIn>
        <div>
          <h2 id='landing-locations-title'>{title}</h2>
          {stores.length > rows.length && <p>{fill(t('LANDING_DAYPART_PICK_LEAD', 'The closest _shown_ of our _count_ locations.'), { shown: rows.length, count: stores.length })}</p>}
          <Search role='search' onSubmit={submit} noValidate>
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
            <Button type='submit' loading={busy}>{t('LANDING_FINDER_FIND', 'Find')}</Button>
          </Search>
          <Button type='button' appearance='link' color='neutral' onClick={useMyLocation}>
            <Icon name='mapMarker' aria-hidden='true' />
            {t('LANDING_USE_MY_LOCATION', 'Use my location')}
          </Button>
        </div>
        <div>
          <Near aria-label={t('LANDING_HOSPITALITY_CLOSEST', 'Closest locations')} aria-live='polite'>
            {rows.map(({ store, km }, index) => <ShopRow key={store.id} store={store} km={km} first={index === 0} />)}
          </Near>
          {stores.length > CLOSEST && (
            <SeeAll>
              <Button appearance='outline' size='sm' nativeButton={false} render={<a href={LOCATIONS_PATH} />} onClick={goTo(history, LOCATIONS_PATH)}>
                {fill(t('LANDING_DAYPART_SEE_ALL', 'See all _count_'), { count: stores.length })}
              </Button>
            </SeeAll>
          )}
        </div>
      </SheetIn>
    </Sheet>
  )
}
