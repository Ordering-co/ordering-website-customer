import React from 'react'
import styled, { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Choice } from '~ui/src/design-system/components/Choice'
import { CheckboxGroup } from '~ui/src/design-system/components/Checkbox'
import { Radio, RadioGroup } from '~ui/src/design-system/components/Radio'
import { Icon } from '~ui/src/design-system/components/Icon'
import { AutoScroll } from '~ui/src/components/AutoScroll'
import { themeSpace } from '~/utils/themeTokens'
import {
  QUICK_FAST,
  QUICK_FILTERS,
  QUICK_FREE,
  QUICK_OPEN,
  QUICK_TOP,
  SORT_CHEAPEST,
  SORT_FASTEST,
  SORT_RATING,
  SORT_RECOMMENDED,
  SORTS
} from '../listModel'
import { Filters, FiltersInner } from '../../../../BusinessListingSearch/styles'
import { Aside, AsideGroup, ChipDivider, CountLine, GroupItems, Toolbar } from './styles'

// The texts of the list's controls, by the key the list's state uses
export const useListLabels = () => {
  const [, t] = useLanguage()
  return {
    sorts: {
      [SORT_RECOMMENDED]: t('LISTING_SORT_RECOMMENDED', 'Recommended'),
      [SORT_FASTEST]: t('LISTING_SORT_FASTEST', 'Fastest'),
      [SORT_CHEAPEST]: t('LISTING_SORT_CHEAPEST_DELIVERY', 'Cheapest delivery'),
      [SORT_RATING]: t('LISTING_SORT_TOP_RATED', 'Top rated')
    },
    quick: {
      [QUICK_OPEN]: t('OPEN_NOW', 'Open now'),
      [QUICK_FREE]: t('FREE_DELIVERY', 'Free delivery'),
      [QUICK_FAST]: t('LISTING_QUICK_UP_TO_30', 'Up to 30 min'),
      [QUICK_TOP]: t('LISTING_QUICK_RATING_4_5', '4.5 or more')
    }
  }
}

// Delivery fee and free delivery only exist for a delivery: a pickup has no such order or shortcut
export const availableSorts = (delivery) => SORTS.filter((key) => delivery || key !== SORT_CHEAPEST)
export const availableQuick = (delivery) => QUICK_FILTERS.filter((key) => delivery || key !== QUICK_FREE)

const withValue = (text, key, value) => text.replace(`_${key}_`, value)

/**
 * "27 stores · Open now: 17". `openCount` is of the stores loaded, so it is only said when they are all of them (no more
 * pages): until then a number short of the truth sits beside the API's total, and it is left out (`null`).
 */
export const ListCount = ({ count, openCount }) => {
  const [, t] = useLanguage()
  if (count == null) return null
  return (
    <CountLine role='status'>
      <span><b>{withValue(count === 1 ? t('LISTING_STORES_ONE', '_count_ store') : t('LISTING_STORES_MANY', '_count_ stores'), 'count', count)}</b></span>
      {openCount != null && <span>{t('OPEN_NOW', 'Open now')}: {openCount}</span>}
    </CountLine>
  )
}

/**
 * The phone's controls: the order as a bar of options, and one row of chips that scrolls sideways: the shortcuts, the
 * types and, after a divider, the page's own filters (`chipFilters`, `[{ key, label, onPick }]`, which open the search
 * page). `state` is the list's (`listModel.INITIAL_LIST_STATE`), `onChange(patch)` merges into it. The types are the
 * page's (`[{ id, name }]`, the controller's): the chosen one is `selectedType` and `onTypeChange(id | null)` asks the API
 * for it (a second press on the chosen one goes back to every type).
 */
export const PhoneControls = ({ state, onChange, delivery, types = [], selectedType = null, onTypeChange, chipFilters = [] }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const labels = useListLabels()
  return (
    <>
      <RadioGroup
        segmented
        variant='underline'
        layout='scroll'
        aria-label={t('SORT_BY', 'Sort By')}
        value={state.sort}
        onValueChange={(sort) => onChange({ sort })}
      >
        {availableSorts(delivery).map((key) => <Radio key={key} appearance='segment' value={key} label={labels.sorts[key]} />)}
      </RadioGroup>
      {/* a row that scrolls sideways, as the page's own filter chips */}
      <Filters fullWidth role='group' aria-label={t('FILTERS', 'Filters')}>
        <FiltersInner>
          <AutoScroll scrollId='listFilters' gap={parseFloat(themeSpace(theme, 'sm'))}>
            {availableQuick(delivery).map((key) => (
              <Chip key={key} selected={!!state[key]} onClick={() => onChange({ [key]: !state[key] })}>{labels.quick[key]}</Chip>
            ))}
            {types.map((type) => (
              <Chip key={type.id} selected={selectedType === type.id} onClick={() => onTypeChange?.(selectedType === type.id ? null : type.id)}>
                {type.name}
              </Chip>
            ))}
            {chipFilters.length > 0 && <ChipDivider aria-hidden='true' />}
            {chipFilters.map(({ key, label, onPick }) => <Chip key={key} onClick={onPick}>{label}</Chip>)}
          </AutoScroll>
        </FiltersInner>
      </Filters>
    </>
  )
}

const ALL_TYPES = 'all'

