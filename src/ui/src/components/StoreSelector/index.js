import React, { useEffect, useRef, useState } from 'react'
import { useTheme } from 'styled-components'
import { useLocation } from 'react-router-dom'
import { BusinessList as BusinessListController } from '~components/components/BusinessList'
import { useLanguage } from '~components/contexts/LanguageContext'
import { useOrder } from '~components/contexts/OrderContext'
import { useFranchiseCart } from '~/contexts/FranchiseCartContext'
import { useSite } from '~components/contexts/SiteContext'
import { isDeliveryOrderType } from '~/utils/orderTypes'
import { ownSiteName } from '~/utils/resolvePwaBranding'
import { formatSearchQueryLocation, parseSearchQueryLocation } from '~/utils/searchQueryLocation'
import { storeSelectorLayout } from '~/utils/siteSettings'
import { useLoadDeadline } from '~ui/src/hooks/useLoadDeadline'
import { Button } from '~ui/src/design-system/components/Button'
import { LazyAddressSheet } from '~ui/src/components/AddressSheet/LazyAddressSheet'
import { CardsLayout } from './layouts/CardsLayout'
import { ListMapLayout } from './layouts/ListMapLayout'
import { NearestLayout } from './layouts/NearestLayout'
import { StepsLayout } from './layouts/StepsLayout'
import { Notice } from './parts'
import { StoreSelectorSkeleton } from './Skeletons'
import { Page, Root } from './styles'
import { useFranchiseLocations } from './useFranchiseLocations'
import { useDirectEntry, useStoreSelector } from './useStoreSelector'

export { LocationsList, LocationsMap, StoreCard } from './parts'
export { useFranchiseLocations } from './useFranchiseLocations'
export * from './storeSelection'

const LAYOUTS = { cards: CardsLayout, nearest: NearestLayout, steps: StepsLayout, list_map: ListMapLayout }

// Who delivers to the order's address: the project's own list (api-core `BusinessController@findAll2`: `location`, `type`
// and the franchise's filter), asked as the home's nearby stores are (HomeNearby). Only the ids are read.
// Read whole: the Probe asks the next page until the list is complete, so a store that delivers is never marked "Pickup only".
// shortcut: 10 pages of 100 = 1000 stores that deliver, a franchise with more would mark the rest as pickup only; raise it when one does
const DELIVERERS_PAGE = 100
const DELIVERERS_MAX_PAGES = 10
const delivererProps = (franchiseId) => ({
  franchiseId,
  propsToFetch: ['id', 'slug'],
  paginationSettings: { initialPage: 1, pageSize: DELIVERERS_PAGE, controlType: 'infinity' },
  avoidRefreshUserInfo: true
})

// Renders nothing: reports the controller's list upward (ready once it is no longer loading), tagged with the question it answers.
// The controller reads `franchises/<id>` first and, when that read fails or the franchise is not `enabled`, ends with an empty
// list that never asked for the stores (`fetched` unset, `franchiseEnabled` false): that is an error, not "nobody delivers".
const Probe = ({ businessesList, paginationProps, getBusinesses, franchiseEnabled, onResult, question }) => {
  const businesses = businessesList?.businesses
  const unread = !franchiseEnabled && !businessesList?.fetched
  const page = Number(paginationProps?.currentPage)
  // a page of the list is in: the next one is asked until the last (or the cap)
  const more = businessesList?.loading === false && !businessesList?.error && !unread && page >= 1 && page < Number(paginationProps?.totalPages) && page < DELIVERERS_MAX_PAGES
  const ready = businessesList?.loading === false && !more
  useEffect(() => { if (more) getBusinesses(false) }, [more, page])
  useEffect(() => {
    onResult({
      question,
      ready,
      error: ready && (!!businessesList?.error || unread),
      ids: new Set((Array.isArray(businesses) ? businesses : []).map((business) => String(business?.id))),
      retry: () => getBusinesses(true)
    })
  }, [ready, businessesList?.error, businesses, unread, question])
  return null
}

// True until the order has loaded once: its type and address decide what the screen asks, so it waits for them
const useOrderLoading = (loading) => {
  const settled = useRef(false)
  if (!loading) settled.current = true
  return !settled.current
}

/**
 * The franchise's store selector: the screen a franchise's site opens on in place of the marketplace home, where the
 * visitor chooses the location to order from. The design is the theme's (`components.store_selector.base.layout`: `cards`,
 * `nearest`, `steps` or `list_map`); nothing depends on the number of stores. Who delivers to the order's address is
 * asked of the project; a delivery that only one store reaches (or a franchise of one store) goes straight to its menu.
 */
