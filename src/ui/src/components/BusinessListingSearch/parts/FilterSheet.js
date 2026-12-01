import React from 'react'
import Skeleton from 'react-loading-skeleton'
import { useConfig } from '~components/contexts/ConfigContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Choice } from '~ui/src/design-system/components/Choice'
import { Icon } from '~ui/src/design-system/components/Icon'
import { DialogOverlay, SheetOverlay } from '~ui/src/components/Overlay/overlays'
import { MaxSectionItem } from '../MaxSectionItem'
import { FilterGroup, PriceRow, SheetActions } from '../searchStyles'
import { withValue } from '../searchModel'

// The stops of the sliders of "More filters": the fee in the money of the project, the time in minutes, the distance in the
// project's unit (the API takes meters); `default` is "no limit"
const FEE_STOPS = [1, 2, 5, 'default']
const TIME_STOPS = [5, 15, 30, 'default']
const distanceStops = (unit) => (unit === 'km' ? [1000, 2000, 5000, 'default'] : [1609, 3218, 8046, 'default'])

const toggle = (list, value) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value])

const QuickGroup = ({ m }) => {
  const { t, quick, setQuick, quickAvailable } = m
  return (
    <FilterGroup>
      <h2>{t('LISTING_SHOW_GROUP', 'Show')}</h2>
      <Choice type='check' title={t('OPEN_NOW', 'Open now')} checked={quick.open} onCheckedChange={(open) => setQuick({ ...quick, open })} />
      {quickAvailable.free && <Choice type='check' title={t('FREE_DELIVERY', 'Free delivery')} checked={quick.free} onCheckedChange={(free) => setQuick({ ...quick, free })} />}
    </FilterGroup>
  )
}

const PriceGroup = ({ m }) => {
  const [{ configs }] = useConfig()
  const { t, filters, handleChangeFilters } = m
  const currency = configs?.format_number_currency?.value || '$'
  return (
    <FilterGroup>
      <h2>{t('PRICE', 'Price')}</h2>
      <PriceRow role='group' aria-label={t('PRICE', 'Price')}>
        {[1, 2, 3, 4, 5].map((level) => (
          <Chip
            key={level}
            selected={String(filters?.price_level) === String(level)}
            onClick={() => handleChangeFilters('price_level', String(filters?.price_level) === String(level) ? null : String(level))}
          >
            {currency.repeat(level)}
          </Chip>
        ))}
      </PriceRow>
    </FilterGroup>
  )
}

const TypeGroup = ({ m }) => {
  const { t, types, typeCounts, filters, handleChangeFilters } = m
  const chosen = filters?.business_types || []
  return (
    <FilterGroup>
      <h2>{t('TYPE', 'Type')}</h2>
      {types.map((type) => (
        <Choice
          key={type.id}
          type='check'
          title={t(`BUSINESS_TYPE_${String(type.name).replace(/\s/g, '_').toUpperCase()}`, type.name)}
          checked={chosen.includes(type.id)}
          trailing={typeCounts ? String(typeCounts.get(type.id) ?? 0) : undefined}
          onCheckedChange={() => handleChangeFilters('business_types', toggle(chosen, type.id))}
        />
      ))}
    </FilterGroup>
  )
}

