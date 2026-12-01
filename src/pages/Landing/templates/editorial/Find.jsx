import React, { useId, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Input } from '~ui/src/design-system/components/Input'
import { goTo } from '../../chrome/navigate'
import { storeOrderPath, useStoreSelector } from '../../sections/FranchiseHome/storeEntry'
import { brandWord, fill } from '../../sections/FranchiseHome/text'
import { useBrand } from '../../sections/FranchiseHome'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { useStatusLine } from '../../sections/Locations'
import { useFranchiseStores } from '../../useFranchiseStores'
import { joinList } from '../menu/text'
import { ReadError, Skeleton } from './Frame'
import { citiesOf } from './text'
import { Band, Count, FindIn, FindTitle, Hint, Places, Result, Results, Search, TextLink, Wrap } from './styles'
import { preorderLabel } from '../../sections/Locations/status'

// the list under the search shows this many stores; "See all locations" opens the rest in the selector
export const SHOWN = 4

/** The stores that match what was typed: in the name or the address, whatever the case. All of them when nothing is typed. */
export const matchStores = (stores, query) => {
  const text = String(query || '').trim().toLocaleLowerCase()
  return (stores || []).filter((store) => !text || `${store.name || ''} ${store.address || ''}`.toLocaleLowerCase().includes(text))
}

const StoreRow = ({ store }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const statusLine = useStatusLine()
  const status = statusLine(store)
  const path = storeOrderPath(theme, site, store)
  const online = acceptsOnlineOrders(store)
  const call = online ? null : callHref(store)
  const action = preorderLabel(t, status) ?? t('LANDING_ORDER_HERE', 'Order here')
  return (
    <Result>
      <strong>{store.name}</strong>
      <span>
        {store.address}
        {status && <><br />{status.text}</>}
        {!online && <><br />{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</>}
      </span>
      {online
        ? <TextLink href={path} onClick={goTo(history, path)} aria-label={`${action}: ${store.name}`}>{action}</TextLink>
        : call && <TextLink href={call} aria-label={`${t('ORDER_VIEW_CALL', 'Call')}: ${store.name}`}>{t('ORDER_VIEW_CALL', 'Call')}</TextLink>}
    </Result>
  )
}

/**
 * `locations`, "Find a store": the number of stores the brand has, large, its title ("_brand_ stores") and its places;
 * beside them a search that narrows the list by what is typed (the name or the address) and the first stores, each with
 * whether it is open and how to order from it, or to call it when it takes phone orders only. When there are more
 * than the list shows, "See all locations" opens the selector. A franchise with no stores paints nothing; loading is a bar
 * of the same band; a failed read of the stores, the message with a retry.
 */
export const EditorialFind = () => {
  const [{ language }, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const brand = useBrand()
  const selector = useStoreSelector()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const [query, setQuery] = useState('')
  const inputId = useId()

  if (!stores) {
    if (loading) return <Skeleton name='locations' tone='grey' ratio='3 / 1' />
    if (!error) return null
    return <Band id='landing-locations' data-landing-section='locations' $tone='grey'><Wrap><ReadError retry={retry} /></Wrap></Band>
  }
  if (!stores.length) return null

  const found = matchStores(stores, query)
  const cities = citiesOf(stores)
  const title = fill(t('LANDING_EDITORIAL_STORES_TITLE', '_brand_ stores'), { brand: brandWord(t, brand.name) })
  const label = t('LANDING_EDITORIAL_FIND_LABEL', 'City or address')
  // the list narrows as the visitor types; "Find a store" with a search takes them to the first match they can order from, and
  // with none (or nothing typed) to the selector, which places the address
  const submit = (event) => {
    event.preventDefault()
    const first = query.trim() && found.find(acceptsOnlineOrders)
    if (first) history.push(storeOrderPath(theme, site, first))
    else selector.open({ address: query.trim() })
  }
  return (
    <Band id='landing-locations' data-landing-section='locations' aria-labelledby='landing-locations-title' $tone='grey'>
      <Wrap>
        <FindIn>
          <div>
            <Count>{stores.length}</Count>
            <FindTitle id='landing-locations-title'>{title}</FindTitle>
            {cities.length > 0 && <Places>{joinList(cities, language?.code)}</Places>}
          </div>
          <div>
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
              <Button type='submit' size='lg'>{t('LANDING_EDITORIAL_FIND_STORE', 'Find a store')}</Button>
            </Search>
            {found.length > 0
              ? <Results>{found.slice(0, SHOWN).map((store) => <StoreRow key={store.id} store={store} />)}</Results>
              : <Hint role='status'>{t('LANDING_EDITORIAL_NO_STORES', 'No store matches that search. Try a city name.')}</Hint>}
            {found.length > SHOWN && (
              <Hint role='status'>
                {fill(t('LANDING_EDITORIAL_SHOWING', 'Showing _shown_ of _total_ stores.'), { shown: SHOWN, total: found.length })}{' '}
                <TextLink href={selector.href} onClick={selector.onLinkClick}>{t('LANDING_SEE_ALL_LOCATIONS', 'See all locations')}</TextLink>
              </Hint>
            )}
          </div>
        </FindIn>
      </Wrap>
    </Band>
  )
}
