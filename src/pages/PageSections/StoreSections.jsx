import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { readChosenStore } from '~/utils/franchiseStore'
import { franchiseSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Select } from '~ui/src/design-system/components/Select'
import { phoneOf, telHref } from '~ui/src/components/StoreSelector/storeSelection'
import { cityOf, nearestStores } from '../Landing/sections/FranchiseHome/geo'
import { fill } from '../Landing/sections/FranchiseHome/text'
import { useStoreHours } from '../Landing/templates/classic/hours'
import { directionsUrl } from '../Locations/locationsRoutes'
import { storeOptions } from '../InnerPages/text'
import { LiveBand, LiveState, textOf, useLiveStatus, useLiveStores, useMainStoreObject } from './shared'
import { Box, Lead, Picker, Row, StoreName, Today } from './styles'

const Hours = ({ rows }) => {
  const [, t] = useLanguage()
  return (
    <div>
      <dt>{t('STORE_SELECTOR_HOURS', 'Hours')}</dt>
      <dd>{rows.map((row) => <span key={row.days}>{`${row.days}: ${row.hours}`}</span>)}</dd>
    </div>
  )
}

/** A store's address and phone with today's hours in its own zone and, when asked, its week, a Call button and the way there. */
const StoreBox = ({ store, heading, week = false, call = false, directions = false }) => {
  const [, t] = useLanguage()
  const { rows, today } = useStoreHours(store)
  const tel = telHref(store)
  const status = today?.status
  const way = directions ? directionsUrl(store) : null
  // the Call button carries the phone in `call`; elsewhere it is a line of its own
  const showPhone = !call && !!phoneOf(store)
  const showWeek = week && rows.length > 0
  return (
    <Box data-store-id={store.id}>
      <StoreName as={heading}>{store.name}</StoreName>
      {store.address && <p>{store.address}</p>}
      {status && <Today><Dot color={status.open ? 'success' : 'danger'} />{[status.text, status.detail].filter(Boolean).join(' · ')}</Today>}
      {today?.text && <p>{fill(t('CONTACT_TODAY_HOURS', 'Today: _hours_'), { hours: today.text })}</p>}
      {(showPhone || showWeek) && (
        <dl>
          {showPhone && <div><dt>{t('PHONE', 'Phone')}</dt><dd>{tel ? <a href={tel}>{phoneOf(store)}</a> : phoneOf(store)}</dd></div>}
          {showWeek && <Hours rows={rows} />}
        </dl>
      )}
      {((call && tel) || way) && (
        <Row>
          {call && tel && <Button nativeButton={false} render={<a href={tel} />} aria-label={`${t('STORE_SELECTOR_CALL', 'Call')} ${store.name}`}><Icon name='phone' aria-hidden='true' />{phoneOf(store)}</Button>}
          {way && <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={way} target='_blank' rel='noopener noreferrer' />}><Icon name='geoAlt' aria-hidden='true' />{t('STORE_SELECTOR_DIRECTIONS', 'Directions')}</Button>}
        </Row>
      )}
    </Box>
  )
}

/**
 * `store_card`: one store's address, phone, week's hours and directions. `settings.business_id` names it; without one it is the
 * franchise's main store. A store that is not among the franchise's published ones paints nothing.
 */
export const StoreCardSection = ({ section }) => {
  const id = section.settings?.business_id
  const stores = useLiveStores(id == null ? null : [id])
  const main = useMainStoreObject(stores)
  const live = useLiveStatus([stores], 'page_section_store_card')
  if (live.status !== 'ready') return <LiveState section={section} {...live} blocks={1} />
  const store = id == null ? main : stores.list[0]
  const title = textOf(section, 'title')
  return store
    ? <LiveBand section={section} title={title}><StoreBox store={store} heading={title ? 'h3' : 'h2'} week directions /></LiveBand>
    : null
}

// the visitor's approximate point the Worker read from the network (window.__GEO__): the browser is never asked
const approximatePosition = () => {
  const geo = typeof window === 'undefined' ? null : window.__GEO__
  return Number.isFinite(geo?.latitude) && Number.isFinite(geo?.longitude) ? { lat: geo.latitude, lng: geo.longitude } : null
}

const CallBody = ({ section, stores, fixed }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const franchise = franchiseSlug(theme, settings)
  // only a store with a phone can be the one shown (a box with no Call button is of no use here)
  const callable = useMemo(() => stores.filter(phoneOf), [stores])
  const main = useMainStoreObject({ data: callable })
  const options = useMemo(() => storeOptions(callable, cityOf), [callable])
  const remembered = useMemo(() => readChosenStore(franchise), [franchise])
  const nearest = useMemo(() => {
    const position = approximatePosition()
    return position ? nearestStores(callable, position, 1)[0]?.store : null
  }, [callable])
  const [picked, setPicked] = useState(null)
  const byId = (id) => callable.find((store) => String(store.id) === String(id))
  // the store the visitor picked here, else the nearest to them; with no position, the one they remembered, else the main one
  const shown = fixed || byId(picked) || nearest || byId(remembered?.id) || main
  return (
    <LiveBand section={section} title={textOf(section, 'title') || t('CONTACT_ORDER_TITLE', 'About an order')}>
      <Lead>{textOf(section, 'body') || t('CONTACT_ORDER_TEXT', 'Call the store that made it. They can fix it right away.')}</Lead>
      {!fixed && callable.length > 1 && shown && (
        <Picker>
          <Select fullWidth aria-label={t('CONTACT_STORE_LABEL', 'Your store')} options={options} value={String(shown.id)} onChange={setPicked} />
        </Picker>
      )}
      {shown && <StoreBox store={shown} heading='h3' call />}
    </LiveBand>
  )
}

/**
 * `call_store`: the phone and today's hours of a store. `settings.business_id` names it; without one it is the store nearest to
 * the visitor's approximate position (`window.__GEO__`) among those with a phone; with no position, the remembered store, else the
 * main one; they can pick another. With no phone to give it paints nothing.
 */
export const CallStore = ({ section }) => {
  const id = section.settings?.business_id
  const stores = useLiveStores(null)
  const live = useLiveStatus([stores], 'page_section_call_store')
  if (live.status !== 'ready') return <LiveState section={section} {...live} blocks={1} />
  const fixed = id == null ? null : stores.list.find((store) => String(store.id) === String(id))
  const callable = id == null ? stores.list.some(phoneOf) : !!fixed && !!phoneOf(fixed)
  return callable ? <CallBody section={section} stores={stores.list} fixed={fixed} /> : null
}
