import React, { lazy, Suspense, useMemo, useState } from 'react'
import { useTheme } from 'styled-components'
import settings from '~/config'
import { lazyRetry } from '~/components/LazyRetry'
import { franchiseSlug } from '~/utils/siteSettings'
import { useLanguage } from '~components/contexts/LanguageContext'
import { Button } from '~ui/src/design-system/components/Button'
import { Chip } from '~ui/src/design-system/components/Chip'
import { Input } from '~ui/src/design-system/components/Input'
import { LocationsList } from '~ui/src/components/StoreSelector/parts'
import { annotate, byDistance, matchesQuery } from '~ui/src/components/StoreSelector/storeSelection'
import { useStoreEntry } from '~ui/src/components/StoreSelector/useStoreSelector'
import { fill } from '../Landing/sections/FranchiseHome/text'
import { useNow } from '../Landing/templates/shared/useNow'
import { ELSEWHERE, areaOf, areasOf } from '../Locations/counties'
import { LiveBand, LiveState, textOf, useLiveStatus, useLiveStores } from './shared'
import { Chips, MapSpace, More, Search, Showing, Tools } from './styles'

// the list shows this many stores until "Show all" is pressed (a franchise can have fifty)
export const LIST_SHOWN = 9

// the map is drawn only when the section asks for it (`settings.map`): its code comes in then
const StoreMap = lazy(() => lazyRetry(() => import('./StoreMap')))

const Finder = ({ section, stores, all }) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const entry = useStoreEntry({ stores: all, franchise: franchiseSlug(theme, settings) })
  const now = useNow()
  const { filters, open_now: withOpenNow, map } = section.settings || {}
  const [query, setQuery] = useState('')
  const [area, setArea] = useState('')
  const [openNow, setOpenNow] = useState(false)
  const [showAll, setShowAll] = useState(false)

  // by name: the order a crawler and a visitor both read must not move with the hour
  const ordered = useMemo(() => annotate(stores, null, now).sort(byDistance), [stores, now])
  const areas = useMemo(() => (filters ? areasOf(stores) : []), [stores, filters])
  const found = ordered.filter((store) => (!area || areaOf(store) === area) && (!openNow || store.isOpen) && matchesQuery(store, query))
  const shown = showAll ? found : found.slice(0, LIST_SHOWN)
  const searchLabel = t('LOCATIONS_SEARCH_LABEL', 'City, ZIP or street')
  const chips = [{ key: '', name: t('ALL', 'All'), count: stores.length }, ...areas.map(({ key, count }) => ({ key, count, name: key === ELSEWHERE ? t('LOCATIONS_AREA_ELSEWHERE', 'Elsewhere') : key }))]
  const clear = () => { setQuery(''); setArea(''); setOpenNow(false) }

  return (
    <LiveBand section={section} title={textOf(section, 'title')} tone='alt'>
      {(stores.length > 1 || areas.length > 0 || withOpenNow) && (
        <Tools>
          {stores.length > 1 && (
            <Search><Input type='search' autoComplete='off' enterKeyHint='search' value={query} onChange={(event) => setQuery(event.target.value)} aria-label={searchLabel} placeholder={searchLabel} /></Search>
          )}
          {areas.length > 0 && (
            <Chips role='group' aria-label={t('LOCATIONS_FILTER_AREA', 'Filter by area')}>
              {chips.map((chip) => (
                <Chip key={chip.key || 'all'} selected={area === chip.key} onClick={() => setArea(chip.key)} data-area={chip.key || 'all'}>
                  {`${chip.name} ${chip.count}`}
                </Chip>
              ))}
            </Chips>
          )}
          {withOpenNow && <Chip selected={openNow} onClick={() => setOpenNow((value) => !value)}>{t('STORE_SELECTOR_OPEN_NOW', 'Open now')}</Chip>}
        </Tools>
      )}
      {found.length > 0
        ? <LocationsList stores={shown} now={now} label={t('STORE_SELECTOR_LOCATIONS', 'Locations')} onOrder={(store) => entry.enter(store)} />
        : (
          <>
            <Showing role='status'>{t('LANDING_EDITORIAL_NO_STORES', 'No store matches that search. Try a city name.')}</Showing>
            <More><Button appearance='outline' color='neutral' onClick={clear}>{t('LOCATIONS_CLEAR_FILTERS', 'Show every store')}</Button></More>
          </>
          )}
      {found.length > shown.length && (
        <More><Button appearance='outline' color='neutral' onClick={() => setShowAll(true)}>{fill(t('LOCATIONS_SHOW_ALL', 'Show all _count_ stores'), { count: found.length })}</Button></More>
      )}
      {map === true && found.length > 0 && (
        <MapSpace><Suspense fallback={null}><StoreMap stores={found} /></Suspense></MapSpace>
      )}
      {entry.dialog}
    </LiveBand>
  )
}

/**
 * `store_finder`: the franchise's stores with a search, the filters by area and "Open now" the section turns on, today's hours
 * and the way to order or call each one. `settings.business_ids` narrows the stores, `settings.map` adds the map. Reads the
 * home's cached stores (useFranchiseStores); without a store it paints nothing.
 */
export const StoreFinder = ({ section }) => {
  const stores = useLiveStores(section.settings?.business_ids)
  const live = useLiveStatus([stores], 'page_section_store_finder')
  if (live.status !== 'ready') return <LiveState section={section} {...live} />
  return stores.list.length > 0 ? <Finder section={section} stores={stores.list} all={stores.data} /> : null
}
