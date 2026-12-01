import React, { useLayoutEffect, useMemo } from 'react'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { franchiseHome } from '~/utils/siteSettings'
import { isPreorderAvailable } from '~/utils/preorder'
import { themeStorePath } from '~/utils/singleStore'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { PageNotFound } from '~ui/src/components/PageNotFound'
import { ListMapLayout } from '~ui/src/components/StoreSelector/layouts/ListMapLayout'
import { LocationsMap, Notice, SearchBox, canOrderFrom, orderLabel, useStoreStatus } from '~ui/src/components/StoreSelector/parts'
import { Cols } from '~ui/src/components/StoreSelector/Skeletons'
import { annotate, byDistance, phoneOf, telHref } from '~ui/src/components/StoreSelector/storeSelection'
import { Empty, Filters, Head, MapBox, Page, Split } from '~ui/src/components/StoreSelector/styles'
import { goTo, isPlainClick } from '../Landing/chrome/navigate'
import { removeLandingSsr } from '../Landing/ssrSwap'
import { useStoreHours } from '../Landing/templates/classic/hours'
import { EditorialList, EditorialSkeleton, EditorialStore } from './editorial/View'
import { LandingChrome } from '../CustomPage/View'
import { LOCATIONS_PATH, directionsUrl, locationPath } from './locationsRoutes'
import { BackLink, Crumbs, Facts, Frame } from './styles'

/** The loading state of `/locations`: the page's heading and controls are real, the list and the map are placeholders. */
export const LocationsSkeleton = () => {
  const [, t] = useLanguage()
  return (
    <Page aria-busy='true' data-doc-section='locations-page' data-layout='list_map'>
      <Head><h1>{t('STORE_SELECTOR_LOCATIONS_TITLE', 'Our locations')}</h1></Head>
      <Filters>
        <div className='search'><SearchBox value='' onChange={() => {}} disabled label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} /></div>
        <div className='chips'><Chip disabled>{t('STORE_SELECTOR_OPEN_NOW', 'Open now')}</Chip></div>
      </Filters>
      <Empty aria-hidden='true'><Skeleton inline width='14em' /></Empty>
      <Split aria-hidden='true'>
        <div><Cols count={4} grid={false} /></div>
        <div><MapBox data-doc-section='store-selector-map'><Skeleton style={{ aspectRatio: '16 / 9', display: 'block' }} /></MapBox></div>
      </Split>
    </Page>
  )
}

// every location, by name: the order a crawler and a visitor both read must not move with the hour (the selector puts the open ones first)
const ListPage = ({ stores, onOrder, rememberedId, now }) => {
  const [{ language }, t] = useLanguage()
  const history = useHistory()
  const ordered = useMemo(() => [...annotate(stores, null, now)].sort(byDistance), [stores, now])
  const ctx = useMemo(
    () => ({ t, language: language?.code, now, rememberedId, order: onOrder, plan: { primary: ordered, secondary: [], highlightId: null, noDelivery: false, needsAddress: false } }),
    [t, language?.code, now, rememberedId, onOrder, ordered]
  )
  const linkOf = (store) => (store.slug ? { href: locationPath(store.slug), onClick: goTo(history, locationPath(store.slug)) } : null)
  return <ListMapLayout ctx={ctx} page linkOf={linkOf} />
}

const Fact = ({ label, children }) => (
  <div>
    <dt>{label}</dt>
    <dd>{children}</dd>
  </div>
)

