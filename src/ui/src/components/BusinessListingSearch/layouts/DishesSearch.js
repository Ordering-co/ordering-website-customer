import React, { useState } from 'react'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Aside } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/ListLayout/styles'
import { namedStore, withValue } from '../searchModel'
import { SearchField } from '../parts/SearchField'
import { FilterSections, FilterSheet, FiltersButton } from '../parts/FilterSheet'
import { IdleSections, RecentBlock, TypesBlock } from '../parts/IdleSections'
import { MapView } from '../parts/MapView'
import { DishCard, EmptyState, ErrorState, ListSkeleton, MoreStores, SortMenu, Store, StoreList, ViewToggle } from '../parts/Results'
import { Bar, COLUMNS, CountBar, DishGrid, NamedStore, Section, SectionHead, Tools, TypeGrid, Wide } from '../searchStyles'

const FIRST_DISHES = 6
const FIRST_STORES = 3

const dishesText = (t, n) => withValue(n === 1 ? t('SEARCH_PAGE_DISHES_ONE', '_count_ dish') : t('SEARCH_PAGE_DISHES_MANY', '_count_ dishes'), 'count', n)
const storesText = (t, n) => withValue(n === 1 ? t('LISTING_STORES_ONE', '_count_ store') : t('LISTING_STORES_MANY', '_count_ stores'), 'count', n)

const DishGridSection = ({ m, list, term, id }) => (
  <Section aria-labelledby={id}>
    <SectionHead>
      <h2 id={id}>{m.t('SEARCH_PAGE_GROUP_DISHES', 'Dishes')}</h2>
      <p>{dishesText(m.t, m.view.dishCount)}</p>
    </SectionHead>
    <DishGrid data-doc-section='business-search-dishes'>
      {list.map(({ business, dish }) => <DishCard key={`${business.id}-${dish.id}`} m={m} business={business} dish={dish} term={term} showStore />)}
    </DishGrid>
  </Section>
)

// The store the term names: its row first, with some of its dishes under it
const NamedStoreCard = ({ m, entry }) => {
  const dishes = m.showDishes ? [...entry.direct, ...entry.menu].slice(0, 3) : []
  return (
    <NamedStore data-doc-section='business-search-named-store'>
      <Store m={m} business={entry.business} nameAs='h2' />
      {dishes.length > 0 && (
        <DishGrid $narrow>
          {dishes.map((dish) => <DishCard key={dish.id} m={m} business={entry.business} dish={dish} term={entry.direct.length ? m.term : ''} />)}
        </DishGrid>
      )}
    </NamedStore>
  )
}

/** The results of a term: chips "All · Dishes · Stores" with their numbers, and what each one shows */
const Results = ({ m }) => {
  const { t, view, term, showDishes } = m
  const [chosen, setChosen] = useState(null)
  const named = namedStore(view.entries, term)
  const nDishes = showDishes ? view.dishCount : 0
  const nStores = view.entries.length
  // with no dish named like the term (a search by type) the stores are what there is to see
  const fallback = nDishes > 0 || named ? 'all' : 'stores'
  const tab = chosen && (chosen !== 'dishes' || nDishes > 0) ? chosen : fallback
  const kinds = [['all', t('ALL', 'All'), nDishes + nStores], ['dishes', t('SEARCH_PAGE_GROUP_DISHES', 'Dishes'), nDishes], ['stores', t('SEARCH_PAGE_GROUP_STORES', 'Stores'), nStores]]
  const chips = nDishes > 0 && (
    <TypeGrid role='group' aria-label={t('SEARCH_PAGE_RESULT_KIND', 'What to show')}>
      {kinds.map(([key, label, n]) => (
        <Chip key={key} variant='content' selected={tab === key} onClick={() => setChosen(key)}>{`${label} ${n}`}</Chip>
      ))}
    </TypeGrid>
  )
  const storeEntries = tab === 'all' ? view.entries.filter((entry) => entry !== named) : view.entries
  // the dishes of the named store's card are not repeated in the grid
  const shown = named ? new Set([...named.direct, ...named.menu].slice(0, 3).map((dish) => dish.id)) : new Set()
  const gridDishes = tab === 'dishes' ? view.dishes : view.dishes.filter(({ business, dish }) => !(business === named?.business && shown.has(dish.id)))
  return (
    <>
      {chips}
      {tab === 'all' && named && <NamedStoreCard m={m} entry={named} />}
      {tab !== 'stores' && gridDishes.length > 0 && (
        <>
          <DishGridSection m={m} list={tab === 'all' ? gridDishes.slice(0, FIRST_DISHES) : gridDishes} term={term} id='search-dishes-title' />
          {tab === 'all' && gridDishes.length > FIRST_DISHES && (
            <Button appearance='outline' color='neutral' onClick={() => setChosen('dishes')}>
              {withValue(t('SEARCH_PAGE_SEE_DISHES', 'See all _count_ dishes'), 'count', nDishes)}
            </Button>
          )}
        </>
      )}
      {tab !== 'dishes' && storeEntries.length > 0 && (
        <Section aria-labelledby='search-stores-title'>
          <SectionHead>
            <h2 id='search-stores-title'>{t('SEARCH_PAGE_GROUP_STORES', 'Stores')}</h2>
            <p>{storesText(t, nStores)}</p>
          </SectionHead>
          <StoreList m={m} entries={tab === 'all' ? storeEntries.slice(0, FIRST_STORES) : storeEntries} />
          {tab === 'all' && storeEntries.length > FIRST_STORES && (
            <Button appearance='outline' color='neutral' onClick={() => setChosen('stores')}>
              {withValue(t('SEARCH_PAGE_SEE_STORES', 'See all _count_ stores'), 'count', nStores)}
            </Button>
          )}
        </Section>
      )}
      {tab !== 'all' && <MoreStores m={m} />}
    </>
  )
}

