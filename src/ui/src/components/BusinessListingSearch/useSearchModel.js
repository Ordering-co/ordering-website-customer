import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useHistory, useLocation } from 'react-router-dom'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { usePageSections } from '~ui/hooks/usePageSections'
import { useCardVisibility } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/cardVisibility'
import { isDeliveryOrder, knownTypeCounts, storeCount } from '~ui/src/components/BusinessesListing/layouts/OriginalBusinessesListing/listModel'
import { isPreorderAvailable } from '~/utils/preorder'
import {
  INITIAL_QUICK,
  RESULTS_MIN_LENGTH,
  buildSearchView,
  credibleDistance,
  hasAnyFilter,
  isSet,
  moreFilterCount,
  normalize,
  popularTypes,
  suggestionsFor
} from './searchModel'
import { useRecentSearches } from './useRecentSearches'

const CLEARED_FILTERS = { price_level: null, business_types: [], franchise_ids: [], max_delivery_price: null, max_eta: null, max_distance: null }

/**
 * Everything the two designs of the search page share, from what `BusinessSearchList` (the submodule's controller)
 * gives its UI: what is typed, the results as the page reads them (narrowed, sorted, split in dishes and stores), the
 * filters and how each one reads, the sections of the theme and the recent searches. The designs only draw it.
 * `types` are the store types of the project (`[{ id, name }]`).
 */
