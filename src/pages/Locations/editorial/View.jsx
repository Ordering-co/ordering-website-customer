import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useHistory } from 'react-router-dom'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { geocodeMapbox } from '~/utils/mapboxForwardGeocode'
import { isPreorderAvailable } from '~/utils/preorder'
import { ORDER_TYPES, orderTypesAllowedFromConfigs } from '~/utils/orderTypes'
import { themeStorePath } from '~/utils/singleStore'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useSite } from '~components/contexts/SiteContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { LocationsMap, canOrderFrom, orderLabel } from '~ui/src/components/StoreSelector/parts'
import { annotate, byDistance, matchesQuery, phoneOf, telHref } from '~ui/src/components/StoreSelector/storeSelection'
import { goTo, isPlainClick } from '../../Landing/chrome/navigate'
import { cityOf, distanceKm, locate, nearestStores } from '../../Landing/sections/FranchiseHome/geo'
import { brandWord, fill } from '../../Landing/sections/FranchiseHome/text'
import { useBrand } from '../../Landing/sections/FranchiseHome'
import { dayHoursText, storeHoursToday, storeWeekday } from '../../Landing/storeHours'
import { useTimeFormat } from '../../Landing/templates/classic/hours'
import { joinList } from '../../Landing/templates/menu/text'
import { Band, Head as BandHead, TextLink, Title, Wrap } from '../../Landing/templates/editorial/styles'
import { LOCATIONS_PATH, directionsUrl, locationPath } from '../locationsRoutes'
import { ELSEWHERE, areaOf, areasOf } from '../counties'
import { MAP_HEIGHT, MAP_WIDTH, dotPositions } from './dotMap'
import {
  Actions, Area, Areas, Columns, Crumbs, Detail, Empty, Filters, GeoNote, Gutter, Hero, HeroCount, HeroIn, HeroStatus, Info,
  Legend, ListColumn, MapColumn, MapFrame, Meta, More, Root, Row, RowActions, Status, StoreColumns, Tag, Tools, ToolsBar, Week
} from './styles'

// the list shows this many stores until "Show all" is pressed; the rest are in the page, hidden (their links stay crawlable)
export const LIST_SHOWN = 8
// a place Mapbox gives for a search that matches no store is believed only this close to one (it may be a ZIP of another country)
const PLACE_MAX_KM = 150

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// a place of the drawing's box as the share of the map it is at
const percent = (x, y) => ({ left: `${(x / MAP_WIDTH * 100).toFixed(2)}%`, top: `${(y / MAP_HEIGHT * 100).toFixed(2)}%` })

const areaName = (t, key) => (key === ELSEWHERE ? t('LOCATIONS_AREA_ELSEWHERE', 'Elsewhere') : key)

/** The stores with their status in their own zone: `today` (storeHours.js) and `isOpen`, so the list, the map and the buttons agree. */
const useAnnotated = (stores, point, now, timeFormat) => {
  const [, t] = useLanguage()
  return useMemo(() => annotate(stores, point, now).map((store) => {
    const { status } = storeHoursToday(store, { now, timeFormat, t })
    return { ...store, status, isOpen: status ? status.open : store.isOpen }
  }), [stores, point?.lat, point?.lng, now, timeFormat, t])
}

const useOrdering = () => {
  const [{ configs }] = useConfig()
  const [orderState] = useOrder()
  return {
    configs,
    preorder: isPreorderAvailable({ configs, orderType: orderState?.options?.type }),
    pickup: orderTypesAllowedFromConfigs(configs).includes(ORDER_TYPES.PICKUP)
  }
}

const StatusText = ({ store }) => {
  const [, t] = useLanguage()
  const { status } = store
  if (!status && store.isOpen) return null
  const open = !!status?.open
  const text = open ? t('OPEN_NOW', 'Open now') : t('LOCATIONS_CLOSED_NOW', 'Closed now')
  return <Status $open={open} data-store-status={open ? 'open' : 'closed'}>{[text, status?.detail].filter(Boolean).join(' · ')}</Status>
}

