import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { useHistory } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { goTo } from '../../chrome/navigate'
import { LANDING_HERO_ID } from '../../templates/shared/PhoneOrderBar'
import { useFranchiseStores } from '../../useFranchiseStores'
import { Cards, useStatusLine, useStoreCards } from '../Locations'
import { acceptsOnlineOrders, callHref } from '../Locations/orderingMode'
import { Action, Address, PhoneOnly, Status, StoreName } from '../Locations/styles'
import { ErrorBox, Muted, SkeletonBlock } from '../shared/styles'
import { locate, nearestStores } from './geo'
import { MyStoreHeroLoading } from './loading'
import { storeOrderPath, useRememberedStore, useStoreSelector } from './storeEntry'
import { brandWord, fill } from './text'
import { Buttons, HeroRoot, HeroTitle, MyStoreCopy, NearestBox, Notice, YourStore } from './styles'
import { useBrand } from './useBrand'

// how many stores "Use my location" lists
const NEAREST_COUNT = 3

/** The store of the hero: its name, address and state, and what can be done with it. The remembered store  or, after "Use my location", the nearest. */
const RememberedStore = ({ store }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const history = useHistory()
  const [{ site }] = useSite()
  const selector = useStoreSelector()
  const statusOf = useStatusLine()
  const status = statusOf(store)
  const path = storeOrderPath(theme, site, store)
  const nameId = 'landing-your-store-name'
  const online = acceptsOnlineOrders(store)
  const call = callHref(store)
  return (
    <YourStore data-franchise-your-store=''>
      <StoreName as='h2' id={nameId}>{store.name}</StoreName>
      {store.address && <Address>{store.address}</Address>}
      {status && (
        <Status>
          <Dot color={status.open ? 'success' : 'danger'} />
          {status.text}
        </Status>
      )}
      <Action>
        {online && (
          <Button size='lg' nativeButton={false} render={<a href={path} onClick={goTo(history, path)} />}>
            {status && !status.open ? t('PREORDER', 'Preorder') : t('LANDING_START_ORDER_SHORT', 'Start order')}
          </Button>
        )}
        <Button appearance='outline' color='neutral' size='lg' nativeButton={false} render={<a href={selector.href} onClick={selector.onLinkClick} />}>
          {t('CHANGE_STORE', 'Change store')}
        </Button>
        {call && (
          <Button appearance={online ? 'ghost' : 'solid'} color={online ? 'neutral' : 'primary'} size='lg' nativeButton={false} render={<a href={call} aria-labelledby={`landing-your-store-call ${nameId}`} id='landing-your-store-call' />}>
            <Icon name='phone' />
            {t('ORDER_VIEW_CALL', 'Call')}
          </Button>
        )}
        {!online && <PhoneOnly><Icon name='phone' />{t('LANDING_PHONE_ORDERS_ONLY', 'Phone orders only')}</PhoneOnly>}
      </Action>
    </YourStore>
  )
}

/**
 * No remembered store: "Use my location" asks the browser for the position (only when it is pressed) and ranks the
 * stores by their `location` (haversine, in the browser). The nearest takes the hero as the remembered store does
 * (RememberedStore: "Change store" is the way to the selector) and the other two of the three nearest are cards under
 * it, with their distance. Without permission, a position or a store with a point the answer is a message and the way
 * to the selector ("Enter an address or ZIP"). The first render, on the server and in the browser, is the idle one.
 */