export const StoreSelector = ({ onChoose, onTypeChange } = {}) => {
  const theme = useTheme()
  const [, t] = useLanguage()
  const [{ site }] = useSite()
  const [orderState] = useOrder()
  const layout = storeSelectorLayout(theme)
  const brand = ownSiteName({ theme, site })
  const { chooseForCart } = useFranchiseCart()
  const locations = useFranchiseLocations()
  const deliverers = delivererProps(locations.franchiseId)
  const [sheet, setSheet] = useState(false)
  const [answer, setAnswer] = useState(null)

  const stores = Array.isArray(locations.data) ? locations.data : null
  const routerLocation = useLocation()
  const orderPoint = formatSearchQueryLocation(orderState?.options?.address?.location)
  // the point of the page's own link (`?lat=&lng=`, where the home sends a visitor who typed an address): asked as the
  // home's nearby stores are (`customLocation`), never saved as the order's address
  const linkPoint = orderPoint ? null : parseSearchQueryLocation(routerLocation.search)
  const location = orderPoint || linkPoint
  const delivery = isDeliveryOrderType(orderState?.options?.type || 1)
  // a franchise of one store has nothing to ask
  const asking = delivery && !!location && (stores?.length ?? 0) > 1
  const question = location ? `${location.lat},${location.lng}|${orderState?.options?.type}` : null
  const delivering = asking && answer?.question === question ? answer : null

  const ctx = useStoreSelector({
    stores,
    onChoose: onChoose || chooseForCart,
    onTypeChange,
    deliverIds: delivering?.ready && !delivering.error ? delivering.ids : null,
    openAddress: () => setSheet(true)
  })

  const orderLoading = useOrderLoading(!!orderState?.loading)
  // the first two steps of `steps` do not wait for who delivers (only its result does): choosing Delivery must not swap the panel for a skeleton
  const waitsForDeliverers = !(layout === 'steps' && ctx.step != null && ctx.step < 3)
  const loading = locations.loading || orderLoading || ctx.nearby.resolving || (asking && waitsForDeliverers && !delivering?.ready)
  const { timedOut, restart } = useLoadDeadline(loading, { label: 'store_selector' })
  const failed = !loading && (!!locations.error || (asking && !!delivering?.error))
  const ready = !loading && !failed && !timedOut
  const entersAtOnce = ready && layout !== 'steps' && !!ctx.plan.direct
  useDirectEntry(ctx.plan.direct, ctx.enter, ready && layout !== 'steps')

  const retry = () => {
    restart()
    locations.retry()
    delivering?.retry?.()
  }
  const Layout = LAYOUTS[layout]
  let content
  if (timedOut || failed) {
    content = (
      <Page data-doc-section='store-selector' data-layout={layout}>
        <Notice
          role='alert'
          icon='wifiOff'
          title={t('STORE_SELECTOR_ERROR', 'We couldn’t load the locations')}
          actions={<Button onClick={retry} data-doc-control='store-selector-retry'>{t('STORE_SELECTOR_RETRY', 'Retry')}</Button>}
        >
          {t('STORE_SELECTOR_ERROR_BODY', 'Check your connection and try again.')}
        </Notice>
      </Page>
    )
  } else if (!ready || (entersAtOnce && !ctx.dialog)) {
    // (a store that is entered by itself is not drawn first: the page would flash and go)
    content = <StoreSelectorSkeleton layout={layout} ctx={ctx} brand={brand} />
  } else if (!stores?.length) {
    content = (
      <Page data-doc-section='store-selector' data-layout={layout}>
        <Notice icon='store' title={t('STORE_SELECTOR_EMPTY', 'No locations are available right now')}>
          {t('STORE_SELECTOR_EMPTY_BODY', 'Please check back soon.')}
        </Notice>
      </Page>
    )
  } else {
    content = <Layout ctx={ctx} brand={brand} />
  }

  return (
    <Root data-doc-section='store-selector-root'>
      {content}
      <LazyAddressSheet open={sheet} onClose={() => setSheet(false)} onSelected={() => setSheet(false)} />
      {ctx.dialog}
      {/* (`key`: each question starts a controller of its own; one kept across an address change could report the previous list as ready) */}
      {asking && locations.franchiseId && <BusinessListController key={question} {...deliverers} customLocation={linkPoint || undefined} UIComponent={Probe} onResult={setAnswer} question={question} />}
    </Root>
  )
}

export default StoreSelector