// the way into a store's menu as a link: a plain click enters it from here (it asks about a cart of another store)
const OrderLink = ({ store, onOrder, pickup = false, children, ...rest }) => {
  const theme = useTheme()
  const [{ site }] = useSite()
  const enter = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    onOrder(store, { pickup })
  }
  return <Button nativeButton={false} render={<a href={themeStorePath(theme, site, store.slug)} onClick={enter} />} {...rest}>{children}</Button>
}

const CallButton = ({ store, ...rest }) => {
  const [, t] = useLanguage()
  const tel = telHref(store)
  if (!tel) return null
  return (
    <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={tel} />} aria-label={`${t('STORE_SELECTOR_CALL', 'Call')} ${store.name}`} {...rest}>
      <Icon name='phone' aria-hidden='true' />
      {t('STORE_SELECTOR_CALL', 'Call')}
    </Button>
  )
}

const Phone = ({ store }) => {
  const tel = telHref(store)
  return tel ? <a className='phone' href={tel}>{phoneOf(store)}</a> : phoneOf(store)
}

/** The week of a store, Sunday first, with today marked; nothing for a store that tells no hours. */
export const WeekHours = ({ store, now, timeFormat }) => {
  const [, t] = useLanguage()
  const days = WEEKDAYS.map((name, index) => ({ name: t(`DAY${index || 7}`, name), hours: dayHoursText(store.schedule, index, timeFormat) }))
  if (!days.some((day) => day.hours)) return null
  const today = storeWeekday(store.timezone, now)
  return (
    <Week data-location-week=''>
      <caption>{t('STORE_SELECTOR_HOURS', 'Hours')}</caption>
      <tbody>
        {days.map((day, index) => (
          <tr key={day.name} aria-current={index === today ? 'date' : undefined}>
            <th scope='row'>{day.name}</th>
            <td>{day.hours ?? t('CLOSED', 'Closed')}</td>
          </tr>
        ))}
      </tbody>
    </Week>
  )
}

// "Order pickup" (when the site takes pickup) or the way the store can be ordered from, "Call" and "Directions"
const DetailActions = ({ store, onOrder, doc = false }) => {
  const [, t] = useLanguage()
  const { preorder, pickup } = useOrdering()
  const directions = directionsUrl(store)
  // only the button that says "Order pickup" changes the order's type: a closed store's "Schedule for later" keeps it
  const asPickup = pickup && store.isOpen
  return (
    <Actions>
      {canOrderFrom(store, preorder) && (
        <OrderLink store={store} onOrder={onOrder} pickup={asPickup} data-doc-control={doc ? 'location-order' : undefined}>
          {orderLabel(store, { pickupOnly: asPickup, t })}
        </OrderLink>
      )}
      <CallButton store={store} data-doc-control={doc ? 'location-call' : undefined} />
      {directions && (
        <Button appearance='outline' color='neutral' nativeButton={false} render={<a href={directions} target='_blank' rel='noopener noreferrer' />} data-doc-control={doc ? 'location-directions' : undefined}>
          <Icon name='geoAlt' aria-hidden='true' />
          {t('STORE_SELECTOR_DIRECTIONS', 'Directions')}
        </Button>
      )}
    </Actions>
  )
}

/**
 * The drawn map: one dot per store with a point; the ones the filters leave out are faint, the selected one stands out.
 * `legend={false}` where the dots only say where the stores are (the franchising page).
 */
