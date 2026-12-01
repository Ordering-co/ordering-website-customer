import React, { useId, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Input } from '~ui/src/design-system/components/Input'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { goTo } from '../../chrome/navigate'
import { storeOrderPath, useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { preorderLabel } from '../../sections/Locations/status'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { useFranchiseStores } from '../../useFranchiseStores'
import { matchStores } from '../editorial/Find'
import { ReadError, Skeleton } from '../editorial/Frame'
import { Title } from '../hospitality/styles'
import { shopLine } from '../partyShoppe/text'
import { Band, Empty, Head, Hint, Pick, Search, Status, StoreRow, Stores, TextLink, Toolbar, Wrap } from './styles'
import { Section } from './Frame'

// the list under the search shows this many stores (two rows of three); the rest are on the page of all the locations
export const SHOWN = 6

const Row = ({ store }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const status = useStatusLine()(store)
  const path = storeOrderPath(theme, site, store)
  const online = acceptsOnlineOrders(store)
  const call = online ? null : callHref(store)
  const action = preorderLabel(t, status) ?? t('LANDING_ORDER_HERE', 'Order here')
  return (
    <StoreRow data-store-id={store.id}>
      {/* the state first, at the start of the row: it is what decides the way in */}
      <Status>
        {status && <><Dot color={status.open ? 'success' : 'danger'} />{status.text}</>}
        {!online && <span>{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</span>}
      </Status>
      <Pick>
        <strong>{shopLine(store)}</strong>
        <small>{store.address}</small>
      </Pick>
      {online
        ? <Button size='sm' appearance='outline' color='neutral' nativeButton={false} render={<a href={path} aria-label={`${action}: ${store.name}`} />} onClick={goTo(history, path)}>{action}</Button>
        : call && <Button size='sm' appearance='outline' color='neutral' nativeButton={false} render={<a href={call} aria-label={`${t('ORDER_VIEW_CALL', 'Call')}: ${store.name}`} />}>{t('ORDER_VIEW_CALL', 'Call')}</Button>}
    </StoreRow>
  )
}

/**
 * `locations`, "Find a location": a search by the name or the address and the franchise's stores as cards in a grid (each with
 * whether it is open and how to order from it, or to call it when it takes phone orders only). No map: it would cost a request per
 * visit, and `/locations` has the map. The grid shows the first `SHOWN` matches; "See all locations" opens that page. A search
 * narrows the grid; with no match (a ZIP the addresses lack) "Search" takes the text to the store selector, which places it. A
 * franchise with no stores paints nothing; loading is a bar of the same band; a failed read of the stores, the message with a retry.
 */
export const MosaicFind = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const selector = useStoreSelector()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const [query, setQuery] = useState('')
  const inputId = useId()

  if (!stores) {
    if (loading) return <Skeleton name='locations' tone='grey' ratio='3 / 1' />
    if (!error) return null
    return <Band id='landing-locations' data-landing-section='locations' $tone='cream'><Wrap><ReadError retry={retry} /></Wrap></Band>
  }
  if (!stores.length) return null

  const found = matchStores(stores, query)
  const label = t('LANDING_EDITORIAL_FIND_LABEL', 'City or address')
  const submit = (event) => {
    event.preventDefault()
    const text = query.trim()
    if (!text || !found.length) selector.open({ address: text })
  }
  return (
    <Section name='locations' tone='cream'>
      <Head>
        <Title id='landing-locations-title'>{t('LANDING_HOSPITALITY_FIND_TITLE', 'Find a location')}</Title>
        <TextLink href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{t('LANDING_SEE_ALL_LOCATIONS', 'See all locations')}</TextLink>
      </Head>
      <Toolbar>
        <Search role='search' onSubmit={submit} noValidate>
          <Input
            id={inputId}
            type='search'
            autoComplete='off'
            enterKeyHint='search'
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={label}
            placeholder={label}
          />
          <Button type='submit' size='lg'>{t('LANDING_MOSAIC_SEARCH', 'Search')}</Button>
        </Search>
        {found.length > 0 && (query.trim() || found.length > SHOWN) && <Hint role='status'>{fill(t('LANDING_EDITORIAL_SHOWING', 'Showing _shown_ of _total_ stores.'), { shown: Math.min(SHOWN, found.length), total: stores.length })}</Hint>}
      </Toolbar>
      {found.length > 0
        ? <Stores aria-label={t('LANDING_MOSAIC_STORES', 'Stores')}>{found.slice(0, SHOWN).map((store) => <Row key={store.id} store={store} />)}</Stores>
        : <Empty role='status'>{t('LANDING_EDITORIAL_NO_STORES', 'No store matches that search. Try a city name.')}</Empty>}
    </Section>
  )
}
