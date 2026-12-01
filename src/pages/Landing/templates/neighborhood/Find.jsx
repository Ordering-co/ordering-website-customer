import React, { useMemo, useState } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { LOCATIONS_PATH } from '../../../Locations/locationsRoutes'
import { goTo } from '../../chrome/navigate'
import { storeOrderPath } from '../../sections/FranchiseHome/storeEntry'
import { fill } from '../../sections/FranchiseHome/text'
import { useStatusLine } from '../../sections/Locations'
import { preorderLabel } from '../../sections/Locations/status'
import { acceptsOnlineOrders, callHref } from '../../sections/Locations/orderingMode'
import { useFranchiseStores } from '../../useFranchiseStores'
import { ReadError, Skeleton } from '../editorial/Frame'
import { shopLine } from '../partyShoppe/text'
import { Section } from './Frame'
import { All, Chips, Count, Shop, Shops } from './styles'
import { cityGroups } from './text'

// without a city to choose, the list is the first stores and the page of all of them is one tap away
const FALLBACK = 12

const ShopCard = ({ store }) => {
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
    <Shop data-store-id={store.id}>
      <h3>{shopLine(store)}</h3>
      {store.address && <span>{store.address}</span>}
      {(status || !online) && (
        <span>
          {status && <><Dot color={status.open ? 'success' : 'danger'} /> {status.text}</>}
          {status && !online && ' · '}
          {!online && t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}
        </span>
      )}
      {online
        ? <a href={path} onClick={goTo(history, path)} aria-label={`${action}: ${store.name}`}>{action}</a>
        : call && <a href={call} aria-label={`${t('ORDER_VIEW_CALL', 'Call')}: ${store.name}`}>{t('ORDER_VIEW_CALL', 'Call')}</a>}
    </Shop>
  )
}

/**
 * `locations`, "Find your shop": the number of shops and cities, a chip for each city of the stores' addresses (the city with the most
 * shops first, with its count; one is chosen and pressed) and the cards of the stores of the chosen city, each with its address,
 * whether it is open and how to order from it (or to call it when it takes phone orders only), then "See all N shops" (the page of
 * all the stores). The same stores and cards as the other homes' locators. A franchise with no stores paints nothing; loading is a
 * bar of the same band; a failed read of the stores, the message with a retry.
 */
export const NeighborhoodFind = () => {
  const [, t] = useLanguage()
  const history = useHistory()
  const { data: stores, loading, error, retry } = useFranchiseStores()
  const groups = useMemo(() => cityGroups(stores), [stores])
  const [chosen, setChosen] = useState(null)
  const title = t('LANDING_NEIGHBORHOOD_FIND_TITLE', 'Find your shop')

  if (!stores) {
    if (loading) return <Skeleton name='locations' tone='grey' ratio='3 / 1' />
    if (!error) return null
    return <Section name='locations' title={title}><ReadError retry={retry} /></Section>
  }
  if (!stores.length) return null

  // the chosen city (until a visitor chooses one, the city with the most shops, the same on the server and in the browser)
  const current = groups.find(({ key }) => key === chosen) || groups[0]
  // tabs of cities only where they sort something: some city has two shops or there are many cities; else the shops are one list
  const tabs = groups.length > 1 && (groups.some(({ stores: inCity }) => inCity.length >= 2) || groups.length > 6)
  const shown = tabs && current ? current.stores : stores.slice(0, FALLBACK)
  const count = stores.length === 1
    ? t('LANDING_NEIGHBORHOOD_FIND_COUNT_ONE', '1 shop')
    : groups.length === 1
      ? fill(t('LANDING_NEIGHBORHOOD_FIND_COUNT_CITY', '_shops_ shops in 1 city'), { shops: stores.length })
      : fill(t('LANDING_NEIGHBORHOOD_FIND_COUNT', '_shops_ shops in _cities_ cities'), { shops: stores.length, cities: groups.length })
  return (
    <Section name='locations' title={title} action={<Count>{count}</Count>}>
      {tabs && (
        <Chips role='group' aria-label={t('LANDING_NEIGHBORHOOD_FIND_CITIES', 'Choose a city')}>
          {groups.map(({ key, city, stores: inCity }) => (
            <Button
              key={key}
              type='button'
              size='sm'
              appearance={key === current.key ? 'solid' : 'outline'}
              color={key === current.key ? 'primary' : 'neutral'}
              aria-pressed={key === current.key}
              onClick={() => setChosen(key)}
            >
              {city}<Count $dim>{inCity.length}</Count>
            </Button>
          ))}
        </Chips>
      )}
      <Shops aria-live='polite'>{shown.map((store) => <ShopCard key={store.id} store={store} />)}</Shops>
      {stores.length > 1 && (
        <All><a href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{fill(t('LANDING_NEIGHBORHOOD_FIND_ALL', 'See all _count_ shops'), { count: stores.length })}</a></All>
      )}
    </Section>
  )
}