export const DotMap = ({ stores, visibleIds, selectedId, onSelect, legend = true }) => {
  const [, t] = useLanguage()
  const dots = useMemo(() => dotPositions(stores), [stores])
  const sides = {
    west: t('LOCATIONS_MAP_WEST', '_place_ (west)'),
    east: t('LOCATIONS_MAP_EAST', '_place_ (east)'),
    north: t('LOCATIONS_MAP_NORTH', '_place_ (north)'),
    south: t('LOCATIONS_MAP_SOUTH', '_place_ (south)')
  }
  // the selected dot is painted last, over its neighbors
  const painted = [...dots].sort((a, b) => Number(a.store.id === selectedId) - Number(b.store.id === selectedId))
  return (
    <>
      {/* the dots are for the eye and the pointer: the list says the same and selects the same with the keyboard */}
      <MapFrame data-location-map='' role='img' aria-label={t('STORE_SELECTOR_MAP_ALT', 'Map of our locations')}>
        {painted.map(({ store, x, y }) => {
          const selected = store.id === selectedId
          const shown = visibleIds.has(store.id)
          return (
            <span
              key={store.id}
              className='dot'
              style={percent(x, y)}
              title={store.name}
              data-store-id={store.id}
              data-open={store.isOpen ? '' : undefined}
              data-selected={selected ? '' : undefined}
              data-dim={shown ? undefined : ''}
              onClick={shown ? () => onSelect(store.id) : undefined}
            />
          )
        })}
        {dots.filter((dot) => dot.off).map(({ store, x, y, off }) => (
          <span key={store.id} className='place' style={percent(x, y)} data-off={off}>
            {fill(sides[off], { place: cityOf(store.address) || store.name })}
          </span>
        ))}
      </MapFrame>
      {legend && (
        <Legend>
          <li><Dot color='primary' />{t('OPEN_NOW', 'Open now')}</li>
          <li><Dot />{t('LOCATIONS_CLOSED_NOW', 'Closed now')}</li>
          <li><Dot color='primary' outline />{t('LOCATIONS_MAP_SELECTED', 'Selected')}</li>
        </Legend>
      )}
    </>
  )
}

const StoreRow = ({ store, selected, hidden, remembered, onOrder, onSelect }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const [{ parseDistance }] = useUtils()
  const { preorder } = useOrdering()
  const path = store.slug ? locationPath(store.slug) : null
  const details = (event) => {
    if (!isPlainClick(event)) return
    event.preventDefault()
    onSelect(store.id)
  }
  return (
    <Row data-store-card='' data-store-id={store.id} data-selected={selected ? '' : undefined} hidden={hidden}>
      <Info>
        <h2>{path ? <a href={path} onClick={goTo(history, path)}>{store.name}</a> : store.name}</h2>
        {remembered && <Tag>{t('STORE_SELECTOR_YOUR_STORE', 'Your store')}</Tag>}
        {!store.online && <Tag>{t('STORE_SELECTOR_PHONE_ONLY', 'Phone orders only')}</Tag>}
        {store.address && <p>{store.address}</p>}
        {phoneOf(store) && <p><Phone store={store} /></p>}
        <StatusText store={store} />
        {store.distance != null && <p>{t('STORE_SELECTOR_AWAY', '_DISTANCE_ away').replace('_DISTANCE_', parseDistance(store.distance))}</p>}
      </Info>
      <RowActions>
        {canOrderFrom(store, preorder)
          ? <OrderLink store={store} onOrder={onOrder} aria-label={`${orderLabel(store, { t })}, ${store.name}`} data-doc-control='store-selector-order'>{orderLabel(store, { t })}</OrderLink>
          : <CallButton store={store} data-doc-control='store-selector-call' />}
        <TextLink href={path || '#'} onClick={details} aria-label={`${t('LOCATIONS_STORE_DETAILS', 'Store details')}: ${store.name}`} aria-current={selected ? 'true' : undefined}>
          {t('LOCATIONS_STORE_DETAILS', 'Store details')}
        </TextLink>
      </RowActions>
    </Row>
  )
}

// the black band at the top: the number of stores large (the list), the breadcrumb and the page's only h1
const PageHero = ({ count, crumbs, title, children }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const link = (path, label) => <a href={path} onClick={goTo(history, path)}>{label}</a>
  return (
    <Hero>
      <HeroIn $count={!!count}>
        {!!count && <HeroCount data-location-count=''>{count}</HeroCount>}
        <div>
          <Crumbs aria-label={t('CUSTOM_PAGE_BREADCRUMB', 'Breadcrumb')}>
            <ol>
              <li>{link('/', t('HOME', 'Home'))}</li>
              <li>{crumbs ? link(LOCATIONS_PATH, t('STORE_SELECTOR_LOCATIONS', 'Locations')) : <span aria-current='page'>{t('STORE_SELECTOR_LOCATIONS', 'Locations')}</span>}</li>
              {crumbs && <li><span aria-current='page'>{crumbs}</span></li>}
            </ol>
          </Crumbs>
          <h1>{title}</h1>
          {children}
        </div>
      </HeroIn>
    </Hero>
  )
}

