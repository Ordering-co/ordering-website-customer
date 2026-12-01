import React, { useState } from 'react'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Notices } from '../Notices'
import { LocationsList, PlaceControls, SearchBox, countLabel } from '../parts'
import { citiesOf, filterStores } from '../storeSelection'
import { Empty, Filters, Head, ListTitle, Page } from '../styles'

// From this many stores on, the cards get a search and a filter by city
export const MANY_STORES = 8

/**
 * `cards`: a card per location (name, address, whether it is open, how far, "Order here" and "Call"). With more than
 * eight stores it adds a search (name, city, address) and a filter by city. Delivery to an address lists first the
 * stores that deliver there and, after them, the rest marked "Pickup only".
 */
export const CardsLayout = ({ ctx, brand }) => {
  const { t, plan } = ctx
  const [query, setQuery] = useState('')
  const [city, setCity] = useState('')
  const many = ctx.stores.length > MANY_STORES
  const filter = many ? { query, city } : {}
  const primary = filterStores(plan.primary, filter)
  const secondary = filterStores(plan.secondary, filter)
  const cities = many ? citiesOf(ctx.stores) : []
  const list = (stores, pickupOnly) => (
    <LocationsList
      stores={stores}
      now={ctx.now}
      rememberedId={ctx.rememberedId}
      highlightId={plan.highlightId}
      pickupOnlyIds={pickupOnly ? new Set(stores.map((store) => store.id)) : undefined}
      onOrder={ctx.order}
      label={pickupOnly ? t('STORE_SELECTOR_PICKUP_ONLY_LIST', 'Pickup only') : t('STORE_SELECTOR_LOCATIONS', 'Locations')}
    />
  )
  return (
    <Page data-doc-section='store-selector' data-layout='cards'>
      <Head>
        <h1>{brand ? t('STORE_SELECTOR_TITLE', 'Choose your _BRAND_').replace('_BRAND_', brand) : t('STORE_SELECTOR_TITLE_NO_BRAND', 'Choose your location')}</h1>
        <p>{t('STORE_SELECTOR_SUBTITLE', 'Menu and prices are specific to each location.')}</p>
      </Head>
      <PlaceControls ctx={ctx} />
      <Notices ctx={ctx} brand={brand} listed={plan.primary} />
      {many && (
        <Filters>
          <div className='search'>
            <SearchBox value={query} onChange={setQuery} stores={[...filterStores(plan.primary, { city }), ...filterStores(plan.secondary, { city })]} label={t('STORE_SELECTOR_SEARCH', 'City, address or ZIP')} />
          </div>
          {cities.length > 1 && (
            <div className='chips' role='group' aria-label={t('STORE_SELECTOR_CITY_FILTER', 'Filter by city')}>
              <Chip selected={!city} onClick={() => setCity('')}>{t('STORE_SELECTOR_ALL_CITIES', 'All')}</Chip>
              {cities.map((name) => <Chip key={name} selected={city === name} onClick={() => setCity(city === name ? '' : name)}>{name}</Chip>)}
            </div>
          )}
          <span className='count' role='status'>{countLabel(t, primary.length + secondary.length, ctx.language)}</span>
        </Filters>
      )}
      {primary.length > 0 && list(primary, false)}
      {secondary.length > 0 && (
        <>
          <ListTitle>{t('STORE_SELECTOR_PICKUP_ONLY_TITLE', 'Pickup only')}</ListTitle>
          {list(secondary, true)}
        </>
      )}
      {!primary.length && !secondary.length && !plan.noDelivery && !plan.needsAddress && <Empty>{t('STORE_SELECTOR_NO_MATCH', 'No location matches your search.')}</Empty>}
    </Page>
  )
}
