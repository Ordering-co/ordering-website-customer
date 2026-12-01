/*
 * The store list (the page's results) in one of three designs, by `components.business_listing_page.base.layout`
 * (`businessListingLayout`, `listingLayout.js`): `list` (the default, `ListLayout/`), `grid` (`GridLayout/`) and
 * `showcase` (`ShowcaseLayout/`). The call center (`isCustomerMode`) is always the grid. This file keeps what the
 * three share (the page's sections, the search and filters, the preorder dialog, the empty and error states) and
 * gives each design the same props:
 *
 *   Stores
 *     businesses        every store loaded so far, in the API's order, without nulls
 *     openBusinesses    `groupShowcase` of `businesses`: the open ones (`open` and not `enabled: false`)...
 *     laterBusinesses   ...and the closed or disabled ones
 *     total             the API's count of stores for this address (`paginationProps.totalItems`), null while unknown
 *   State
 *     isLoading         the first load, or a new fetch (a type or a city changed): there is nothing to show yet
 *     isLoadingMore     the next page is loading and `businesses` already has stores
 *     hasError          the request failed; `problem` is then the error, with Retry
 *     problem           node: what takes the place of the list when there is nothing to list (error, or no stores
 *                       here, with a way out to Pickup); null otherwise. Draw it where the list would be.
 *   Paging
 *     hasMore           there is another page
 *     onLoadMore()      asks for it (the controller's `getBusinesses()`); draw `LoadMore` (`./LoadMore.js`)
 *   Headings
 *     headingLevel      'h1' | 'h2': the level of the title of the list ("All Businesses"), whichever the page has
 *     nameLevel         the level of the store names under it
 *     underLevel(level) the level under any other heading level (h1 to h2, h2 to h3, never past h4)
 *   Order and theme
 *     orderType         the order's type (1 delivery, 2 pickup...); `isDeliveryOrder` in `listModel.js`
 *     moment            the order's scheduled moment ('YYYY-MM-DD HH:mm:ss' UTC), or null: the dishes of the
 *                       showcase's cards are those of the menu at that moment
 *     closedLast        `closed_stores: last`: the closed stores after the open ones; false is `mixed`
 *     isCustomerMode    the call center (only the grid is drawn then; it keeps the infinite scroll)
 *   Search and filters
 *     searchValue       what the user typed in the page's search box
 *     dishSearch        `useDishSearch` (`useDishSearch.js`): `{ status, term, matches, found, total }`, `matches`
 *                       the dish that matched by store id (`{ name, price, image, slug, categorySlug... }`) and
 *                       `found` the stores `/search` found by a dish (`mergeDishBusinesses` adds the missing ones to
 *                       the list). The three designs of the customer's page use it (the call center does not).
 *     showControls      false for a list of three stores or fewer (nobody searching or filtering): no controls
 *     typeFilter        the store types of the page's own section (`BusinessTypes`) as the design's chips, or null when the
 *                       design draws none (the call center, a list too short for controls, a theme that hides the section):
 *                       `{ types: [{ id, name }], selected, onSelect(id | null), loading }`. The types are the API's for this
 *                       address (`ListingTypes`), not those of the stores loaded; `selected` is the controller's
 *                       `businessTypeSelected` and `onSelect` its `handleChangeBusinessType`, which asks the API for that type
 *                       (so it covers every page and `businesses` is empty while it loads). While a type is selected the
 *                       design keeps its controls on screen when there are no stores (loading or none of that type).
 *     onListStateActive(active)   the design says whether its own order, shortcuts or type are chosen (a design keeps them
 *                       in its own state): the page keeps the controls on screen while they are (`useListState`)
 *     extraFilters      `[{ key, label, onPick }]` the page's own filter shortcuts (price, brands...), which open
 *                       the search page; the page draws them itself unless a design takes them
 *     chipFilters       the same shortcuts when the design draws them as the last chips of its row of chips (below
 *                       1200px, with the filters inline; the page then draws none of them); `[]` otherwise
 *   Actions
 *     onBusinessClick(business)   opens the store (the `handleCustomClick` of a `BusinessController`)
 *     onPreorder(business)        opens the schedule flow (`BusinessPreorder`) of a closed store
 *     businessUrlTemplate         the store's address (`/store/:business_slug`)
 *     handleUpdateBusinessList, favoriteIds, setFavoriteIds
 *                                 what the favorite heart of a store needs to reach the list (the controller's): pass them
 *                                 to every card, as the call center's card gets them
 *   The legacy card
 *     renderBusinessCard(business, nameAs)   the `BusinessController` card; `skeletonCards()` its placeholders
 *
 * The page size of each design (`listingPageSize`, `listModel.js`): list 20, grid 12, showcase 12 (the call center 25);
 * the showcase shows 8 of its 12 on a phone and the rest after "Show more". None of the designs draws the page's
 * featured carousel (`featured` section) on the customer's page: the featured stores are in the list, first in `list`
 * and `grid`, as cards with their dishes in `showcase`.
 */
import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useTheme } from 'styled-components'
import Skeleton from 'react-loading-skeleton'
import 'react-loading-skeleton/dist/skeleton.css'
import { Filters, FiltersInner } from '../../../BusinessListingSearch/styles'
import { resolveSearchQuery } from '../../../../../../utils/searchQueryLocation'

import {
  BusinessContainer,
  WrapperSearch,
  CityAction,
  BusinessesTitle,
  HightestRatedWrapper,
  SearchContainer,
  BusinessLogo,
  BusinessLogosContainer,
  BusinessBanner,
  BusinessLogosWrapper,
  AddressFormWrapper,
  Title,
  TypesContainer,
  TypesWrapper,
  AdditionalTypesContainer,
  FiltersContainer,
  FiltersSearch,
  SheetFilterShortcuts,
  SheetFilterCell,
  SearchRedirectArea,
  EmptyStateWrapper,
  FilterAction,
  AllBusinessesSection
} from './styles'
import { businessListingLayout, groupShowcase, LISTING_LAYOUT_LIST, LISTING_LAYOUT_SHOWCASE } from './listingLayout'
import { hasFewStores, headingUnder, listingPageSize } from './listModel'
import { mergeDishBusinesses, useDishSearch } from './useDishSearch'
import { ListingTypes, typeChoices, useListingTypes } from './ListingTypes'
import { ListLayout } from './ListLayout'
import { COLUMNS_MIN_WIDTH } from './ListLayout/styles'
import { GridLayout } from './GridLayout'
import { ShowcaseLayout } from './ShowcaseLayout'