// the height the tools take (one row, two or three, with or without the note): the map sticks under them
const useHeight = (ref) => {
  const [height, setHeight] = useState(null)
  useLayoutEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(() => setHeight(ref.current?.offsetHeight || null))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return height
}

/**
 * `/locations` in the editorial look: the number of stores and a title, a search ("City, ZIP or street"), "Use my
 * location" and the filters by county (and "Open now"), which narrow the list and the drawn map together; the selected
 * store's week beside the map, and the stores by area under them. Nothing is asked of the visitor's position until the
 * button is pressed, so the server's markup and the browser's first render are the same.
 */
export const EditorialList = ({ stores, onOrder, rememberedId, now }) => {
  const [{ language }, t] = useLanguage()
  const { configs } = useOrdering()
  const timeFormat = useTimeFormat()
  const brand = useBrand()
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [area, setArea] = useState('')
  const [openNow, setOpenNow] = useState(false)
  // where the stores are measured from: the visitor (`me`) or the place of a search that matched no store (`search`)
  const [near, setNear] = useState(null)
  const [geo, setGeo] = useState('idle')
  const [selectedId, setSelectedId] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const detail = useRef(null)
  const list = useRef(null)
  const asked = useRef(0)
  const tools = useRef(null)
  const toolsHeight = useHeight(tools)

  const annotated = useAnnotated(stores, near, now, timeFormat)
  const ordered = useMemo(() => [...annotated].sort(byDistance), [annotated])
  const areas = useMemo(() => areasOf(stores), [stores])
  const placed = near?.from === 'search'
  const found = ordered.filter((store) => (!area || areaOf(store) === area) && (!openNow || store.isOpen) && (placed || matchesQuery(store, query)))
  const visibleIds = new Set(found.map((store) => store.id))
  const selected = found.find((store) => store.id === selectedId) || found[0] || null
  // the first ones, plus the selected one and the visitor's own wherever they are
  const isRemembered = (store) => rememberedId != null && String(rememberedId) === String(store.id)
  const visible = new Set(found.filter((store, at) => showAll || at < LIST_SHOWN || store.id === selected?.id || isRemembered(store)).map((store) => store.id))
  // the button goes away with the press: the focus goes to the first store it opened
  const openAll = () => {
    const next = found.find((store) => !visible.has(store.id))
    flushSync(() => setShowAll(true))
    list.current?.querySelector(`li[data-store-id="${next?.id}"] h2 a`)?.focus()
  }
  const clearFilters = () => {
    flushSync(() => { search(''); setArea(''); setOpenNow(false) })
    document.getElementById(searchId)?.focus()
  }

  const select = (id) => {
    setSelectedId(id)
    detail.current?.focus({ preventScroll: true })
    detail.current?.scrollIntoView?.({ block: 'nearest' })
  }
  const search = (value) => {
    asked.current += 1
    setQuery(value)
    if (placed) setNear(null)
  }
  const submit = async (event) => {
    event.preventDefault()
    const text = query.trim()
    if (!text || ordered.some((store) => matchesQuery(store, text))) return
    // no store says it (a ZIP the addresses lack, a neighborhood): Mapbox places it, with the project's token
    const turn = asked.current
    const point = await geocodeMapbox(text, { token: configs?.map_box_token?.value, language: language?.code })
    const closest = point && nearestStores(stores, point, 1)[0]
    if (turn !== asked.current || !closest || distanceKm(point, closest.store.location) > PLACE_MAX_KM) return
    setSelectedId(null)
    setNear({ ...point, from: 'search' })
  }
  const useMyLocation = async () => {
    asked.current += 1
    const turn = asked.current
    setGeo('asking')
    const point = await locate()
    setGeo(point ? 'idle' : 'denied')
    // typed or searched while the browser was finding the visitor: what they did last stands
    if (!point || turn !== asked.current) return
    // the closest stores first, whatever was typed
    setQuery('')
    setSelectedId(null)
    setNear({ ...point, from: 'me' })
  }

  const title = fill(t('LANDING_FIND_YOUR_BRAND', 'Find your _brand_'), { brand: brandWord(t, brand.name) })
  const label = t('LOCATIONS_SEARCH_LABEL', 'City, ZIP or street')
  const chips = [{ key: '', name: t('ALL', 'All'), count: stores.length }, ...areas.map(({ key, count }) => ({ key, name: areaName(t, key), count }))]

  return (
    <Root data-doc-section='locations-page' data-layout='editorial'>
      <PageHero count={stores.length} title={title}>
        <p>{t('LOCATIONS_EDITORIAL_INTRO', 'Every store with its address, phone and hours. Order from the one closest to you.')}</p>
      </PageHero>
      <ToolsBar ref={tools}>
        <Tools>
          <form role='search' onSubmit={submit} noValidate>
            <Input id={searchId} type='search' autoComplete='off' enterKeyHint='search' value={query} onChange={(event) => search(event.target.value)} aria-label={label} placeholder={label} />
            <Button type='submit'>{t('SEARCH', 'Search')}</Button>
          </form>
          <Button appearance='outline' color='neutral' onClick={useMyLocation} disabled={geo === 'asking'} aria-busy={geo === 'asking' || undefined}>
            <Icon name='geoAlt' aria-hidden='true' />
            {t('LANDING_USE_MY_LOCATION', 'Use my location')}
          </Button>
          {areas.length > 0 && (
            <Filters role='group' aria-label={t('LOCATIONS_FILTER_AREA', 'Filter by area')}>
              {chips.map((chip) => (
                <Chip key={chip.key || 'all'} selected={area === chip.key} onClick={() => { setArea(chip.key); setSelectedId(null) }} data-area={chip.key || 'all'}>
                  {`${chip.name} ${chip.count}`}
                </Chip>
              ))}
            </Filters>
          )}
          <Chip selected={openNow} onClick={() => setOpenNow((value) => !value)}>{t('STORE_SELECTOR_OPEN_NOW', 'Open now')}</Chip>
          <GeoNote role='status'>{geo === 'denied' ? t('LOCATIONS_NO_POSITION', 'We could not get your location. Search by city or street instead.') : ''}</GeoNote>
        </Tools>
      </ToolsBar>
      <Columns style={toolsHeight ? { '--locations-tools-height': `${toolsHeight}px` } : undefined}>
        <ListColumn>
          <Meta>
            <p role='status' data-location-showing=''>
              {found.length
                ? fill(t('LANDING_EDITORIAL_SHOWING', 'Showing _shown_ of _total_ stores.'), { shown: visible.size, total: found.length })
                : t('LANDING_EDITORIAL_NO_STORES', 'No store matches that search. Try a city name.')}
            </p>
            <p data-location-open=''>{fill(t('LOCATIONS_OPEN_COUNT', '_count_ open now'), { count: found.filter((store) => store.isOpen).length })}</p>
          </Meta>
          <ul ref={list} aria-label={t('STORE_SELECTOR_LOCATIONS', 'Locations')}>
            {/* every store is in the page, so the server's markup links each one: the ones out of the list are hidden */}
            {ordered.map((store) => (
              <StoreRow
                key={store.id}
                store={store}
                selected={selected?.id === store.id}
                hidden={!visible.has(store.id)}
                remembered={isRemembered(store)}
                onOrder={onOrder}
                onSelect={select}
              />
            ))}
          </ul>
          {!found.length && (query || area || openNow) && (
            <Empty><Button appearance='outline' color='neutral' onClick={clearFilters}>{t('LOCATIONS_CLEAR_FILTERS', 'Show every store')}</Button></Empty>
          )}
          {found.length > visible.size && (
            <More><Button appearance='outline' color='neutral' onClick={openAll}>{fill(t('LOCATIONS_SHOW_ALL', 'Show all _count_ stores'), { count: found.length })}</Button></More>
          )}
        </ListColumn>
        <MapColumn>
          <DotMap stores={annotated} visibleIds={visibleIds} selectedId={selected?.id} onSelect={select} />
          {selected && (
            <Detail ref={detail} tabIndex={-1} aria-labelledby={`${searchId}-selected`} data-location-detail=''>
              <h2 id={`${searchId}-selected`}>{selected.name}</h2>
              <p>{selected.address}{selected.address && phoneOf(selected) ? ' · ' : ''}<Phone store={selected} /></p>
              <WeekHours store={selected} now={now} timeFormat={timeFormat} />
              <DetailActions store={selected} onOrder={onOrder} />
              {selected.slug && <StorePageLink slug={selected.slug} />}
            </Detail>
          )}
        </MapColumn>
      </Columns>
      {areas.length > 0 && <StoresByArea areas={areas} language={language?.code} />}
    </Root>
  )
}