/**
 * The desktop's column of filters: the order, the shortcuts and the types, and the page's own filters (price, brands…)
 * that open the search page: `extraFilters` is `[{ key, label, onPick }]`. The types are the page's (`[{ id, name }]`, the
 * controller's, asked of the API through `onTypeChange(id | null)`; `selectedType` is the chosen one). A type says how many
 * stores it has only when that is true (`counts`, a Map of id to count, else `null`): the stores loaded are all the stores
 * only when there is no more page and no type is chosen, otherwise a count of 20 sits beside the 27 the API has.
 */
export const DesktopFilters = ({ state, onChange, delivery, types = [], selectedType = null, onTypeChange, counts = null, loadedCount, extraFilters = [] }) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const labels = useListLabels()
  const quick = availableQuick(delivery)
  const picked = quick.filter((key) => state[key])
  return (
    <Aside aria-label={t('FILTERS', 'Filters')}>
      <AsideGroup>
        <h3 id='list-filters-sort'>{t('SORT_BY', 'Sort By')}</h3>
        <RadioGroup aria-labelledby='list-filters-sort' value={state.sort} onValueChange={(sort) => onChange({ sort })}>
          <GroupItems>
            {availableSorts(delivery).map((key) => <Choice key={key} type='radio' value={key} title={labels.sorts[key]} />)}
          </GroupItems>
        </RadioGroup>
      </AsideGroup>
      <AsideGroup>
        <h3 id='list-filters-show'>{t('LISTING_SHOW_GROUP', 'Show')}</h3>
        <CheckboxGroup
          aria-labelledby='list-filters-show'
          value={picked}
          onValueChange={(keys) => onChange(Object.fromEntries(quick.map((key) => [key, keys.includes(key)])))}
        >
          <GroupItems>
            {quick.map((key) => <Choice key={key} type='check' value={key} title={labels.quick[key]} />)}
          </GroupItems>
        </CheckboxGroup>
      </AsideGroup>
      {types.length > 0 && (
        <AsideGroup>
          <h3 id='list-filters-type'>{t('LISTING_TYPE_GROUP', 'Store type')}</h3>
          <RadioGroup
            aria-labelledby='list-filters-type'
            value={selectedType == null ? ALL_TYPES : String(selectedType)}
            onValueChange={(value) => onTypeChange?.(value === ALL_TYPES ? null : types.find((type) => String(type.id) === value)?.id ?? null)}
          >
            <GroupItems>
              <Choice type='radio' value={ALL_TYPES} title={t('ALL', 'All')} trailing={counts ? String(loadedCount) : undefined} />
              {types.map((type) => <Choice key={type.id} type='radio' value={String(type.id)} title={type.name} trailing={counts ? String(counts.get(type.id) ?? 0) : undefined} />)}
            </GroupItems>
          </RadioGroup>
        </AsideGroup>
      )}
      {extraFilters.length > 0 && (
        <AsideGroup>
          <h3 id='list-filters-more'>{t('LISTING_MORE_FILTERS', 'More filters')}</h3>
          <GroupItems role='group' aria-labelledby='list-filters-more'>
            {extraFilters.map(({ key, label, onPick }) => <Choice key={key} variant='action' indicator={false} title={label} trailing={<Icon name={theme.rtl ? 'chevronLeft' : 'chevronRight'} aria-hidden='true' />} onClick={onPick} />)}
          </GroupItems>
        </AsideGroup>
      )}
    </Aside>
  )
}

/** A column header the list sorts by: a button, pressed while its column is the order */
export const SortableHeader = ({ sortKey, active, label, onSort }) => (
  <Button appearance='ghost' color='neutral' size='sm' align='start' aria-pressed={active} onClick={() => onSort(sortKey)}>
    {label}
    {active && <Icon name='arrowDown' aria-hidden='true' />}
  </Button>
)

/* The toolbar's skeleton : the same box as the loaded one (the order as a bar of options, the row of chips and
   the count), made of the same pieces with a placeholder where the text goes. It is the page's flow, nothing in it can be
   focused, and it does not stick. */
const SkeletonToolbar = styled(Toolbar)`
  position: static;
  pointer-events: none;
  .react-loading-skeleton {
    line-height: inherit;
  }
  ${FiltersInner} {
    gap: ${({ theme }) => themeSpace(theme, 'sm')};
  }
`
const SORT_WIDTHS = ['6em', '3.5em', '6em', '4.5em']
const CHIP_WIDTHS = ['5em', '6em', '5em', '4em', '6em', '5em']

export const ToolbarSkeleton = () => (
  <SkeletonToolbar aria-hidden='true' data-skeleton-toolbar=''>
    <RadioGroup segmented variant='underline' layout='scroll' aria-label='' value=''>
      {SORT_WIDTHS.map((width, index) => <Radio key={index} appearance='segment' value={String(index)} tabIndex={-1} label={<Skeleton width={width} />} />)}
    </RadioGroup>
    <Filters fullWidth>
      <FiltersInner>
        {CHIP_WIDTHS.map((width, index) => <Chip key={index} interactive={false}><Skeleton width={width} /></Chip>)}
      </FiltersInner>
    </Filters>
    <CountLine><span><Skeleton width='6em' /></span></CountLine>
  </SkeletonToolbar>
)
