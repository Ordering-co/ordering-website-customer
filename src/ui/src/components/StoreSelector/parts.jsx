import React, { useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import { useConfig } from '~components/contexts/ConfigContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useUtils } from '~components/contexts/UtilsContext'
import { getDateTimeFormats } from '~components/utils/configHelpers'
import { statusLine } from '~/pages/Landing/sections/Locations/status'
import { formatScheduleTime, scheduleTimezoneFormatter } from '~/utils/businessTime'
import { locationsMapSources } from '~/pages/Landing/sections/Locations/map'
import { Button } from '~ui/src/design-system/components/Button'
import { Dot } from '~ui/src/design-system/components/Dot'
import { Icon } from '~ui/src/design-system/components/Icon'
import { Input } from '~ui/src/design-system/components/Input'
import { AddressOrderType } from '~ui/src/components/AddressOrderType'
import { SearchField } from '~ui/src/components/SearchScreen'
import { StaticMap } from '~ui/src/components/StaticMap'
import { isPreorderAvailable } from '~/utils/preorder'
import { filterStores, nextOpening, sortByCity, telHref } from './storeSelection'
import { Card, Cards, Controls, MapBox, MapNote, NoticeBox } from './styles'

const withValue = (text, token, value) => text.replace(token, value)

// The plural category of `count` in the language (zero, one, two, few, many, other); 'other' when the code is not a locale
const pluralCategory = (count, language) => {
  try {
    return new Intl.PluralRules(language || 'en').select(count)
  } catch {
    return 'other'
  }
}

/** "3 locations" / "1 location", in the form the language's plural category asks for (the general one when a language has no text for it). */
export const countLabel = (t, count, language) => {
  const text = {
    one: () => t('STORE_SELECTOR_COUNT_ONE', '_COUNT_ location'),
    two: () => t('STORE_SELECTOR_COUNT_TWO', '_COUNT_ locations'),
    few: () => t('STORE_SELECTOR_COUNT_FEW', '_COUNT_ locations'),
    many: () => t('STORE_SELECTOR_COUNT_MANY', '_COUNT_ locations')
  }[pluralCategory(count, language)]
  return withValue((text || (() => t('STORE_SELECTOR_COUNT', '_COUNT_ locations')))(), '_COUNT_', String(count))
}

/** Whether a store can be ordered from here: it takes orders online and is open, or closed with scheduling on ("Schedule for later" is the same setting the store's page uses). */
export const canOrderFrom = (store, preorder) => !!store.online && (!!store.isOpen || preorder)

/** The label of the way to order from a store, by what the visitor can do there. */
export const orderLabel = (store, { pickupOnly = false, t }) => {
  if (pickupOnly) return t('STORE_SELECTOR_ORDER_PICKUP', 'Order pickup')
  if (!store.isOpen) return t('STORE_SELECTOR_SCHEDULE', 'Schedule for later')
  return t('STORE_SELECTOR_ORDER_HERE', 'Order here')
}

/** "Open · until 9:00 pm" / "Closed · opens 7:00 am" in the store's own zone, or null when the store says nothing of its hours. */
export const useStoreStatus = (store, now) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const timeFormat = getDateTimeFormats(configs?.dates_general_format?.value).timeFormat
  return statusLine(store, { now, timeFormat, t }) || (store.isOpen ? null : { open: false, text: t('CLOSED', 'Closed') })
}

/**
 * One location: name, address, whether it is open (in its own zone) and how far, and the ways to order. A store that
 * takes no orders online (`online` false) says so and has only "Call"; one that is closed offers "Schedule for later"
 * when scheduling is on (the store's page lets the visitor schedule) and else only "Call"; `pickupOnly` (a delivery that does not reach it) offers "Order pickup".
 * Reused by `/locations`: of the order it reads only the type (whether scheduling is on), `onOrder(store, { pickup })`
 * is the caller's, and `link` (`{ href, onClick }`) makes the name a link to the store's own page.
 */