// the page of one location: its name, whether it is open, address, phone, the week's hours, a map of that store and the ways to order
const StorePage = ({ store: raw, onOrder, now }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const [{ site }] = useSite()
  const history = useHistory()
  const [{ configs }] = useConfig()
  const [orderState] = useOrder()
  const store = useMemo(() => annotate([raw], null, now)[0], [raw, now])
  const status = useStoreStatus(store, now)
  const { rows } = useStoreHours(store)
  const phone = phoneOf(store)
  const tel = telHref(store)
  const directions = directionsUrl(store)
  const menu = themeStorePath(theme, site, store.slug)
  const phoneOnly = !store.online
  // as the cards: a closed store is ordered from only with scheduling on
  const orderable = canOrderFrom(store, isPreorderAvailable({ configs, orderType: orderState?.options?.type }))
  return (
    <Page data-doc-section='location-page'>
      <Crumbs aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
        <ol>
          <li><a href='/' onClick={goTo(history, '/')}>{t('HOME', 'Home')}</a></li>
          <li><a href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{t('STORE_SELECTOR_LOCATIONS', 'Locations')}</a></li>
          <li><span aria-current='page'>{store.name}</span></li>
        </ol>
      </Crumbs>
      <Split>
        <Facts>
          <div className='title'>
            <h1>{store.name}</h1>
            {phoneOnly && <span className='badge'>{t('STORE_SELECTOR_PHONE_ONLY', 'Phone orders only')}</span>}
          </div>
          {status && <span className='status'><Dot color={status.open ? 'success' : 'muted'} />{status.text}</span>}
          <dl>
            {store.address && <Fact label={t('STORE_SELECTOR_ADDRESS_LABEL', 'Address')}>{store.address}</Fact>}
            {phone && <Fact label={t('STORE_SELECTOR_PHONE_LABEL', 'Phone')}>{tel ? <a href={tel}>{phone}</a> : phone}</Fact>}
            {rows.length > 0 && (
              <Fact label={t('STORE_SELECTOR_HOURS', 'Hours')}>
                <ul className='hours'>
                  {rows.map(({ days, hours }) => <li key={days}><span>{days}</span><span>{hours}</span></li>)}
                </ul>
              </Fact>
            )}
          </dl>
          <div className='actions'>
            {orderable && (
              <Button
                appearance={store.isOpen ? 'solid' : 'outline'}
                color={store.isOpen ? 'primary' : 'neutral'}
                nativeButton={false}
                render={<a href={menu} onClick={(event) => { if (isPlainClick(event)) { event.preventDefault(); onOrder(store) } }} />}
                data-doc-control='location-order'
              >
                {orderLabel(store, { t })}
              </Button>
            )}
            {tel && (
              <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={tel} />} aria-label={`${t('STORE_SELECTOR_CALL', 'Call')} ${store.name}`} data-doc-control='location-call'>
                <Icon name='phone' aria-hidden='true' />
                {t('STORE_SELECTOR_CALL', 'Call')}
              </Button>
            )}
            {directions && (
              <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={directions} target='_blank' rel='noopener noreferrer' />} data-doc-control='location-directions'>
                <Icon name='geoAlt' aria-hidden='true' />
                {t('STORE_SELECTOR_DIRECTIONS', 'Directions')}
              </Button>
            )}
          </div>
          <BackLink><a href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{t('STORE_SELECTOR_ALL_LOCATIONS', 'All locations')}</a></BackLink>
        </Facts>
        <div><LocationsMap stores={[store]} /></div>
      </Split>
    </Page>
  )
}

/**
 * `/locations` and `/locations/<slug>` of a franchise's site , what the client's page (index.jsx) and the Worker's
 * server render (ssr.jsx) both paint: the list of every location in the selector's "list and map" design, or one location's page.
 * @param {object} props
 * @param {object[]|null} props.stores `useFranchiseLocations().data`
 * @param {'loading'|'ready'|'error'} props.status
 * @param {Function} [props.retry] asks for the stores again (the error's button)
 * @param {string|null} [props.slug] the location of the page; null for the list. A slug no store has is the web's 404
 * @param {Function} [props.onOrder] `(store) => void`: enters the store's menu (the client's; the server's markup has none)
 * @param {number|string|null} [props.rememberedId] the visitor's store
 * @param {number} props.now the clock of the statuses
 * @param {object|null} [props.navigation] the site's navigation (`GET site_content/navigation`)
 * @param {boolean} [props.withChrome] the home page's header and footer around the page: a full website. Without them the page
 *   goes inside the app's own layout.
 */
export const LocationsPageView = ({ stores, status, retry, slug = null, onOrder = () => {}, rememberedId = null, now, navigation = null, withChrome = false }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  // the editorial look is the franchise home's, so only a full website has it (its home is that page)
  const editorial = withChrome && franchiseHome(theme) === 'editorial'
  // the markup the Worker painted goes away in the frame the page's own content shows
  useLayoutEffect(() => {
    if (status !== 'loading') removeLandingSsr()
  }, [status])

  const store = slug && Array.isArray(stores) ? stores.find((entry) => entry.slug === slug) : null
  let content
  if (status === 'loading') {
    content = editorial ? <EditorialSkeleton /> : <LocationsSkeleton />
  } else if (status === 'error') {
    content = (
      <Page data-doc-section='locations-page'>
        <Notice
          role='alert'
          icon='wifiOff'
          title={t('STORE_SELECTOR_ERROR', 'We couldn’t load the locations')}
          actions={<Button onClick={retry} data-doc-control='locations-retry'>{t('STORE_SELECTOR_RETRY', 'Retry')}</Button>}
        >
          {t('STORE_SELECTOR_ERROR_BODY', 'Check your connection and try again.')}
        </Notice>
      </Page>
    )
  } else if (slug) {
    const StoreView = editorial ? EditorialStore : StorePage
    content = store ? <StoreView key={store.id} store={store} onOrder={onOrder} now={now} /> : <PageNotFound />
  } else if (!stores?.length) {
    content = (
      <Page data-doc-section='locations-page'>
        <Notice icon='store' title={t('STORE_SELECTOR_EMPTY', 'No locations are available right now')}>
          {t('STORE_SELECTOR_EMPTY_BODY', 'Please check back soon.')}
        </Notice>
      </Page>
    )
  } else {
    const List = editorial ? EditorialList : ListPage
    content = <List stores={stores} onOrder={onOrder} rememberedId={rememberedId} now={now} />
  }

  const page = <Frame>{content}</Frame>
  // the home page's header and footer, also with the editorial home (the page's own content and map stay)
  return withChrome ? <LandingChrome navigation={navigation}>{page}</LandingChrome> : page
}