// Before a term: the stores around, in rows, with the order, the filters and the map
const AllStores = ({ m, wide }) => {
  const { t, view } = m
  const bits = (
    <Tools>
      <SortMenu m={m} withPrice={false} />
      {!wide && m.filtersShown && <FiltersButton m={m} />}
      <ViewToggle m={m} />
    </Tools>
  )
  return (
    <Section aria-labelledby='search-all-title'>
      <SectionHead>
        <h2 id='search-all-title'>{t('SEARCH_PAGE_ALL_STORES', 'All stores')}</h2>
        {m.count !== null && <p role='status'>{storesText(t, m.count)}</p>}
      </SectionHead>
      <CountBar>{bits}</CountBar>
      {m.anyFilter && <Button appearance='link' size='sm' onClick={m.clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
      <StoreList m={m} entries={view.entries} />
      <MoreStores m={m} />
    </Section>
  )
}

/**
 * The search page, design `dishes` (the default): the dishes of every store in one grid to compare, and the stores in rows.
 * Before a term it shows the types, the last searches and the list of stores with its filters, order and map; with a term,
 * the chips "All · Dishes · Stores". From the wide cut the filters have a column of their own and the map is a pane.
 */
export const DishesSearch = ({ m, wide }) => {
  const { t, full, loading, failed, empty, isShowMap } = m
  let main
  if (failed) main = <ErrorState m={m} />
  else if (loading) main = <ListSkeleton m={m} grid={full} />
  else if (empty) main = <EmptyState m={m} />
  else if (isShowMap && !wide) {
    main = (
    <>
      <CountBar><span /><Tools>{m.filtersShown && <FiltersButton m={m} />}<ViewToggle m={m} /></Tools></CountBar>
      {m.anyFilter && <Button appearance='link' size='sm' onClick={m.clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
      <MapView m={m} full />
    </>
    )
  } else if (full) {
    main = (
      <>
        <CountBar>
          <span role='status'>{storesText(t, m.view.entries.length)}{m.showDishes && <> · {dishesText(t, m.view.dishCount)}</>}</span>
          <Tools><SortMenu m={m} withPrice={m.showDishes} />{!wide && m.filtersShown && <FiltersButton m={m} />}<ViewToggle m={m} /></Tools>
        </CountBar>
        {m.anyFilter && <Button appearance='link' size='sm' onClick={m.clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
        <Results m={m} />
      </>
    )
  } else {
    main = (
      <>
        {!m.anyFilter && m.idle && <RecentBlock m={m} />}
        {!m.anyFilter && m.idle && <TypesBlock m={m} />}
        <IdleSections m={m} />
        <AllStores m={m} wide={wide} />
      </>
    )
  }
  // an empty or failed page has no map, and no filters to hide behind
  const side = wide && m.filtersShown && !failed
  const withMap = isShowMap && wide && !failed && !empty
  const columns = side ? (withMap ? COLUMNS.filtersMap : COLUMNS.filters) : (withMap ? COLUMNS.listMap : null)
  return (
    <>
      <Bar><SearchField m={m} /></Bar>
      {columns
        ? (
          <Wide $columns={columns}>
            {side && <Aside aria-label={t('FILTERS', 'Filters')} data-doc-section='business-search-filters'><FilterSections m={m} /></Aside>}
            <div>{main}</div>
            {withMap && <MapView m={m} />}
          </Wide>
          )
        : main}
      <FilterSheet m={m} wide={wide} />
    </>
  )
}

export default DishesSearch
