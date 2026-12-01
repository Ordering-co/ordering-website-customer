import React from 'react'
import { useConfig } from '~components/contexts/ConfigContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Icon } from '~ui/src/design-system/components/Icon'
import { SearchField } from '../parts/SearchField'
import { FilterSheet } from '../parts/FilterSheet'
import { IdleSections } from '../parts/IdleSections'
import { MapView } from '../parts/MapView'
import { EmptyState, ErrorState, ListSkeleton, MoreStores, SortMenu, StoreList, ViewToggle, typeLabel } from '../parts/Results'
import { Bar, ChipPair, ChipsRow, COLUMNS, CountBar, Section, SectionHead, Tools, Wide } from '../searchStyles'
import { withValue } from '../searchModel'

// A filter chip: closed it says what it filters and opens its sheet; with a value it says the value and has its own ✕
const FilterChip = ({ label, value, onOpen, onClear, clearLabel, docControl }) => (value
  ? (
    <ChipPair>
      <Chip variant='content' selected aria-haspopup='dialog' data-doc-control={docControl} onClick={onOpen}>{value}</Chip>
      <Button shape='icon' size='xs' appearance='ghost' color='neutral' aria-label={clearLabel} onClick={onClear}>
        <Icon name='closeX' aria-hidden='true' />
      </Button>
    </ChipPair>
    )
  : <Chip variant='content' aria-haspopup='dialog' data-doc-control={docControl} suffix={<Icon name='chevronDown' aria-hidden='true' />} onClick={onOpen}>{label}</Chip>)

const FilterChips = ({ m }) => {
  const [{ configs }] = useConfig()
  const { t, filters, quick, setQuick, quickAvailable, available, selectedTypes, moreCount, setSheet, resetGroup, anyFilter, clearFilters } = m
  const currency = configs?.format_number_currency?.value || '$'
  const remove = (name) => withValue(t('SEARCH_PAGE_REMOVE_FILTER', 'Remove filter: _name_'), 'name', name)
  const typeValue = selectedTypes.length > 0
    ? (selectedTypes.length > 1
        ? withValue(withValue(t('SEARCH_PAGE_TYPE_VALUE_MORE', 'Type: _name_ +_count_'), 'name', typeLabel(t, selectedTypes[0])), 'count', selectedTypes.length - 1)
        : withValue(t('SEARCH_PAGE_TYPE_VALUE', 'Type: _name_'), 'name', typeLabel(t, selectedTypes[0])))
    : filters?.business_types?.length ? `${t('TYPE', 'Type')}: ${filters.business_types.length}` : null
  return (
    <ChipsRow role='group' aria-label={t('FILTERS', 'Filters')} data-doc-section='business-search-filters'>
      <SortMenu m={m} />
      <Chip variant='content' selected={quick.open} onClick={() => setQuick({ ...quick, open: !quick.open })}>{t('OPEN_NOW', 'Open now')}</Chip>
      {quickAvailable.free && <Chip variant='content' selected={quick.free} onClick={() => setQuick({ ...quick, free: !quick.free })}>{t('FREE_DELIVERY', 'Free delivery')}</Chip>}
      {available.price && (
        <FilterChip
          label={t('PRICE', 'Price')}
          value={m.priceSet ? withValue(t('SEARCH_PAGE_PRICE_VALUE', 'Price: _value_'), 'value', currency.repeat(Number(filters.price_level))) : null}
          clearLabel={remove(t('PRICE', 'Price'))}
          docControl='business-filter-price-range'
          onOpen={() => setSheet('price')}
          onClear={() => resetGroup('price')}
        />
      )}
      {available.types && <FilterChip docControl='business-filter-categories' label={t('TYPE', 'Type')} value={typeValue} clearLabel={remove(t('TYPE', 'Type'))} onOpen={() => setSheet('type')} onClear={() => resetGroup('type')} />}
      {available.more && (
        <FilterChip
          label={t('SEARCH_PAGE_MORE_FILTERS', 'More filters')}
          value={moreCount > 0 ? withValue(t('SEARCH_PAGE_MORE_FILTERS_COUNT', 'More filters (_count_)'), 'count', moreCount) : null}
          clearLabel={remove(t('SEARCH_PAGE_MORE_FILTERS', 'More filters'))}
          onOpen={() => setSheet('more')}
          onClear={() => resetGroup('more')}
        />
      )}
      {anyFilter && <Button appearance='link' size='sm' onClick={clearFilters}>{t('CLEAR_FILTERS', 'Clear filters')}</Button>}
    </ChipsRow>
  )
}

const count = (t, n) => withValue(n === 1 ? t('LISTING_STORES_ONE', '_count_ store') : t('LISTING_STORES_MANY', '_count_ stores'), 'count', n)

/**
 * The search page, design `classic` (refined): the field and its filters stay on top; each store appears once, with the
 * dishes that matched under it. `m` is the model of `useSearchModel`; `wide` says there is room for the map beside the list.
 */
export const ClassicSearch = ({ m, wide }) => {
  const { t, view, full, loading, failed, empty, isShowMap, filtersShown } = m
  const dishes = view.dishCount
  const stores = m.count ?? (m.hasMore ? null : view.entries.length)
  const summary = (
    <CountBar>
      <span role='status'>
        {stores !== null && <b>{count(t, stores)}</b>}
        {full && m.showDishes && !loading && <> · {withValue(dishes === 1 ? t('SEARCH_PAGE_DISHES_ONE', '_count_ dish') : t('SEARCH_PAGE_DISHES_MANY', '_count_ dishes'), 'count', dishes)}</>}
      </span>
      <Tools><ViewToggle m={m} /></Tools>
    </CountBar>
  )

  let body
  if (failed) body = <ErrorState m={m} />
  else if (loading) body = <ListSkeleton m={m} />
  else if (empty) body = <EmptyState m={m} />
  else {
    const list = (
      <>
        {full
          ? <StoreList m={m} entries={view.entries} withDishes={m.showDishes} />
          : (
            <Section aria-labelledby='search-all-title'>
              <SectionHead><h2 id='search-all-title'>{t('SEARCH_PAGE_ALL_STORES', 'All stores')}</h2></SectionHead>
              <StoreList m={m} entries={view.entries} />
            </Section>
            )}
        <MoreStores m={m} />
      </>
    )
    if (isShowMap && wide) body = <Wide $columns={COLUMNS.listMap}><div>{list}</div><MapView m={m} /></Wide>
    else if (isShowMap) body = <MapView m={m} full />
    else body = list
  }

  return (
    <>
      <Bar>
        <SearchField m={m} />
        {filtersShown && <FilterChips m={m} />}
      </Bar>
      {!failed && !empty && !loading && summary}
      {!full && <IdleSections m={m} />}
      {body}
      <FilterSheet m={m} wide={wide} />
    </>
  )
}

export default ClassicSearch