export const useSearchModel = (props, types) => {
  const {
    businessesSearchList,
    filters,
    handleChangeFilters,
    setFilters,
    termValue,
    handleChangeTermValue,
    handleSearchbusinessAndProducts,
    paginationProps,
    brandList
  } = props
  const [, t] = useLanguage()
  const [orderState] = useOrder()
  const [{ configs }] = useConfig()
  const history = useHistory()
  const { pathname, search } = useLocation()
  const sections = usePageSections('business_search')
  const show = useCardVisibility()
  const [recents, recentsApi] = useRecentSearches()

  const orderType = orderState?.options?.type
  const delivery = isDeliveryOrder(orderType)
  const [inputTerm, setInputTerm] = useState(termValue || '')
  const [quick, setQuick] = useState(INITIAL_QUICK)
  const [sort, setSort] = useState('rec')
  const [sheet, setSheet] = useState(null)
  const [preorderBusiness, setPreorderBusiness] = useState(null)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  // the controller's handler is a new function on every render: the delayed call reads the latest
  const latest = useRef({})
  latest.current = { handleChangeTermValue, handleChangeFilters }

  const term = normalize(inputTerm)
  const typed = term.length >= 1
  const full = term.length >= RESULTS_MIN_LENGTH
  const rawBusinesses = businessesSearchList?.businesses
  // a distance that is not believable is no distance (a store a continent away is not "0.3 mi"): the row reads none
  const loadedBusinesses = useMemo(
    () => (rawBusinesses || []).map((business) => (business.distance !== undefined && credibleDistance(business) === null ? { ...business, distance: null } : business)),
    [rawBusinesses]
  )

  const commit = useCallback((value) => {
    latest.current.handleChangeTermValue(String(value || '').trim())
  }, [])
  // the search is that, now (the search screen searched and keeps its own recents)
  const apply = (value) => {
    setInputTerm(value)
    commit(value)
  }
  // the same for a recent of the page's own list, which goes to the top of the recents
  const submit = (value) => {
    apply(value)
    recentsApi.add(value)
  }
  const clearSearch = () => {
    setInputTerm('')
    commit('')
  }
  // a store type of the suggestions or of the types strip: the stores of that type, with no term
  const pickType = (storeType) => {
    clearSearch()
    latest.current.handleChangeFilters('business_types', [storeType.id])
  }

  // what is typed and the controller's term differ until the controller takes the new term: the old results are not this term's
  const pending = full && normalize(termValue) !== term
  const hasMore = !!paginationProps?.totalPages && paginationProps.currentPage < paginationProps.totalPages
  useEffect(() => {
    if (!businessesSearchList?.loading) setIsLoadingMore(false)
  }, [businessesSearchList?.loading])
  const loading = (!!businessesSearchList?.loading || pending) && !isLoadingMore
  // The controller never clears its `error` once a search failed, so it cannot say alone whether the last one did. A search
  // that answers also gives it a new `paginationProps`; one that fails does not: the request failed when it ended with the
  // same pagination it started with.
  const requesting = !!businessesSearchList?.loading
  const [pagedAtStart, setPagedAtStart] = useState(paginationProps)
  useEffect(() => {
    if (requesting) setPagedAtStart(paginationProps)
  }, [requesting])
  const failed = !requesting && !!businessesSearchList?.error && pagedAtStart === paginationProps
  const loadMore = () => {
    if (businessesSearchList?.loading) return
    setIsLoadingMore(true)
    handleSearchbusinessAndProducts(false, {}, termValue)
  }
  const retry = () => handleSearchbusinessAndProducts(true, {}, full ? term : '')

  const view = useMemo(
    () => buildSearchView({ businesses: loadedBusinesses, term: full ? term : '', quick, sort, delivery }),
    [loadedBusinesses, term, full, quick, sort, delivery]
  )

  // the order: the server holds the time (it pages by it), the rest is of the stores loaded
  const serverSort = (value) => (value === 'fast' ? (delivery ? 'delivery_time' : 'pickup_time') : value === 'price' ? null : 'distance')
  const syncServerSort = (value) => {
    const wanted = serverSort(value)
    const current = String(filters?.orderBy || 'distance').replace('-', '')
    if (wanted && wanted !== current) latest.current.handleChangeFilters('orderBy', wanted)
  }
  const changeSort = (value) => {
    setSort(value)
    syncServerSort(value)
  }
  useEffect(() => {
    if (sort === 'fast') syncServerSort('fast')
  }, [delivery])

  const enabled = (configs?.filter_search_options?.value || '').split('|')
  const brands = (brandList?.brands || []).filter((brand) => brand?.enabled)
  const available = {
    price: enabled.includes('price_range'),
    types: enabled.includes('business_categories') && types.length > 0,
    brands: enabled.includes('brands') && (brandList?.loading || brands.length > 0),
    fee: delivery && enabled.includes('max_delivery_fee'),
    time: enabled.includes('max_delivery_time'),
    distance: enabled.includes('max_distance')
  }
  available.more = available.brands || available.fee || available.time || available.distance
  const quickAvailable = { open: true, free: delivery }
  const selectedTypes = types.filter((type) => filters?.business_types?.includes(type.id))
  const anyFilter = hasAnyFilter(filters, quick)
  const clearFilters = () => {
    setQuick(INITIAL_QUICK)
    if (setFilters) setFilters((previous) => ({ ...previous, ...CLEARED_FILTERS }))
    else Object.entries(CLEARED_FILTERS).forEach(([name, value]) => handleChangeFilters(name, value))
  }
  const resetGroup = (group) => {
    const names = { price: ['price_level'], type: ['business_types'], more: ['franchise_ids', 'max_delivery_price', 'max_eta', 'max_distance'] }[group]
    if (setFilters) setFilters((previous) => ({ ...previous, ...Object.fromEntries(names.map((name) => [name, CLEARED_FILTERS[name]])) }))
    else names.forEach((name) => handleChangeFilters(name, CLEARED_FILTERS[name]))
  }

  // how many stores the filters leave, when that is true: the API's count unless a shortcut (of the stores loaded) narrows it
  const count = storeCount({ shortcuts: quick.open || quick.free, hasMore, total: paginationProps?.totalItems, matches: view.entries.length })
  const typeCounts = knownTypeCounts(loadedBusinesses, { hasMore, typeSelected: filters?.business_types?.length ? 1 : null })

  const setView = (next) => {
    const params = new URLSearchParams(search)
    if (next === 'map') params.set('view', 'map')
    else params.delete('view')
    const query = params.toString()
    history.replace({ pathname, search: query ? `?${query}` : '' })
  }

  const suggestions = useMemo(() => suggestionsFor({ term, businesses: loadedBusinesses, types }), [term, loadedBusinesses, types])
  const showDishes = sections.isVisible('products')
  const filtersShown = sections.isVisible('filters')
  const idle = !typed
  const orderTypeKey = delivery ? 'delivery' : 'pickup'

  return {
    ...props,
    t,
    orderType,
    delivery,
    orderTypeKey,
    show,
    sections,
    inputTerm,
    term,
    typed,
    full,
    submit,
    apply,
    commit,
    clearSearch,
    pickType,
    recents,
    recentsApi,
    suggestions,
    popular: popularTypes(types, loadedBusinesses),
    types,
    selectedTypes,
    typeCounts,
    loading,
    failed,
    isLoadingMore,
    hasMore,
    loadMore,
    retry,
    pending,
    view,
    count,
    quick,
    setQuick,
    quickAvailable,
    sort,
    changeSort,
    sheet,
    setSheet,
    available,
    brands,
    anyFilter,
    activeCount: (quick.open ? 1 : 0) + (quick.free ? 1 : 0) + (isSet(filters?.price_level) ? 1 : 0) + (filters?.business_types?.length ? 1 : 0) + (moreFilterCount(filters) > 0 ? 1 : 0),
    moreCount: moreFilterCount(filters),
    priceSet: isSet(filters?.price_level),
    clearFilters,
    resetGroup,
    preorderBusiness,
    onPreorder: isPreorderAvailable({ configs, orderType }) ? setPreorderBusiness : undefined,
    closePreorder: () => setPreorderBusiness(null),
    setView,
    showDishes,
    filtersShown,
    idle,
    // nothing at all to show for this term and these filters
    empty: !loading && !failed && view.entries.length === 0
  }
}