export const StoreCard = ({ store, onOrder, pickupOnly = false, remembered = false, highlighted = false, withOrder = true, now, as, link = null }) => {
  const [, t] = useLanguage()
  const [{ parseDistance }] = useUtils()
  const status = useStoreStatus(store, now)
  const [{ configs }] = useConfig()
  const [orderState] = useOrder()
  const tel = telHref(store)
  const phoneOnly = !store.online
  // a closed store is ordered from only when scheduling is on (the condition of the store page's own "Schedule"); else "Closed · opens …" and "Call"
  const orderable = withOrder && canOrderFrom(store, isPreorderAvailable({ configs, orderType: orderState?.options?.type }))
  const Name = as || 'h3'
  return (
    <Card $highlight={highlighted} $muted={!store.isOpen && !phoneOnly} data-store-card='' data-store-id={store.id}>
      <div className='top'>
        <Name className='name'>{link ? <a href={link.href} onClick={link.onClick}>{store.name}</a> : store.name}</Name>
        {remembered && <span className='badge you'>{t('STORE_SELECTOR_YOUR_STORE', 'Your store')}</span>}
        {phoneOnly && <span className='badge'>{t('STORE_SELECTOR_PHONE_ONLY', 'Phone orders only')}</span>}
        {pickupOnly && !phoneOnly && <span className='badge'>{t('STORE_SELECTOR_PICKUP_ONLY', 'Pickup only')}</span>}
      </div>
      {store.address && <p className='addr'>{store.address}</p>}
      <div className='meta'>
        {status && <span className='status'><Dot color={status.open ? 'success' : 'muted'} />{status.text}</span>}
        {store.distance != null && <span>{withValue(t('STORE_SELECTOR_AWAY', '_DISTANCE_ away'), '_DISTANCE_', parseDistance(store.distance))}</span>}
      </div>
      {(orderable || tel) && (
        <div className='actions'>
          {orderable && (
            <Button
              appearance={store.isOpen && !pickupOnly ? 'solid' : 'outline'}
              color={store.isOpen && !pickupOnly ? 'primary' : 'neutral'}
              aria-label={`${orderLabel(store, { pickupOnly, t })}, ${store.name}`}
              onClick={() => onOrder(store, { pickup: pickupOnly })}
              data-doc-control='store-selector-order'
            >
              {orderLabel(store, { pickupOnly, t })}
            </Button>
          )}
          {tel && (
            <Button
              appearance='outline'
              color='neutral'
              nativeButton={false}
              render={<a href={tel} />}
              aria-label={`${t('STORE_SELECTOR_CALL', 'Call')} ${store.name}`}
              data-doc-control='store-selector-call'
            >
              <Icon name='phone' aria-hidden='true' />
              {t('STORE_SELECTOR_CALL', 'Call')}
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}

/**
 * The locations as cards, in the order given (the caller sorts and filters). `pickupOnlyIds`: ids of the stores that
 * are offered for pickup only; `rememberedId` the visitor's store; `highlightId` the one to stand out; `grid` lays
 * them in columns (a column otherwise); `withOrder` false leaves "Order here" out of the cards (the screen has its own button for the store it puts forward);
 * `linkOf(store)` gives the link of a card's name (`{ href, onClick }`, or null). Reused by `/locations`.
 */
export const LocationsList = ({ stores, onOrder, pickupOnlyIds, rememberedId = null, highlightId = null, withOrder = true, now, grid = true, label, linkOf }) => (
  <Cards role='list' aria-label={label} $grid={grid} data-doc-section='store-selector-list'>
    {stores.map((store) => (
      <li key={store.id}>
        <StoreCard
          store={store}
          now={now}
          onOrder={onOrder}
          pickupOnly={!!pickupOnlyIds?.has(store.id)}
          remembered={rememberedId != null && String(rememberedId) === String(store.id)}
          highlighted={highlightId != null && String(highlightId) === String(store.id)}
          withOrder={withOrder}
          link={linkOf?.(store) ?? null}
        />
      </li>
    ))}
  </Cards>
)

/**
 * One still map with a pin per store that has a point (the landing's `locationsMapSources`: Google's, then Mapbox's;
 * with no key or no point it says the map is not available). Every pin is the same: that builder takes one marker
 * style, so a phone-only store is not drawn differently here (the list marks it). Reused by `/locations`.
 */
export const LocationsMap = ({ stores }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const sources = useMemo(
    () => locationsMapSources(theme, stores, configs),
    [theme, stores, configs?.use_alternative_to_google_maps?.value, configs?.google_maps_api_key?.value, configs?.map_box_token?.value]
  )
  const unavailable = <MapBox data-doc-section='store-selector-map'><MapNote>{t('STORE_SELECTOR_MAP_UNAVAILABLE', 'The map is not available right now.')}</MapNote></MapBox>
  if (!sources.length) return unavailable
  return (
    <StaticMap
      sources={sources}
      alt={t('STORE_SELECTOR_MAP_ALT', 'Map of our locations')}
      loading='lazy'
      wrap={(map) => <MapBox data-doc-section='store-selector-map'>{map}</MapBox>}
    />
  )
}

/** A message: what happens and what to do next. `role='alert'` for an error, `status` otherwise. */
export const Notice = ({ icon = 'warning', title, children, actions, role = 'status' }) => (
  <NoticeBox role={role} data-doc-section='store-selector-notice'>
    <span className='ill' aria-hidden='true'><Icon name={icon} /></span>
    <div className='text'>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </div>
    {actions && <div className='acts'>{actions}</div>}
  </NoticeBox>
)

/**
 * The search field over a long list: it opens the search screen , which suggests the `stores` (what the
 * other filters leave) whose name, address or city holds the term; the list narrows when the customer searches
 * (`onChange(term)`, '' from the X). `disabled` is the inert field a loading page shows.
 */
export const SearchBox = ({ value, onChange, label, disabled, stores = [] }) => {
  const [, t] = useLanguage()
  if (disabled) {
    return <Input variant='search-bar' prefix={<Icon name='search' />} type='search' value={value} onChange={() => {}} placeholder={label} aria-label={label} disabled />
  }
  return (
    <SearchField
      scope='stores'
      dataDocControl='store-selector-search'
      search={value}
      onSearch={onChange}
      placeholder={label}
      suggest={(term) => [{
        title: t('SEARCH_GROUP_STORES', 'Stores'),
        items: filterStores(stores, { query: term }).map((store) => ({ key: store.id, label: store.name, sub: store.address, icon: 'store', term: store.name }))
      }]}
      count={(term) => filterStores(stores, { query: term }).length}
    />
  )
}

/**
 * The order type and the place the stores are measured from: the order type control, the address (it opens the
 * address sheet) and, for a pickup, "Use my location". `ctx` is `useStoreSelector`'s.
 */
export const PlaceControls = ({ ctx, type = true }) => {
  const { t, delivery, address, geo } = ctx
  return (
    <Controls data-doc-section='store-selector-controls'>
      {type && <AddressOrderType handleChangeOrderType={ctx.onTypeChange} />}
      <div className='place'>
        <div className='field'>
          <Button appearance='input-trigger' size='lg' fullWidth aria-haspopup='dialog' onClick={() => ctx.openAddress()} data-doc-control='store-selector-address'>
            <Icon name='mapMarker' aria-hidden='true' />
            <span className='field-text'>
              <span className='field-label'>{delivery ? t('STORE_SELECTOR_DELIVER_TO', 'Deliver to') : t('STORE_SELECTOR_PICKUP_NEAR', 'Pickup near')}</span>
              <span className={`field-value${address ? '' : ' placeholder'}`}>{address || t('STORE_SELECTOR_ADDRESS_PLACEHOLDER', 'Enter your address')}</span>
            </span>
            {address ? <span className='field-action'>{t('STORE_SELECTOR_CHANGE', 'Change')}</span> : <Icon name='search' aria-hidden='true' />}
          </Button>
        </div>
        {!delivery && (
          <Button appearance='outline' color='neutral' size='lg' loading={geo.status === 'asking'} onClick={ctx.askLocation} data-doc-control='store-selector-locate'>
            <Icon name='geoAlt' aria-hidden='true' />
            {t('STORE_SELECTOR_USE_LOCATION', 'Use my location')}
          </Button>
        )}
      </div>
    </Controls>
  )
}

/** What a visitor who refused the browser's location is told: the address is the way on. */
export const LocationDenied = ({ ctx }) => (
  <Notice
    icon='geoAlt'
    title={ctx.t('STORE_SELECTOR_LOCATION_DENIED_TITLE', 'We can’t use your location')}
    actions={<Button onClick={() => ctx.openAddress()}>{ctx.t('STORE_SELECTOR_ENTER_ADDRESS', 'Enter your address')}</Button>}
  >
    {ctx.t('STORE_SELECTOR_LOCATION_DENIED_BODY', 'Location is blocked for this site. Enter your address to see the locations near you.')}
  </Notice>
)

/** "No {brand} delivers to {address}", with the nearest pickup and the way to try another address. */
export const NoDelivery = ({ ctx, brand }) => {
  const { t, plan } = ctx
  const where = ctx.address || t('STORE_SELECTOR_YOUR_ADDRESS', 'your address')
  const title = withValue(withValue(t('STORE_SELECTOR_NO_DELIVERY', 'No _BRAND_ delivers to _ADDRESS_'), '_BRAND_', brand || t('STORE_SELECTOR_LOCATION', 'location')), '_ADDRESS_', where)
  return (
    <Notice
      icon='truckOutline'
      title={title}
      actions={(
        <>
          {plan.nearestPickup && (
            <Button layout='multiline' onClick={() => ctx.enter(plan.nearestPickup, { type: ctx.pickupType })} data-doc-control='store-selector-order-pickup'>
              {/* (a text child of a Button is cut with "…" in one line: wrapped in an element, it wraps) */}
              <span>{withValue(t('STORE_SELECTOR_ORDER_PICKUP_HERE', 'Order pickup here: _NAME_'), '_NAME_', plan.nearestPickup.name)}</span>
            </Button>
          )}
          <Button appearance='outline' color='neutral' onClick={() => ctx.openAddress()}>{t('STORE_SELECTOR_TRY_ANOTHER', 'Try another address')}</Button>
        </>
      )}
    >
      {plan.nearestPickup ? t('STORE_SELECTOR_NO_DELIVERY_BODY', 'You can pick up your order at the nearest location instead.') : null}
    </Notice>
  )
}

/** Delivery needs an exact address to know who reaches it. */
export const NeedsAddress = ({ ctx }) => (
  <Notice
    icon='mapMarker'
    title={ctx.t('STORE_SELECTOR_NEEDS_ADDRESS_TITLE', 'Where should we deliver?')}
    actions={<Button onClick={() => ctx.openAddress()}>{ctx.t('STORE_SELECTOR_ENTER_ADDRESS', 'Enter your address')}</Button>}
  >
    {ctx.t('STORE_SELECTOR_NEEDS_ADDRESS_BODY', 'Enter your address to see the locations that deliver to you.')}
  </Notice>
)

/** Delivery to the address is by phone only: the locations that reach it take no orders online. */
export const PhoneCoverage = ({ ctx, brand }) => (
  <Notice
    icon='phone'
    title={withValue(ctx.t('STORE_SELECTOR_PHONE_COVERAGE', '_BRAND_ takes phone orders for your address'), '_BRAND_', brand || ctx.t('STORE_SELECTOR_LOCATION', 'location'))}
  >
    {ctx.t('STORE_SELECTOR_PHONE_COVERAGE_BODY', 'Call a location below to place your order.')}
  </Notice>
)

/**
 * Every location of a pickup that has no point to measure from (no location, no address): by city and name, with a search.
 * The notice over it (a refused location) invites the visitor to give an address.
 */
export const AllLocations = ({ ctx }) => {
  const { t, plan } = ctx
  const [query, setQuery] = useState('')
  const stores = filterStores(sortByCity(plan.primary), { query })
  return (
    <>
      <SearchBox value={query} onChange={setQuery} label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} />
      {stores.length > 0
        ? <LocationsList stores={stores} now={ctx.now} grid={false} rememberedId={ctx.rememberedId} onOrder={ctx.order} label={t('STORE_SELECTOR_LOCATIONS', 'Locations')} />
        : <p className='lead'>{t('STORE_SELECTOR_NO_MATCH', 'No location matches your search.')}</p>}
    </>
  )
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** When the soonest of `stores` opens, as text in that store's own zone ("Warren – Hoover Rd, Thu 7:00 am"), or '' when none says. */
export const useOpeningText = (stores, now) => {
  const [, t] = useLanguage()
  const [{ configs }] = useConfig()
  const opening = nextOpening(stores, now)
  if (!opening) return ''
  const timeFormat = getDateTimeFormats(configs?.dates_general_format?.value).timeFormat
  const time = formatScheduleTime(opening.instant, timeFormat, scheduleTimezoneFormatter(opening.store.timezone, { forBusiness: true }))
  const day = opening.dayOffset === 0 ? '' : `${t(`DAYSHORT${opening.instant.day() || 7}`, SHORT_DAYS[opening.instant.day()])} `
  return `${opening.store.name}, ${day}${time}`
}

/** Every location shown is closed: when the next one opens, and "Schedule for later" on each card. */
export const AllClosed = ({ ctx, opening }) => {
  const { t } = ctx
  return (
    <Notice icon='clock' title={t('STORE_SELECTOR_ALL_CLOSED', 'All nearby locations are closed right now.')}>
      {opening ? withValue(t('STORE_SELECTOR_NEXT_OPENING', 'The next opening is _WHEN_.'), '_WHEN_', opening) : null}
    </Notice>
  )
}