const NearestStores = ({ word }) => {
  const [, t] = useLanguage()
  const selector = useStoreSelector()
  const stores = useFranchiseStores()
  const cardOf = useStoreCards()
  const [phase, setPhase] = useState('idle') // idle | locating | located | failed
  const [position, setPosition] = useState(null)
  const nearest = useMemo(() => (position && stores.data ? nearestStores(stores.data, position, NEAREST_COUNT) : []), [position, stores.data])

  const find = async () => {
    setPhase('locating')
    const found = await locate()
    setPosition(found)
    setPhase(found ? 'located' : 'failed')
  }

  const located = phase === 'located'
  const failed = phase === 'failed' || (located && !stores.loading && !stores.error && nearest.length === 0)
  // the nearest store is the hero's store; the others of the three nearest are the cards under it
  const [first, ...others] = located ? nearest : []
  return (
    <>
      <HeroTitle id='landing-hero-title'>
        {first ? fill(t('LANDING_YOUR_BRAND', 'Your _brand_'), { brand: word }) : fill(t('LANDING_FIND_YOUR_BRAND', 'Find your _brand_'), { brand: word })}
      </HeroTitle>
      {!first && (
        <>
          {/* a franchise with fewer than three stores has no "3 nearest" to show; until the stores are known the notice is the usual one */}
          <Notice>
            {stores.data && stores.data.length < NEAREST_COUNT
              ? t('LANDING_SHARE_LOCATION_FEW', "Share your location and we'll show the nearest.")
              : t('LANDING_SHARE_LOCATION', "Share your location and we'll show the 3 nearest.")}
          </Notice>
          <Buttons>
            <Button type='button' size='lg' loading={phase === 'locating'} onClick={find}>
              <Icon name='mapMarker' />
              {t('LANDING_USE_MY_LOCATION', 'Use my location')}
            </Button>
            <Button appearance='link' size='lg' nativeButton={false} render={<a href={selector.href} onClick={selector.onLinkClick} />}>
              {located && !failed ? t('LANDING_SEE_ALL_LOCATIONS', 'See all locations') : t('LANDING_ENTER_ADDRESS_OR_ZIP', 'Enter an address or ZIP')}
            </Button>
          </Buttons>
        </>
      )}
      <NearestBox aria-live='polite' data-franchise-nearest=''>
        {failed && <Notice>{t('LANDING_NEAREST_FAILED', "We couldn't find your nearest locations. Enter an address or ZIP instead.")}</Notice>}
        {located && !failed && stores.loading && !stores.data && <SkeletonBlock aria-hidden='true' $ratio='3 / 1' />}
        {located && stores.error && !stores.data && (
          <ErrorBox role='alert'>
            <Muted>{t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}</Muted>
            <Button type='button' onClick={stores.retry}>{t('RETRY', 'Retry')}</Button>
          </ErrorBox>
        )}
        {first && <RememberedStore store={first.store} />}
        {others.length > 0 && (
          <Cards>
            {others.map(({ store, km }) => cardOf(store, { distance: km, idPrefix: 'landing-nearest-store', titleAs: 'h2' }))}
          </Cards>
        )}
      </NearestBox>
    </>
  )
}

/**
 * The hero of a franchise's home, variant `my_store` ("Your store first"). With a remembered store
 * (`useRememberedStore`, implementation notes; null today) it says "Your {brand}" with that store and its buttons: Start order,
 * Change store, Call. A store that takes phone orders only has Call and "Phone orders only" instead of Start order.
 * Without one it is "Find your {brand}" with "Use my location" and the link to the selector (NearestStores), and once
 * the position is known the nearest store takes the hero the same way. A remembered store always wins. The rest of
 * the page is the design's franchise page, as it is. `tone` is the band's surface (`plain` or `alt`).
 */
export const MyStoreHero = ({ tone = 'plain' }) => {
  const [, t] = useLanguage()
  const brand = useBrand()
  const remembered = useRememberedStore()
  if (brand.loading && !brand.name) return <MyStoreHeroLoading tone={tone} />
  const word = brandWord(t, brand.name)
  return (
    <HeroRoot id={LANDING_HERO_ID} data-landing-section='hero' data-franchise-home='my_store' aria-labelledby='landing-hero-title' $tone={tone}>
      <MyStoreCopy>
        {remembered
          ? (
            <>
              <HeroTitle id='landing-hero-title'>{fill(t('LANDING_YOUR_BRAND', 'Your _brand_'), { brand: word })}</HeroTitle>
              <RememberedStore store={remembered} />
            </>
            )
          : <NearestStores word={word} />}
      </MyStoreCopy>
    </HeroRoot>
  )
}