import { useOrder } from '~components/contexts/OrderContext'
import { useSession } from '~components/contexts/SessionContext'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useConfig } from '~components/contexts/ConfigContext'
import { BusinessList as BusinessListController } from '~components/components/BusinessList'

import { OrdersSection } from './OrdersSection'

import { useWindowSize } from '~ui/hooks/useWindowSize'
import { usePageSections } from '~ui/hooks/usePageSections'
import { Chip } from '~ui/src/design-system/components/Chip'
import { createSheetHandle, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '~ui/src/design-system/components/Sheet'
import { NotFoundSource } from '~ui/src/components/NotFoundSource'
import { DialogOverlay } from '~ui/src/components/Overlay/overlays'
import { Alert } from '~ui/src/components/Confirm'
import { StoreSearchField } from './StoreSearchField'
import { getCateringValues } from '~ui/utils'
import { AutoScroll } from '~ui/src/components/AutoScroll'
import { BusinessTypes } from '~ui/src/components/BusinessTypes'
import { BusinessController } from '~ui/src/components/BusinessController'
import { BusinessesMap } from '~ui/src/components/BusinessesMap'
import { HighestRated } from '~ui/src/components/HighestRated'
import { BusinessPreorder } from '~ui/src/components/BusinessPreorder'
import { PageBanner } from '~ui/src/components/PageBanner'
import { CitiesControl } from '~ui/src/components/CitiesControl'
import { OrderContextUI } from '~ui/src/components/OrderContextUI'
import { dockOrderContextBar } from '~ui/src/components/Header/orderContextPlacement'
import { AddressList } from '~ui/src/components/AddressList'
import { AddressForm } from '~ui/src/components/AddressForm'
import { OrderProgress } from '~ui/src/components/OrderProgress'
import { CustomOrderBanner } from '~ui/src/components/CustomOrderBanner'
import { CustomOrderModal } from '~ui/src/components/CustomOrderModal'
import { Icon } from '~ui/src/design-system/components/Icon'
import { TabsAction, TabsNavigation } from '~ui/src/design-system/components/Tabs'
import { Button as PieceButton } from '~ui/src/design-system/components/Button'
import { businessLogoPlaceholder, themeMedia, themeSpace, themeValue } from '~/utils/themeTokens'
import { themeVisible } from '~/utils/themeVisibility'
import { entityLogo } from '~/utils/siteBranding'
import {
  ORDER_TYPES,
  filterAllowedOrderTypes,
  isDeliveryOrderType,
  isPickupOrderType,
  orderTypeDefinitions,
  orderTypesAllowedFromConfigs
} from '~/utils/orderTypes'
import { isPreorderAvailable } from '~/utils/preorder'

const PIXELS_TO_SCROLL = 300
// every order type but the reservation (it is booked at a store, not listed by store)
const listingOrderTypeIds = Object.values(ORDER_TYPES).filter(type => type !== ORDER_TYPES.RESERVATION)
const DESKTOP_FILTER_SHEET_WIDTH = 1024

const listingFilters = (configs, orderType, t) => {
  const enabled = configs?.filter_search_options?.value?.split('|') || []
  return [
    { key: 'price_range', label: t('PRICE', 'Price') },
    { key: 'brands', label: t('BRANDS', 'Brands') },
    orderType === 1 && { key: 'max_delivery_fee', label: t('DELIVERY_FEE', 'Delivery fee') },
    [1, 2].includes(orderType) && {
      key: 'max_delivery_time',
      label: orderType === 1 ? t('MAX_DELIVERY_TIME', 'Max delivery time') : t('MAX_PICKUP_TIME', 'Max pickup time')
    },
    { key: 'max_distance', label: t('MAX_DISTANCE', 'Max distance') },
    { key: 'business_categories', target: 'business_types', label: t('CATEGORIES', 'Categories') }
  ].filter((filter) => filter && enabled.includes(filter.key))
}

// The page's own section of types (a list too short for controls, whose designs draw no chips of types): the types the page
// loaded once for its designs, when it did
const PageTypes = (props) => <BusinessTypes {...props} typesState={useListingTypes() || undefined} />

// A design of the results with the page's types as its chips (`typeFilter`, see the contract above), when it draws them
const DesignWithTypes = ({ Design, design, enabled, selected, onSelect }) => {
  const [, t] = useLanguage()
  const typesState = useListingTypes()
  const typeFilter = enabled && typesState
    ? { types: typeChoices(typesState, t), selected, onSelect, loading: !!typesState.loading }
    : null
  return <Design {...design} typeFilter={typeFilter} />
}

const InlineFilters = ({ filters, onPick }) => {
  const theme = useTheme()
  return (
    <Filters fullWidth>
      <FiltersInner>
        <AutoScroll scrollId='visualFilters' gap={parseFloat(themeSpace(theme, 'sm'))}>
          {filters.map(({ key, target = key, label }) => (
            <Chip key={key} onClick={() => onPick(target)}>{label}</Chip>
          ))}
        </AutoScroll>
      </FiltersInner>
    </Filters>
  )
}

const BusinessesListingUI = (props) => {
  const {
    businessesList,
    paginationProps,
    searchValue,
    getBusinesses,
    isCustomLayout,
    isCustomerMode,
    onRedirectPage,
    handleChangeSearch,
    handleChangeBusinessType,
    handleBusinessClick,
    onBusinessClick,
    handleUpdateBusinessList,
    getCities,
    citiesState,
    logosLayout,
    actualSlug,
    orderTypes,
    businessUrlTemplate,
    businessTypeSelected,
    customLocation
  } = props
  const [, t] = useLanguage()
  const [orderState, { changeCityFilter, changeType }] = useOrder()
  const [{ auth }] = useSession()
  const [{ configs }] = useConfig()
  const windowSize = useWindowSize()
  const theme = useTheme()
  const [modals, setModals] = useState({ listOpen: false, formOpen: false, citiesOpen: false })
  const [alertState, setAlertState] = useState({ open: false, content: [] })
  const [activeMap, setActiveMap] = useState(false)
  // The page h1: Top Businesses when it shows, otherwise All Businesses
  const [mapErrors, setMapErrors] = useState('')
  const [isPreorder, setIsPreorder] = useState(false)
  const [preorderBusiness, setPreorderBusiness] = useState(null)
  const [isPickupSelected, setIsPickupSelected] = useState(isPickupOrderType(orderState?.options?.type))
  const userCustomer = JSON.parse(window.localStorage.getItem('user-customer'))
  const [favoriteIds, setFavoriteIds] = useState([])
  // the design's own order, shortcuts or type are active (the design says so): its controls stay while they are
  const [designControlsActive, setDesignControlsActive] = useState(false)
  const [showCustomOrder, setShowCustomOrder] = useState(false)
  const customOrderEnabled = auth && configs?.custom_order_enabled?.value === '1'
  // a place to list from: the address, or the location of the query (`?lat=&lng=`) and
  // the one of the order without a street
  const hasAddress = Boolean(orderState?.options?.address?.address || orderState?.options?.address?.location || customLocation)
  // the city choice beside the search (business_listing.cities): a button
  // with the chosen city that opens the cities' modal. The cities are the
  // controller's (it loads them for pickup orders)
  const hideCities = !themeVisible(theme, 'business_listing.cities')
  // The page's sections (pages.business_listing): their order and which ones
  // show
  const { sections, isVisible, render } = usePageSections('business_listing')
  const businesses = useMemo(() => (businessesList.businesses || []).filter(Boolean), [businessesList.businesses, businessesList.businesses?.length])
  // A list this short (three stores or fewer in all) has no use for a search box or filters, unless someone is
  // searching or filtering: they keep the box. The call center keeps both.
  const fewStores = !isCustomerMode && hasFewStores({
    total: paginationProps?.totalItems,
    loaded: businesses.length,
    searching: !!searchValue,
    filtering: !!businessTypeSelected || !!orderState?.options?.city_id || designControlsActive
  })
  const hideSearch = !isVisible('search') || fewStores
  // The three designs of the customer's page have the store types as chips of their own controls: the API's types, which
  // filter against the API as the page's section does (`typeFilter`), so the section is not drawn above them: the types
  // come once. A list too short for controls has none of its own, a theme that hides the section hides them, and the call
  // center keeps its section.
  const typesInDesign = !isCustomerMode && isVisible('categories')
  const designHasTypes = typesInDesign && !fewStores
  // the filter chips
  const showFilters = isVisible('filters') && !fewStores
  // the featured carousel is its own section
  const showFeatured = isVisible('featured')
  // The design of the results. The call center is always the grid: it keeps what it has today.
  const layout = isCustomerMode ? 'grid' : businessListingLayout(theme)
  const showcase = layout === LISTING_LAYOUT_SHOWCASE
  const listDesign = layout === LISTING_LAYOUT_LIST
  // From this width the list design has its figures in columns and its filters in a column beside it
  const columnsMode = listDesign && windowSize.width >= COLUMNS_MIN_WIDTH
  const closedLast = !isCustomerMode && themeValue(theme, 'business_listing_page', 'base.closed_stores') === 'last'
  const filtersInSheet = !isCustomerMode && themeValue(theme, 'business_listing_page', 'base.filters') === 'sheet'
  const filterOptions = listingFilters(configs, orderState?.options?.type, t)
  const hasFilterSheet = showFilters && filtersInSheet && filterOptions.length > 0
  const filterTrigger = useRef(null)
  const [filterSheetHandle] = useState(createSheetHandle)
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  useEffect(() => {
    if (!hasFilterSheet) setFilterSheetOpen(false)
  }, [hasFilterSheet])
  const { open: openBusinesses, later: laterBusinesses } = groupShowcase(businesses)
  const hideSearchSection = hideCities && hideSearch
  const isWideSearch = windowSize.width > 1200
  // Where the search is not beside the page's filters (from 1200px it is), the controls of the customer's designs are
  // gathered: the page's own filters (price, brands...) are chips at the end of the design's row of chips, or, with the
  // filters in a sheet, the sheet's button sits beside the search. The list design's desktop has them in its column.
  const compactControls = !isCustomerMode && !isWideSearch && !columnsMode
  const filterButtonBesideSearch = compactControls && hasFilterSheet && !hideSearchSection
  // Above 1200px the search sits beside the filter chips: the row shows in
  // the place of the first of the two in the theme's order
  const firstSearchOrFilters = sections.find((section) => section.visible && ['search', 'filters'].includes(section.key))?.key
  const [carouselsShown, setCarouselsShown] = useState({ highest_rated: false, featured: false })
  const handleCarouselShown = (key) => (shown) => setCarouselsShown((prev) => (prev[key] === shown ? prev : { ...prev, [key]: shown }))
  // The page h1: the first carousel the theme paints with businesses
  // (highest rated or featured), otherwise All Businesses
  const h1Owner = sections.find((section) => section.visible && carouselsShown[section.key])?.key || 'all_businesses'
  const headingOf = (key) => (h1Owner === key ? 'h1' : 'h2')
  const businessesIds = businessesList.businesses &&
    businessesList.businesses?.filter(Boolean).map(business => business.id)
  // Schedule is offered only where the site lets the customer schedule (the same rule as the store page's closed card)
  const canSchedule = isPreorderAvailable({ configs, orderType: orderState?.options?.type })
  const cateringTypeString = orderState?.options?.type === 7
    ? 'catering_delivery'
    : orderState?.options?.type === 8
      ? 'catering_pickup'
      : null
  // the order types the site allows that a listing can show (a reservation is not listed by store)
  const configTypes = orderTypesAllowedFromConfigs(configs).filter(type => listingOrderTypeIds.includes(type))
  // the same two groups as the header's tabs: delivery (and catering delivery) and every other type
  const deliveryTypes = configTypes.filter(isDeliveryOrderType)
  const pickupTypes = configTypes.filter(type => !isDeliveryOrderType(type))
  const cateringValues = preorderBusiness?.configs && getCateringValues(cateringTypeString, preorderBusiness?.configs)
  const handleScroll = useCallback(() => {
    const innerHeightScrolltop = window.innerHeight + document.documentElement?.scrollTop + PIXELS_TO_SCROLL
    const badScrollPosition = innerHeightScrolltop < document.documentElement?.offsetHeight
    const hasMore = !(paginationProps.totalPages === paginationProps.currentPage)
    if (badScrollPosition || businessesList.loading || businessesList.error || !hasMore) return
    getBusinesses()
  }, [businessesList, paginationProps])

  // The customer's page asks for the next page with "Show more"; the call center keeps the infinite scroll
  useEffect(() => {
    if (!isCustomerMode) return undefined
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [handleScroll, isCustomerMode])

  // The dishes of the stores: from three letters, the stores that have a dish with the typed term (the `/search`
  // endpoint); the three designs say which dish matched. When the list controller already searches `/search`
  // (advanced search) its stores bring their dishes.
  const advancedSearch = configs?.advanced_business_search_enabled?.value === '1' || !!props.showSearchBar
  const dishSearch = useDishSearch({
    term: searchValue,
    orderType: orderState?.options?.type,
    location: customLocation || orderState?.options?.address?.location,
    moment: orderState?.options?.moment,
    cityId: orderState?.options?.city_id,
    enabled: !isCustomerMode && !advancedSearch,
    loaded: isCustomerMode ? undefined : businesses
  })

  // The design's bar of controls is on screen when it has stores to list, or a type chosen (it keeps the bar to undo it), and
  // while the first stores load (its skeleton has the bar, and the chips do not move from the page's row into it when the
  // stores arrive: implementation notes). While it has none (no stores, an error with no type chosen) the page draws its own row of
  // filter chips: the design has nowhere to put them. (A value of this render: no effect reports it, so there is no loop.)
  const firstLoad = !!businessesList.loading || !businessesList?.fetched
  const designHasBar = !fewStores && (firstLoad || mergeDishBusinesses(businesses, dishSearch?.found).length > 0 || (designHasTypes && !!businessTypeSelected))
  const filterChipsInDesign = compactControls && designHasBar && showFilters && !filtersInSheet && filterOptions.length > 0

  const handleClickAddress = (e) => {
    if (auth) {
      setModals({ ...modals, listOpen: true })
    } else {
      setModals({ ...modals, formOpen: true })
    }
  }

  const toggleMap = () => {
    setActiveMap(!activeMap)
  }

  const handleCloseAlerts = () => {
    setAlertState({ open: false, content: [] })
    setMapErrors('')
  }

  const handleMapErrors = (errKey) => {
    setAlertState({
      open: true,
      content: [t(errKey, mapErrors[errKey])]
    })
  }

  useEffect(() => {
    if (mapErrors) {
      handleMapErrors(mapErrors)
      setActiveMap(false)
    }
  }, [mapErrors])

  const getCustomArray = (list) => {
    const isArray = Array.isArray(list)
    return isArray ? list : Object.values(list)
  }

  const handleClosePreorder = () => {
    setIsPreorder(false)
    setPreorderBusiness(null)
  }

  const handleOpenCities = () => {
    if (!citiesState?.cities?.length) {
      getCities()
    }
    setModals({ ...modals, citiesOpen: true })
  }

  const handleChangeCity = (cityId) => {
    changeCityFilter(cityId === orderState?.options?.city_id ? null : cityId)
  }

  const handleChangeType = async (value) => {
    if (!orderState?.loading) {
      await changeType(value)
      if (isDeliveryOrderType(value)) {
        setIsPickupSelected(false)
      }
    }
  }

  // The tab of a group: its type already chosen, else the group's first allowed type
  const groupTypeToChoose = (groupTypes) => {
    const current = orderState?.options?.type
    if (groupTypes.includes(current)) return current
    return filterAllowedOrderTypes(orderTypes, groupTypes)[0]?.value
  }

  const handleChangeToDelivery = () => {
    const type = groupTypeToChoose(deliveryTypes)
    if (type != null) handleChangeType(type)
  }

  const handleChangeToPickup = () => {
    const type = groupTypeToChoose(pickupTypes)
    if (type != null) handleChangeType(type)
    setIsPickupSelected(true)
  }

  const redirectToBusinessSearch = (search = '') => {
    const orderLocation = orderState?.options?.address?.location
    onRedirectPage({
      page: 'business_search',
      search: resolveSearchQuery(search, orderLocation, customLocation)
    })
  }

  useEffect(() => {
    if (preorderBusiness) setIsPreorder(true)
  }, [preorderBusiness])

  // a type chosen on the home (`?business_type=` of the page, as defaultBusinessType) filters the list from the start
  useEffect(() => {
    if (props.defaultBusinessType != null) handleChangeBusinessType?.(props.defaultBusinessType)
  }, [])

  useEffect(() => {
    setActiveMap(false)
    if (!businessesList?.businesses?.length) return
    if (props.franchiseId) {
      const skipRedirect = window.localStorage.getItem('change_store_redirect') === 'true'
      if (skipRedirect) {
        window.localStorage.removeItem('change_store_redirect')
        window.localStorage.removeItem('single_business')
      } else {
        const target = businessesList.businesses.find(b => b?.open) || businessesList.businesses[0]
        onBusinessClick(target)
        window.localStorage.setItem('single_business', true)
        return
      }
    }
    if (businessesList?.businesses?.length === 1 && configs?.activate_single_store_automatically?.value === '1') {
      onBusinessClick(businessesList?.businesses[0])
      window.localStorage.setItem('single_business', true)
      return
    }
    window.localStorage.removeItem('single_business')
    const ids = [...favoriteIds]
    businessesList.businesses.forEach(business => {
      if (business?.favorite) {
        ids.push(business.id)
      }
    })
    setFavoriteIds([...new Set(ids)])
  }, [businessesList?.businesses?.length])

  useEffect(() => {
    if (!citiesState?.cities?.length || !orderState?.options?.city_id) return
    const selectedCity = citiesState?.cities?.find(city => city?.id === orderState?.options?.city_id)
    if (!selectedCity || !selectedCity?.enabled) changeCityFilter(null)
  }, [citiesState, orderState?.options?.city_id])

  useEffect(() => {
    if (isCustomerMode && orderState?.options?.type != null) {
      setIsPickupSelected(isPickupOrderType(orderState.options.type))
    }
  }, [orderState?.options?.type])

  // The chips of a group's allowed types (name, and what it means as its title)
  const orderTypeChips = (groupTypes) => filterAllowedOrderTypes(orderTypes, groupTypes).map((item) => (
    <Chip
      key={item.value}
      title={item.description}
      onClick={() => handleChangeType(item.value)}
      selected={orderState?.options?.type === item?.value}
      disabled={orderState?.loading}
      className={orderState?.options?.type !== item?.value ? 'activated' : ''}
    >
      {item.text}
    </Chip>
  ))

  if (logosLayout) {
    // the same box as the logo tile: its skeleton keeps the final size
    const logoSize = themeMedia(theme, 'xs')
    return (
      <BusinessLogosWrapper>
        <BusinessLogosContainer>
          <AutoScroll scrollId='businessLogos'>
            {businessesList?.loading
              ? <>
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
                <Skeleton height={logoSize} width={logoSize} style={{ marginRight: 15 }} />
              </>
              : <>
                {businessesList.businesses
                  ?.filter(business => business?.open)
                  ?.map(business => {
                    const own = entityLogo(theme, business)
                    const logo = own.src || businessLogoPlaceholder(theme)
                    return (
                      <BusinessLogo
                        key={business?.id}
                        aria-label={business?.name}
                        aria-current={actualSlug === business?.slug ? 'page' : undefined}
                        isActive={actualSlug === business?.slug}
                        bgimage={logo}
                        plate={own.src ? own.plate : null}
                        onClick={() => onBusinessClick(business)}
                      >
                        {!logo && business?.name}
                      </BusinessLogo>
                    )
                  })}
              </>}
          </AutoScroll>
        </BusinessLogosContainer>
      </BusinessLogosWrapper>
    )
  }

  // The search opens the full-screen search; the term it applies filters this list (stores by name and, from three letters, their dishes)
  const searchBar = (
    <StoreSearchField
      businesses={businessesList?.businesses}
      hasMore={paginationProps?.currentPage < paginationProps?.totalPages}
      search={searchValue}
      placeholder={t('SEARCH_TITLE', 'Search')}
      onSearch={handleChangeSearch}
    />
  )

  const openFilter = (target) => redirectToBusinessSearch(`?openFilter=${target}`)
  const filterLabel = t('FILTERS', 'Filters')

  // The filter chips and, above 1200px, the search beside them
  // (the list design's desktop has them in its column of filters)
  const showFilterChips = showFilters && !columnsMode && !filterChipsInDesign && !filterButtonBesideSearch
  const sheetTrigger = (
    <SheetTrigger handle={filterSheetHandle} render={<PieceButton ref={filterTrigger} appearance='outline' color='neutral' />}>
      <Icon name='filter' aria-hidden='true' />
      {filterLabel}
    </SheetTrigger>
  )
  const filtersRow = () => {
    const withSearch = !isCustomerMode && !hideSearch && isWideSearch
    if (!showFilterChips && !withSearch) return null
    return (
      <FiltersContainer data-doc-section='business-list-filters'>
        {showFilterChips && (
          <div className='filters-scroll'>
            {filtersInSheet
              ? hasFilterSheet && sheetTrigger
              : <InlineFilters filters={filterOptions} onPick={openFilter} />}
          </div>
        )}
        {withSearch && (
          <FiltersSearch>
            <SearchRedirectArea>
              {searchBar}
            </SearchRedirectArea>
          </FiltersSearch>
        )}
      </FiltersContainer>
    )
  }

  // The delivery / pickup choice and the previous orders of the call center
  // mode (not sections of the theme)
  const customerModeBlocks = (
    <>
      {(userCustomer && orderState?.options?.address?.address && isCustomerMode) && (
        <>
          {configTypes.length > 0 && (
            <Title>{t('DELIVERY_TYPE', 'Delivery Type')}</Title>
          )}
          <TypesContainer>
            <TabsNavigation tone='primary' width='content'>
              {deliveryTypes.length > 0 && (
                <TabsAction
                  onClick={handleChangeToDelivery}
                  disabled={orderState?.loading}
                  active={!isPickupSelected}
                  icon={<Icon name='truckDelivery' />}
                >
                  {t('DELIVERY', 'Delivery')}
                </TabsAction>
              )}
              {pickupTypes.length > 0 && (
                <TabsAction
                  disabled={orderState?.loading}
                  active={isPickupSelected}
                  onClick={handleChangeToPickup}
                  icon={<Icon name='shoppingBag' />}
                >
                  {t('PICKUP', 'Pickup')}
                </TabsAction>
              )}
            </TabsNavigation>
          </TypesContainer>
          {isPickupSelected && (
            <TypesWrapper>
              <p>{t('WHAT_PICKUP_YOU_NEED', 'What kind of pickup do you need?')}</p>
              <AdditionalTypesContainer>
                {orderTypeChips(pickupTypes)}
              </AdditionalTypesContainer>
            </TypesWrapper>
          )}
          {!isPickupSelected && deliveryTypes.length > 1 && (
            <TypesWrapper>
              <p>{t('WHAT_DELIVERY_YOU_NEED', 'What kind of delivery do you need?')}</p>
              <AdditionalTypesContainer>
                {orderTypeChips(deliveryTypes)}
              </AdditionalTypesContainer>
            </TypesWrapper>
          )}
        </>
      )}
      {isCustomerMode && !businessesList.loading && !businessTypeSelected && (
        <OrdersSection
          titleContent={t('PREVIOUS_ORDERS', 'Previous orders')}
          onRedirectPage={onRedirectPage}
          businessesIds={businessesIds}
          getCustomArray={getCustomArray}
          businessesList={businessesList}
          isCustomerMode={isCustomerMode}
          userCustomer={userCustomer}
          disableSkeletons
        />
      )}
    </>
  )

  // A store's card of the call center's grid (the customer's designs draw their own cards)
  const renderBusiness = (business, nameAs) => (
    <BusinessController
      key={business.id}
      fromBusinessListing
      className='card'
      business={business}
      isBusinessOpen={business.open && business?.enabled !== false}
      handleCustomClick={handleBusinessClick}
      orderType={orderState?.options?.type}
      isCustomLayout={isCustomLayout}
      isCustomerMode={isCustomerMode}
      onPreorderBusiness={setPreorderBusiness}
      businessHeader={business?.header}
      businessFeatured={business?.featured}
      businessOffers={business?.offers}
      businessLogo={business?.logo}
      businessReviews={business?.reviews?.total}
      businessDeliveryPrice={business?.delivery_price}
      businessDeliveryTime={business?.delivery_time}
      businessPickupTime={business?.pickup_time}
      businessDistance={business?.distance}
      handleUpdateBusinessList={handleUpdateBusinessList}
      favoriteIds={favoriteIds}
      businessUrlTemplate={businessUrlTemplate}
      setFavoriteIds={setFavoriteIds}
      nameAs={nameAs}
    />
  )

  // The cards' name one level under the title of their list
  const underLevel = headingUnder
  const isListLoading = businessesList.loading || !businessesList?.fetched

  // the way out goes to the pickup group (the same types as the Pickup tab), so it only shows when one is allowed
  const pickupExit = !isCustomerMode && hasAddress && orderState?.options?.type === 1 &&
    filterAllowedOrderTypes(orderTypes, pickupTypes).length > 0

  // What takes the place of the list when there is nothing to list: no stores here, or the
  // request failed (`error` is the API's, or `true` when it did not answer)
  const listProblem = (level) => {
    if (businessesList.loading) return null
    if (businessesList.error) {
      return (
        <EmptyStateWrapper data-doc-state='error'>
          <NotFoundSource
            icon='shop'
            headingLevel={underLevel(level)}
            content={t('BUSINESSES_COULD_NOT_LOAD', "We couldn't load the stores")}
          >
            <PieceButton appearance='outline' onClick={() => getBusinesses(businessesList.businesses.length === 0)}>
              {t('RETRY', 'Retry')}
            </PieceButton>
          </NotFoundSource>
        </EmptyStateWrapper>
      )
    }
    if (businessesList.businesses.length === 0 && businessesList?.fetched) {
      return (
        <EmptyStateWrapper data-doc-state='empty' data-resume-recover='businesses'>
          <NotFoundSource
            variant='empty'
            icon='shop'
            // one level under the list's title
            headingLevel={underLevel(level)}
            content={hasAddress
              ? t('NO_BUSINESSES_AVAILABLE', 'No businesses available at this address')
              : t('ADD_ADDRESS_TO_SEE_BUSINESSES', 'Add your address to see businesses near you')}
            subtitle={hasAddress
              ? t('NO_BUSINESSES_AVAILABLE_DESC', 'Try changing your address or filters.')
              : t('ADD_ADDRESS_TO_SEE_BUSINESSES_DESC', "We'll show you the places that deliver to you.")}
          >
            {/* a way out of a delivery with no stores: the same address, to pick the order up */}
            {pickupExit && (
              <PieceButton appearance='outline' onClick={() => handleChangeToPickup()}>
                {t('LISTING_SEE_PICKUP', 'See stores for pickup')}
              </PieceButton>
            )}
            <PieceButton appearance='outline' onClick={() => handleClickAddress()}>
              {hasAddress
                ? t('CHANGE_ADDRESS', 'Change address')
                : t('ADD_ADDRESS', 'Add address')}
            </PieceButton>
          </NotFoundSource>
        </EmptyStateWrapper>
      )
    }
    return null
  }

  const skeletonCards = () => [...Array(paginationProps?.nextPageItems > 4 ? paginationProps.nextPageItems : 8).keys()].map(i => (
    <BusinessController
      key={i}
      className='card'
      business={{}}
      isSkeleton
      orderType={orderState?.options?.type}
    />
  ))

  // The sections of the main group, each one with its own conditions
  const mainSections = {
    order_progress: () => !isCustomerMode && (
      <OrderProgress
        franchiseId={props.franchiseId}
        userCustomerId={userCustomer?.id}
        asDashboard={isCustomerMode}
        isCustomerMode={isCustomerMode}
      />
    ),
    custom_order_banner: () => customOrderEnabled && !businessTypeSelected && (
      <CustomOrderBanner onCustomOrderClick={() => setShowCustomOrder(true)} maxHeight={themeMedia(theme, '3xl')} />
    ),
    categories: () => !designHasTypes && (
      <PageTypes
        currentTypeSelected={businessTypeSelected ?? null}
        defaultLayout={showcase ? 'tiles' : undefined}
        images={props.images}
        businessTypes={props.businessTypes}
        defaultBusinessType={props.defaultBusinessType}
        handleChangeBusinessType={handleChangeBusinessType}
      />
    ),
    search: () => (
      <>
        {!isCustomerMode && !hideSearchSection && (
          <>
            <WrapperSearch data-doc-control='business-list-search' isCustomLayout={isCustomLayout} isCustomerMode={isCustomerMode} $hasMobileSearch={!hideSearch}>
              {!hideSearch && !isWideSearch && (
                <SearchRedirectArea>
                  {searchBar}
                </SearchRedirectArea>
              )}
              {filterButtonBesideSearch && <FilterAction>{sheetTrigger}</FilterAction>}
              {!hideCities && citiesState?.cities?.length > 0 && (
                <CityAction>
                  <PieceButton color='primary' fullWidth onClick={handleOpenCities}>
                    {citiesState?.cities?.find(city => city?.id === orderState?.options?.city_id)?.name || t('SELECT_A_CITY', 'Select a city')}
                  </PieceButton>
                </CityAction>
              )}
              {isCustomLayout && (
                <PieceButton
                  type='button'
                  className='icon-action'
                  shape='icon'
                  color='primary'
                  appearance='ghost'
                  size='md'
                  data-doc-control='business-list-map-toggle'
                  aria-label={t('SHOW_MAP', 'Show map')}
                  aria-pressed={!!activeMap}
                  onClick={toggleMap}
                >
                  <Icon name='map' aria-hidden='true' />
                </PieceButton>
              )}
            </WrapperSearch>
            {activeMap && (
              <BusinessesMap
                businessList={businessesList.businesses}
                userLocation={orderState?.options?.address?.location}
                setErrors={setMapErrors}
              />
            )}
          </>
        )}
        {isWideSearch && firstSearchOrFilters === 'search' && filtersRow()}
      </>
    ),
    filters: () => (!isWideSearch || firstSearchOrFilters === 'filters') && filtersRow(),
    promo_banners: () => !businessTypeSelected && (
      <PageBanner
        position='web_business_listing'
        isCustomerMode={isCustomerMode}
        isHorizontal
      />
    ),
    highest_rated: () => !props.franchiseId && !businessTypeSelected && (
      <HightestRatedWrapper>
        <HighestRated
          propsToFetch={props.propsToFetch}
          initialOrderByValue='rating'
          titleAs={headingOf('highest_rated')}
          onVisibleChange={handleCarouselShown('highest_rated')}
          handleClickAddress={handleClickAddress}
          onBusinessClick={onBusinessClick}
          isCustomerMode={isCustomerMode}
          favoriteIds={favoriteIds}
          setFavoriteIds={setFavoriteIds}
          disabledCities
          businessUrlTemplate={businessUrlTemplate}
        />
      </HightestRatedWrapper>
    ),
    featured: () => {
      // the designs of the customer's page put the featured stores in the list (first, with their mark, or as cards with
      // their dishes): no second row of them. The call center keeps the carousel.
      if (props.franchiseId || businessTypeSelected || !showFeatured || !isCustomerMode) return false
      return (
        <HightestRatedWrapper>
          <HighestRated
            scrollId='featured'
            title={t('TOP_BUSINESSES', 'Top Businesses')}
            titleAs={headingOf('featured')}
            onVisibleChange={handleCarouselShown('featured')}
            description={t('TOP_BUSINESSES_DESCRIPTION', 'Sponsored')}
            propsToFetch={props.propsToFetch}
            isFeatured
            handleClickAddress={handleClickAddress}
            onBusinessClick={onBusinessClick}
            isCustomerMode={isCustomerMode}
            favoriteIds={favoriteIds}
            setFavoriteIds={setFavoriteIds}
            disabledCities
            businessUrlTemplate={businessUrlTemplate}
          />
        </HightestRatedWrapper>
      )
    }
  }

  // What every design of the results gets, the contract documented at the top of this file
  const hasMore = Number.isFinite(paginationProps?.totalPages) && Number.isFinite(paginationProps?.currentPage) &&
    paginationProps.currentPage < paginationProps.totalPages
  const design = {
    businesses,
    openBusinesses,
    laterBusinesses,
    total: paginationProps?.totalItems ?? null,
    isLoading: isListLoading,
    isLoadingMore: !!businessesList.loading && businesses.length > 0,
    hasError: !!businessesList.error,
    problem: listProblem(headingOf('all_businesses')),
    hasMore,
    onLoadMore: () => getBusinesses(),
    headingLevel: headingOf('all_businesses'),
    nameLevel: underLevel(headingOf('all_businesses')),
    underLevel,
    orderType: orderState?.options?.type,
    moment: orderState?.options?.moment ?? null,
    closedLast,
    isCustomerMode,
    searchValue,
    dishSearch,
    showControls: !fewStores,
    extraFilters: showFilters ? filterOptions.map(({ key, target = key, label }) => ({ key, label, onPick: () => openFilter(target) })) : [],
    // the same filters when the design has them as chips of its own row (the page then does not draw them)
    chipFilters: filterChipsInDesign ? filterOptions.map(({ key, target = key, label }) => ({ key, label, onPick: () => openFilter(target) })) : [],
    onBusinessClick: handleBusinessClick,
    onPreorder: canSchedule ? setPreorderBusiness : undefined,
    businessUrlTemplate,
    handleUpdateBusinessList,
    favoriteIds,
    setFavoriteIds,
    onListStateActive: setDesignControlsActive,
    renderBusinessCard: renderBusiness,
    skeletonCards
  }

  const listing = (
    <BusinessContainer
      data-doc-section='businesses-list'
      data-doc-state={(businessesList.loading || !businessesList?.fetched) ? 'loading' : businessesList.error ? 'error' : businessesList?.businesses?.length > 0 ? 'results' : 'empty'}
    >
      {dockOrderContextBar(windowSize.width, theme, orderState?.options?.type) && (
        <BusinessBanner>
          <OrderContextUI isBusinessList isDocked />
        </BusinessBanner>
      )}
      {render(mainSections, { group: 'main' })}
      {/* the call center blocks after the page's sections */}
      {customerModeBlocks}
      {isCustomerMode && (
        <SearchContainer>
          {isCustomLayout && (
            <BusinessesTitle as='h2' $level='h2' isCustomerMode={isCustomerMode}>
              {isCustomerMode ? t('SELECT_THE_BUSINESS', 'Select the business') : t('BUSINESSES', 'businesses')}
            </BusinessesTitle>
          )}
          <WrapperSearch data-doc-control='business-list-search' isCustomLayout={isCustomLayout} isCustomerMode={isCustomerMode}>
            {searchBar}
            {configs?.advanced_business_search_enabled?.value === '1' && (
              <PieceButton
                type='button'
                className='icon-action'
                shape='icon'
                color='primary'
                appearance='ghost'
                size='md'
                data-doc-control='business-search-open-filters'
                aria-label={t('FILTERS', 'Filters')}
                onClick={() => redirectToBusinessSearch()}
              >
                <Icon name='filter' aria-hidden='true' />
              </PieceButton>
            )}
            {isCustomLayout && (
              <PieceButton
                type='button'
                className='icon-action'
                shape='icon'
                color='primary'
                appearance='ghost'
                size='md'
                data-doc-control='business-list-map-toggle'
                aria-label={t('SHOW_MAP', 'Show map')}
                aria-pressed={!!activeMap}
                onClick={toggleMap}
              >
                <Icon name='map' aria-hidden='true' />
              </PieceButton>
            )}
            {!hideCities && citiesState?.cities?.length > 0 && (
              <PieceButton color='primary' onClick={handleOpenCities}>
                {citiesState?.cities?.find(city => city?.id === orderState?.options?.city_id)?.name || t('SELECT_A_CITY', 'Select a city')}
              </PieceButton>
            )}
          </WrapperSearch>
        </SearchContainer>
      )}
      {isCustomerMode && activeMap && (
        <BusinessesMap
          businessList={businessesList.businesses}
          userLocation={orderState?.options?.address?.location}
          setErrors={setMapErrors}
        />
      )}
      <AllBusinessesSection>
        {(!isCustomLayout && isCustomerMode && businessesList?.businesses?.length > 0) && (
          <BusinessesTitle as='h2' $level='h2'>
            {t('BUSINESSES', 'Businesses')}
          </BusinessesTitle>
        )}
        <DesignWithTypes
          Design={listDesign ? ListLayout : showcase ? ShowcaseLayout : GridLayout}
          design={design}
          enabled={designHasTypes}
          selected={businessTypeSelected ?? null}
          onSelect={handleChangeBusinessType}
        />
      </AllBusinessesSection>
      {isPreorder && (
        <DialogOverlay
          data-doc-section='business-preorder-dialog'
          open={isPreorder}
          size='xl'
          onClose={() => handleClosePreorder()}
        >
          <BusinessPreorder
            business={preorderBusiness}
            handleClick={handleBusinessClick}
            showButton
            cateringPreorder={!!cateringTypeString}
            {...cateringValues}
          />
        </DialogOverlay>
      )}
      {modals.citiesOpen && (
        // CitiesControl draws its own title row, close and padding (flush, no close of the dialog's)
        <DialogOverlay
          legacyMaxWidth
          open={modals.citiesOpen}
          width='70%'
          onClose={() => setModals({ ...modals, citiesOpen: false })}
          flush
          showCloseButton={false}
          aria-label={t('SELECT_A_STORE', 'Select a store')}
        >
          <CitiesControl
            cities={citiesState?.cities}
            handleChangeCity={handleChangeCity}
            onClose={() => setModals({ ...modals, citiesOpen: false })}
          />
        </DialogOverlay>
      )}
      {(modals.formOpen || modals.listOpen) && (
        <DialogOverlay
          legacyMaxWidth
          {...(!auth && { title: t('WHAT_IS_YOUR_ADDRESS', 'What\'s your address?') })}
          open={modals.formOpen || modals.listOpen}
          width='70%'
          onClose={() => setModals({ ...modals, formOpen: false, listOpen: false })}
        >
          {modals.listOpen
            ? (
              <AddressList
                isModal
                changeOrderAddressWithDefault
                userId={isNaN(userCustomer?.id) ? null : userCustomer?.id}
                onCancel={() => setModals({ ...modals, listOpen: false })}
                isCustomerMode={isCustomerMode}
              />
              )
            : (
              <AddressFormWrapper>
                <AddressForm
                  useValidationFileds
                  address={orderState?.options?.address || {}}
                  onCancel={() => setModals({ ...modals, formOpen: false })}
                  onSaveAddress={() => setModals({ ...modals, formOpen: false })}
                  isCustomerMode={isCustomerMode}
                />
              </AddressFormWrapper>
              )}
        </DialogOverlay>
      )}

      <Alert
        title={!mapErrors ? t('SEARCH', 'Search') : t('BUSINESSES_MAP', 'Businesses Map')}
        content={alertState.content}
        acceptText={t('ACCEPT', 'Accept')}
        open={alertState.open}
        onClose={() => handleCloseAlerts()}
        onAccept={() => handleCloseAlerts()}
        closeOnBackdrop={false}
      />
      {customOrderEnabled && (
        <CustomOrderModal
          open={showCustomOrder}
          onClose={() => setShowCustomOrder(false)}
        />
      )}
    </BusinessContainer>
  )

  const sheetSide = windowSize.width < DESKTOP_FILTER_SHEET_WIDTH ? 'bottom' : theme.rtl ? 'left' : 'right'
  // The detached trigger can move between sections. Keep the filter root
  // beside the listing so other dialogs and cards retain their own lifecycles.
  return (
    <>
      {typesInDesign ? <ListingTypes businessTypes={props.businessTypes} selectedType={businessTypeSelected ?? null} onInvalidType={() => handleChangeBusinessType(null)}>{listing}</ListingTypes> : listing}
      <Sheet handle={filterSheetHandle} open={hasFilterSheet && filterSheetOpen} onOpenChange={setFilterSheetOpen}>
        <SheetContent side={sheetSide} finalFocus={filterTrigger} dir={theme.rtl ? 'rtl' : 'ltr'} aria-describedby={undefined}>
          <SheetHeader><SheetTitle>{filterLabel}</SheetTitle></SheetHeader>
          <SheetFilterShortcuts>
            {filterOptions.map(({ key, target = key, label }) => (
              <SheetFilterCell key={key}>
                <Chip onClick={() => openFilter(target)}>{label}</Chip>
              </SheetFilterCell>
            ))}
          </SheetFilterShortcuts>
        </SheetContent>
      </Sheet>
    </>
  )
}

export const OriginalBusinessesListing = (props) => {
  const [, t] = useLanguage()
  const theme = useTheme()
  const businessListingProps = {
    ...props,
    UIComponent: BusinessesListingUI,
    // the page size of the design (the call center keeps its own)
    paginationSettings: { initialPage: 1, pageSize: listingPageSize(businessListingLayout(theme), { isCustomerMode: props.isCustomerMode }), controlType: 'infinity' },
    orderTypes: props.orderTypes || orderTypeDefinitions(t).filter(type => listingOrderTypeIds.includes(type.value))
  }
  return <BusinessListController {...businessListingProps} />
}