const MoreGroups = ({ m }) => {
  const [{ configs }] = useConfig()
  const { t, available, brands, brandList, filters, handleChangeFilters, delivery } = m
  const chosen = filters?.franchise_ids || []
  return (
    <>
      {available.brands && (
        <FilterGroup>
          <h2>{t('BRANDS', 'Brands')}</h2>
          {brandList?.loading
            ? <Skeleton count={3} height={24} />
            : brands.map((brand) => (
              <Choice key={brand.id} type='check' title={brand.name} checked={chosen.includes(brand.id)} onCheckedChange={() => handleChangeFilters('franchise_ids', toggle(chosen, brand.id))} />
            ))}
        </FilterGroup>
      )}
      {available.fee && (
        <FilterGroup>
          <h2>{t('DELIVERY_FEE', 'Delivery fee')}</h2>
          <MaxSectionItem options={FEE_STOPS} filter='max_delivery_price' filters={filters} handleChangeFilters={handleChangeFilters} />
        </FilterGroup>
      )}
      {available.time && (
        <FilterGroup>
          <h2>{delivery ? t('MAX_DELIVERY_TIME', 'Max delivery time') : t('MAX_PICKUP_TIME', 'Max pickup time')}</h2>
          <MaxSectionItem options={TIME_STOPS} filter='max_eta' filters={filters} handleChangeFilters={handleChangeFilters} />
        </FilterGroup>
      )}
      {available.distance && (
        <FilterGroup>
          <h2>{t('MAX_DISTANCE', 'Max distance')}</h2>
          <MaxSectionItem options={distanceStops(configs?.distance_unit?.value)} filter='max_distance' filters={filters} handleChangeFilters={handleChangeFilters} />
        </FilterGroup>
      )}
    </>
  )
}

/**
 * The filters of the page that the site turned on (`filter_search_options`) for one part of the controls: `price`, `type`,
 * `more` (brands and the maximums) or `all` (the column of the wide screen and the phone's one sheet). A filter the site
 * did not turn on is not here. `m` is the model of `useSearchModel`.
 */
export const FilterSections = ({ m, scope = 'all', withQuick = scope === 'all' }) => {
  const { available } = m
  return (
    <>
      {withQuick && <QuickGroup m={m} />}
      {(scope === 'all' || scope === 'price') && available.price && <PriceGroup m={m} />}
      {(scope === 'all' || scope === 'type') && available.types && <TypeGroup m={m} />}
      {(scope === 'all' || scope === 'more') && available.more && <MoreGroups m={m} />}
    </>
  )
}

/** "See N results", or just "View results" when the true number is not known (more pages, a shortcut on) */
export const resultsLabel = (t, count) => (
  count == null
    ? t('VIEW_RESULTS', 'View Results')
    : count === 1
      ? t('SEARCH_PAGE_SEE_ONE_RESULT', 'See 1 result')
      : withValue(t('SEARCH_PAGE_SEE_RESULTS', 'See _count_ results'), 'count', count)
)

/** The phone's way to the filters: one button that opens the sheet and says how many are on (the wide cut has them in a column) */
export const FiltersButton = ({ m }) => (
  <Button appearance='outline' color='neutral' onClick={() => m.setSheet('all')} aria-haspopup='dialog'>
    <Icon name='filter' aria-hidden='true' />
    {m.t('FILTERS', 'Filters')}
    {m.activeCount > 0 && <span aria-label={withValue(m.t('SEARCH_PAGE_ACTIVE_FILTERS', '_count_ active'), 'count', m.activeCount)}>{` (${m.activeCount})`}</span>}
  </Button>
)

/** One sheet (a dialog from the wide cut) for Price, Type, More filters or all of them, with its "See N results". */
export const FilterSheet = ({ m, wide }) => {
  const { t, sheet, setSheet, count, resetGroup, clearFilters } = m
  if (!sheet) return null
  const Overlay = wide ? DialogOverlay : SheetOverlay
  const title = { price: t('PRICE', 'Price'), type: t('TYPE', 'Type'), more: t('SEARCH_PAGE_MORE_FILTERS', 'More filters'), all: t('FILTERS', 'Filters') }[sheet]
  const close = () => setSheet(null)
  return (
    <Overlay open onClose={close} title={title} data-doc-section='business-search-filter-dialog' {...(wide ? { size: 'md' } : {})}>
      <FilterSections m={m} scope={sheet} />
      <SheetActions>
        <Button appearance='ghost' color='neutral' onClick={() => (sheet === 'all' ? clearFilters() : resetGroup(sheet))}>{t('RESET', 'Reset')}</Button>
        <Button onClick={close}>{resultsLabel(t, count)}</Button>
      </SheetActions>
    </Overlay>
  )
}