const StorePageLink = ({ slug }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const path = locationPath(slug)
  return <p><TextLink href={path} onClick={goTo(history, path)}>{t('LOCATIONS_STORE_PAGE', 'Store page')}</TextLink></p>
}

const StoresByArea = ({ areas, language }) => {
  const [, t] = useLanguage()
  return (
    <Band as='section' $tone='grey' aria-labelledby='locations-areas-title' data-location-areas=''>
      <Wrap>
        <BandHead><Title id='locations-areas-title'>{t('LOCATIONS_BY_AREA', 'Stores by area')}</Title></BandHead>
        <Areas>
          {areas.map(({ key, count, cities }) => (
            <Area key={key}>
              <b>{count}</b>
              <h3>{key === ELSEWHERE ? areaName(t, key) : fill(t('LOCATIONS_COUNTY_NAME', '_county_ County'), { county: key })}</h3>
              {cities.length > 0 && <p>{joinList(cities, language)}</p>}
            </Area>
          ))}
        </Areas>
      </Wrap>
    </Band>
  )
}

/** `/locations/<slug>` in the editorial look: the store's name on the black band, its week and ways to order beside its map. */
export const EditorialStore = ({ store: raw, onOrder, now }) => {
  const [, t] = useLanguage()
  const history = useHistory()
  const timeFormat = useTimeFormat()
  const [store] = useAnnotated(useMemo(() => [raw], [raw]), null, now, timeFormat)
  return (
    <Root data-doc-section='location-page' data-layout='editorial'>
      <PageHero crumbs={store.name} title={store.name}>
        <HeroStatus>
          <StatusText store={store} />
          {!store.online && <Tag>{t('STORE_SELECTOR_PHONE_ONLY', 'Phone orders only')}</Tag>}
        </HeroStatus>
      </PageHero>
      <StoreColumns>
        <Detail as='div' data-location-detail=''>
          <p>{store.address}{store.address && phoneOf(store) ? ' · ' : ''}<Phone store={store} /></p>
          <WeekHours store={store} now={now} timeFormat={timeFormat} />
          <DetailActions store={store} onOrder={onOrder} doc />
          <p><TextLink href={LOCATIONS_PATH} onClick={goTo(history, LOCATIONS_PATH)}>{t('STORE_SELECTOR_ALL_LOCATIONS', 'All locations')}</TextLink></p>
        </Detail>
        <div><LocationsMap stores={[store]} /></div>
      </StoreColumns>
    </Root>
  )
}

/** The loading state in the editorial structure: the black band, the tools and the two columns. */
export const EditorialSkeleton = () => {
  const [, t] = useLanguage()
  const label = t('LOCATIONS_SEARCH_LABEL', 'City, ZIP or street')
  return (
    <Root aria-busy='true' data-doc-section='locations-page' data-layout='editorial'>
      <Hero><HeroIn><div><h1>{t('STORE_SELECTOR_LOCATIONS_TITLE', 'Our locations')}</h1></div></HeroIn></Hero>
      <ToolsBar>
        <Tools>
          <form><Input type='search' disabled aria-label={label} placeholder={label} /></form>
        </Tools>
      </ToolsBar>
      <Gutter aria-hidden='true'>
        <Empty><Skeleton count={6} height='3em' /></Empty>
      </Gutter>
    </Root>
  )
}
